from __future__ import annotations

import json
import re
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.config import Settings
from app.schemas.llm import LlmExtractItem, LlmExtractRequest, LlmExtractResponse

EXTRACT_SYSTEM = """你是记账助手。从用户提供的电商购买截图或口语描述中，拆成多条独立账目。
规则：
1. 必须拆成原子条目（一个商品/一笔消费一条），不要合并。
2. 金额取实付（优先实付款；不要用划线价/券前价）；运费单独成条若可识别。
3. category 默认 "-" 支出；明确收入才用 "+"。
4. createAt 用 ISO 本地时间字符串（如 2026-12-12T18:16:00）；相对时间结合用户给出的「当前时间」换算；不确定则留空字符串。
5. note 用简洁商品名或消费说明。
6. suggestedMainTag 可选：衣/食/住/行/探索/其他；不确定留空。
7. 只输出 JSON 对象，不要 markdown，格式：
{"items":[{"amount":"12.00","createAt":"...","note":"...","category":"-","base":"","exploreId":"","overlayExploreId":"","incomeTagId":"","suggestedMainTag":"","confidence":0.8}],"rawSummary":"一句话摘要"}
"""


def _strip_data_url(raw: str) -> tuple[str, str | None]:
    m = re.match(r"^data:([^;]+);base64,(.+)$", raw.strip(), re.DOTALL)
    if m:
        return m.group(2), m.group(1)
    return raw.strip(), None


def _parse_json_content(content: str) -> dict[str, Any]:
    text = content.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return json.loads(text)


class LlmService:
    def __init__(self, settings: Settings):
        self.settings = settings

    def extract(self, body: LlmExtractRequest) -> LlmExtractResponse:
        if not self.settings.deepseek_api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="DEEPSEEK_API_KEY not configured",
            )
        if body.mode == "text":
            if not (body.text or "").strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="text required for mode=text",
                )
            user_content: list[dict[str, Any]] = [
                {
                    "type": "text",
                    "text": self._user_prompt_text(body),
                }
            ]
        else:
            if not (body.image_base64 or "").strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="imageBase64 required for mode=image",
                )
            b64, mime_from_url = _strip_data_url(body.image_base64 or "")
            mime = mime_from_url or body.image_mime or "image/jpeg"
            user_content = [
                {"type": "text", "text": self._user_prompt_image(body)},
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{mime};base64,{b64}",
                        "detail": "original",
                    },
                },
            ]

        payload = {
            "model": self.settings.deepseek_model,
            "messages": [
                {"role": "system", "content": EXTRACT_SYSTEM},
                {"role": "user", "content": user_content},
            ],
            "response_format": {"type": "json_object"},
            "thinking": {"type": "disabled"},
        }
        try:
            with httpx.Client(timeout=90.0) as client:
                res = client.post(
                    f"{self.settings.deepseek_base_url.rstrip('/')}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.settings.deepseek_api_key}",
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"DeepSeek request failed: {exc}",
            ) from exc

        if res.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"DeepSeek {res.status_code}: {res.text[:500]}",
            )

        data = res.json()
        try:
            content = data["choices"][0]["message"]["content"]
            parsed = _parse_json_content(content)
        except (KeyError, IndexError, json.JSONDecodeError, TypeError) as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Invalid DeepSeek response: {exc}",
            ) from exc

        items_raw = parsed.get("items") or []
        items: list[LlmExtractItem] = []
        for raw in items_raw:
            if not isinstance(raw, dict):
                continue
            items.append(
                LlmExtractItem.model_validate(
                    {
                        "amount": raw.get("amount"),
                        "create_at": raw.get("createAt") or raw.get("create_at") or "",
                        "note": raw.get("note") or "",
                        "category": raw.get("category") or "-",
                        "base": raw.get("base") or "",
                        "explore_id": raw.get("exploreId") or raw.get("explore_id") or "",
                        "overlay_explore_id": raw.get("overlayExploreId")
                        or raw.get("overlay_explore_id")
                        or "",
                        "income_tag_id": raw.get("incomeTagId")
                        or raw.get("income_tag_id")
                        or "",
                        "suggested_main_tag": raw.get("suggestedMainTag")
                        or raw.get("suggested_main_tag")
                        or "",
                        "confidence": raw.get("confidence"),
                    }
                )
            )
        return LlmExtractResponse(
            items=items,
            raw_summary=str(parsed.get("rawSummary") or parsed.get("raw_summary") or ""),
        )

    def _user_prompt_text(self, body: LlmExtractRequest) -> str:
        now = body.now or ""
        return (
            f"当前时间：{now or '未知'}\n"
            f"请从以下口语记账内容拆条：\n{body.text}"
        )

    def _user_prompt_image(self, body: LlmExtractRequest) -> str:
        now = body.now or ""
        extra = (body.text or "").strip()
        hint = f"\n用户补充：{extra}" if extra else ""
        return (
            f"当前时间：{now or '未知'}\n"
            f"请从这张电商/支付截图中拆出记账条目。{hint}"
        )
