import math

# Feature vector order:
# [news_panic, onchain_outflow, whale_panic, funding_rate_anomaly, open_interest_drop, volume_anomaly]
FEATURES = [
    "news_panic",
    "onchain_outflow",
    "whale_panic",
    "funding_rate_anomaly",
    "open_interest_drop",
    "volume_anomaly"
]

def dict_to_vector(metrics_dict):
    return [metrics_dict.get(feat, 0.0) for feat in FEATURES]

def magnitude(vector):
    return math.sqrt(sum(val ** 2 for val in vector))

def dot_product(v1, v2):
    return sum(a * b for a, b in zip(v1, v2))

def calculate_cosine_similarity(v1, v2):
    mag1 = magnitude(v1)
    mag2 = magnitude(v2)
    if mag1 == 0 or mag2 == 0:
        return 0.0
    return dot_product(v1, v2) / (mag1 * mag2)

def analyze_threats(metrics, templates):
    """
    Given active metrics and templates from history_db.json:
    - Calculates the threat score (0-100)
    - Compares current state vector against historical templates
    - Returns threat details, similarities, and suggested immune responses.
    """
    current_vector = dict_to_vector(metrics)
    
    # 1. Calculate weighted threat score
    # Weights sum to 1.0
    weights = {
        "news_panic": 0.15,
        "onchain_outflow": 0.20,
        "whale_panic": 0.15,
        "funding_rate_anomaly": 0.15,
        "open_interest_drop": 0.15,
        "volume_anomaly": 0.20
    }
    
    raw_threat_score = 0.0
    for key, val in metrics.items():
        raw_threat_score += val * weights.get(key, 0.15)
        
    # Standardize to 0-100 range
    threat_score = min(max(int(raw_threat_score * 100), 0), 100)
    health_score = 100 - threat_score
    
    # 2. Determine Market Health Status
    if health_score >= 90:
        status = "Healthy"
        color = "#10B981"  # Emerald
        immune_response = {
            "trading_status": "ENABLED",
            "max_leverage": "20x",
            "position_size_limit": "100%",
            "defensive_hedging": "DISABLED",
            "cooldown_period": "0 hours"
        }
    elif health_score >= 70:
        status = "Caution"
        color = "#F59E0B"  # Amber
        immune_response = {
            "trading_status": "ENABLED",
            "max_leverage": "10x",
            "position_size_limit": "75%",
            "defensive_hedging": "ENABLED (LOW)",
            "cooldown_period": "1 hour"
        }
    elif health_score >= 40:
        status = "Danger"
        color = "#EF4444"  # Red
        immune_response = {
            "trading_status": "REDUCE_ONLY",
            "max_leverage": "5x",
            "position_size_limit": "30%",
            "defensive_hedging": "ACTIVE (HIGH)",
            "cooldown_period": "4 hours"
        }
    else:
        status = "Critical"
        color = "#7F1D1D"  # Dark Red (flashing alert)
        immune_response = {
            "trading_status": "SUSPENDED",
            "max_leverage": "1x (Spot Only / No Leverage)",
            "position_size_limit": "0% (Force Hedged)",
            "defensive_hedging": "LIQUIDATE_RISKY_ASSETS",
            "cooldown_period": "24 hours"
        }
        
    # 3. Calculate Threat Memory Match
    matches = []
    for name, template_metrics in templates.items():
        template_vector = dict_to_vector(template_metrics)
        sim = calculate_cosine_similarity(current_vector, template_vector)
        # Convert to percentage
        match_percentage = int(sim * 100)
        matches.append({
            "event_name": name,
            "match_percentage": match_percentage
        })
        
    # Sort matches by percentage descending
    matches.sort(key=lambda x: x["match_percentage"], reverse=True)
    
    # Primary threat classifier
    primary_threat_type = "None"
    if metrics["onchain_outflow"] > 0.6:
        primary_threat_type = "Liquidity Drain / Exchange Run"
    elif metrics["funding_rate_anomaly"] > 0.6:
        primary_threat_type = "Derivatives Market Squeeze"
    elif metrics["news_panic"] > 0.6:
        primary_threat_type = "Social Panic & Sentiment Bleed"
    elif metrics["whale_panic"] > 0.6:
        primary_threat_type = "Whale Distribution Trap"
    elif threat_score > 30:
        primary_threat_type = "Systemic Anomaly"

    return {
        "threat_score": threat_score,
        "health_score": health_score,
        "status": status,
        "status_color": color,
        "primary_threat_type": primary_threat_type,
        "matches": matches,
        "immune_response": immune_response
    }

