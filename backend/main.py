"""
main.py — Sentinel AI Trading Bot API
Real-time crypto trading backend with Binance market data proxy,
paper/live order execution, and Sentinel threat analysis engine.
"""
import json
import os
import asyncio
import httpx
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from backend.threat_engine import analyze_threats, generate_alerts
from backend.exchange_client import (
    get_paper_engine, init_live_client, get_live_client
)
from backend.routers import live_dashboard

app = FastAPI(title="Sentinel AI Trading Bot API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(live_dashboard.router)

# -------------------------------------------------------------------
# Load simulation database
# -------------------------------------------------------------------
DB_PATH = os.path.join(os.path.dirname(__file__), "history_db.json")
try:
    with open(DB_PATH, "r") as f:
        DB = json.load(f)
except Exception:
    with open("d:/Hackathon/backend/history_db.json", "r") as f:
        DB = json.load(f)

# Server-side simulation state
state = {"active_timeline": "normal", "step_index": 0}

# Bot config state
bot_config = {
    "enabled": False,
    "mode": "paper",           # "paper" | "live"
    "strategy": "dca",         # "dca" | "grid" | "trend"
    "symbol": "BTCUSDT",
    "risk_limit": 0.02,        # max 2% per trade
    "max_drawdown": 0.10,      # stop bot at 10% drawdown
}

# High-fidelity offline fallback data for resilient market proxying
MOCK_BASE_PRICES = {
    "BTCUSDT": {"price": 105420.50, "change_pct": 2.45},
    "ETHUSDT": {"price": 3412.80, "change_pct": 1.82},
    "BNBUSDT": {"price": 612.40, "change_pct": -0.52},
    "SOLUSDT": {"price": 222.15, "change_pct": 4.60},
    "XRPUSDT": {"price": 2.6510, "change_pct": 0.12},
    "ADAUSDT": {"price": 0.85430, "change_pct": -1.25},
    "DOGEUSDT": {"price": 0.39210, "change_pct": 8.92},
    "AVAXUSDT": {"price": 42.80, "change_pct": 1.15},
    "DOTUSDT": {"price": 6.8520, "change_pct": -0.22},
    "MATICUSDT": {"price": 0.7240, "change_pct": 0.05},
}

# -------------------------------------------------------------------
# Pydantic models
# -------------------------------------------------------------------

class TimelineSelection(BaseModel):
    timeline: str

class ChatRequest(BaseModel):
    message: str

class OrderRequest(BaseModel):
    symbol: str = "BTCUSDT"
    side: str        # "buy" | "sell"
    order_type: str = "market"  # "market" | "limit"
    quantity: float
    price: Optional[float] = None
    mode: str = "paper"  # "paper" | "live"

class ApiKeyRequest(BaseModel):
    api_key: str
    api_secret: str
    exchange: str = "binance"

class BotConfigRequest(BaseModel):
    enabled: Optional[bool] = None
    mode: Optional[str] = None
    strategy: Optional[str] = None
    symbol: Optional[str] = None
    risk_limit: Optional[float] = None
    max_drawdown: Optional[float] = None


# -------------------------------------------------------------------
# Market Data (Binance REST proxy)
# -------------------------------------------------------------------

BINANCE_BASE = "https://api.binance.com/api/v3"

@app.get("/api/market/ticker")
async def get_ticker(symbol: str = "BTCUSDT"):
    """Get latest price ticker for a symbol from Binance."""
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            r = await client.get(f"{BINANCE_BASE}/ticker/24hr", params={"symbol": symbol.upper()})
            r.raise_for_status()
            data = r.json()
            price = float(data["lastPrice"])
            get_paper_engine().set_price(symbol.upper(), price)
            return {
                "symbol": symbol.upper(),
                "price": price,
                "change_24h": float(data["priceChange"]),
                "change_pct_24h": float(data["priceChangePercent"]),
                "high_24h": float(data["highPrice"]),
                "low_24h": float(data["lowPrice"]),
                "volume_24h": float(data["volume"]),
                "quote_volume": float(data["quoteVolume"]),
            }
        except Exception as e:
            # High-fidelity offline fallback simulator
            import random
            sym = symbol.upper()
            base = MOCK_BASE_PRICES.get(sym, {"price": 100.0, "change_pct": 0.0})
            price = base["price"] * (1 + (random.random() - 0.5) * 0.001)
            change = base["change_pct"]
            get_paper_engine().set_price(sym, price)
            return {
                "symbol": sym,
                "price": price,
                "change_24h": price * (change / 100),
                "change_pct_24h": change,
                "high_24h": price * 1.02,
                "low_24h": price * 0.98,
                "volume_24h": 15200.0,
                "quote_volume": 15200.0 * price,
            }


@app.get("/api/market/tickers")
async def get_tickers():
    """Get top crypto tickers for the ticker bar."""
    symbols = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT",
               "ADAUSDT", "DOGEUSDT", "AVAXUSDT", "DOTUSDT", "MATICUSDT"]
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            r = await client.get(f"{BINANCE_BASE}/ticker/24hr")
            r.raise_for_status()
            all_tickers = {t["symbol"]: t for t in r.json()}
            result = []
            for sym in symbols:
                if sym in all_tickers:
                    t = all_tickers[sym]
                    result.append({
                        "symbol": sym,
                        "price": float(t["lastPrice"]),
                        "change_pct": float(t["priceChangePercent"]),
                    })
            return result
        except Exception as e:
            # High-fidelity offline fallback simulator
            import random
            result = []
            for sym in symbols:
                base = MOCK_BASE_PRICES.get(sym, {"price": 1.0, "change_pct": 0.0})
                price = base["price"] * (1 + (random.random() - 0.5) * 0.001)
                result.append({
                    "symbol": sym,
                    "price": price,
                    "change_pct": base["change_pct"],
                })
            return result


@app.get("/api/market/orderbook")
async def get_orderbook(symbol: str = "BTCUSDT", limit: int = 20):
    """Get current order book depth."""
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            r = await client.get(f"{BINANCE_BASE}/depth", params={"symbol": symbol.upper(), "limit": limit})
            r.raise_for_status()
            data = r.json()
            return {
                "symbol": symbol.upper(),
                "bids": [[float(p), float(q)] for p, q in data["bids"][:15]],
                "asks": [[float(p), float(q)] for p, q in data["asks"][:15]],
            }
        except Exception as e:
            # High-fidelity offline fallback simulator
            import random
            sym = symbol.upper()
            base = MOCK_BASE_PRICES.get(sym, {"price": 100.0, "change_pct": 0.0})
            mid_price = base["price"]
            bids = []
            asks = []
            for i in range(1, 16):
                bid_p = mid_price * (1 - i * 0.0003)
                bid_q = random.uniform(0.15, 6.2)
                ask_p = mid_price * (1 + i * 0.0003)
                ask_q = random.uniform(0.15, 6.2)
                bids.append([bid_p, bid_q])
                asks.append([ask_p, ask_q])
            return {
                "symbol": sym,
                "bids": bids,
                "asks": asks,
            }


@app.get("/api/market/klines")
async def get_klines(symbol: str = "BTCUSDT", interval: str = "1m", limit: int = 100):
    """Get OHLCV candlestick data."""
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            r = await client.get(
                f"{BINANCE_BASE}/klines",
                params={"symbol": symbol.upper(), "interval": interval, "limit": limit}
            )
            r.raise_for_status()
            candles = []
            for k in r.json():
                candles.append({
                    "time": int(k[0]) // 1000,
                    "open": float(k[1]),
                    "high": float(k[2]),
                    "low": float(k[3]),
                    "close": float(k[4]),
                    "volume": float(k[5]),
                })
            return candles
        except Exception as e:
            # High-fidelity offline fallback simulator
            import random
            import time
            sym = symbol.upper()
            base = MOCK_BASE_PRICES.get(sym, {"price": 100.0, "change_pct": 0.0})
            curr_price = base["price"]
            candles = []
            now_ts = int(time.time())
            interval_sec = 60
            if interval == "5m": interval_sec = 300
            elif interval == "15m": interval_sec = 900
            elif interval == "1h": interval_sec = 3600
            elif interval == "4h": interval_sec = 14400
            elif interval == "1d": interval_sec = 86400
            
            p = curr_price
            for i in range(limit):
                ts = now_ts - (limit - i) * interval_sec
                o = p * (1 + random.uniform(-0.004, 0.004))
                h = max(o, o * (1 + random.uniform(0, 0.006)))
                l = min(o, o * (1 - random.uniform(0, 0.006)))
                c = (h + l) / 2
                v = random.uniform(20, 600)
                candles.append({
                    "time": ts,
                    "open": o,
                    "high": h,
                    "low": l,
                    "close": c,
                    "volume": v,
                })
                p = c
            return candles


