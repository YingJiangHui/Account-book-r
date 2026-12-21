from __future__ import annotations

import json
import re
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.config import Settings
from app.schemas.llm import (
    LlmExtractItem,
    LlmExtractRequest,
    LlmExtractResponse,
    LlmTagCatalog,
)

OVERLAY_MAIN_IDS = {"探索", "其他"}

EXTRACT_SYSTEM = """你是记账助手。根据图片或口语判断场景，再输出记账条目。
场景 scene：
- receipt：超市/便利店/外卖纸质或电子收银小票、结账单。整张票只输出 1 条，不要按商品拆开。
- orders：电商订单列表、购买记录、多笔独立订单截图。按订单拆成多条。
- text：口语记账。按独立消费拆条。

规则：
1. receipt 金额用实付或合计（应收、聚合支付、订单实付金额），不要用商品行单价相加代替合计，也不要输出商品明细条。
2. orders / text 必须拆成原子条目；金额取实付（优先实付款；不要用划线价/券前价）；运费单独成条若可识别。
3. category 默认 "-" 支出；明确收入才用 "+"。
4. createAt 用 ISO 本地时间字符串（如 2026-12-12T18:16:00）；相对时间结合用户给出的「当前时间」换算；不确定则留空字符串。receipt 用小票上的日期时间。
5. note：receipt 写店名和商品摘要；orders / text 用完整解析内容（商品全称、规格、年份等尽量保留）。
6. shortNote：receipt 用店名或「超市购物」；其余用简洁品名或消费说明，如「大米」「厨房纸」；不要带年份、产地、规格、数量。
7. 标签只能使用用户词表中的 id：
   - 支出：base 填主标签 id；exploreId 填该主标签下的子标签 id；探索/其他可叠加时 overlayExploreId 填对应子标签 id。
   - 收入：incomeTagId 填收入标签 id。
   - 吃不准就留空字符串，禁止编造 id。
8. suggestedMainTag 可填主标签名称作兜底；不确定留空。超市购物多为「食」。
9. 只输出 JSON 对象，不要 markdown，格式：
{"scene":"receipt","items":[{"amount":"12.00","createAt":"...","note":"...","shortNote":"...","category":"-","base":"","exploreId":"","overlayExploreId":"","incomeTagId":"","suggestedMainTag":"","confidence":0.8}],"rawSummary":"一句话摘要"}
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


def _format_tag_catalog(tags: LlmTagCatalog | None) -> str:
    if not tags:
        return "用户标签词表：未提供。base/exploreId/overlayExploreId/incomeTagId 一律留空。"
    main = [
        {"id": t.id, "name": t.name}
        for t in tags.main_tags
        if (t.id or "").strip()
    ]
    explore = [
        {"id": t.id, "text": t.text, "parent": t.parent}
        for t in tags.explore_tags
        if (t.id or "").strip()
    ]
    income = [
        {"id": t.id, "text": t.text}
        for t in tags.income_tags
        if (t.id or "").strip()
    ]
    return (
        "用户标签词表（只能使用下列 id）：\n"
        f"mainTags={json.dumps(main, ensure_ascii=False)}\n"
        f"exploreTags={json.dumps(explore, ensure_ascii=False)}\n"
        f"incomeTags={json.dumps(income, ensure_ascii=False)}\n"
        "说明：衣/食/住/行 为支出主标签；探索/其他可与衣食住行叠加。"
    )


def _sanitize_item(item: LlmExtractItem, tags: LlmTagCatalog | None) -> LlmExtractItem:
    if not tags:
        item.base = ""
        item.explore_id = ""
        item.overlay_explore_id = ""
        item.income_tag_id = ""
        return item

    main_by_id = {t.id: t for t in tags.main_tags if t.id}
    main_by_name = {t.name: t for t in tags.main_tags if t.name}
    explore_by_id = {t.id: t for t in tags.explore_tags if t.id}
    income_ids = {t.id for t in tags.income_tags if t.id}

    if item.category == "+":
        item.base = ""
        item.explore_id = ""
        item.overlay_explore_id = ""
        if item.income_tag_id not in income_ids:
            item.income_tag_id = ""
        return item

    item.income_tag_id = ""
    if item.base not in main_by_id:
        by_name = main_by_name.get((item.suggested_main_tag or "").strip())
        item.base = by_name.id if by_name and by_name.id not in OVERLAY_MAIN_IDS else ""

    if item.explore_id:
        sub = explore_by_id.get(item.explore_id)
        if not sub:
            item.explore_id = ""
        elif sub.parent in OVERLAY_MAIN_IDS:
            if not item.overlay_explore_id:
                item.overlay_explore_id = item.explore_id
            item.explore_id = ""
        elif item.base and sub.parent != item.base:
            item.explore_id = ""
        elif not item.base:
            item.base = sub.parent if sub.parent not in OVERLAY_MAIN_IDS else ""

    if item.overlay_explore_id:
        overlay = explore_by_id.get(item.overlay_explore_id)
        if not overlay or overlay.parent not in OVERLAY_MAIN_IDS:
            item.overlay_explore_id = ""

    if item.base in OVERLAY_MAIN_IDS:
        # 仅选叠加主标签时，base 留空，overlay 由子标签表达
        if not item.overlay_explore_id:
            item.base = ""
        else:
            item.base = ""

    return item


class LlmService:
    def __init__(self, settings: Settings):
        self.settings = settings

    def extract(self, body: LlmExtractRequest) -> LlmExtractResponse:
        if not self.settings.deepseek_api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="DEEPSEEK_API_KEY not configured",
            )
        catalog_text = _format_tag_catalog(body.tags)
        if body.mode == "text":
            if not (body.text or "").strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="text required for mode=text",
                )
            user_content: list[dict[str, Any]] = [
                {
                    "type": "text",
                    "text": self._user_prompt_text(body, catalog_text),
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
                {"type": "text", "text": self._user_prompt_image(body, catalog_text)},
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
            item = LlmExtractItem.model_validate(
                {
                    "amount": raw.get("amount"),
                    "create_at": raw.get("createAt") or raw.get("create_at") or "",
                    "note": raw.get("note") or "",
                    "short_note": raw.get("shortNote")
                    or raw.get("short_note")
                    or "",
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
            items.append(_sanitize_item(item, body.tags))
        scene_raw = str(parsed.get("scene") or "").strip().lower()
        if body.mode == "text":
            scene = "text"
        elif scene_raw in {"receipt", "orders", "text"}:
            scene = scene_raw
        else:
            scene = "orders"
        return LlmExtractResponse(
            items=items,
            raw_summary=str(parsed.get("rawSummary") or parsed.get("raw_summary") or ""),
            scene=scene,
        )

    def _user_prompt_text(self, body: LlmExtractRequest, catalog_text: str) -> str:
        now = body.now or ""
        return (
            f"当前时间：{now or '未知'}\n"
            f"{catalog_text}\n"
            f"请从以下口语记账内容拆条：\n{body.text}"
        )

    def _user_prompt_image(self, body: LlmExtractRequest, catalog_text: str) -> str:
        now = body.now or ""
        extra = (body.text or "").strip()
        hint = f"\n用户补充：{extra}" if extra else ""
        return (
            f"当前时间：{now or '未知'}\n"
            f"{catalog_text}\n"
            f"请判断这是收银小票还是订单/购买记录截图，再按对应规则输出。{hint}"
        )
