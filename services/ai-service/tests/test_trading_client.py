from __future__ import annotations

from datetime import date
from decimal import Decimal

import pytest

from app.config import Settings
from app.tools.schemas import GetPositionInput, ListTradesInput, TradeSide
from app.tools.trading_client import (
    MockTradingClient,
    SpringBootTradingClient,
    TradingClientError,
    build_trading_client,
)


@pytest.mark.asyncio
async def test_mock_get_position_computes_exact_decimal_math() -> None:
    client = MockTradingClient()
    pos = await client.get_position(
        GetPositionInput(
            symbol="XAU",
            from_date=date(2027, 1, 1),
            to_date=date(2027, 1, 31),
        )
    )

    # Jan 2027 MOCK XAU trades: BUY 10 @ 2620.50, BUY 5.50 @ 2648.00, SELL 3.00 @ 2665.25
    assert pos.data_source == "MOCK"
    assert pos.buy_quantity == Decimal("15.50")
    assert pos.sell_quantity == Decimal("3.00")
    assert pos.net_quantity == Decimal("12.50")
    # (10*2620.50 + 5.5*2648.00) / 15.5 = 40769.00 / 15.5 = 2630.26
    assert pos.avg_buy_price == Decimal("2630.26")
    assert pos.trade_count == 3


@pytest.mark.asyncio
async def test_mock_get_position_unknown_symbol_raises() -> None:
    client = MockTradingClient()
    with pytest.raises(TradingClientError, match="Unknown instrument symbol"):
        await client.get_position(
            GetPositionInput(
                symbol="ZZZZ",
                from_date=date(2027, 1, 1),
                to_date=date(2027, 1, 31),
            )
        )


@pytest.mark.asyncio
async def test_mock_list_trades_filters_and_truncates() -> None:
    client = MockTradingClient()
    eur_buys = await client.list_trades(
        ListTradesInput(symbol="EURUSD", side=TradeSide.BUY, limit=10)
    )
    assert eur_buys.data_source == "MOCK"
    assert eur_buys.total_count == 1
    assert eur_buys.truncated is False
    assert eur_buys.trades[0].id == "MOCK-T005"

    limited = await client.list_trades(ListTradesInput(limit=2))
    assert len(limited.trades) == 2
    assert limited.total_count > 2
    assert limited.truncated is True


def test_build_trading_client_swaps_with_single_flag() -> None:
    mock_client = build_trading_client(Settings(trading_client_mode="mock"))
    assert isinstance(mock_client, MockTradingClient)

    http_client = build_trading_client(
        Settings(trading_client_mode="http", trading_api_base_url="http://localhost:8080")
    )
    assert isinstance(http_client, SpringBootTradingClient)
