from __future__ import annotations

import uuid
from datetime import date
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

from app.agent.planner import Planner, detect_locale
from app.tools.registry import ToolExecutionError, ToolRegistry
from app.tools.schemas import ToolCallRecord


class AgentResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trace_id: str
    locale: Literal["en", "ar"]
    data_source: str
    stop_reason: Literal["completed", "cannot_complete", "max_steps_reached", "tool_error"]
    steps_used: int
    max_steps: int
    answer: str
    tool_calls: list[ToolCallRecord]
    error: str | None = None


class AgentOrchestrator:
    """
    Bounded state-machine agent loop.

    Executes at most `max_steps` iterations:
      Plan -> Validate tool call -> Execute with retries & logging -> Observe -> Finalize/Stop.
    """

    def __init__(
        self,
        *,
        planner: Planner,
        registry: ToolRegistry,
        data_source: str,
        max_steps: int = 5,
    ) -> None:
        self._planner = planner
        self._registry = registry
        self._data_source = data_source
        self._max_steps = max_steps

    async def run(
        self,
        *,
        message: str,
        locale: Literal["auto", "en", "ar"] = "auto",
        today: date | None = None,
        trace_id: str | None = None,
    ) -> AgentResponse:
        resolved_trace_id = trace_id or uuid.uuid4().hex[:12]
        resolved_locale = detect_locale(message, locale)
        current_date = today or date.today()
        observations: list[dict[str, Any]] = []
        tool_records: list[ToolCallRecord] = []
        tool_schemas = self._registry.list_schemas()

        for step in range(1, self._max_steps + 1):
            action = await self._planner.next_action(
                message=message,
                locale=resolved_locale,
                today=current_date,
                observations=observations,
                tool_schemas=tool_schemas,
            )

            if action.kind == "final_answer":
                return AgentResponse(
                    trace_id=resolved_trace_id,
                    locale=resolved_locale,
                    data_source=self._data_source,
                    stop_reason=action.stop_reason,
                    steps_used=step,
                    max_steps=self._max_steps,
                    answer=action.answer,
                    tool_calls=tool_records,
                )

            try:
                output, record = await self._registry.execute(
                    trace_id=resolved_trace_id,
                    step=step,
                    tool_name=action.tool_name,
                    raw_args=action.arguments,
                )
            except ToolExecutionError as exc:
                tool_records.append(exc.record)
                explanation = (
                    f"توقف المساعد لأن الأداة {action.tool_name} فشلت بعد {exc.record.retries} إعادة محاولة: {exc}"
                    if resolved_locale == "ar"
                    else f"Stopped because tool '{action.tool_name}' failed after {exc.record.retries} retr(ies): {exc}"
                )
                return AgentResponse(
                    trace_id=resolved_trace_id,
                    locale=resolved_locale,
                    data_source=self._data_source,
                    stop_reason="tool_error",
                    steps_used=step,
                    max_steps=self._max_steps,
                    answer=explanation,
                    tool_calls=tool_records,
                    error=str(exc),
                )

            tool_records.append(record)
            observations.append(
                {
                    "step": step,
                    "tool_name": action.tool_name,
                    "input": record.input,
                    "output": output,
                }
            )

        stop_msg = (
            f"توقف المساعد بعد الوصول للحد الأقصى للخطوات ({self._max_steps}) دون الوصول لإجابة نهائية."
            if resolved_locale == "ar"
            else f"Stopped after reaching the maximum step limit ({self._max_steps}) without completing the task."
        )
        return AgentResponse(
            trace_id=resolved_trace_id,
            locale=resolved_locale,
            data_source=self._data_source,
            stop_reason="max_steps_reached",
            steps_used=self._max_steps,
            max_steps=self._max_steps,
            answer=stop_msg,
            tool_calls=tool_records,
        )
