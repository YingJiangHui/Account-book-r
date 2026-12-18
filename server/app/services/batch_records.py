from __future__ import annotations

from decimal import Decimal, InvalidOperation

from sqlalchemy.orm import Session

from app.models.record import Record
from app.schemas.llm import (
    BatchRecordIn,
    BatchRecordResult,
    BatchRecordsRequest,
    BatchRecordsResponse,
)
from app.utils.timeutil import utcnow


class BatchRecordsService:
    def __init__(self, db: Session):
        self.db = db

    def create_many(
        self, user_id: str, body: BatchRecordsRequest
    ) -> BatchRecordsResponse:
        results: list[BatchRecordResult] = []
        now = utcnow()
        for item in body.records:
            results.append(self._create_one(user_id, item, now))
        self.db.commit()
        return BatchRecordsResponse(results=results)

    def _create_one(
        self, user_id: str, item: BatchRecordIn, now
    ) -> BatchRecordResult:
        try:
            amount = Decimal(item.amount)
        except (InvalidOperation, ValueError):
            return BatchRecordResult(
                client_key=item.client_key,
                ok=False,
                error="invalid amount",
            )
        if not item.id.strip():
            return BatchRecordResult(
                client_key=item.client_key,
                ok=False,
                error="id required",
            )
        if not item.ledger_id.strip():
            return BatchRecordResult(
                client_key=item.client_key,
                ok=False,
                error="ledgerId required",
            )
        if not item.create_at.strip():
            return BatchRecordResult(
                client_key=item.client_key,
                ok=False,
                error="createAt required",
            )

        try:
            with self.db.begin_nested():
                existing = self.db.get(Record, item.id)
                if existing is not None and existing.user_id != user_id:
                    return BatchRecordResult(
                        client_key=item.client_key,
                        ok=False,
                        error="id conflict",
                    )

                clocks = {
                    k: now.isoformat()
                    for k in (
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
                }

                if existing is not None:
                    existing.deleted_at = None
                    existing.category = item.category
                    existing.base = item.base or ""
                    existing.explore_id = item.explore_id or ""
                    existing.overlay_explore_id = item.overlay_explore_id or ""
                    existing.income_tag_id = item.income_tag_id or ""
                    existing.amount = amount
                    existing.note = item.note or ""
                    existing.create_at = item.create_at
                    existing.ledger_id = item.ledger_id
                    existing.voucher_ids = list(item.voucher_ids or [])
                    existing.updated_at = now
                    existing.field_clocks = clocks
                    self.db.flush()
                    return BatchRecordResult(
                        client_key=item.client_key, ok=True, id=existing.id
                    )

                row = Record(
                    id=item.id,
                    user_id=user_id,
                    category=item.category,
                    base=item.base or "",
                    explore_id=item.explore_id or "",
                    overlay_explore_id=item.overlay_explore_id or "",
                    income_tag_id=item.income_tag_id or "",
                    amount=amount,
                    note=item.note or "",
                    create_at=item.create_at,
                    ledger_id=item.ledger_id,
                    voucher_ids=list(item.voucher_ids or []),
                    field_clocks=clocks,
                    created_at=now,
                    updated_at=now,
                    deleted_at=None,
                )
                self.db.add(row)
                self.db.flush()
                return BatchRecordResult(
                    client_key=item.client_key, ok=True, id=row.id
                )
        except Exception as exc:  # noqa: BLE001
            return BatchRecordResult(
                client_key=item.client_key,
                ok=False,
                error=str(exc),
            )
