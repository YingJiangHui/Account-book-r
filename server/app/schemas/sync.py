from datetime import datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import Field, field_validator

from app.schemas.common import CamelModel


EntityKind = Literal[
    "ledgers",
    "records",
    "mainTags",
    "exploreTags",
    "incomeTags",
    "vouchers",
]


class SyncEntityIn(CamelModel):
    """One row for push. Business fields sit alongside clocks."""

    id: str
    updated_at: datetime
    deleted_at: datetime | None = None
    field_clocks: dict[str, datetime] = Field(default_factory=dict)

    # ledger
    name: str | None = None
    theme_key: str | None = None
    archived: bool | None = None

    # record
    category: str | None = None
    base: str | None = None
    explore_id: str | None = None
    overlay_explore_id: str | None = None
    income_tag_id: str | None = None
    amount: Decimal | None = None
    note: str | None = None
    create_at: str | None = None
    ledger_id: str | None = None
    voucher_ids: list[str] | None = None

    # tag
    text: str | None = None
    parent: str | None = None

    # voucher
    object_key: str | None = None
    content_type: str | None = None

    @field_validator("amount", mode="before")
    @classmethod
    def amount_as_decimal(cls, v: Any) -> Any:
        if v is None or isinstance(v, Decimal):
            return v
        if isinstance(v, (int, str)):
            return Decimal(str(v))
        if isinstance(v, float):
            # reject float — require string/int/Decimal from client
            raise ValueError("amount must be string or Decimal, not float")
        return v


class PushRequest(CamelModel):
    ledgers: list[SyncEntityIn] = Field(default_factory=list)
    records: list[SyncEntityIn] = Field(default_factory=list)
    main_tags: list[SyncEntityIn] = Field(default_factory=list)
    explore_tags: list[SyncEntityIn] = Field(default_factory=list)
    income_tags: list[SyncEntityIn] = Field(default_factory=list)
    vouchers: list[SyncEntityIn] = Field(default_factory=list)


class PushResultItem(CamelModel):
    id: str
    status: Literal["created", "updated", "skipped", "deleted"]
    updated_at: datetime | None = None


class PushResponse(CamelModel):
    ledgers: list[PushResultItem] = Field(default_factory=list)
    records: list[PushResultItem] = Field(default_factory=list)
    main_tags: list[PushResultItem] = Field(default_factory=list)
    explore_tags: list[PushResultItem] = Field(default_factory=list)
    income_tags: list[PushResultItem] = Field(default_factory=list)
    vouchers: list[PushResultItem] = Field(default_factory=list)
    server_time: datetime


class SyncEntityOut(CamelModel):
    id: str
    updated_at: datetime
    deleted_at: datetime | None = None
    field_clocks: dict[str, datetime] = Field(default_factory=dict)
    # flattened business fields as camelCase via aliases
    payload: dict[str, Any] = Field(default_factory=dict)


class PullResponse(CamelModel):
    since: datetime | None = None
    server_time: datetime
    ledgers: list[dict[str, Any]] = Field(default_factory=list)
    records: list[dict[str, Any]] = Field(default_factory=list)
    main_tags: list[dict[str, Any]] = Field(default_factory=list)
    explore_tags: list[dict[str, Any]] = Field(default_factory=list)
    income_tags: list[dict[str, Any]] = Field(default_factory=list)
    vouchers: list[dict[str, Any]] = Field(default_factory=list)