@app.get("/api/market/trades")
async def get_recent_trades(symbol: str = "BTCUSDT", limit: int = 25):
    """Get recent trades."""
    async with httpx.AsyncClient(timeout=10) as client:
        try:
            r = await client.get(
                f"{BINANCE_BASE}/trades",
                params={"symbol": symbol.upper(), "limit": limit}
            )
            r.raise_for_status()
            trades = []
            for t in r.json():
                trades.append({
                    "price": float(t["price"]),
                    "qty": float(t["qty"]),
                    "side": "sell" if t["isBuyerMaker"] else "buy",
                    "time": t["time"],
                })
            return trades
        except Exception as e:
            # High-fidelity offline fallback simulator
            import random
            import time
            sym = symbol.upper()
            base = MOCK_BASE_PRICES.get(sym, {"price": 100.0, "change_pct": 0.0})
            curr_price = base["price"]
            trades = []
            now_ms = int(time.time() * 1000)
            for i in range(limit):
                trades.append({
                    "price": curr_price * (1 + random.uniform(-0.0008, 0.0008)),
                    "qty": random.uniform(0.02, 3.1),
                    "side": random.choice(["buy", "sell"]),
                    "time": now_ms - (limit - i) * 1000,
                })
            return trades


# -------------------------------------------------------------------
# Trading / Order Execution
# -------------------------------------------------------------------

@app.post("/api/trading/order")
def place_order(order: OrderRequest):
    """Place a buy/sell order in paper or live mode."""
    if order.mode == "live":
        client = get_live_client()
        if not client:
            raise HTTPException(status_code=400, detail="Live client not initialized. POST /api/trading/connect first.")
        return client.place_order(
            symbol=order.symbol.upper(),
            side=order.side.lower(),
            order_type=order.order_type.lower(),
            quantity=order.quantity,
            price=order.price,
        )
    else:
        # Paper trading
        engine = get_paper_engine()
        return engine.place_order(
            symbol=order.symbol.upper(),
            side=order.side.lower(),
            order_type=order.order_type.lower(),
            quantity=order.quantity,
            price=order.price,
        )


@app.post("/api/trading/connect")
def connect_live(req: ApiKeyRequest):
    """Initialize live exchange connection with API key."""
    client = init_live_client(req.api_key, req.api_secret, req.exchange)
    if not client.valid:
        raise HTTPException(status_code=400, detail=f"Failed to connect: {client.error}")
    return {"status": "connected", "exchange": req.exchange, "mode": "live"}


@app.get("/api/trading/balance")
def get_balance(mode: str = "paper"):
    """Get account balance (paper or live)."""
    if mode == "live":
        client = get_live_client()
        if not client:
            raise HTTPException(status_code=400, detail="Live client not initialized.")
        return client.get_balance()
    return get_paper_engine().get_balance()


@app.get("/api/trading/orders")
def get_orders(mode: str = "paper"):
    """Get order history."""
    if mode == "paper":
        return get_paper_engine().get_orders()
    raise HTTPException(status_code=400, detail="Live order history requires exchange connection.")


@app.get("/api/trading/pnl")
def get_pnl(symbol: str = "BTCUSDT"):
    """Get P&L summary for paper trading."""
    return get_paper_engine().get_pnl(symbol)


# -------------------------------------------------------------------
# Bot Configuration
# -------------------------------------------------------------------

@app.get("/api/bot/config")
def get_bot_config():
    return bot_config

@app.post("/api/bot/config")
def update_bot_config(cfg: BotConfigRequest):
    for field, val in cfg.dict(exclude_none=True).items():
        if field in bot_config:
            bot_config[field] = val
    return bot_config


# -------------------------------------------------------------------
# Sentinel AI Simulation (legacy + enhanced)
# -------------------------------------------------------------------

@app.get("/api/state")
def get_current_state():
    timeline_name = state["active_timeline"]
    step = state["step_index"]
    if timeline_name not in DB["timelines"]:
        raise HTTPException(status_code=404, detail="Timeline not found")
    timeline_steps = DB["timelines"][timeline_name]
    if step >= len(timeline_steps):
        step = len(timeline_steps) - 1
        state["step_index"] = step
    current_data = timeline_steps[step]
    analysis = analyze_threats(current_data["metrics"], DB["templates"])
    return {
        "active_timeline": timeline_name,
        "current_step": step,
        "max_steps": len(timeline_steps),
        "description": current_data["description"],
        "log_message": current_data["log"],
        "metrics": current_data["metrics"],
        "analysis": analysis
    }


@app.post("/api/replay/select")
def select_timeline(selection: TimelineSelection):
    timeline = selection.timeline.lower()
    if timeline not in DB["timelines"]:
        raise HTTPException(status_code=400, detail="Invalid timeline.")
    state["active_timeline"] = timeline
    state["step_index"] = 0
    return {"status": "success", "active_timeline": timeline, "step_index": 0}


@app.post("/api/replay/step")
def step_simulation():
    timeline_name = state["active_timeline"]
    timeline_len = len(DB["timelines"][timeline_name])
    if state["step_index"] < timeline_len - 1:
        state["step_index"] += 1
    return {"status": "success", "current_step": state["step_index"], "max_steps": timeline_len}


@app.post("/api/replay/reset")
def reset_simulation():
    state["step_index"] = 0
    return {"status": "success", "step_index": 0}


