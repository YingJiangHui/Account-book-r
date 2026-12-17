from decimal import Decimal

from sqlalchemy import Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models.mixins import SyncEntityMixin


class Record(Base, SyncEntityMixin):
    __tablename__ = "records"

    category: Mapped[str] = mapped_column(String(8), nullable=False)
    base: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    explore_id: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    overlay_explore_id: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        default="",
    )
    income_tag_id: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    amount: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    create_at: Mapped[str] = mapped_column(String(64), nullable=False)
    ledger_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    voucher_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    field_clocks: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
