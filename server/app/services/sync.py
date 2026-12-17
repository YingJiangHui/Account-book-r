from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.models.ledger import Ledger
from app.models.record import Record
from app.models.tags import ExploreTag, IncomeTag, MainTag
from app.models.voucher import Voucher
from app.repositories.sync import SyncRepository
from app.schemas.sync import (
    PushRequest,
    PushResponse,
    PushResultItem,
    SyncEntityIn,
)
from app.schemas.common import to_camel
from app.utils.timeutil import ensure_aware, utcnow

LEDGER_FIELDS = ("name", "theme_key", "archived")
RECORD_FIELDS = (
    "category",
    "base",
    "explore_id",
    "overlay_explore_id",
    "income_tag_id",
    "amount",
    "note",
    "create_at",
    "ledger_id",
    "voucher_ids",
)
MAIN_TAG_FIELDS = ("name",)
EXPLORE_TAG_FIELDS = ("text", "parent")
INCOME_TAG_FIELDS = ("text",)
VOUCHER_FIELDS = ("object_key", "content_type")

MODEL_MAP = {
    "ledgers": (Ledger, LEDGER_FIELDS),
    "records": (Record, RECORD_FIELDS),
    "main_tags": (MainTag, MAIN_TAG_FIELDS),
    "explore_tags": (ExploreTag, EXPLORE_TAG_FIELDS),
    "income_tags": (IncomeTag, INCOME_TAG_FIELDS),
    "vouchers": (Voucher, VOUCHER_FIELDS),
}


def _parse_clock(value: datetime | str) -> datetime:
    if isinstance(value, datetime):
        return ensure_aware(value)
    return ensure_aware(datetime.fromisoformat(value.replace("Z", "+00:00")))


def _clock_map(raw: dict | None) -> dict[str, datetime]:
    if not raw:
        return {}
    out: dict[str, datetime] = {}
    for k, v in raw.items():
        if v is None:
            continue
        out[k] = _parse_clock(v)
    return out


def _serialize_value(value: Any) -> Any:
    if isinstance(value, Decimal):
        return format(value, "f")
    if isinstance(value, datetime):
        return ensure_aware(value).isoformat()
    return value


def row_to_api(row: Any, fields: tuple[str, ...]) -> dict[str, Any]:
    out: dict[str, Any] = {
        "id": row.id,
        "updatedAt": ensure_aware(row.updated_at).isoformat(),
        "deletedAt": (
            ensure_aware(row.deleted_at).isoformat() if row.deleted_at else None
        ),
        # JSONB 里可能是 ISO 字符串或（历史）datetime，统一经 _parse_clock
        "fieldClocks": {
            to_camel(k): _parse_clock(v).isoformat()
            for k, v in (row.field_clocks or {}).items()
        },
    }
    for field in fields:
        out[to_camel(field)] = _serialize_value(getattr(row, field))
    return out


