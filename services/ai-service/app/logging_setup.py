from __future__ import annotations

import json
import logging
import sys
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any


def _json_default(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return str(value)


class JsonFormatter(logging.Formatter):
    """Minimal structured JSON formatter for stdout logs."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        event_data = getattr(record, "event_data", None)
        if isinstance(event_data, dict):
            payload.update(event_data)
        return json.dumps(payload, ensure_ascii=False, default=_json_default)


def configure_logging(level: str = "INFO") -> None:
    root = logging.getLogger()
    root.setLevel(level.upper())
    root.handlers.clear()
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    root.addHandler(handler)


def log_tool_call(logger: logging.Logger, record_data: dict[str, Any]) -> None:
    """Emit one structured log line per tool execution."""
    logger.info("tool_call", extra={"event_data": {"event": "tool_call", **record_data}})


def log_rag_retrieval(logger: logging.Logger, record_data: dict[str, Any]) -> None:
    """Emit one structured log line per hybrid RAG retrieval."""
    logger.info("rag_retrieval", extra={"event_data": {"event": "rag_retrieval", **record_data}})
