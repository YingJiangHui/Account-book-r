from sqlalchemy import Boolean, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models.mixins import SyncEntityMixin


class Ledger(Base, SyncEntityMixin):
    __tablename__ = "ledgers"

    name: Mapped[str] = mapped_column(String(128), nullable=False)
    theme_key: Mapped[str] = mapped_column(String(32), nullable=False, default="gold")
    archived: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    field_clocks: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
