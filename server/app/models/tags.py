from sqlalchemy import String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models.mixins import SyncEntityMixin


class MainTag(Base, SyncEntityMixin):
    __tablename__ = "main_tags"

    name: Mapped[str] = mapped_column(String(64), nullable=False)
    field_clocks: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class ExploreTag(Base, SyncEntityMixin):
    __tablename__ = "explore_tags"

    text: Mapped[str] = mapped_column(String(128), nullable=False)
    parent: Mapped[str] = mapped_column(String(64), nullable=False)
    field_clocks: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class IncomeTag(Base, SyncEntityMixin):
    __tablename__ = "income_tags"

    text: Mapped[str] = mapped_column(String(128), nullable=False)
    field_clocks: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