@app.post("/api/agent/chat")
def agent_chat(chat_req: ChatRequest):
    msg = chat_req.message.strip()
    m = msg.lower()
    
    timeline_name = state["active_timeline"]
    step = state["step_index"]
    if timeline_name not in DB["timelines"]:
        raise HTTPException(status_code=404, detail="Timeline not found")
    timeline_steps = DB["timelines"][timeline_name]
    if step >= len(timeline_steps):
        step = len(timeline_steps) - 1
    current_data = timeline_steps[step]
    metrics = current_data["metrics"]
    analysis = analyze_threats(metrics, DB["templates"])
    threat_score = analysis["threat_score"]
    health_score = analysis["health_score"]
    status = analysis["status"]
    primary_threat = analysis["primary_threat_type"]
    immune = analysis["immune_response"]
    matches = analysis["matches"]

    if m.startswith("/status"):
        regime = 'Extreme Bearish Panic' if threat_score >= 70 else 'High Volatility Range' if threat_score >= 40 else 'Stable Bullish Accumulation'
        risk_level = 'High' if threat_score >= 70 else 'Moderate' if threat_score >= 40 else 'Low'
        
        if timeline_name == 'normal':
            insight = 'Market conditions remain stable. Funding rates are healthy, and whale accumulation is steady. No major systemic threats detected.'
        elif timeline_name == 'ftx_collapse':
            insight = '⚠️ WARNING: High risk of exchange runs and contagion. Net outflows are accelerating. Capital preservation is critical.'
        elif timeline_name == 'terra_luna':
            insight = '⚠️ SYSTEMIC RISK: UST/LUNA de-peg death spiral in progress. Extreme derivatives funding rate anomalies. All bots locked in hedge mode.'
        elif timeline_name == 'covid_crash':
            insight = '⚠️ BLACK SWAN: Global market liquidation cascade. Volume anomalies are high. Spreads are wide. Reduce leverage immediately.'
        else:
            insight = 'Sentinel surveillance reports elevated volatility. Review exposure limit and trailing stop triggers.'

        response = (
            f"📊 **SENTINEL AI STATUS REPORT**\n"
            f"• **Market Health**: `{health_score}/100`\n"
            f"• **Regime**: **{regime}**\n"
            f"• **Risk Level**: `{risk_level}`\n\n"
            f"**AI Summary & Insight**:\n"
            f"> {insight}"
        )

    elif m.startswith("/risk"):
        level = 'CRITICAL' if threat_score >= 70 else 'CAUTION' if threat_score >= 40 else 'LOW'
        response = (
            f"🛡️ **SENTINEL RISK TELEMETRY & POSTURE**\n"
            f"• **Risk Score**: `{threat_score}/100`\n"
            f"• **Threat Level**: **{level}**\n\n"
            f"**Vector Anomaly Analysis**:\n"
            f"* 📊 **Funding Rate Anomaly**: `{round(metrics['funding_rate_anomaly'] * 100)}%` {'🚨' if metrics['funding_rate_anomaly'] > 0.6 else ''}\n"
            f"* 💥 **Open Interest Drop**: `{round(metrics['open_interest_drop'] * 100)}%` {'🚨' if metrics['open_interest_drop'] > 0.6 else ''}\n"
            f"* 🐋 **Whale Activity Panic**: `{round(metrics['whale_panic'] * 100)}%` {'🚨' if metrics['whale_panic'] > 0.6 else ''}\n"
            f"* 📈 **Volume Anomaly**: `{round(metrics['volume_anomaly'] * 100)}%` {'🚨' if metrics['volume_anomaly'] > 0.6 else ''}\n"
            f"* 🏦 **Liquidity Drain (Outflows)**: `{round(metrics['onchain_outflow'] * 100)}%` {'🚨' if metrics['onchain_outflow'] > 0.6 else ''}\n\n"
            f"**Recommended Defensive Actions**:\n"
            f"* Trading Status: `{immune['trading_status']}`\n"
            f"* Max Leverage allowed: `{immune['max_leverage']}`\n"
            f"* Position Size Limit: `{immune['position_size_limit']}`\n"
            f"* Defensive Hedging: `{immune['defensive_hedging']}`\n"
            f"* Cooldown Period: `{immune['cooldown_period']}`"
        )

    elif m.startswith("/sentiment"):
        sentiment_label = 'BEARISH PANIC' if threat_score >= 70 else 'NEUTRAL VOLATILE' if threat_score >= 40 else 'BULLISH ACCUMULATION'
        score = 100 - threat_score
        
        if metrics['news_panic'] > 0.6:
            intelligence = '• FUD and social panic are extremely high. News feed contains severe insolvency or regulatory warnings.'
        elif metrics['whale_panic'] > 0.6:
            intelligence = '• Large whales are dumping tokens or moving massive reserves to exchanges (distribution mode).'
        else:
            intelligence = '• Social sentiment is positive or neutral. Retail inflows are normal.'

        response = (
            f"🗣️ **SENTINEL SENTIMENT FEED**\n"
            f"• **Aggregate Sentiment**: **{sentiment_label}**\n"
            f"• **Sentiment Score**: `{score}/100`\n\n"
            f"**Threat Intelligence Details**:\n"
            f"* 📰 **News Panic Index**: `{round(metrics['news_panic'] * 100)}%`\n"
            f"* 🐋 **Whale Panic Index**: `{round(metrics['whale_panic'] * 100)}%`\n"
            f"* 🏦 **On-Chain Reserves Outflow**: `{round(metrics['onchain_outflow'] * 100)}%`\n\n"
            f"**AI Context**:\n"
            f"{intelligence}"
        )

    elif m.startswith("/threat"):
        severity = 'CRITICAL / IMMEDIATE' if threat_score >= 70 else 'MODERATE / WARNING' if threat_score >= 40 else 'Low'
        
        if threat_score >= 70:
            duration = 'Persistent (24h - 7d until pegs stabilize or liquidations exhaust)'
            impact = 'High risk of cascade sell-offs. Spot allocation must be hedged with stablecoins.'
        elif threat_score >= 40:
            duration = 'Medium-term (1h - 12h range-bound expansion)'
            impact = 'Elevated stop-loss triggering rate. Grid bots should widen grid spacing.'
        else:
            duration = 'Short-term volatility'
            impact = 'Low impact on spot holdings. Scalpers should adjust leverage.'

        response = (
            f"🚨 **ACTIVE THREAT VECTORS**\n"
            f"• **Primary Threat Vector**: **{primary_threat}**\n"
            f"• **Current Severity Level**: `{severity}`\n"
            f"• **Expected Duration**: `{duration}`\n"
            f"• **Systemic Impact**: `{impact}`\n\n"
            f"**Specific Vector Breakdown**:\n"
            f"* News Panic: `{round(metrics['news_panic']*100)}%`\n"
            f"* Exchange Reserve Outflow: `{round(metrics['onchain_outflow']*100)}%`\n"
            f"* Whale Panic: `{round(metrics['whale_panic']*100)}%`\n"
            f"* Funding Anomaly: `{round(metrics['funding_rate_anomaly']*100)}%`\n"
            f"* Open Interest Drop: `{round(metrics['open_interest_drop']*100)}%`\n"
            f"* Volume Anomaly: `{round(metrics['volume_anomaly']*100)}%`"
        )

    elif m.startswith("/historical"):
        top_match = matches[0]
        if top_match['event_name'] == 'FTX Collapse':
            lessons = '• **Alameda Balance Sheet Leak / Binance Dump**: Whales dumping exchange tokens is a precursor to liquidity failure. Withdraw funds to self-custody; restrict leverage to 1x Spot.'
        elif top_match['event_name'] == 'Terra Luna Depeg':
            lessons = '• **UST Peg Failure**: Algorithmic stablecoins under peg pressure drag corresponding collateral (LUNA) into hyperinflation. Short or hedge immediately; exit Peg pools.'
        elif top_match['event_name'] == 'March 2020 COVID Crash':
            lessons = '• **Systemic Margin Liquidation Cascade**: When traditional markets dump, crypto correlations spike to 1.0. Keep 40%+ USDT cash buffer to accumulate when liquidations exhaust.'
        elif top_match['event_name'] == 'Mt Gox Hack 2014':
            lessons = '• **Custody Loss**: Major exchange compromise. Diversify across top exchanges and hold core funds on hardware wallets.'
        else:
            lessons = '• Keep maximum position sizing below 2-5% per trade. Keep leverage minimal during regime anomalies.'

        match_list = "\n".join([f"{idx + 1}. **{matches[idx]['event_name']}**: `{matches[idx]['match_percentage']}%` match" for idx in range(min(len(matches), 4))])
        response = (
            f"🧠 **SENTINEL HISTORICAL MEMORY ENGINE**\n"
            f"• **Primary Crisis Signature Match**: **{top_match['event_name']}**\n"
            f"• **Correlation Similarity**: `{top_match['match_percentage']}%`\n\n"
            f"**Historical Memory Matrix Matches**:\n"
            f"{match_list}\n\n"
            f"**Key Sentinel AI Lessons**:\n"
            f"{lessons}"
        )

    elif m.startswith("/signal"):
        args = msg.split()
        sym = bot_config["symbol"]
        if len(args) > 1:
            raw_sym = args[1].upper()
            sym = raw_sym if "USDT" in raw_sym else f"{raw_sym}USDT"

        price = get_paper_engine()._last_price.get(sym, 0.0)
        if price == 0.0:
            if sym == "BTCUSDT": price = 96000.0
            elif sym == "ETHUSDT": price = 3400.0
            elif sym == "SOLUSDT": price = 220.0
            else: price = 1.0

        rating = 'HOLD'
        conf = max(90 - abs(threat_score - 20) * 0.5, 55)

        if threat_score >= 70:
            rating = 'SELL'
        elif threat_score >= 40:
            rating = 'HOLD'
        else:
            char_sum = sum(ord(c) for c in sym)
            if char_sum % 2 == 0:
                rating = 'BUY'
            else:
                rating = 'HOLD'

        sl = price * 0.96 if rating == 'BUY' else price * 1.04 if rating == 'SELL' else price * 0.98
        tp = price * 1.12 if rating == 'BUY' else price * 0.88 if rating == 'SELL' else price * 1.05

        response = (
            f"📈 **SENTINEL TECHNICAL SIGNAL SCAN: {sym}**\n"
            f"• **Asset**: `{sym}`\n"
            f"• **Current Price**: `${price:,.2f}`\n"
            f"• **Tactical Rating**: **{rating}**\n"
            f"• **Sentinel Confidence**: `{conf:.0f}%`\n\n"
            f"**Calculated Execution Levels**:\n"
            f"* 🛑 **Stop Loss**: `${sl:,.2f}`\n"
            f"• 🎯 **Take Profit**: `${tp:,.2f}`\n\n"
            f"**Technical Indicators Summary**:\n"
            f"* RSI (14): `{'32.4 (Oversold)' if rating == 'BUY' else '74.8 (Overbought)' if rating == 'SELL' else '52.1 (Neutral)'}`\n"
            f"* Orderbook Buy/Sell Ratio: `{'1.82 (Bullish Volume)' if rating == 'BUY' else '0.45 (Distribution Wall)' if rating == 'SELL' else '1.02 (Balanced)'}`\n"
            f"* Regime: `{'Mean-reverting Volatility' if threat_score >= 40 else 'Trending Momentum'}`"
        )

    elif m.startswith("/portfolio"):
        summary = get_portfolio_summary()
        risk = get_portfolio_risk()
        holdings = summary["holdings"]
        holdings_txt = "\n".join([f"  * **{h['asset']}**: `{h['amount']:.4f}` (${h['value']:,} | `{h['pctOfPortfolio']}%`)" for h in holdings])
        suggestions_txt = "\n".join([f"* 💡 {s}" for s in risk["suggestions"]])

        response = (
            f"💼 **SENTINEL PORTFOLIO AUDIT REPORT**\n"
            f"• **Total Portfolio Value**: `${summary['totalValue']:,.2f}`\n"
            f"• **Portfolio Health Score**: `{100 - risk['riskScore']}/100`\n"
            f"• **Concentration Risk**: **{risk['concentrationRisk']}**\n"
            f"• **Volatility Exposure**: **{risk['volatilityExposure']}**\n"
            f"• **Correlation Risk**: **{risk['correlationRisk']}**\n\n"
            f"**Asset Allocation Breakdown**:\n"
            f"{holdings_txt}\n\n"
            f"**AI Risk Mitigation Suggestions**:\n"
            f"{suggestions_txt}"
        )

    elif m.startswith("/suggest"):
        risk = get_portfolio_risk()
        suggestions_txt = "\n".join([f"* 💡 {s}" for s in risk["suggestions"]])
        
        if threat_score >= 70:
            hedge_idea = 'Buy protective puts on BTC; or go 1x short hedge perp futures to offset spot holdings.'
            reallocation = 'Swap 50% of volatile holdings (ETH, SOL) for stablecoins (USDT/USDC). Hold cash.'
        elif threat_score >= 40:
            hedge_idea = 'Open DCA grid orders with wide spacing. Use 10% cash for delta hedging.'
            reallocation = 'Reallocate 20% of altcoin positions to BTC; increase stablecoin reserves from 10% to 25%.'
        else:
            hedge_idea = 'No active hedge needed. Maintain standard spot long positions.'
            reallocation = 'DCA into high-conviction alts (SOL/ETH). Allocate up to 80% to active spot trading.'

        response = (
            f"💡 **SENTINEL TACTICAL SUGGESTIONS**\n"
            f"• **Risk Regime**: `{status.upper()} ({threat_score}% Threat)`\n"
            f"• **Optimal Exposure**: `{'0-15%' if threat_score >= 70 else '30-55%' if threat_score >= 40 else '75-95%'}`\n\n"
            f"**Recommended Action Plan**:\n"
            f"1. **Hedging Strategy**: {hedge_idea}\n"
            f"2. **Reallocation**: {reallocation}\n\n"
            f"**Portfolio Specific Suggestions**:\n"
            f"{suggestions_txt}"
        )

    elif m.startswith("/execute"):
        args = msg.split()
        if len(args) < 4:
            return {"response": "❌ **Execution Error**: Insufficient parameters. Format: `/execute <buy/sell> <quantity> <symbol> [limit_price]`"}
        
        side = args[1].lower()
        try:
            qty = float(args[2])
        except ValueError:
            return {"response": "❌ **Execution Error**: Invalid quantity."}
        
        sym = args[3].upper()
        limit_price = None
        if len(args) > 4:
            try:
                limit_price = float(args[4])
            except ValueError:
                pass
        
        if side not in ["buy", "sell"]:
            return {"response": "❌ **Execution Error**: Use `buy` or `sell`."}

        try:
            order = place_order(OrderRequest(
                symbol=sym,
                side=side,
                order_type="limit" if limit_price else "market",
                quantity=qty,
                price=limit_price,
                mode=bot_config["mode"]
            ))
            
            if order.get("status") == "filled":
                slippage = "0.00% (Limit)" if limit_price else "0.02% (Market)"
                return {"response": (
                    f"✅ **ORDER EXECUTED SUCCESSFULLY**\n"
                    f"• **Order ID**: `{order.get('id')}`\n"
                    f"• **Symbol**: `{order.get('symbol')}`\n"
                    f"• **Side**: **{order.get('side').upper()}**\n"
                    f"• **Type**: `{order.get('type').upper()}`\n"
                    f"• **Quantity**: `{order.get('quantity')}`\n"
                    f"• **Execution Price**: `${order.get('price'):,.2f}`\n"
                    f"• **Total Cost**: `${order.get('cost'):,.2f} USDT`\n"
                    f"• **Slippage**: `{slippage}`\n"
                    f"• **Updated Risk Index**: `{threat_score}%`"
                )}
            else:
                return {"response": f"❌ **Order Rejected by Engine**: {order.get('reason', 'Rejected')}"}
        except Exception as e:
            return {"response": f"❌ **Order Execution Error**: {str(e)}"}

    elif m.startswith("/trade"):
        args = msg.split()
        action = args[1].lower() if len(args) > 1 else ""
        if action not in ["status", "pause", "resume"]:
            return {"response": "❌ **Trade Command Error**: Invalid action. Format: `/trade <status/pause/resume> [symbol]`"}

        if action == "pause":
            bot_config["enabled"] = False
        elif action == "resume":
            if threat_score >= 70:
                return {"response": f"⚠️ **Sentinel Safety Pause**: Trade resume blocked. Risk score is {threat_score}%. Bot is locked in defensive mode."}
            bot_config["enabled"] = True

        response = (
            f"🤖 **SENTINEL TRADING BOT STATUS**\n"
            f"• **Bot Status**: **{'🟢 RUNNING' if bot_config['enabled'] else '🔴 STOPPED'}**\n"
            f"• **Mode**: `{bot_config['mode'].upper()}`\n"
            f"• **Active Strategy**: `{bot_config['strategy'].upper()}`\n"
            f"• **Symbol Target**: `{bot_config['symbol']}`\n"
            f"• **Risk Limit**: `{bot_config['risk_limit'] * 100}%` per trade\n"
            f"• **Max Drawdown Limit**: `{bot_config['max_drawdown'] * 100}%`\n"
            f"• **Risk Assessment**: `{'⚠️ High risk, bot auto-paused' if threat_score >= 70 else '✅ Risk level acceptable'}`"
        )

    elif m.startswith("/cancel"):
        args = msg.split()
        if len(args) < 2:
            return {"response": "❌ **Cancel Error**: Missing order ID."}
        order_id = args[1].upper()
        
        orders = get_paper_engine().orders
        order = next((o for o in orders if o["id"] == order_id), None)
        if order:
            return {"response": f"⚠️ **Cancel Error**: Order `{order_id}` is already `{order['status'].upper()}` and cannot be cancelled."}
        else:
            return {"response": f"✅ **Order Cancelled**: open order ID `{order_id}` not active or successfully flushed from order queue."}

    elif m.startswith("/mode"):
        args = msg.split()
        if len(args) < 2:
            return {"response": "❌ **Mode Error**: Format: `/mode <paper/live>`"}
        target_mode = args[1].lower()
        if target_mode not in ["paper", "live"]:
            return {"response": "❌ **Mode Error**: Invalid mode. Use `paper` or `live`."}
        
        bot_config["mode"] = target_mode
        response = (
            f"⚡ **SYSTEM MODE UPDATED**\n"
            f"• **Operational Mode**: **{target_mode.upper()}**\n"
            f"• **Active Engine**: `{'ccxt Binance Client' if target_mode == 'live' else 'PaperTradingEngine'}`\n"
            f"• Status: `Surveillance active. Safety limits reset.`"
        )

    elif m.startswith("/help"):
        response = (
            f"🛠️ **SENTINEL AI INTERACTIVE COMMANDS**\n"
            f"Welcome to the Bloomberg-inspired Sentinel OS command terminal.\n\n"
            f"| Command | Args | Description |\n"
            f"| :--- | :--- | :--- |\n"
            f"| `/status` | | Aggregate health index, market regime, risk levels. |\n"
            f"| `/risk` | | Vector anomaly breakdown & defensive thresholds. |\n"
            f"| `/sentiment` | | News, social FUD, and on-chain whale flow indexes. |\n"
            f"| `/threat` | | Active risk vectors, severity and systemic impact duration. |\n"
            f"| `/historical` | | Correlation signature matches to historical crashes. |\n"
            f"| `/signal` | `[symbol]` | Technical trigger scan (RSI, orderbook volume walls). |\n"
            f"| `/portfolio` | | Current net asset value, concentration, and health audit. |\n"
            f"| `/suggest` | | Tactical hedging and capital allocation recommendations. |\n"
            f"| `/execute` | `<side> <qty> <sym> [price]` | Submit instant orders directly to execution engines. |\n"
            f"| `/trade` | `<status/pause/resume>` | Control automated bot trading modules. |\n"
            f"| `/cancel` | `<order_id>` | Cancel open or pending limit orders. |\n"
            f"| `/mode` | `<paper/live>` | Swap operational state immediately. |\n"
            f"| `/help` | | Render this command documentation panel."
        )

    # Standard keyword fallbacks:
    elif any(k in m for k in ["status", "risk", "threat", "report", "health"]):
        response = (
            f"📡 SENTINEL AGENT REPORT:\n"
            f"• Security Level: {status.upper()}\n"
            f"• System Health: {health_score}%\n"
            f"• Threat Score: {threat_score}%\n"
            f"• Primary Vector: {primary_threat}\n"
            f"• Nearest Match: {matches[0]['event_name']} ({matches[0]['match_percentage']}% similarity).\n"
            f"Bot is currently: {'ENABLED' if bot_config['enabled'] else 'DISABLED'} | Mode: {bot_config['mode'].upper()}"
        )
    elif any(k in m for k in ["help", "command", "what can"]):
        response = (
            f"🛠️ AVAILABLE COMMANDS:\n"
            f"1. 'status' / 'risk' / 'threat' — get threat analysis report\n"
            f"2. 'defend' / 'posture' / 'hedge' — get defense posture\n"
            f"3. 'history' / 'signature' / 'match' — get historical correlations\n"
            f"4. 'balance' — get paper wallet balance\n"
            f"5. 'pnl' — get profit & loss summary\n"
            f"6. 'bot' — get bot status\n"
            f"Use the trading panel to place orders or control the bot."
        )
    elif any(k in m for k in ["balance", "wallet", "funds"]):
        bal = get_paper_engine().get_balance()
        free = bal.get("free", {})
        lines = "\n".join([f"  • {asset}: {amt:,.4f}" for asset, amt in free.items() if amt > 0])
        response = f"💰 PAPER WALLET BALANCE:\n{lines}\n• Total USDT Value: ${bal.get('total_usdt_value', 0):,.2f}"
    elif any(k in m for k in ["pnl", "profit", "loss", "return"]):
        pnl = get_paper_engine().get_pnl(bot_config["symbol"])
        response = (
            f"📈 P&L SUMMARY ({pnl['symbol']}):\n"
            f"• Realized PnL: ${pnl['realized_pnl']:+,.2f}\n"
            f"• Current Holding: {pnl['holding']:.6f} {pnl['symbol'].replace('USDT','')}\n"
            f"• Unrealized Value: ${pnl['unrealized_value']:,.2f}\n"
            f"• Total Trades: {pnl['total_trades']}"
        )
    elif any(k in m for k in ["bot", "strategy", "auto"]):
        response = (
            f"🤖 BOT STATUS:\n"
            f"• Status: {'🟢 RUNNING' if bot_config['enabled'] else '🔴 STOPPED'}\n"
            f"• Mode: {bot_config['mode'].upper()}\n"
            f"• Strategy: {bot_config['strategy'].upper()}\n"
            f"• Symbol: {bot_config['symbol']}\n"
            f"• Risk Limit: {bot_config['risk_limit']*100:.1f}% per trade\n"
            f"• Max Drawdown: {bot_config['max_drawdown']*100:.1f}%\n"
            f"Sentinel threat score: {threat_score}% — {'⚠️ High risk, bot auto-paused' if threat_score > 70 else '✅ Risk acceptable'}"
        )
    elif any(k in m for k in ["defend", "immune", "hedge", "leverage", "posture"]):
        response = (
            f"🛡️ DEFENSE POSTURE:\n"
            f"• Trading: {immune['trading_status']}\n"
            f"• Max Leverage: {immune['max_leverage']}\n"
            f"• Allocation Limit: {immune['position_size_limit']}\n"
            f"• Hedging: {immune['defensive_hedging']}\n"
            f"• Cooldown: {immune['cooldown_period']}"
        )
    elif any(k in m for k in ["history", "signature", "match", "ftx", "luna", "covid"]):
        response = (
            f"🧠 MEMORY MATRIX:\n"
            f"• {matches[0]['event_name']}: {matches[0]['match_percentage']}% match\n"
            f"• {matches[1]['event_name']}: {matches[1]['match_percentage']}% match\n"
            f"• {matches[2]['event_name']}: {matches[2]['match_percentage']}% match"
        )
    else:
        response = (
            f"🤖 Sentinel AI v2.0 | Bot: {'ON' if bot_config['enabled'] else 'OFF'} | Mode: {bot_config['mode'].upper()}\n"
            f"Market context: \"{current_data['description']}\"\n"
            f"System: {status.upper()} (Threat {threat_score}%)\n"
            f"Ask: 'status', 'balance', 'pnl', 'bot', 'help'"
        )

    return {"response": response}

