"""
exchange_client.py — Paper + Live Trading Engine
Supports Binance (primary) with ccxt for multi-exchange fallback.
Paper trading mode is the safe default.
"""
import time
import uuid
import asyncio
from typing import Optional, Dict, Any, List
from datetime import datetime

# -------------------------------------------------------------------
# Paper Trading Engine
# -------------------------------------------------------------------

class PaperTradingEngine:
    """
    Simulates an exchange account without touching real funds.
    Balances start at $10,000 USDT + 0.1 BTC.
    """
    def __init__(self):
        self.balances: Dict[str, float] = {
            "USDT": 10000.0,
            "BTC": 0.1,
            "ETH": 1.0,
            "BNB": 5.0,
        }
        self.orders: List[Dict[str, Any]] = []
        self.positions: List[Dict[str, Any]] = []
        self._last_price: Dict[str, float] = {}

    def set_price(self, symbol: str, price: float):
        self._last_price[symbol] = price

    def get_balance(self) -> Dict[str, Any]:
        total_usdt = self.balances.get("USDT", 0)
        for asset, amount in self.balances.items():
            if asset != "USDT":
                sym = f"{asset}USDT"
                price = self._last_price.get(sym, 0)
                total_usdt += amount * price
        return {
            "free": dict(self.balances),
            "total_usdt_value": round(total_usdt, 2),
            "mode": "paper"
        }

    def place_order(
        self,
        symbol: str,
        side: str,  # "buy" | "sell"
        order_type: str,  # "market" | "limit"
        quantity: float,
        price: Optional[float] = None,
    ) -> Dict[str, Any]:
        base = symbol.replace("USDT", "").replace("BTC", "BTC").split("USDT")[0]
        quote = "USDT"
        market_price = self._last_price.get(symbol, price or 50000.0)
        fill_price = price if (order_type == "limit" and price) else market_price
        cost = quantity * fill_price

        order = {
            "id": str(uuid.uuid4())[:8].upper(),
            "symbol": symbol,
            "side": side,
            "type": order_type,
            "quantity": quantity,
            "price": fill_price,
            "cost": round(cost, 2),
            "status": "filled",
            "timestamp": datetime.utcnow().isoformat(),
            "mode": "paper"
        }

        # Update balances
        if side == "buy":
            if self.balances.get(quote, 0) < cost:
                order["status"] = "rejected"
                order["reason"] = "Insufficient USDT balance"
            else:
                self.balances[quote] = round(self.balances.get(quote, 0) - cost, 4)
                self.balances[base] = round(self.balances.get(base, 0) + quantity, 8)
        else:  # sell
            if self.balances.get(base, 0) < quantity:
                order["status"] = "rejected"
                order["reason"] = f"Insufficient {base} balance"
            else:
                self.balances[base] = round(self.balances.get(base, 0) - quantity, 8)
                self.balances[quote] = round(self.balances.get(quote, 0) + cost, 4)

        self.orders.append(order)
        return order

    def get_orders(self, limit: int = 20) -> List[Dict[str, Any]]:
        return list(reversed(self.orders[-limit:]))

    def get_pnl(self, symbol: str = "BTCUSDT") -> Dict[str, Any]:
        filled = [o for o in self.orders if o["status"] == "filled" and o["symbol"] == symbol]
        buy_cost = sum(o["cost"] for o in filled if o["side"] == "buy")
        sell_revenue = sum(o["cost"] for o in filled if o["side"] == "sell")
        realized_pnl = round(sell_revenue - buy_cost, 2) if filled else 0.0
        base = symbol.replace("USDT", "")
        current_price = self._last_price.get(symbol, 0)
        current_holding = self.balances.get(base, 0)
        unrealized = round(current_holding * current_price, 2)
        return {
            "symbol": symbol,
            "realized_pnl": realized_pnl,
            "unrealized_value": unrealized,
            "total_trades": len(filled),
            "holding": current_holding
        }


# -------------------------------------------------------------------
# Live Exchange Client (Binance via ccxt)
# -------------------------------------------------------------------

class LiveExchangeClient:
    """
    Wraps ccxt for real order execution.
    Requires valid API key + secret.
    """
    def __init__(self, api_key: str, api_secret: str, exchange_id: str = "binance"):
        try:
            import ccxt
            exchange_class = getattr(ccxt, exchange_id)
            self.exchange = exchange_class({
                "apiKey": api_key,
                "secret": api_secret,
                "enableRateLimit": True,
                "options": {"defaultType": "spot"},
            })
            self.valid = True
        except Exception as e:
            self.valid = False
            self.error = str(e)

    def get_balance(self) -> Dict[str, Any]:
        if not self.valid:
            return {"error": self.error}
        try:
            balance = self.exchange.fetch_balance()
            free = {k: v for k, v in balance["free"].items() if v and v > 0}
            return {"free": free, "mode": "live"}
        except Exception as e:
            return {"error": str(e)}

    def place_order(
        self,
        symbol: str,
        side: str,
        order_type: str,
        quantity: float,
        price: Optional[float] = None,
    ) -> Dict[str, Any]:
        if not self.valid:
            return {"error": self.error, "status": "rejected"}
        try:
            ccxt_symbol = symbol[:3] + "/" + symbol[3:]  # BTCUSDT → BTC/USDT
            if order_type == "market":
                order = self.exchange.create_market_order(ccxt_symbol, side, quantity)
            else:
                order = self.exchange.create_limit_order(ccxt_symbol, side, quantity, price)
            return {
                "id": order.get("id", ""),
                "symbol": symbol,
                "side": side,
                "type": order_type,
                "quantity": quantity,
                "price": order.get("price") or price,
                "status": order.get("status", "open"),
                "timestamp": datetime.utcnow().isoformat(),
                "mode": "live"
            }
        except Exception as e:
            return {"error": str(e), "status": "rejected"}


# -------------------------------------------------------------------
# Singleton instances
# -------------------------------------------------------------------

paper_engine = PaperTradingEngine()
_live_client: Optional[LiveExchangeClient] = None

def get_paper_engine() -> PaperTradingEngine:
    return paper_engine

def init_live_client(api_key: str, api_secret: str, exchange: str = "binance") -> LiveExchangeClient:
    global _live_client
    _live_client = LiveExchangeClient(api_key, api_secret, exchange)
    return _live_client

def get_live_client() -> Optional[LiveExchangeClient]:
    return _live_client
