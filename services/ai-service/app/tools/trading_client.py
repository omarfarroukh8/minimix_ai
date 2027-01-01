from __future__ import annotations

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Protocol

import httpx

from app.config import Settings
from app.tools.schemas import (
    GetPositionInput,
    Instrument,
    ListTradesInput,
    ListTradesOutput,
    PositionSummary,
    Trade,
    TradeSide,
)


class TradingClientError(Exception):
    """Raised when the trading backend call fails."""


class TradingClient(Protocol):
    source_name: str

    async def get_position(self, params: GetPositionInput) -> PositionSummary: ...

    async def list_trades(self, params: ListTradesInput) -> ListTradesOutput: ...

    async def aclose(self) -> None: ...


# ---------------------------------------------------------------------------
# MOCK DATA (clearly marked — used only when TRADING_CLIENT_MODE=mock)
# ---------------------------------------------------------------------------
MOCK_INSTRUMENTS: dict[str, Instrument] = {
    "XAU": Instrument(
        symbol="XAU",
        name_en="Gold Spot",
        name_ar="الذهب الفوري",
        asset_class="COMMODITY",
        unit="troy_oz",
        quote_currency="USD",
    ),
    "EURUSD": Instrument(
        symbol="EURUSD",
        name_en="Euro / US Dollar",
        name_ar="اليورو / الدولار الأمريكي",
        asset_class="FX",
        unit="units",
        quote_currency="USD",
    ),
    "AAPL": Instrument(
        symbol="AAPL",
        name_en="Apple Inc.",
        name_ar="أبل",
        asset_class="EQUITY",
        unit="shares",
        quote_currency="USD",
    ),
    "BTC": Instrument(
        symbol="BTC",
        name_en="Bitcoin",
        name_ar="بيتكوين",
        asset_class="CRYPTO",
        unit="btc",
        quote_currency="USD",
    ),
}

MOCK_TRADES: list[Trade] = [
    Trade(id="MOCK-T001", symbol="XAU", side=TradeSide.BUY, quantity=Decimal("10.00"), price=Decimal("2620.50"), date=date(2027, 1, 3)),
    Trade(id="MOCK-T002", symbol="XAU", side=TradeSide.BUY, quantity=Decimal("5.50"), price=Decimal("2648.00"), date=date(2027, 1, 11)),
    Trade(id="MOCK-T003", symbol="XAU", side=TradeSide.SELL, quantity=Decimal("3.00"), price=Decimal("2665.25"), date=date(2027, 1, 18)),
    Trade(id="MOCK-T004", symbol="XAU", side=TradeSide.BUY, quantity=Decimal("4.00"), price=Decimal("2580.00"), date=date(2026, 12, 14)),
    Trade(id="MOCK-T005", symbol="EURUSD", side=TradeSide.BUY, quantity=Decimal("50000"), price=Decimal("1.0840"), date=date(2027, 1, 6)),
    Trade(id="MOCK-T006", symbol="EURUSD", side=TradeSide.SELL, quantity=Decimal("20000"), price=Decimal("1.0910"), date=date(2027, 1, 19)),
    Trade(id="MOCK-T007", symbol="AAPL", side=TradeSide.BUY, quantity=Decimal("25"), price=Decimal("238.40"), date=date(2027, 1, 9)),
    Trade(id="MOCK-T008", symbol="BTC", side=TradeSide.BUY, quantity=Decimal("0.40"), price=Decimal("91250.00"), date=date(2026, 12, 22)),
    Trade(id="MOCK-T009", symbol="BTC", side=TradeSide.SELL, quantity=Decimal("0.15"), price=Decimal("94100.00"), date=date(2027, 1, 15)),
]