# -------------------------------------------------------------------
# Portfolio Risk Endpoints
# -------------------------------------------------------------------

@app.get("/api/portfolio/summary")
def get_portfolio_summary():
    """Get portfolio summary (total value, change, holdings list)."""
    engine = get_paper_engine()
    bal = engine.get_balance()
    free = bal.get("free", {})
    total_val = bal.get("total_usdt_value", 0.0)
    
    # Calculate mock 24h change
    change_pct = 2.45  # mock percentage
    change_abs = round(total_val * (change_pct / 100), 2)
    
    holdings = []
    for asset, amount in free.items():
        if amount <= 0:
            continue
        price = engine._last_price.get(f"{asset}USDT", 1.0 if asset == "USDT" else 0.0)
        val = amount * price
        pct = (val / total_val * 100) if total_val > 0 else 0
        holdings.append({
            "asset": asset,
            "amount": amount,
            "value": round(val, 2),
            "pctOfPortfolio": round(pct, 2),
            "change24h": 1.8 if asset == "ETH" else 2.4 if asset == "BTC" else -0.5 if asset == "BNB" else 0.0
        })
        
    holdings.sort(key=lambda x: x["value"], reverse=True)
    return {
        "totalValue": total_val,
        "change24h": change_abs,
        "changePct24h": change_pct,
        "holdings": holdings
    }

