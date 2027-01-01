from __future__ import annotations

import calendar
import json
import re
from datetime import date
from typing import Any, Literal, Protocol

import httpx
from pydantic import BaseModel, ConfigDict


class PlannedToolCall(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["tool_call"] = "tool_call"
    tool_name: str
    arguments: dict[str, Any]
    reason: str


class PlannedFinalAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["final_answer"] = "final_answer"
    answer: str
    stop_reason: Literal["completed", "cannot_complete"] = "completed"


PlannerAction = PlannedToolCall | PlannedFinalAnswer


class Planner(Protocol):
    async def next_action(
        self,
        *,
        message: str,
        locale: Literal["en", "ar"],
        today: date,
        observations: list[dict[str, Any]],
        tool_schemas: list[dict[str, Any]],
    ) -> PlannerAction: ...


def detect_locale(message: str, requested: Literal["auto", "en", "ar"] = "auto") -> Literal["en", "ar"]:
    if requested in ("en", "ar"):
        return requested
    return "ar" if re.search(r"[\u0600-\u06FF]", message) else "en"


def _month_bounds(year: int, month: int) -> tuple[date, date]:
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, 1), date(year, month, last_day)


def _extract_symbol(lower_msg: str) -> str | None:
    symbol_aliases: list[tuple[tuple[str, ...], str]] = [
        (("xau", "gold", "الذهب", "ذهب"), "XAU"),
        (("eurusd", "eur/usd", "euro", "اليورو", "يورو"), "EURUSD"),
        (("aapl", "apple", "أبل", "ابل", "آبل"), "AAPL"),
        (("btc", "bitcoin", "بيتكوين", "بتكوين"), "BTC"),
    ]
    for aliases, canonical in symbol_aliases:
        if any(alias in lower_msg for alias in aliases):
            return canonical
    return None


def _extract_date_range(lower_msg: str, today: date) -> tuple[date, date] | None:
    if "last month" in lower_msg or "الشهر الماضي" in lower_msg:
        if today.month == 1:
            return _month_bounds(today.year - 1, 12)
        return _month_bounds(today.year, today.month - 1)
    if "this month" in lower_msg or "هذا الشهر" in lower_msg or "الشهر الحالي" in lower_msg:
        return _month_bounds(today.year, today.month)
    return None


def _extract_side(lower_msg: str) -> str | None:
    buy_hit = any(k in lower_msg for k in ("buy", "bought", "purchase", "شراء", "اشتريت"))
    sell_hit = any(k in lower_msg for k in ("sell", "sold", "بيع", "بعت"))
    if buy_hit and not sell_hit:
        return "BUY"
    if sell_hit and not buy_hit:
        return "SELL"
    return None


def _format_position_answer(pos: dict[str, Any], locale: Literal["en", "ar"]) -> str:
    symbol = pos["symbol"]
    net = pos["net_quantity"]
    buy = pos["buy_quantity"]
    sell = pos["sell_quantity"]
    unit = pos["unit"]
    count = pos["trade_count"]
    avg = pos.get("avg_buy_price")
    currency = pos["quote_currency"]
    start = pos["from_date"]
    end = pos["to_date"]
    source = pos["data_source"]

    if locale == "ar":
        avg_part = f" بمتوسط سعر شراء {avg} {currency}" if avg is not None else ""
        return (
            f"صافي مركزك في {pos['instrument_name_ar']} ({symbol}) من {start} إلى {end} هو {net} {unit} "
            f"(شراء: {buy}، بيع: {sell}، عدد الصفقات: {count}){avg_part}. "
            f"[المصدر: {source}]"
        )

    avg_part = f", avg buy price {avg} {currency}" if avg is not None else ""
    return (
        f"Your net {pos['instrument_name_en']} ({symbol}) position from {start} to {end} is {net} {unit} "
        f"(bought: {buy}, sold: {sell}, trades: {count}{avg_part}). "
        f"[Source: {source}]"
    )


def _format_trades_answer(data: dict[str, Any], locale: Literal["en", "ar"]) -> str:
    trades = data.get("trades", [])
    total = data.get("total_count", 0)
    source = data.get("data_source", "MOCK")

    if not trades:
        if locale == "ar":
            return f"لم يتم العثور على صفقات مطابقة للفلتر المحدد. [المصدر: {source}]"
        return f"No trades matched the requested filters. [Source: {source}]"

    lines = [
        f"- {t['date']} | {t['id']} | {t['symbol']} | {t['side']} | qty {t['quantity']} @ {t['price']}"
        for t in trades
    ]
    if locale == "ar":
        header = f"تم العثور على {total} صفقة (عرض {len(trades)}) [المصدر: {source}]:"
    else:
        header = f"Found {total} trade(s) (showing {len(trades)}) [Source: {source}]:"
    return "\n".join([header, *lines])