class MockTradingClient:
    """
    MOCK TradingClient for Phase 2 vertical slice.

    Returns deterministic sample data computed with Decimal arithmetic.
    Swap to SpringBootTradingClient by setting TRADING_CLIENT_MODE=http.
    """

    source_name = "MOCK"

    def __init__(self, trades: list[Trade] | None = None, fail_times: int = 0) -> None:
        self._trades = list(trades) if trades is not None else list(MOCK_TRADES)
        self._remaining_failures = fail_times

    def _maybe_fail(self) -> None:
        if self._remaining_failures > 0:
            self._remaining_failures -= 1
            raise TradingClientError("MOCK transient upstream timeout")

    async def get_position(self, params: GetPositionInput) -> PositionSummary:
        self._maybe_fail()
        instrument = MOCK_INSTRUMENTS.get(params.symbol)
        if instrument is None:
            raise TradingClientError(f"Unknown instrument symbol: {params.symbol}")

        matching = [
            t
            for t in self._trades
            if t.symbol == params.symbol and params.from_date <= t.date <= params.to_date
        ]

        buy_qty = Decimal("0")
        sell_qty = Decimal("0")
        buy_notional = Decimal("0")

        for trade in matching:
            if trade.side == TradeSide.BUY:
                buy_qty += trade.quantity
                buy_notional += trade.quantity * trade.price
            else:
                sell_qty += trade.quantity

        net_qty = buy_qty - sell_qty
        avg_buy_price = (
            (buy_notional / buy_qty).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if buy_qty > 0
            else None
        )

        return PositionSummary(
            symbol=instrument.symbol,
            instrument_name_en=instrument.name_en,
            instrument_name_ar=instrument.name_ar,
            unit=instrument.unit,
            quote_currency=instrument.quote_currency,
            from_date=params.from_date,
            to_date=params.to_date,
            net_quantity=net_qty,
            buy_quantity=buy_qty,
            sell_quantity=sell_qty,
            avg_buy_price=avg_buy_price,
            trade_count=len(matching),
            data_source="MOCK",
        )

    async def list_trades(self, params: ListTradesInput) -> ListTradesOutput:
        self._maybe_fail()
        filtered = [
            t
            for t in self._trades
            if (params.symbol is None or t.symbol == params.symbol)
            and (params.side is None or t.side == params.side)
            and (params.from_date is None or t.date >= params.from_date)
            and (params.to_date is None or t.date <= params.to_date)
        ]
        filtered.sort(key=lambda t: (t.date, t.id), reverse=True)
        total = len(filtered)
        page = filtered[: params.limit]

        return ListTradesOutput(
            trades=page,
            total_count=total,
            truncated=total > params.limit,
            data_source="MOCK",
        )

    async def aclose(self) -> None:
        return None


class SpringBootTradingClient:
    """
    HTTP client for the real Java 21 Spring Boot REST API.

    Activated by setting TRADING_CLIENT_MODE=http.
    NOTE: Phase 2 has no JWT/user auth yet; attach the RS256 service JWT
    header here once Spring Security is wired in a later phase.
    """

    source_name = "SPRING_BOOT_HTTP"

    def __init__(self, base_url: str, timeout_seconds: float = 3.0) -> None:
        self._client = httpx.AsyncClient(
            base_url=base_url.rstrip("/"),
            timeout=timeout_seconds,
        )

    async def get_position(self, params: GetPositionInput) -> PositionSummary:
        query = {
            "symbol": params.symbol,
            "from": params.from_date.isoformat(),
            "to": params.to_date.isoformat(),
        }
        try:
            response = await self._client.get("/api/v1/positions", params=query)
            response.raise_for_status()
            payload = response.json()
            payload.setdefault("data_source", "SPRING_BOOT_HTTP")
            return PositionSummary.model_validate(payload)
        except (httpx.HTTPError, ValueError) as exc:
            raise TradingClientError(f"Spring Boot get_position failed: {exc}") from exc

    async def list_trades(self, params: ListTradesInput) -> ListTradesOutput:
        query: dict[str, str | int] = {"limit": params.limit}
        if params.symbol:
            query["symbol"] = params.symbol
        if params.side:
            query["side"] = params.side.value
        if params.from_date:
            query["from"] = params.from_date.isoformat()
        if params.to_date:
            query["to"] = params.to_date.isoformat()

        try:
            response = await self._client.get("/api/v1/trades", params=query)
            response.raise_for_status()
            payload = response.json()
            payload.setdefault("data_source", "SPRING_BOOT_HTTP")
            return ListTradesOutput.model_validate(payload)
        except (httpx.HTTPError, ValueError) as exc:
            raise TradingClientError(f"Spring Boot list_trades failed: {exc}") from exc

    async def aclose(self) -> None:
        await self._client.aclose()


def build_trading_client(settings: Settings) -> TradingClient:
    """Single-flag factory: mock vs real Spring Boot REST API."""
    if settings.trading_client_mode == "mock":
        return MockTradingClient()
    return SpringBootTradingClient(
        base_url=settings.trading_api_base_url,
        timeout_seconds=settings.trading_api_timeout_seconds,
    )