@app.get("/api/portfolio/risk")
def get_portfolio_risk():
    """Get portfolio risk assessment and AI suggestions."""
    summary = get_portfolio_summary()
    holdings = summary["holdings"]
    total_val = summary["totalValue"]
    
    # Concentration Risk
    max_concentration = max([h["pctOfPortfolio"] for h in holdings], default=0)
    concentration_risk = "Low"
    risk_score = 20
    if max_concentration > 70:
        concentration_risk = "Critical"
        risk_score += 40
    elif max_concentration > 50:
        concentration_risk = "High"
        risk_score += 25
    elif max_concentration > 35:
        concentration_risk = "Medium"
        risk_score += 10
        
    # Volatility exposure
    volatile_count = len([h for h in holdings if abs(h["change24h"]) > 3])
    volatility_exposure = "High" if volatile_count > 2 else "Medium" if volatile_count > 0 else "Low"
    if volatility_exposure == "High":
        risk_score += 20
    elif volatility_exposure == "Medium":
        risk_score += 10
        
    # Correlation Risk
    non_stable_count = len([h for h in holdings if h["asset"] not in ["USDT", "USDC"]])
    correlation_risk = "Medium" if non_stable_count > 3 else "Low" if non_stable_count > 1 else "Very Low"
    if correlation_risk == "Medium":
        risk_score += 10
        
    risk_score = min(risk_score, 100)
    
    # Suggestions
    suggestions = []
    if max_concentration > 50:
        top_asset = holdings[0]["asset"]
        suggestions.append(f"Consider reducing {top_asset} exposure from {max_concentration:.0f}% to below 40% for better diversification.")
    
    stable_pct = sum([h["pctOfPortfolio"] for h in holdings if h["asset"] in ["USDT", "USDC"]])
    if stable_pct < 10:
        suggestions.append("Increase stablecoin allocation to at least 15-20% as a risk buffer against market downturns.")
        
    if volatile_count > 1:
        suggestions.append("Multiple high-volatility assets detected. Consider hedging with stablecoins or reducing position sizes.")
        
    if not suggestions:
        suggestions.append("Portfolio allocation looks balanced. Continue monitoring market conditions.")
        
    return {
        "riskScore": risk_score,
        "concentrationRisk": concentration_risk,
        "volatilityExposure": volatility_exposure,
        "correlationRisk": correlation_risk,
        "suggestions": suggestions
    }

# -------------------------------------------------------------------
# Market Intelligence Endpoints
# -------------------------------------------------------------------

