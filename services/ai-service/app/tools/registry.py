from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Awaitable, Callable

from pydantic import BaseModel, ValidationError

from app.logging_setup import log_tool_call
from app.tools.schemas import (
    GetPositionInput,
    ListTradesInput,
    SearchDocumentsInput,
    ToolCallRecord,
)
from app.tools.trading_client import TradingClient, TradingClientError

logger = logging.getLogger("minimix.tools")

ToolHandler = Callable[[Any], Awaitable[BaseModel]]


class ToolExecutionError(Exception):
    def __init__(self, message: str, record: ToolCallRecord) -> None:
        super().__init__(message)
        self.record = record


class ToolSpec:
    def __init__(self, name: str, description: str, input_model: type[BaseModel], handler: ToolHandler) -> None:
        self.name = name
        self.description = description
        self.input_model = input_model
        self.handler = handler


class ToolRegistry:
    """Typed registry that validates inputs, retries transient errors, and logs every call."""

    def __init__(
        self,
        trading_client: TradingClient,
        retriever: Any | None = None,
        max_retries: int = 2,
        retry_base_delay_seconds: float = 0.05,
    ) -> None:
        self._max_retries = max_retries
        self._retry_base_delay = retry_base_delay_seconds
        self._retriever = retriever
        self._tools: dict[str, ToolSpec] = {
            "get_position": ToolSpec(
                name="get_position",
                description="Aggregate BUY/SELL trades into net position and weighted average buy price for a symbol and date range.",
                input_model=GetPositionInput,
                handler=trading_client.get_position,
            ),
            "list_trades": ToolSpec(
                name="list_trades",
                description="List individual BUY/SELL trades filtered by optional symbol, side, and date range (limit <= 100).",
                input_model=ListTradesInput,
                handler=trading_client.list_trades,
            ),
        }
        if retriever is not None:
            self._tools["search_documents"] = ToolSpec(
                name="search_documents",
                description="Hybrid vector + keyword search over Arabic and English policy documents with citations and confidence refusal.",
                input_model=SearchDocumentsInput,
                handler=retriever.search,
            )

    def list_schemas(self) -> list[dict[str, Any]]:
        return [
            {
                "name": spec.name,
                "description": spec.description,
                "input_schema": spec.input_model.model_json_schema(),
            }
            for spec in self._tools.values()
        ]

    async def execute(
        self,
        *,
        trace_id: str,
        step: int,
        tool_name: str,
        raw_args: dict[str, Any],
    ) -> tuple[dict[str, Any], ToolCallRecord]:
        started = time.perf_counter()
        spec = self._tools.get(tool_name)
        if spec is None:
            record = self._finish_record(
                trace_id=trace_id,
                step=step,
                tool_name=tool_name,
                sanitized_input=raw_args,
                output=None,
                started=started,
                retries=0,
                status="error",
                error=f"Unknown tool: {tool_name}",
            )
            raise ToolExecutionError(record.error or "Unknown tool", record)

        try:
            validated_args = spec.input_model.model_validate(raw_args)
        except ValidationError as exc:
            record = self._finish_record(
                trace_id=trace_id,
                step=step,
                tool_name=tool_name,
                sanitized_input=raw_args,
                output=None,
                started=started,
                retries=0,
                status="error",
                error=f"Invalid tool arguments: {exc.errors()}",
            )
            raise ToolExecutionError(record.error or "Invalid tool arguments", record) from exc

        serialized_input = validated_args.model_dump(mode="json")
        last_error: str | None = None

        for attempt in range(self._max_retries + 1):
            try:
                if tool_name == "search_documents" and self._retriever is not None:
                    result = await self._retriever.search(validated_args, trace_id=trace_id)
                else:
                    result = await spec.handler(validated_args)
                output_dict = result.model_dump(mode="json")
                record = self._finish_record(
                    trace_id=trace_id,
                    step=step,
                    tool_name=tool_name,
                    sanitized_input=serialized_input,
                    output=output_dict,
                    started=started,
                    retries=attempt,
                    status="ok",
                    error=None,
                )
                return output_dict, record
            except TradingClientError as exc:
                last_error = str(exc)
                if attempt < self._max_retries:
                    await asyncio.sleep(self._retry_base_delay * (2**attempt))

        record = self._finish_record(
            trace_id=trace_id,
            step=step,
            tool_name=tool_name,
            sanitized_input=serialized_input,
            output=None,
            started=started,
            retries=self._max_retries,
            status="error",
            error=last_error or "Tool call failed",
        )
        raise ToolExecutionError(record.error or "Tool call failed", record)

    def _finish_record(
        self,
        *,
        trace_id: str,
        step: int,
        tool_name: str,
        sanitized_input: dict[str, Any],
        output: dict[str, Any] | None,
        started: float,
        retries: int,
        status: str,
        error: str | None,
    ) -> ToolCallRecord:
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        record = ToolCallRecord(
            trace_id=trace_id,
            step=step,
            tool_name=tool_name,
            input=sanitized_input,
            output=output,
            latency_ms=latency_ms,
            retries=retries,
            status=status,  # type: ignore[arg-type]
            error=error,
        )
        log_tool_call(logger, record.model_dump(mode="json"))
        return record