class SyncService:
    def __init__(self, db: Session):
        self.repo = SyncRepository(db)
        self.db = db

    def push(self, user_id: str, body: PushRequest) -> PushResponse:
        now = utcnow()
        results: dict[str, list[PushResultItem]] = {
            "ledgers": [],
            "records": [],
            "main_tags": [],
            "explore_tags": [],
            "income_tags": [],
            "vouchers": [],
        }

        collections = {
            "ledgers": body.ledgers,
            "records": body.records,
            "main_tags": body.main_tags,
            "explore_tags": body.explore_tags,
            "income_tags": body.income_tags,
            "vouchers": body.vouchers,
        }
        for key, entities in collections.items():
            model, fields = MODEL_MAP[key]
            for entity in entities:
                item = self._upsert(user_id, model, fields, entity, now)
                results[key].append(item)

        self.repo.commit()
        return PushResponse(
            ledgers=results["ledgers"],
            records=results["records"],
            main_tags=results["main_tags"],
            explore_tags=results["explore_tags"],
            income_tags=results["income_tags"],
            vouchers=results["vouchers"],
            server_time=now,
        )

    def pull(self, user_id: str, since: datetime | None) -> dict[str, Any]:
        now = utcnow()
        since_aware = ensure_aware(since) if since else None
        out: dict[str, Any] = {
            "since": since_aware.isoformat() if since_aware else None,
            "serverTime": now.isoformat(),
        }
        camel_map = {
            "ledgers": "ledgers",
            "records": "records",
            "main_tags": "mainTags",
            "explore_tags": "exploreTags",
            "income_tags": "incomeTags",
            "vouchers": "vouchers",
        }
        for key, (model, fields) in MODEL_MAP.items():
            rows = self.repo.list_changed(model, user_id, since_aware)
            out[camel_map[key]] = [row_to_api(r, fields) for r in rows]
        return out

    def _upsert(
        self,
        user_id: str,
        model: type,
        fields: tuple[str, ...],
        entity: SyncEntityIn,
        now: datetime,
    ) -> PushResultItem:
        client_updated = ensure_aware(entity.updated_at)
        client_clocks = _clock_map(entity.field_clocks)
        existing = self.repo.get(model, entity.id, user_id)

        if existing is None:
            row = model(id=entity.id, user_id=user_id)
            row.created_at = now
            row.updated_at = client_updated
            row.deleted_at = (
                ensure_aware(entity.deleted_at) if entity.deleted_at else None
            )
            row.field_clocks = {}
            # create 时客户端常不带 fieldClocks；必须传 fallback，否则 clocks 为空
            self._apply_fields(
                row,
                fields,
                entity,
                client_clocks,
                create=True,
                fallback_updated=client_updated,
            )
            if not row.field_clocks:
                # JSONB 只能存可 JSON 序列化的值，不能直接塞 datetime
                row.field_clocks = {
                    f: client_updated.isoformat() for f in fields
                }
            self.repo.add(row)
            status = "deleted" if row.deleted_at else "created"
            return PushResultItem(
                id=entity.id,
                status=status,
                updated_at=row.updated_at,
            )

        server_clocks = _clock_map(existing.field_clocks or {})
        changed = False

        # Soft delete LWW
        if entity.deleted_at is not None:
            client_del = ensure_aware(entity.deleted_at)
            if existing.deleted_at is None or client_del >= ensure_aware(
                existing.deleted_at
            ):
                if existing.deleted_at != client_del:
                    existing.deleted_at = client_del
                    changed = True
        elif entity.deleted_at is None and existing.deleted_at is not None:
            # client resurrected — only if client entity clock wins
            if client_updated >= ensure_aware(existing.updated_at):
                existing.deleted_at = None
                changed = True

        applied = self._apply_fields(
            existing,
            fields,
            entity,
            client_clocks,
            create=False,
            server_clocks=server_clocks,
            fallback_updated=client_updated,
            server_updated=ensure_aware(existing.updated_at),
        )
        if applied:
            changed = True

        if changed:
            existing.updated_at = max(client_updated, ensure_aware(existing.updated_at))
            self.repo.add(existing)
            status = "deleted" if existing.deleted_at else "updated"
            return PushResultItem(
                id=entity.id,
                status=status,
                updated_at=existing.updated_at,
            )

        return PushResultItem(
            id=entity.id,
            status="skipped",
            updated_at=existing.updated_at,
        )

    def _apply_fields(
        self,
        row: Any,
        fields: tuple[str, ...],
        entity: SyncEntityIn,
        client_clocks: dict[str, datetime],
        *,
        create: bool,
        server_clocks: dict[str, datetime] | None = None,
        fallback_updated: datetime | None = None,
        server_updated: datetime | None = None,
    ) -> bool:
        server_clocks = server_clocks or {}
        data = entity.model_dump(exclude_unset=True)
        changed = False
        clocks = dict(getattr(row, "field_clocks", None) or {})

        for field in fields:
            if field not in data or data[field] is None:
                # allow explicit empty string / False / empty list
                if field not in data:
                    continue
                if data[field] is None and field != "archived":
                    continue

            value = data[field]
            if field == "amount" and value is not None:
                if isinstance(value, float):
                    raise ValueError("amount must not be float")
                value = Decimal(str(value))
            if field == "voucher_ids" and value is None:
                value = []

            client_ts = client_clocks.get(field) or fallback_updated
            server_ts = server_clocks.get(field) or server_updated

            if create:
                setattr(row, field, value)
                if client_ts:
                    clocks[field] = client_ts.isoformat()
                changed = True
                continue

            if client_ts is None:
                continue
            if server_ts is not None and ensure_aware(client_ts) < ensure_aware(
                server_ts
            ):
                continue

            current = getattr(row, field)
            if current != value:
                setattr(row, field, value)
                changed = True
            clocks[field] = ensure_aware(client_ts).isoformat()
            changed = True

        # normalize clocks to serializable form for JSONB
        row.field_clocks = {
            k: (v.isoformat() if isinstance(v, datetime) else v)
            for k, v in clocks.items()
        }

        # create: require mandatory fields for records/ledgers
        if create:
            self._ensure_defaults(row, fields)

        return changed

    def _ensure_defaults(self, row: Any, fields: tuple[str, ...]) -> None:
        if isinstance(row, Record):
            if row.category is None:
                row.category = "-"
            if row.amount is None:
                row.amount = Decimal("0")
            if row.create_at is None:
                row.create_at = utcnow().isoformat()
            if row.ledger_id is None:
                row.ledger_id = "main"
            if row.base is None:
                row.base = ""
            if row.explore_id is None:
                row.explore_id = ""
            if row.overlay_explore_id is None:
                row.overlay_explore_id = ""
            if row.income_tag_id is None:
                row.income_tag_id = ""
            if row.note is None:
                row.note = ""
            if row.voucher_ids is None:
                row.voucher_ids = []
        elif isinstance(row, Ledger):
            if row.name is None:
                row.name = "账簿"
            if row.theme_key is None:
                row.theme_key = "gold"
            if row.archived is None:
                row.archived = False
        elif isinstance(row, MainTag):
            if row.name is None:
                row.name = ""
        elif isinstance(row, ExploreTag):
            if row.text is None:
                row.text = ""
            if row.parent is None:
                row.parent = "其他"
        elif isinstance(row, IncomeTag):
            if row.text is None:
                row.text = ""
        elif isinstance(row, Voucher):
            if row.object_key is None:
                row.object_key = ""
            if row.content_type is None:
                row.content_type = "image/jpeg"