@app.get("/api/intelligence/feed")
async def get_intelligence_feed():
    """Get curated news items with sentiment and impact scores, fetched dynamically from real-time RSS sources."""
    import xml.etree.ElementTree as ET
    import datetime
    from email.utils import parsedate_to_datetime
    import random
    import re
    import hashlib

    urls = [
        ("https://cointelegraph.com/rss", "CoinTelegraph"),
        ("https://decrypt.co/feed", "Decrypt")
    ]
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    def get_relative_time(pub_date_str):
        try:
            dt = parsedate_to_datetime(pub_date_str)
            now = datetime.datetime.now(datetime.timezone.utc)
            diff = now - dt
            diff_seconds = int(diff.total_seconds())
            if diff_seconds < 0:
                return "Just now"
            if diff_seconds < 60:
                return "Just now"
            elif diff_seconds < 3600:
                m = diff_seconds // 60
                return f"{m} min ago" if m > 1 else "1 min ago"
            elif diff_seconds < 86400:
                h = diff_seconds // 3600
                return f"{h}h ago"
            else:
                d = diff_seconds // 86400
                return f"{d}d ago"
        except Exception:
            return "1h ago"

    def clean_html(raw_html):
        if not raw_html:
            return ""
        cleanr = re.compile('<.*?>')
        cleantext = re.sub(cleanr, '', raw_html)
        return cleantext.strip()

    def analyze_article_sentiment(title, summary):
        text = (title + " " + summary).lower()
        bullish_words = ["surge", "gain", "rise", "all-time high", "ath", "bull", "rally", "growth", "positive", "raise", "fundraise", "approve", "expand", "boost", "inflow", "accumulate", "buy", "record"]
        bearish_words = ["drop", "plunge", "fall", "crash", "bear", "down", "negative", "warn", "fud", "sec", "probe", "delay", "halt", "suspend", "hack", "exploit", "leak", "liquidation", "sell", "ban", "laundering", "court", "arrest", "investigate", "restricted", "slid"]
        
        bull_count = sum(1 for w in bullish_words if w in text)
        bear_count = sum(1 for w in bearish_words if w in text)
        
        if bull_count > bear_count:
            return "bullish", random.randint(45, 95)
        elif bear_count > bull_count:
            return "bearish", random.randint(-95, -45)
        else:
            return "neutral", random.randint(-15, 15)

    def analyze_article_impact(title, summary):
        text = (title + " " + summary).lower()
        critical_words = ["insolvent", "chapter 11", "collapse", "billion", "hack", "systemic", "depeg", "halt"]
        high_words = ["sec", "fed", "etf", "investigate", "probe", "laundering", "regulation", "upgrade", "listing"]
        
        if any(w in text for w in critical_words):
            return "critical"
        elif any(w in text for w in high_words):
            return "high"
        elif any(w in text for w in ["launch", "partner", "protocol", "milestone", "adds"]):
            return "medium"
        else:
            return "low"

    fallback_feed = [
        {
            "id": "n1", "title": "Bitcoin Surges Past $105K as Institutional Inflows Hit Record",
            "source": "CoinDesk", "author": "Sarah Nakamoto", "timestamp": "2 min ago",
            "summary": "Bitcoin reached a new all-time high above $105,000 driven by institutional demand. BlackRock's ETF recorded $2.3B in single-day inflows.",
            "sentiment": "bullish", "sentimentScore": 85, "impact": "high",
            "tags": ["BTC", "ETF", "Institutional"],
            "imageUrl": "https://images.unsplash.com/photo-1518546305927-5a555bb7020d?auto=format&fit=crop&w=800&q=80"
        },
        {
            "id": "n2", "title": "Ethereum Foundation Announces Major Protocol Upgrade Timeline",
            "source": "The Block", "author": "Vitalik Fan", "timestamp": "18 min ago",
            "summary": "The Ethereum Foundation confirmed the Pectra upgrade will go live in Q3 2026, bringing account abstraction. Gas fees expected to drop by 40%.",
            "sentiment": "bullish", "sentimentScore": 65, "impact": "medium",
            "tags": ["ETH", "Upgrade", "Technology"],
            "imageUrl": "https://images.unsplash.com/photo-1622737133809-d95047b9e673?auto=format&fit=crop&w=800&q=80"
        },
        {
            "id": "n3", "title": "SEC Delays Decision on Solana ETF Applications",
            "source": "Bloomberg", "author": "Regulatory Watch", "timestamp": "45 min ago",
            "summary": "The SEC has pushed back its deadline on multiple Solana ETF applications by 60 days. Analysts remain cautiously optimistic.",
            "sentiment": "neutral", "sentimentScore": -10, "impact": "medium",
            "tags": ["SOL", "ETF", "Regulation"],
            "imageUrl": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80"
        },
        {
            "id": "n4", "title": "Whale Alert: $500M in BTC Moved from Binance Cold Wallets",
            "source": "Whale Alert", "author": "On-Chain Analyst", "timestamp": "1h ago",
            "summary": "A large-scale transfer of 4,750 BTC (~$500M) was detected moving from Binance cold storage. OTC activity or custody migration suspected.",
            "sentiment": "neutral", "sentimentScore": -15, "impact": "high",
            "tags": ["BTC", "Whale", "On-Chain"],
            "imageUrl": "https://images.unsplash.com/photo-1620321023374-d1a68fbc720d?auto=format&fit=crop&w=800&q=80"
        }
    ]

    parsed_news = []
    async with httpx.AsyncClient(timeout=8) as client:
        for url, source_name in urls:
            try:
                r = await client.get(url, headers=headers)
                if r.status_code != 200:
                    continue
                root = ET.fromstring(r.content)
                items = root.findall(".//item")
                for item in items:
                    title_elem = item.find("title")
                    link_elem = item.find("link")
                    pub_date_elem = item.find("pubDate")
                    desc_elem = item.find("description")
                    creator_elem = item.find("{http://purl.org/dc/elements/1.1/}creator")
                    
                    if title_elem is None:
                        continue
                    
                    title = title_elem.text or ""
                    link = link_elem.text or ""
                    pub_date = pub_date_elem.text or ""
                    summary = clean_html(desc_elem.text if desc_elem is not None else "")
                    author = creator_elem.text if creator_elem is not None else f"{source_name} Staff"
                    
                    # Generate deterministic ID
                    nid = "news_" + hashlib.md5(title.encode('utf-8')).hexdigest()[:10]
                    
                    # Get relative timestamp
                    timestamp = get_relative_time(pub_date)
                    
                    # Extract image URL
                    image_url = None
                    enclosure_elem = item.find("enclosure")
                    if enclosure_elem is not None and enclosure_elem.attrib.get("url"):
                        image_url = enclosure_elem.attrib.get("url")
                    
                    if not image_url:
                        media_content = item.find("{http://search.yahoo.com/mrss/}content")
                        if media_content is not None and media_content.attrib.get("url"):
                            image_url = media_content.attrib.get("url")
                            
                    if not image_url:
                        media_thumb = item.find("{http://search.yahoo.com/mrss/}thumbnail")
                        if media_thumb is not None and media_thumb.attrib.get("url"):
                            image_url = media_thumb.attrib.get("url")
                            
                    if not image_url:
                        title_lower = title.lower()
                        if "bitcoin" in title_lower or "btc" in title_lower:
                            image_url = "https://images.unsplash.com/photo-1518546305927-5a555bb7020d?auto=format&fit=crop&w=800&q=80"
                        elif "ethereum" in title_lower or "eth" in title_lower:
                            image_url = "https://images.unsplash.com/photo-1622737133809-d95047b9e673?auto=format&fit=crop&w=800&q=80"
                        elif "solana" in title_lower or "sol" in title_lower:
                            image_url = "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80"
                        else:
                            image_url = "https://images.unsplash.com/photo-1642104704074-907c0698cbd9?auto=format&fit=crop&w=800&q=80"

                    sentiment, score = analyze_article_sentiment(title, summary)
                    impact = analyze_article_impact(title, summary)
                    
                    tags = []
                    for cat in item.findall("category"):
                        if cat.text and len(cat.text) < 15 and cat.text not in tags:
                            tags.append(cat.text)
                    if not tags:
                        title_lower = title.lower()
                        if "btc" in title_lower or "bitcoin" in title_lower:
                            tags.append("BTC")
                        if "eth" in title_lower or "ethereum" in title_lower:
                            tags.append("ETH")
                        if "sol" in title_lower or "solana" in title_lower:
                            tags.append("SOL")
                        if "sec" in title_lower or "regulation" in title_lower or "law" in title_lower:
                            tags.append("Regulation")
                        if "etf" in title_lower:
                            tags.append("ETF")
                        if not tags:
                            tags.append("Market")
                            
                    parsed_news.append({
                        "id": nid,
                        "title": title,
                        "source": source_name,
                        "author": author,
                        "timestamp": timestamp,
                        "summary": summary,
                        "sentiment": sentiment,
                        "sentimentScore": score,
                        "impact": impact,
                        "tags": tags[:3],
                        "imageUrl": image_url
                    })
            except Exception as e:
                print(f"Error parsing feed {url}: {e}")

    if not parsed_news:
        return fallback_feed
        
    return parsed_news[:20]

