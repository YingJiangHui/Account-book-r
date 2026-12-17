from __future__ import annotations

from datetime import datetime
from typing import TypeVar

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.models.ledger import Ledger
from app.models.record import Record
from app.models.tags import ExploreTag, IncomeTag, MainTag
from app.models.voucher import Voucher

T = TypeVar("T")


class SyncRepository:
    def __init__(self, db: Session):
        self.db = db

    def get(self, model: type[T], entity_id: str, user_id: str) -> T | None:
        row = self.db.get(model, entity_id)
        if row is None:
            return None
        if getattr(row, "user_id", None) != user_id:
            return None
        return row

    def add(self, row: object) -> None:
        self.db.add(row)

    def commit(self) -> None:
        self.db.commit()

    def flush(self) -> None:
        self.db.flush()

    def list_changed(
        self,
        model: type[T],
        user_id: str,
        since: datetime | None,
    ) -> list[T]:
        stmt = select(model).where(model.user_id == user_id)  # type: ignore[attr-defined]
        if since is not None:
            stmt = stmt.where(
                or_(
                    model.updated_at > since,  # type: ignore[attr-defined]
                    and_(
                        model.deleted_at.is_not(None),  # type: ignore[attr-defined]
                        model.deleted_at > since,  # type: ignore[attr-defined]
                    ),
                )
            )
        return list(self.db.scalars(stmt).all())

    def all_models(self) -> dict[str, type]:
        return {
            "ledgers": Ledger,
            "records": Record,
            "main_tags": MainTag,
            "explore_tags": ExploreTag,
            "income_tags": IncomeTag,
            "vouchers": Voucher,
        }