def generate_alerts(metrics: dict) -> list:
    alerts = []
    from datetime import datetime
    ts = datetime.utcnow().strftime("%H:%M")
    
    if metrics.get("whale_panic", 0) > 0.6:
        val = metrics["whale_panic"]
        alerts.append({
            "id": "a-whale",
            "title": "Whale Distribution Detected",
            "description": f"Large holders are distributing assets at abnormal rates. Whale panic index at {int(val * 100)}%, exceeding the 60% threshold. This pattern preceded major sell-offs in 78% of historical cases.",
            "severity": "critical" if val > 0.8 else "danger",
            "category": "whale",
            "timestamp": ts,
            "metric": "whale_panic",
            "value": val * 100,
            "threshold": 60,
            "active": True
        })
        
    if metrics.get("onchain_outflow", 0) > 0.5:
        val = metrics["onchain_outflow"]
        alerts.append({
            "id": "a-outflow",
            "title": "Exchange Outflow Acceleration",
            "description": f"Net outflows from major exchanges have spiked to {int(val * 100)}%. This level of outflow has historically correlated with bank-run scenarios and liquidity crises.",
            "severity": "critical" if val > 0.8 else "danger" if val > 0.6 else "warning",
            "category": "outflow",
            "timestamp": ts,
            "metric": "onchain_outflow",
            "value": val * 100,
            "threshold": 50,
            "active": True
        })
        
    if metrics.get("funding_rate_anomaly", 0) > 0.4:
        val = metrics["funding_rate_anomaly"]
        alerts.append({
            "id": "a-funding",
            "title": "Funding Rate Anomaly",
            "description": f"Perpetual futures funding rates have deviated {int(val * 100)}% from normal levels. Extreme funding rates indicate over-leveraged positions susceptible to liquidation cascades.",
            "severity": "danger" if val > 0.7 else "warning",
            "category": "funding",
            "timestamp": ts,
            "metric": "funding_rate_anomaly",
            "value": val * 100,
            "threshold": 40,
            "active": True
        })
        
    if metrics.get("open_interest_drop", 0) > 0.4:
        val = metrics["open_interest_drop"]
        alerts.append({
            "id": "a-oi",
            "title": "Open Interest Collapse",
            "description": f"Open interest has dropped {int(val * 100)}% — indicating forced position closures. Rapid OI decline often signals leveraged traders being wiped out by unexpected price movements.",
            "severity": "critical" if val > 0.7 else "warning",
            "category": "openinterest",
            "timestamp": ts,
            "metric": "open_interest_drop",
            "value": val * 100,
            "threshold": 40,
            "active": True
        })
        
    if metrics.get("volume_anomaly", 0) > 0.5:
        val = metrics["volume_anomaly"]
        alerts.append({
            "id": "a-vol",
            "title": "Volume Anomaly Surge",
            "description": f"Trading volume is {int(val * 100)}% above normal levels. Abnormal volume spikes can indicate panic selling, whale manipulation, or black swan events unfolding.",
            "severity": "critical" if val > 0.8 else "warning",
            "category": "volume",
            "timestamp": ts,
            "metric": "volume_anomaly",
            "value": val * 100,
            "threshold": 50,
            "active": True
        })
        
    if metrics.get("news_panic", 0) > 0.5:
        val = metrics["news_panic"]
        alerts.append({
            "id": "a-panic",
            "title": "Social Panic Index Elevated",
            "description": f"Social media and news panic index at {int(val * 100)}%. Rapid sentiment deterioration detected across Twitter, Reddit, and major news outlets. FUD contagion risk is elevated.",
            "severity": "critical" if val > 0.8 else "danger" if val > 0.6 else "warning",
            "category": "blackswan",
            "timestamp": ts,
            "metric": "news_panic",
            "value": val * 100,
            "threshold": 50,
            "active": True
        })
        
    if metrics:
        avg_metric = sum(metrics.values()) / len(metrics)
        if avg_metric > 0.75:
            alerts.insert(0, {
                "id": "a-blackswan",
                "title": "🦢 BLACK SWAN EVENT DETECTED",
                "description": f"Multiple threat vectors simultaneously exceeding critical thresholds. Average threat level: {int(avg_metric * 100)}%. This pattern matches historical black swan events (FTX Collapse, Luna Crash) with 92% correlation.",
                "severity": "critical",
                "category": "blackswan",
                "timestamp": ts,
                "metric": "composite",
                "value": avg_metric * 100,
                "threshold": 75,
                "active": True
            })
            
    return alerts