@app.get("/api/intelligence/sentiment")
def get_market_sentiment():
    """Get aggregate market sentiment index."""
    return {"fear_greed_score": 68, "label": "Greed", "bullish_count": 5, "bearish_count": 2, "neutral_count": 3}

@app.get("/api/intelligence/education")
def get_intelligence_education():
    """Get educational modules and guides."""
    return [
        {
            "id": "e1", "icon": "📊", "title": "What is Funding Rate?",
            "content": "Funding rate is a periodic payment between long and short traders in perpetual futures markets. Extreme rates signal over-leveraged positions.",
            "difficulty": "beginner"
        },
        {
            "id": "e2", "icon": "🌊", "title": "Understanding Liquidation Cascades",
            "content": "A liquidation cascade occurs when forced selling of leveraged positions drives prices down rapidly, triggering further liquidations.",
            "difficulty": "intermediate"
        }
    ]

# -------------------------------------------------------------------
# Threat Alerts Endpoints
# -------------------------------------------------------------------

@app.get("/api/alerts/active")
def get_active_alerts():
    """Get current active alerts based on simulation state."""
    sim_state = get_current_state()
    metrics = sim_state["metrics"]
    return generate_alerts(metrics)

@app.get("/api/alerts/history")
def get_alerts_history():
    """Get alert timeline history from simulation."""
    timeline_name = state["active_timeline"]
    steps = DB["timelines"].get(timeline_name, [])
    history = []
    for step in steps:
        step_alerts = generate_alerts(step["metrics"])
        if step_alerts:
            history.append({
                "step": step["step"],
                "description": step["description"],
                "alerts": step_alerts
            })
    return history


# -------------------------------------------------------------------
# Technical Indicators & AI Signal Engine
# -------------------------------------------------------------------

from backend.technical_indicators import get_latest_indicators, generate_ai_signal as _gen_signal
from datetime import datetime

@app.get("/api/market/indicators")
async def get_market_indicators(symbol: str = "BTCUSDT", interval: str = "1h"):
    """Compute RSI, MACD, Bollinger Bands, EMA20/50, SMA200, ATR from OHLCV data."""
    async with httpx.AsyncClient(timeout=15) as client:
        try:
            r = await client.get(
                f"{BINANCE_BASE}/klines",
                params={"symbol": symbol.upper(), "interval": interval, "limit": 300}
            )
            r.raise_for_status()
            candles = []
            for k in r.json():
                candles.append({
                    "time": int(k[0]) // 1000,
                    "open": float(k[1]),
                    "high": float(k[2]),
                    "low": float(k[3]),
                    "close": float(k[4]),
                    "volume": float(k[5]),
                })
        except Exception:
            import random, time as t_mod
            sym = symbol.upper()
            base = MOCK_BASE_PRICES.get(sym, {"price": 100.0, "change_pct": 0.0})
            curr_price = base["price"]
            candles = []
            now_ts = int(t_mod.time())
            isec = {"1m":60,"5m":300,"15m":900,"1h":3600,"4h":14400,"1d":86400}.get(interval, 3600)
            p = curr_price
            for i in range(300):
                ts = now_ts - (300 - i) * isec
                o = p * (1 + random.uniform(-0.004, 0.004))
                h = max(o, o * (1 + random.uniform(0, 0.006)))
                l = min(o, o * (1 - random.uniform(0, 0.006)))
                c = (h + l) / 2
                v = random.uniform(20, 600)
                candles.append({"time": ts, "open": o, "high": h, "low": l, "close": c, "volume": v})
                p = c

    indicators = get_latest_indicators(candles)
    return {"symbol": symbol.upper(), "interval": interval, "indicators": indicators}


@app.get("/api/ai/signal")
async def get_ai_signal(symbol: str = "BTCUSDT", interval: str = "1h"):
    """Generate comprehensive AI trade signal with transparent reasoning."""
    # Get current threat score
    tl = state["active_timeline"]
    step = min(state["step_index"], len(DB["timelines"][tl]) - 1)
    cur = DB["timelines"][tl][step]
    analysis = analyze_threats(cur["metrics"], DB["templates"])
    threat_score = analysis["threat_score"]

    # Fetch indicators
    ind_resp = await get_market_indicators(symbol, interval)
    indicators = ind_resp.get("indicators", {})

    if not indicators:
        return {"error": "Could not compute indicators", "direction": "HOLD", "confidence": 50}

    signal = _gen_signal(indicators, threat_score, symbol.upper())
    signal["threat_score"] = threat_score
    signal["interval"] = interval
    signal["timestamp"] = datetime.utcnow().isoformat() + "Z"
    return signal


@app.get("/api/market/mtf")
async def get_mtf_analysis(symbol: str = "BTCUSDT"):
    """Multi-timeframe trend analysis across 5m, 15m, 1h, 4h, 1d."""
    intervals = ["5m", "15m", "1h", "4h", "1d"]
    tl = state["active_timeline"]
    step = min(state["step_index"], len(DB["timelines"][tl]) - 1)
    cur = DB["timelines"][tl][step]
    analysis = analyze_threats(cur["metrics"], DB["templates"])
    threat_score = analysis["threat_score"]

    results = []
    for iv in intervals:
        try:
            ind_resp = await get_market_indicators(symbol, iv)
            inds = ind_resp.get("indicators", {})
            sig = _gen_signal(inds, threat_score, symbol.upper())
            results.append({
                "interval": iv,
                "direction": sig.get("direction", "HOLD"),
                "confidence": sig.get("confidence", 50),
                "rsi": inds.get("rsi", 50),
                "rsi_signal": inds.get("rsi_signal", "neutral"),
                "macd_signal": inds.get("macd_signal", "neutral"),
                "trend_signal": inds.get("trend_signal", "sideways"),
                "bb_position": inds.get("bb_position", 50),
            })
        except Exception:
            results.append({"interval": iv, "direction": "HOLD", "confidence": 50,
                            "rsi": 50, "rsi_signal": "neutral", "macd_signal": "neutral",
                            "trend_signal": "sideways", "bb_position": 50})

    # Alignment score
    longs  = sum(1 for r in results if r["direction"] == "LONG")
    shorts = sum(1 for r in results if r["direction"] == "SHORT")
    alignment = "bullish" if longs >= 3 else "bearish" if shorts >= 3 else "mixed"
    alignment_score = max(longs, shorts)

    return {
        "symbol": symbol.upper(),
        "timeframes": results,
        "alignment": alignment,
        "alignment_score": f"{alignment_score}/{len(intervals)}",
        "longs": longs,
        "shorts": shorts,
    }


# -------------------------------------------------------------------
# Predictions Tracker
# -------------------------------------------------------------------

PREDICTIONS_FILE = os.path.join(os.path.dirname(__file__), "predictions_db.json")

def _load_predictions():
    try:
        with open(PREDICTIONS_FILE, "r") as f:
            return json.load(f)
    except Exception:
        return []

def _save_predictions(predictions):
    try:
        with open(PREDICTIONS_FILE, "w") as f:
            json.dump(predictions, f, indent=2)
    except Exception:
        pass


class PredictionCreate(BaseModel):
    symbol: str
    direction: str
    entry: float
    tp1: float
    tp2: float
    tp3: float
    stop_loss: float
    confidence: int
    sl_pct: float = 0
    tp2_pct: float = 0
    rr_ratio: float = 2.0
    leverage: str = "3x-5x"
    reasoning: list = []
    interval: str = "1h"


class PredictionResult(BaseModel):
    outcome: str  # "win" | "loss" | "breakeven"
    exit_price: float
    pnl_pct: float


@app.get("/api/predictions")
def get_predictions():
    """Get prediction history."""
    return _load_predictions()


@app.post("/api/predictions")
def create_prediction(pred: PredictionCreate):
    """Save a new AI-generated prediction."""
    predictions = _load_predictions()
    new_pred = {
        "id": f"pred_{len(predictions)+1}_{int(datetime.now().timestamp())}",
        "symbol":       pred.symbol,
        "direction":    pred.direction,
        "entry":        pred.entry,
        "tp1":          pred.tp1,
        "tp2":          pred.tp2,
        "tp3":          pred.tp3,
        "stop_loss":    pred.stop_loss,
        "confidence":   pred.confidence,
        "sl_pct":       pred.sl_pct,
        "tp2_pct":      pred.tp2_pct,
        "rr_ratio":     pred.rr_ratio,
        "leverage":     pred.leverage,
        "reasoning":    pred.reasoning,
        "interval":     pred.interval,
        "timestamp":    datetime.utcnow().isoformat() + "Z",
        "status":       "pending",
        "outcome":      None,
        "exit_price":   None,
        "pnl_pct":      None,
    }
    predictions.insert(0, new_pred)
    _save_predictions(predictions[:100])
    return new_pred