def _format_rag_answer(data: dict[str, Any], locale: Literal["en", "ar"]) -> tuple[str, Literal["completed", "cannot_complete"]]:
    confident = bool(data.get("confident"))
    best_score = data.get("best_score", 0.0)
    threshold = data.get("min_confidence", 0.55)
    chunks = data.get("chunks", [])
    embedder_mode = data.get("embedder_mode", "MOCK_LOCAL")

    if not confident or not chunks:
        if locale == "ar":
            return (
                f"لا أعرف — لم تتوفر ثقة كافية في وثائق السياسات للإجابة على هذا السؤال "
                f"(أعلى درجة تطابق: {best_score}، الحد الأدنى المطلوب: {threshold}). "
                f"لم يتم اختلاق أي سياسة. [المضمّن: {embedder_mode}]",
                "cannot_complete",
            )
        return (
            f"I don't know — retrieval confidence was below threshold "
            f"(best score: {best_score}, required: {threshold}). "
            f"No policy information was invented. [Embedder: {embedder_mode}]",
            "cannot_complete",
        )

    # Strict grounding rule: every claim sentence carries its source title + section
    lines = []
    for chunk in chunks:
        citation = f"[{chunk['doc_title']} — {chunk['section']}]"
        lines.append(f"- {chunk['text']} {citation}")

    header = (
        f"بناءً على وثائق السياسات المعتمدة (أعلى درجة: {best_score}، SAMPLE / {embedder_mode}):"
        if locale == "ar"
        else f"Based on retrieved policy documents (best score: {best_score}, SAMPLE / {embedder_mode}):"
    )
    return "\n".join([header, *lines]), "completed"


