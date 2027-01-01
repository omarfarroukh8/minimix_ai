from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings validated at startup via environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "minimix-ai-service"
    log_level: str = "INFO"

    # Single flag to swap mock client for real Spring Boot REST client
    trading_client_mode: Literal["mock", "http"] = "mock"
    trading_api_base_url: str = "http://localhost:8080"
    trading_api_timeout_seconds: float = Field(default=3.0, gt=0.1, le=30.0)

    # Bounded agent loop controls
    agent_max_steps: int = Field(default=5, ge=1, le=10)
    tool_max_retries: int = Field(default=2, ge=0, le=5)
    tool_retry_base_delay_seconds: float = Field(default=0.05, ge=0.0, le=2.0)

    # Optional external LLM planner (stub runs deterministically without API keys)
    llm_provider: Literal["stub", "openai_compatible"] = "stub"
    llm_api_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""

    # Phase 3 Hybrid RAG controls (single flag swaps mock local embedder for real API)
    embedding_mode: Literal["mock", "openai_compatible"] = "mock"
    embedding_api_base_url: str = ""
    embedding_api_key: str = ""
    embedding_model: str = ""
    rag_min_confidence: float = Field(default=0.55, ge=0.0, le=1.0)
    rag_top_k: int = Field(default=3, ge=1, le=8)
    rag_max_chunk_chars: int = Field(default=700, ge=200, le=2000)


@lru_cache
def get_settings() -> Settings:
    return Settings()
