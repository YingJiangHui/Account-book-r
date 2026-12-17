from sqlalchemy import String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models.mixins import SyncEntityMixin


class Voucher(Base, SyncEntityMixin):
    __tablename__ = "vouchers"

    object_key: Mapped[str] = mapped_column(String(512), nullable=False)
    content_type: Mapped[str] = mapped_column(
        String(128),
        nullable=False,
        default="image/jpeg",
    )
    field_clocks: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
