from __future__ import annotations

import json
import logging
from datetime import date
from typing import Any, Literal

import pytest
from fastapi.testclient import TestClient

from app.agent.orchestrator import AgentOrchestrator
from app.agent.planner import PlannedToolCall, PlannerAction, RuleBasedBilingualPlanner
from app.config import Settings
from app.main import create_app
from app.tools.registry import ToolRegistry
from app.tools.trading_client import MockTradingClient


class LoopingPlanner:
    """Test double that always emits a tool call to verify the max_steps ceiling."""

    async def next_action(
        self,
        *,
        message: str,
        locale: Literal["en", "ar"],
        today: date,
        observations: list[dict[str, Any]],
        tool_schemas: list[dict[str, Any]],
    ) -> PlannerAction:
        _ = (message, locale, today, observations, tool_schemas)
        return PlannedToolCall(
            tool_name="list_trades",
            arguments={"limit": 1},
            reason="loop forever",
        )


@pytest.mark.asyncio
async def test_english_gold_position_selects_get_position() -> None:
    orchestrator = AgentOrchestrator(
        planner=RuleBasedBilingualPlanner(),
        registry=ToolRegistry(MockTradingClient()),
        data_source="MOCK",
        max_steps=5,
    )
    result = await orchestrator.run(
        message="What is my gold position this month?",
        today=date(2027, 1, 20),
    )

    assert result.locale == "en"
    assert result.stop_reason == "completed"
    assert result.steps_used == 2
    assert len(result.tool_calls) == 1
    assert result.tool_calls[0].tool_name == "get_position"
    assert result.tool_calls[0].input["symbol"] == "XAU"
    assert "12.50" in result.answer
    assert "MOCK" in result.answer


@pytest.mark.asyncio
async def test_arabic_gold_position_selects_get_position() -> None:
    orchestrator = AgentOrchestrator(
        planner=RuleBasedBilingualPlanner(),
        registry=ToolRegistry(MockTradingClient()),
        data_source="MOCK",
        max_steps=5,
    )
    result = await orchestrator.run(
        message="ما هو مركزي في الذهب هذا الشهر؟",
        today=date(2027, 1, 20),
    )

    assert result.locale == "ar"
    assert result.stop_reason == "completed"
    assert result.tool_calls[0].tool_name == "get_position"
    assert result.tool_calls[0].input["symbol"] == "XAU"
    assert "12.50" in result.answer


@pytest.mark.asyncio
async def test_list_trades_tool_selection_en_and_ar() -> None:
    orchestrator = AgentOrchestrator(
        planner=RuleBasedBilingualPlanner(),
        registry=ToolRegistry(MockTradingClient()),
        data_source="MOCK",
        max_steps=5,
    )

    en_res = await orchestrator.run(
        message="Show my EURUSD BUY trades",
        today=date(2027, 1, 20),
    )
    assert en_res.tool_calls[0].tool_name == "list_trades"
    assert en_res.tool_calls[0].input["symbol"] == "EURUSD"
    assert en_res.tool_calls[0].input["side"] == "BUY"

    ar_res = await orchestrator.run(
        message="اعرض صفقات بيع بيتكوين",
        today=date(2027, 1, 20),
    )
    assert ar_res.locale == "ar"
    assert ar_res.tool_calls[0].tool_name == "list_trades"
    assert ar_res.tool_calls[0].input["symbol"] == "BTC"
    assert ar_res.tool_calls[0].input["side"] == "SELL"


@pytest.mark.asyncio
async def test_tool_retries_and_structured_logging(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.INFO, logger="minimix.tools")
    flaky_client = MockTradingClient(fail_times=2)
    registry = ToolRegistry(flaky_client, max_retries=2, retry_base_delay_seconds=0.0)
    orchestrator = AgentOrchestrator(
        planner=RuleBasedBilingualPlanner(),
        registry=registry,
        data_source="MOCK",
        max_steps=5,
    )

    result = await orchestrator.run(
        message="What is my gold position this month?",
        today=date(2027, 1, 20),
    )

    assert result.stop_reason == "completed"
    assert result.tool_calls[0].retries == 2
    assert result.tool_calls[0].status == "ok"
    assert result.tool_calls[0].latency_ms >= 0

    tool_logs = [rec for rec in caplog.records if getattr(rec, "event_data", None)]
    assert len(tool_logs) == 1
    payload = tool_logs[0].event_data
    assert payload["event"] == "tool_call"
    assert payload["tool_name"] == "get_position"
    assert payload["retries"] == 2
    assert "input" in payload and "output" in payload and "latency_ms" in payload
    # Ensure event payload is JSON-serializable
    json.dumps(payload, default=str)


@pytest.mark.asyncio
async def test_max_steps_stops_cleanly() -> None:
    orchestrator = AgentOrchestrator(
        planner=LoopingPlanner(),
        registry=ToolRegistry(MockTradingClient()),
        data_source="MOCK",
        max_steps=5,
    )
    result = await orchestrator.run(message="keep looping", today=date(2027, 1, 20))
    assert result.stop_reason == "max_steps_reached"
    assert result.steps_used == 5
    assert len(result.tool_calls) == 5


@pytest.mark.asyncio
async def test_invoice_extraction_still_out_of_scope_in_phase3() -> None:
    orchestrator = AgentOrchestrator(
        planner=RuleBasedBilingualPlanner(),
        registry=ToolRegistry(MockTradingClient()),
        data_source="MOCK",
        max_steps=5,
    )
    result = await orchestrator.run(
        message="Upload this invoice PDF and extract amount, date, counterparty",
        today=date(2027, 1, 20),
    )
    assert result.stop_reason == "cannot_complete"
    assert result.tool_calls == []


def test_chat_endpoint_end_to_end() -> None:
    app = create_app(
        settings=Settings(trading_client_mode="mock", embedding_mode="mock", agent_max_steps=5),
    )
    client = TestClient(app)

    health = client.get("/healthz")
    assert health.status_code == 200
    body_h = health.json()
    assert body_h["data_source"] == "MOCK"
    assert body_h["embedding_mode"] == "MOCK_LOCAL"
    assert body_h["indexed_chunks"] >= 12
    assert "search_documents" in body_h["tools"]

    resp = client.post(
        "/api/v1/chat",
        json={"message": "What is my gold position this month?", "locale": "en"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["stop_reason"] == "completed"
    assert body["tool_calls"][0]["tool_name"] == "get_position"
    assert body["data_source"] == "MOCK"

    rag_resp = client.post(
        "/api/v1/chat",
        json={"message": "What does our leverage policy say for gold?", "locale": "en"},
    )
    assert rag_resp.status_code == 200
    rag_body = rag_resp.json()
    assert rag_body["stop_reason"] == "completed"
    assert rag_body["tool_calls"][0]["tool_name"] == "search_documents"
    assert "—" in rag_body["answer"]
