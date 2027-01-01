from __future__ import annotations

from datetime import date
from decimal import Decimal
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class TradeSide(str, Enum):
    BUY = "BUY"
    SELL = "SELL"


class Instrument(BaseModel):
    model_config = ConfigDict(extra="forbid")

    symbol: str
    name_en: str
    name_ar: str
    asset_class: str
    unit: str
    quote_currency: str = "USD"


class Trade(BaseModel):
    """Mirrors the existing Spring Boot Trade entity (no user_id yet)."""

    model_config = ConfigDict(extra="forbid")

    id: str
    symbol: str
    side: TradeSide
    quantity: Decimal
    price: Decimal
    date: date


class GetPositionInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    symbol: str = Field(..., min_length=2, max_length=12, pattern=r"^[A-Z0-9._-]+$")
    from_date: date
    to_date: date

    @model_validator(mode="after")
    def validate_date_window(self) -> GetPositionInput:
        if self.to_date < self.from_date:
            raise ValueError("to_date must be greater than or equal to from_date")
        if (self.to_date - self.from_date).days > 365:
            raise ValueError("date window cannot exceed 365 days")
        return self


class PositionSummary(BaseModel):
    """Aggregated position computed with Decimal precision."""

    model_config = ConfigDict(extra="forbid")

    symbol: str
    instrument_name_en: str
    instrument_name_ar: str
    unit: str
    quote_currency: str
    from_date: date
    to_date: date
    net_quantity: Decimal
    buy_quantity: Decimal
    sell_quantity: Decimal
    avg_buy_price: Decimal | None = None
    trade_count: int
    data_source: Literal["MOCK", "SPRING_BOOT_HTTP"]


class ListTradesInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    symbol: str | None = Field(default=None, min_length=2, max_length=12, pattern=r"^[A-Z0-9._-]+$")
    side: TradeSide | None = None
    from_date: date | None = None
    to_date: date | None = None
    limit: int = Field(default=25, ge=1, le=100)

    @model_validator(mode="after")
    def validate_dates(self) -> ListTradesInput:
        if self.from_date and self.to_date and self.to_date < self.from_date:
            raise ValueError("to_date must be greater than or equal to from_date")
        return self


class ListTradesOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trades: list[Trade]
    total_count: int
    truncated: bool
    data_source: Literal["MOCK", "SPRING_BOOT_HTTP"]


class ToolCallRecord(BaseModel):
    """Structured audit record attached to every tool invocation."""

    model_config = ConfigDict(extra="forbid")

    trace_id: str
    step: int
    tool_name: str
    input: dict[str, Any]
    output: dict[str, Any] | None = None
    latency_ms: float
    retries: int
    status: Literal["ok", "error"]
    error: str | None = None


class SearchDocumentsInput(BaseModel):
    """Input schema for hybrid policy RAG search."""

    model_config = ConfigDict(extra="forbid")

    query: str = Field(..., min_length=2, max_length=500)
    language: Literal["all", "en", "ar"] = "all"
    top_k: int = Field(default=3, ge=1, le=8)


class DocumentChunkResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    chunk_id: str
    doc_id: str
    doc_title: str
    section: str
    language: Literal["en", "ar"]
    is_sample: bool = True
    text: str
    vector_score: float
    keyword_score: float
    rrf_score: float
    rerank_score: float


class SearchDocumentsOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str
    normalized_query: str
    embedder_mode: str
    confident: bool
    best_score: float
    min_confidence: float
    refusal_reason: Literal["low_retrieval_confidence", "no_matching_documents"] | None = None
    chunks: list[DocumentChunkResult]
    latency_ms: float
