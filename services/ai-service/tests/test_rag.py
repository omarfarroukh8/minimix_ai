from __future__ import annotations

import json
import logging

import pytest

from app.agent.orchestrator import AgentOrchestrator
from app.agent.planner import RuleBasedBilingualPlanner
from app.config import Settings
from app.rag.embedder import MockMultilingualEmbedder, OpenAICompatibleEmbedder, build_embedder
from app.rag.ingest import chunk_markdown_document, load_and_index_directory
from app.rag.normalize import normalize_arabic
from app.rag.retriever import HybridRetriever
from app.tools.registry import ToolRegistry
from app.tools.schemas import SearchDocumentsInput
from app.tools.trading_client import MockTradingClient


def _build_retriever(min_confidence: float = 0.55) -> HybridRetriever:
    embedder = MockMultilingualEmbedder()
    chunks = load_and_index_directory(embedder=embedder, is_sample=True)
    return HybridRetriever(chunks=chunks, embedder=embedder, min_confidence=min_confidence)


def test_arabic_normalization_handles_diacritics_tatweel_alef_ya() -> None:
    raw = "السِّيَاسَــــةُ المَالِيَّةُ عَلَى الأَدَوَاتِ"
    normalized = normalize_arabic(raw)
    assert "ـ" not in normalized
    assert "إ" not in normalized and "أ" not in normalized and "آ" not in normalized
    assert "ى" not in normalized
    assert "ة" not in normalized
    assert "السياسه الماليه علي الادوات" == normalized


def test_structure_aware_chunking_keeps_sections_intact() -> None:
    md = (
        "# Sample Risk Policy\n\n"
        "## Margin Call\nMargin call triggers at 120%.\n\n"
        "## Concentration Limit\nSingle instrument capped at 40%.\n"
    )
    chunks = chunk_markdown_document(doc_id="sample_risk", markdown=md, max_chars=700, is_sample=True)
    assert len(chunks) == 2
    assert chunks[0]["doc_title"] == "Sample Risk Policy"
    assert chunks[0]["section"] == "Margin Call"
    assert chunks[0]["language"] == "en"
    assert chunks[0]["chunk_id"] == "sample_risk#s1-p1"
    assert chunks[1]["section"] == "Concentration Limit"
    assert chunks[1]["is_sample"] is True


@pytest.mark.asyncio
async def test_arabic_question_finds_english_document() -> None:
    retriever = _build_retriever(min_confidence=0.50)
    result = await retriever.search(
        SearchDocumentsInput(
            query="ما هي حدود الرافعة المالية للذهب والعملات؟",
            language="en",
            top_k=3,
        ),
        trace_id="test-ar-to-en",
    )
    assert result.confident is True
    assert result.chunks
    assert result.chunks[0].language == "en"
    assert "Leverage Limits" in result.chunks[0].doc_title
    assert result.chunks[0].rerank_score >= 0.50


@pytest.mark.asyncio
async def test_english_question_finds_arabic_document() -> None:
    retriever = _build_retriever(min_confidence=0.50)
    result = await retriever.search(
        SearchDocumentsInput(
            query="What are the margin call and stop-out rules in our risk policy?",
            language="ar",
            top_k=3,
        ),
        trace_id="test-en-to-ar",
    )
    assert result.confident is True
    assert result.chunks
    assert result.chunks[0].language == "ar"
    assert "سياسة المخاطر" in result.chunks[0].doc_title
    assert result.chunks[0].rerank_score >= 0.50


@pytest.mark.asyncio
async def test_low_confidence_refusal_returns_i_dont_know_and_logs(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO, logger="minimix.rag")
    retriever = _build_retriever(min_confidence=0.55)
    orchestrator = AgentOrchestrator(
        planner=RuleBasedBilingualPlanner(),
        registry=ToolRegistry(MockTradingClient(), retriever=retriever),
        data_source="MOCK",
        max_steps=5,
    )

    result = await orchestrator.run(
        message="What is our policy on employee vacation days and office dress code?",
    )
    assert result.stop_reason == "cannot_complete"
    assert "I don't know" in result.answer
    assert "best score:" in result.answer
    assert result.tool_calls[0].tool_name == "search_documents"
    assert result.tool_calls[0].output is not None
    assert result.tool_calls[0].output["confident"] is False

    rag_logs = [
        rec.event_data
        for rec in caplog.records
        if getattr(rec, "event_data", None) and rec.event_data.get("event") == "rag_retrieval"
    ]
    assert len(rag_logs) == 1
    assert rag_logs[0]["refused"] is True
    assert "best_score" in rag_logs[0] and "latency_ms" in rag_logs[0]
    assert "top_chunks" in rag_logs[0]
    json.dumps(rag_logs[0], default=str)


@pytest.mark.asyncio
async def test_agent_rag_answer_includes_doc_title_and_section_citations() -> None:
    retriever = _build_retriever(min_confidence=0.55)
    orchestrator = AgentOrchestrator(
        planner=RuleBasedBilingualPlanner(),
        registry=ToolRegistry(MockTradingClient(), retriever=retriever),
        data_source="MOCK",
        max_steps=5,
    )

    result = await orchestrator.run(message="What does our risk policy say about leverage?")
    assert result.stop_reason == "completed"
    assert result.tool_calls[0].tool_name == "search_documents"
    assert "—" in result.answer
    assert "[" in result.answer and "]" in result.answer


def test_build_embedder_swaps_with_single_flag() -> None:
    assert isinstance(build_embedder(Settings(embedding_mode="mock")), MockMultilingualEmbedder)
    real_embedder = build_embedder(
        Settings(
            embedding_mode="openai_compatible",
            embedding_api_base_url="https://api.example.com/v1",
            embedding_api_key="test-key",
            embedding_model="text-embedding-3-small",
        )
    )
    assert isinstance(real_embedder, OpenAICompatibleEmbedder)
