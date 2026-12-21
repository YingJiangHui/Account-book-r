from __future__ import annotations

from typing import Any, Literal

from pydantic import Field, field_validator

from app.schemas.common import CamelModel


class LlmMainTagIn(CamelModel):
    id: str
    name: str = ""


class LlmExploreTagIn(CamelModel):
    id: str
    text: str = ""
    parent: str = ""


class LlmIncomeTagIn(CamelModel):
    id: str
    text: str = ""


class LlmTagCatalog(CamelModel):
    main_tags: list[LlmMainTagIn] = Field(default_factory=list)
    explore_tags: list[LlmExploreTagIn] = Field(default_factory=list)
    income_tags: list[LlmIncomeTagIn] = Field(default_factory=list)


class LlmExtractRequest(CamelModel):
    mode: Literal["image", "text"]
    text: str | None = None
    """口语原文；mode=text 时必填。"""
    image_base64: str | None = None
    """纯 base64 或 data URL；mode=image 时必填。"""
    image_mime: str = "image/jpeg"
    now: str | None = None
    """客户端当前本地时间 ISO，供相对时间解析。"""
    tags: LlmTagCatalog | None = None
    """用户当前标签词表，供模型填写合法 id。"""


class LlmExtractItem(CamelModel):
    amount: str
    create_at: str = ""
    note: str = ""
    short_note: str = ""
    category: Literal["-", "+"] = "-"
    base: str = ""
    explore_id: str = ""
    overlay_explore_id: str = ""
    income_tag_id: str = ""
    suggested_main_tag: str = ""
    confidence: float | None = None

    @field_validator("amount", mode="before")
    @classmethod
    def amount_to_str(cls, v: Any) -> str:
        if v is None:
            return "0.00"
        return str(v)


class LlmExtractResponse(CamelModel):
    items: list[LlmExtractItem] = Field(default_factory=list)
    raw_summary: str = ""
    scene: Literal["receipt", "orders", "text"] = "orders"


class BatchRecordIn(CamelModel):
    client_key: str
    id: str
    category: Literal["-", "+"] = "-"
    base: str = ""
    explore_id: str = ""
    overlay_explore_id: str = ""
    income_tag_id: str = ""
    amount: str
    note: str = ""
    create_at: str
    ledger_id: str
    voucher_ids: list[str] = Field(default_factory=list)

    @field_validator("amount", mode="before")
    @classmethod
    def amount_to_str(cls, v: Any) -> str:
        if v is None:
            raise ValueError("amount required")
        return str(v)


class BatchRecordsRequest(CamelModel):
    records: list[BatchRecordIn] = Field(default_factory=list)


class BatchRecordResult(CamelModel):
    client_key: str
    ok: bool
    id: str | None = None
    error: str | None = None


class BatchRecordsResponse(CamelModel):
    results: list[BatchRecordResult] = Field(default_factory=list)
