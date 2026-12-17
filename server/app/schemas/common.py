from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


def to_camel(s: str) -> str:
    parts = s.split("_")
    return parts[0] + "".join(p.title() for p in parts[1:])


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class SyncEntityBase(CamelModel):
    id: str
    updated_at: datetime
    deleted_at: datetime | None = None
    field_clocks: dict[str, datetime] = Field(default_factory=dict)
    # remaining business fields live on concrete schemas / dict payloads
    data: dict[str, Any] = Field(default_factory=dict)