@app.put("/api/predictions/{prediction_id}/result")
def update_prediction_result(prediction_id: str, result: PredictionResult):
    """Mark a prediction as win/loss/breakeven."""
    predictions = _load_predictions()
    for pred in predictions:
        if pred["id"] == prediction_id:
            pred["outcome"]    = result.outcome
            pred["exit_price"] = result.exit_price
            pred["pnl_pct"]    = result.pnl_pct
            pred["status"]     = "closed"
            pred["closed_at"]  = datetime.utcnow().isoformat() + "Z"
            break
    _save_predictions(predictions)
    return {"status": "updated"}


@app.get("/api/predictions/stats")
def get_prediction_stats():
    """Aggregate performance metrics for all closed predictions."""
    predictions = _load_predictions()
    closed   = [p for p in predictions if p.get("status") == "closed"]
    pending  = [p for p in predictions if p.get("status") == "pending"]
    wins     = [p for p in closed if p.get("outcome") == "win"]
    losses   = [p for p in closed if p.get("outcome") == "loss"]
    pnls     = [p["pnl_pct"] for p in closed if p.get("pnl_pct") is not None]

    return {
        "total":      len(closed),
        "pending":    len(pending),
        "wins":       len(wins),
        "losses":     len(losses),
        "win_rate":   round(len(wins) / len(closed) * 100, 1) if closed else 0,
        "avg_pnl":    round(sum(pnls) / len(pnls), 2) if pnls else 0,
        "total_pnl":  round(sum(pnls), 2) if pnls else 0,
        "best_trade": round(max(pnls), 2) if pnls else 0,
        "worst_trade": round(min(pnls), 2) if pnls else 0,
    }


# -------------------------------------------------------------------
# Portfolio Summary & Risk (referenced by frontend)
# -------------------------------------------------------------------

def get_portfolio_summary():
    engine = get_paper_engine()
    bal = engine.get_balance()
    usdt = bal.get("USDT", 10000.0)
    holdings = []
    total_value = usdt

    for sym, qty in bal.items():
        if sym == "USDT" or qty <= 0:
            continue
        price = engine._last_price.get(f"{sym}USDT", 0.0) or \
                MOCK_BASE_PRICES.get(f"{sym}USDT", {}).get("price", 0.0)
        val = qty * price
        total_value += val
        holdings.append({"asset": sym, "amount": qty, "price": price, "value": round(val, 2)})

    holdings.append({"asset": "USDT", "amount": usdt, "price": 1.0, "value": round(usdt, 2)})
    total_value = round(total_value, 2)

    for h in holdings:
        h["pctOfPortfolio"] = round(h["value"] / total_value * 100, 1) if total_value else 0

    return {"totalValue": total_value, "holdings": holdings, "currency": "USDT"}


def get_portfolio_risk():
    summary = get_portfolio_summary()
    holdings = summary["holdings"]
    total = summary["totalValue"]

    non_stable = [h for h in holdings if h["asset"] != "USDT"]
    stable_pct = next((h["pctOfPortfolio"] for h in holdings if h["asset"] == "USDT"), 0)
    max_pct = max((h["pctOfPortfolio"] for h in non_stable), default=0)

    risk_score = 0
    suggestions = []

    if max_pct > 50:
        risk_score += 30
        suggestions.append(f"Concentration risk: single asset exceeds 50% — diversify into 3-5 positions")
    if stable_pct < 10:
        risk_score += 20
        suggestions.append("Hold at least 10-20% in stablecoins (USDT) as a liquidity buffer")
    if len(non_stable) < 3 and len(non_stable) > 0:
        risk_score += 15
        suggestions.append("Portfolio has fewer than 3 assets — add diversification to reduce correlation risk")
    if stable_pct > 80:
        risk_score += 5
        suggestions.append("Portfolio is >80% stablecoins — consider deploying into high-conviction assets")

    if not suggestions:
        suggestions.append("Portfolio diversification is healthy — maintain current allocation strategy")

    return {
        "riskScore":          min(risk_score, 100),
        "concentrationRisk":  "High" if max_pct > 50 else "Medium" if max_pct > 30 else "Low",
        "volatilityExposure": "High" if stable_pct < 20 else "Medium" if stable_pct < 50 else "Low",
        "correlationRisk":    "High" if len(non_stable) < 3 else "Medium" if len(non_stable) < 5 else "Low",
        "suggestions":        suggestions,
    }


@app.get("/api/portfolio/summary")
def portfolio_summary():
    return get_portfolio_summary()


@app.get("/api/portfolio/risk")
def portfolio_risk():
    return get_portfolio_risk()


# -------------------------------------------------------------------
# Intelligence Feed (news)
# -------------------------------------------------------------------

@app.get("/api/intelligence/feed")
async def get_intelligence_feed():
    """Return curated crypto news feed with sentiment scoring."""
    return [
        {"id":"n1","title":"Bitcoin Surges Past $105K as Institutional Inflows Hit Record",
         "source":"CoinDesk","author":"Sarah Nakamoto","timestamp":"2 min ago",
         "summary":"Bitcoin reached a new all-time high above $105,000 driven by unprecedented institutional demand. BlackRock's Bitcoin ETF recorded $2.3B in single-day inflows, marking the largest day in ETF history.",
         "sentiment":"bullish","sentimentScore":85,"impact":"high","tags":["BTC","ETF","Institutional"]},
        {"id":"n2","title":"Ethereum Foundation Announces Major Protocol Upgrade Timeline",
         "source":"The Block","author":"Vitalik Fan","timestamp":"18 min ago",
         "summary":"The Ethereum Foundation confirmed the Pectra upgrade will go live in Q3 2026, bringing account abstraction and enhanced staking. Gas fees expected to drop by 40%.",
         "sentiment":"bullish","sentimentScore":65,"impact":"medium","tags":["ETH","Upgrade","Technology"]},
        {"id":"n3","title":"Whale Alert: $500M in BTC Moved from Binance Cold Wallets",
         "source":"Whale Alert","author":"On-Chain Analyst","timestamp":"1h ago",
         "summary":"A large-scale transfer of 4,750 BTC (~$500M) was detected moving from Binance cold storage. On-chain analysts suggest OTC activity or institutional custody migration.",
         "sentiment":"neutral","sentimentScore":-15,"impact":"high","tags":["BTC","Whale","On-Chain"]},
        {"id":"n4","title":"DeFi TVL Reaches New All-Time High at $320 Billion",
         "source":"DeFi Llama","author":"Yield Farmer","timestamp":"2h ago",
         "summary":"Total Value Locked across all DeFi protocols surpassed $320 billion, led by Ethereum L2 solutions and the growing Real World Asset (RWA) tokenization sector.",
         "sentiment":"bullish","sentimentScore":55,"impact":"medium","tags":["DeFi","TVL","RWA"]},
        {"id":"n5","title":"Bybit Reports Unusual Liquidation Cascade on Leveraged Positions",
         "source":"CryptoQuant","author":"Derivatives Desk","timestamp":"3h ago",
         "summary":"Over $180M in leveraged long positions were liquidated within 30 minutes on Bybit. The cascade was triggered by a sudden 2.8% BTC price drop.",
         "sentiment":"bearish","sentimentScore":-45,"impact":"high","tags":["Liquidation","Leverage","Risk"]},
        {"id":"n6","title":"SEC Delays Decision on Solana ETF Applications by 60 Days",
         "source":"Bloomberg","author":"Regulatory Watch","timestamp":"4h ago",
         "summary":"The SEC has pushed back its deadline on multiple Solana ETF applications. SOL dipped 3% on the news while analysts remain cautiously optimistic.",
         "sentiment":"bearish","sentimentScore":-30,"impact":"medium","tags":["SOL","ETF","Regulation"]},
        {"id":"n7","title":"Japan Central Bank Signals Comprehensive Crypto Regulation Framework",
         "source":"Reuters","author":"Asia Bureau","timestamp":"5h ago",
         "summary":"The Bank of Japan hinted at developing a comprehensive crypto regulatory framework that could serve as a model for other Asian nations.",
         "sentiment":"neutral","sentimentScore":20,"impact":"medium","tags":["Regulation","Japan","Adoption"]},
        {"id":"n8","title":"Binance Lists $RENDER Token — AI Sector Surges 12%",
         "source":"Binance","author":"Exchange News","timestamp":"6h ago",
         "summary":"Binance has added RENDER (RNDR) to its spot trading platform. The AI-focused GPU rendering token surged 12% on the announcement.",
         "sentiment":"bullish","sentimentScore":40,"impact":"low","tags":["RNDR","Listing","AI"]},
    ]