class RuleBasedBilingualPlanner:
    """
    Deterministic zero-key planner for Phase 2 + Phase 3.

    Supports EN/AR tool selection for get_position, list_trades, and search_documents.
    Cleanly refuses invoice extraction (Phase 4) and low-confidence RAG queries.
    """

    async def next_action(
        self,
        *,
        message: str,
        locale: Literal["en", "ar"],
        today: date,
        observations: list[dict[str, Any]],
        tool_schemas: list[dict[str, Any]],
    ) -> PlannerAction:
        _ = tool_schemas  # Kept for Planner protocol parity

        # Step 2: once a tool observation is back, synthesize exact answer
        if observations:
            last = observations[-1]
            if last["tool_name"] == "get_position":
                return PlannedFinalAnswer(
                    answer=_format_position_answer(last["output"], locale),
                    stop_reason="completed",
                )
            if last["tool_name"] == "list_trades":
                return PlannedFinalAnswer(
                    answer=_format_trades_answer(last["output"], locale),
                    stop_reason="completed",
                )
            if last["tool_name"] == "search_documents":
                rag_answer, stop_reason = _format_rag_answer(last["output"], locale)
                return PlannedFinalAnswer(
                    answer=rag_answer,
                    stop_reason=stop_reason,
                )

        lower = message.lower()

        # Explicit Phase 3 scope boundary: invoice extraction arrives in Phase 4
        if any(k in lower for k in ("invoice", "pdf", "فاتورة", "فواتير")):
            msg = (
                "استخراج الفواتير (PDF/صور) غير مفعّل بعد في المرحلة الثالثة "
                "(يتوفر حالياً get_position و list_trades و search_documents فقط)."
                if locale == "ar"
                else "Invoice extraction (PDF/image) is not enabled in Phase 3 yet. "
                "Currently supported tools: get_position, list_trades, and search_documents."
            )
            return PlannedFinalAnswer(answer=msg, stop_reason="cannot_complete")

        # Route policy/risk/leverage/margin/hours/general rule questions to search_documents
        has_rag_tool = any(s.get("name") == "search_documents" for s in tool_schemas)
        rag_keywords = (
            "policy", "leverage", "margin", "stop-out", "stop out", "drawdown", "loss",
            "concentration", "hours", "schedule", "maintenance", "settlement", "cutoff",
            "overnight", "weekend", "allowed", "limit", "limits", "rule", "rules", "cap",
            "سياسة", "سياسه", "الرافعة", "رافعة", "رافعه", "الهامش", "هامش", "تراجع",
            "خسارة", "خساره", "تركز", "ساعات", "أوقات", "اوقات", "موعد", "صيانة", "صيانه",
            "تسوية", "تسويه", "تبييت", "مسموح", "الحد", "حدود", "قواعد", "مخاطر", "المخاطر",
            "بونص", "مكافأة", "مكافاه", "bonus", "dress", "vacation", "إجازة", "اجازه",
            "العملات المشفرة المجهولة", "anonymous", "dividend", "tax", "ضريبة", "ضريبه",
        )
        if has_rag_tool and any(k in lower for k in rag_keywords):
            return PlannedToolCall(
                tool_name="search_documents",
                arguments={"query": message, "language": "all", "top_k": 3},
                reason="Search bilingual policy documents via hybrid RAG",
            )

        symbol = _extract_symbol(lower)
        date_range = _extract_date_range(lower, today)
        side = _extract_side(lower)

        wants_position = any(
            k in lower for k in ("position", "holding", "exposure", "net", "مركز", "مركزي", "حيازة", "صافي")
        )
        wants_trades = any(
            k in lower
            for k in ("trade", "trades", "list", "show", "history", "order", "صفقة", "صفقات", "تداولات", "سجل")
        )

        # Tool selection: get_position
        if wants_position and symbol is not None:
            start, end = date_range or _month_bounds(today.year, today.month)
            return PlannedToolCall(
                tool_name="get_position",
                arguments={
                    "symbol": symbol,
                    "from_date": start.isoformat(),
                    "to_date": end.isoformat(),
                },
                reason=f"Compute net {symbol} position from {start.isoformat()} to {end.isoformat()}",
            )

        # Tool selection: list_trades
        if wants_trades or side is not None or (symbol is not None and not wants_position):
            args: dict[str, Any] = {"limit": 25}
            if symbol:
                args["symbol"] = symbol
            if side:
                args["side"] = side
            if date_range:
                args["from_date"] = date_range[0].isoformat()
                args["to_date"] = date_range[1].isoformat()
            return PlannedToolCall(
                tool_name="list_trades",
                arguments=args,
                reason="List trades matching extracted filters",
            )

        # Fallback: when RAG is enabled, let retriever verify and refuse cleanly if low confidence
        if has_rag_tool:
            return PlannedToolCall(
                tool_name="search_documents",
                arguments={"query": message, "language": "all", "top_k": 3},
                reason="Attempt policy document lookup and refuse if confidence is below threshold",
            )

        # Cannot determine valid tool request
        msg = (
            "لم أتمكن من تحديد الأداة أو الرمز المطلوب. جرب مثلاً: "
            "\"ما هو مركزي في الذهب هذا الشهر؟\" أو \"اعرض صفقات شراء اليورو\"."
            if locale == "ar"
            else "I could not complete that request with the available Phase 2 tools. "
            "Try asking: \"What is my gold position this month?\" or \"List my BUY trades for EURUSD.\""
        )
        return PlannedFinalAnswer(answer=msg, stop_reason="cannot_complete")


class OpenAICompatiblePlanner:
    """
    Optional external LLM planner using any OpenAI-compatible chat completions endpoint.
    Expects strict JSON response matching PlannedToolCall or PlannedFinalAnswer.
    """

    def __init__(self, base_url: str, api_key: str, model: str, timeout: float = 15.0) -> None:
        self._base_url = base_url.rstrip("/")
        self._api_key = api_key
        self._model = model
        self._timeout = timeout

    async def next_action(
        self,
        *,
        message: str,
        locale: Literal["en", "ar"],
        today: date,
        observations: list[dict[str, Any]],
        tool_schemas: list[dict[str, Any]],
    ) -> PlannerAction:
        system_prompt = (
            "You are the MiniMix AI trading assistant planner. Today is "
            f"{today.isoformat()}. Respond ONLY with JSON matching either "
            '{"kind":"tool_call","tool_name":"...","arguments":{...},"reason":"..."} '
            'or {"kind":"final_answer","answer":"...","stop_reason":"completed|cannot_complete"}. '
            f"Reply in {'Arabic' if locale == 'ar' else 'English'}. "
            "Available tools: "
            f"{tool_schemas}"
        )
        user_payload = {"message": message, "observations": observations}

        async with httpx.AsyncClient(timeout=self._timeout) as client:
            resp = await client.post(
                f"{self._base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self._api_key}"},
                json={
                    "model": self._model,
                    "temperature": 0,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": json.dumps(user_payload, ensure_ascii=False, default=str)},
                    ],
                },
            )
            resp.raise_for_status()
            raw = resp.json()["choices"][0]["message"]["content"]
            parsed = json.loads(raw)
            if parsed.get("kind") == "tool_call":
                return PlannedToolCall.model_validate(parsed)
            return PlannedFinalAnswer.model_validate(parsed)
