from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, Field

from app.agent.orchestrator import AgentOrchestrator, AgentResponse
from app.agent.planner import OpenAICompatiblePlanner, Planner, RuleBasedBilingualPlanner
from app.config import Settings, get_settings
from app.logging_setup import configure_logging
from app.rag.embedder import build_embedder
from app.rag.ingest import load_and_index_directory
from app.rag.retriever import HybridRetriever
from app.tools.registry import ToolRegistry
from app.tools.trading_client import TradingClient, build_trading_client


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(..., min_length=1, max_length=2000)
    locale: Literal["auto", "en", "ar"] = "auto"


def _build_planner(settings: Settings) -> Planner:
    if settings.llm_provider == "openai_compatible":
        if not settings.llm_api_base_url or not settings.llm_api_key or not settings.llm_model:
            raise ValueError(
                "LLM_API_BASE_URL, LLM_API_KEY, and LLM_MODEL are required when LLM_PROVIDER=openai_compatible"
            )
        return OpenAICompatiblePlanner(
            base_url=settings.llm_api_base_url,
            api_key=settings.llm_api_key,
            model=settings.llm_model,
        )
    return RuleBasedBilingualPlanner()


def create_app(
    settings: Settings | None = None,
    trading_client: TradingClient | None = None,
    planner: Planner | None = None,
    retriever: HybridRetriever | None = None,
) -> FastAPI:
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    owns_client = trading_client is None
    client = trading_client or build_trading_client(cfg)
    active_planner = planner or _build_planner(cfg)

    embedder_mode = cfg.embedding_mode
    indexed_chunks = 0
    active_retriever = retriever
    if active_retriever is None:
        embedder = build_embedder(cfg)
        embedder_mode = embedder.mode_name
        chunks = load_and_index_directory(
            embedder=embedder,
            max_chars=cfg.rag_max_chunk_chars,
            is_sample=True,
        )
        indexed_chunks = len(chunks)
        active_retriever = HybridRetriever(
            chunks=chunks,
            embedder=embedder,
            min_confidence=cfg.rag_min_confidence,
        )
    else:
        embedder_mode = getattr(active_retriever._embedder, "mode_name", embedder_mode)  # noqa: SLF001
        indexed_chunks = len(active_retriever._chunks)  # noqa: SLF001

    registry = ToolRegistry(
        trading_client=client,
        retriever=active_retriever,
        max_retries=cfg.tool_max_retries,
        retry_base_delay_seconds=cfg.tool_retry_base_delay_seconds,
    )
    orchestrator = AgentOrchestrator(
        planner=active_planner,
        registry=registry,
        data_source=client.source_name,
        max_steps=cfg.agent_max_steps,
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        if owns_client:
            await client.aclose()

    app = FastAPI(
        title="MiniMix AI Service",
        version="0.3.0",
        description="Phase 3: bounded agent loop + typed trading tools + hybrid EN/AR RAG with citations and refusal.",
        lifespan=lifespan,
    )

    @app.get("/healthz")
    async def healthz() -> dict[str, object]:
        return {
            "status": "ok",
            "service": cfg.service_name,
            "version": "0.3.0",
            "trading_client_mode": cfg.trading_client_mode,
            "data_source": client.source_name,
            "embedding_mode": embedder_mode,
            "rag_min_confidence": cfg.rag_min_confidence,
            "indexed_chunks": indexed_chunks,
            "max_steps": cfg.agent_max_steps,
            "tools": [schema["name"] for schema in registry.list_schemas()],
        }

    @app.post("/api/v1/chat", response_model=AgentResponse)
    async def chat(payload: ChatRequest) -> AgentResponse:
        return await orchestrator.run(message=payload.message, locale=payload.locale)

    return app


app = create_app()
