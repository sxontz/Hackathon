// CommandCenter.tsx - Core dashboard for Sentinel AI Crypto Intelligence OS
import React, { useState } from 'react';
import './CommandCenter.css';

interface Metrics {
  news_panic: number;
  onchain_outflow: number;
  whale_panic: number;
  funding_rate_anomaly: number;
  open_interest_drop: number;
  volume_anomaly: number;
}

interface Match {
  event_name: string;
  match_percentage: number;
}

interface ImmuneResponse {
  trading_status: string;
  max_leverage: string;
  position_size_limit: string;
  defensive_hedging: string;
  cooldown_period: string;
}

interface Analysis {
  threat_score: number;
  health_score: number;
  status: string;
  status_color: string;
  primary_threat_type: string;
  matches: Match[];
  immune_response: ImmuneResponse;
}

interface ChatMessage {
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
}

interface CommandCenterProps {
  metrics: Metrics;
  threatScore: number;
  healthScore: number;
  status: string;
  analysis: Analysis;
  currentPrices: Record<string, number>;
  onSelectSymbol: (sym: string) => void;
  activeSymbol: string;
  chatMessages: ChatMessage[];
  onSendChat: (msg: string) => void;
  isTyping: boolean;
}

export function CommandCenter({
  metrics,
  threatScore,
  healthScore,
  status,
  analysis,
  currentPrices,
  onSelectSymbol,
  activeSymbol,
  chatMessages,
  onSendChat,
  isTyping,
}: CommandCenterProps) {
  // Local state
  const [selectedThreat, setSelectedThreat] = useState<string>('whale');
  const [exchangeFilter, setExchangeFilter] = useState<string>('all');
  const [connectedExchange, setConnectedExchange] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [selectedExchange, setSelectedExchange] = useState('binance');
  const [chatInput, setChatInput] = useState('');

  // 1. Calculate regime, confidence & recommendations based on threat score
  const marketRegime = threatScore >= 70 ? 'Extreme Bearish Panic' : threatScore >= 40 ? 'High Volatility Range' : 'Stable Bullish Accumulation';
  const confidenceScore = Math.max(98 - Math.abs(threatScore - 20) * 0.4, 60).toFixed(0);
  const recommendedExposure = threatScore >= 70 ? '0-15% (Defensive Hedged)' : threatScore >= 40 ? '30-55% (DCA Accumulate)' : '75-95% (Spot/Long Allocation)';

  // 2. Multi-exchange price logic
  const EXCHANGES = ['binance', 'bitget', 'bybit', 'okx', 'coinbase'];
  const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT', 'AVAXUSDT', 'DOTUSDT', 'MATICUSDT'];

  const getExchangePrice = (symbol: string, exchange: string) => {
    const basePrice = currentPrices[symbol] || 0;
    if (basePrice === 0) return 0;
    
    // Hash-based seed for exchange offset consistency
    let seed = 0;
    for (let i = 0; i < exchange.length; i++) seed += exchange.charCodeAt(i);
    for (let i = 0; i < symbol.length; i++) seed += symbol.charCodeAt(i);
    
    const offsetPercent = ((seed % 7) - 3) * 0.0003; // e.g. -0.09% to +0.09% difference
    return basePrice * (1 + offsetPercent);
  };

  // 3. Social Intelligence Feed Items generator
  const getSocialFeed = () => {
    const list = [];
    const ts = (minusMins: number) => {
      const d = new Date();
      d.setMinutes(d.getMinutes() - minusMins);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    if (metrics.whale_panic > 0.4) {
      list.push({
        id: 's1',
        title: '🚨 Whale Wallet Outflows Spiking',
        category: 'whale',
        severity: metrics.whale_panic > 0.75 ? 'critical' : 'danger',
        analysis: 'Wallets holding > 10,000 BTC are distributing reserves. Net flow negative.',
        impact: 'Heavy sell pressure, potential support breaks.',
        time: ts(2),
      });
    } else {
      list.push({
        id: 's1-normal',
        title: '🟢 Whale Wallets in Accumulation Mode',
        category: 'whale',
        severity: 'info',
        analysis: 'Institutional wallets showing steady accumulation patterns over the last 24 hours.',
        impact: 'Strong structural support building.',
        time: ts(4),
      });
    }

    if (metrics.funding_rate_anomaly > 0.4) {
      list.push({
        id: 's2',
        title: '⚠️ Funding Rate Spike on Majors',
        category: 'funding',
        severity: 'warning',
        analysis: 'Binance and Bybit perpetual funding rates are entering anomalous positive levels.',
        impact: 'High leverage squeeze risk if prices slide.',
        time: ts(12),
      });
    }

    if (metrics.onchain_outflow > 0.5) {
      list.push({
        id: 's3',
        title: '🚨 Rapid Exchange Reserve Withdrawals',
        category: 'outflow',
        severity: 'danger',
        analysis: 'Over $350M in crypto leaving main exchanges in single-block transactions.',
        impact: 'Sign of long-term holding migration. Bullish mid-term.',
        time: ts(22),
      });
    }

    if (metrics.volume_anomaly > 0.6) {
      list.push({
        id: 's4',
        title: '🔥 Volumetric Anomaly Detected',
        category: 'volume',
        severity: 'warning',
        analysis: 'SOL and ETH volumes spiked 3.2x normal deviation limits.',
        impact: 'High immediate volatility expected.',
        time: ts(35),
      });
    }

    return list;
  };

  const socialEvents = getSocialFeed();

  // 4. Interactive Threat Detection details
  const THREATS_CONFIG = [
    {
      key: 'whale',
      title: 'Whale Distribution Risk',
      score: Math.round(metrics.whale_panic * 100),
      trend: metrics.whale_panic > 0.55 ? 'UP' : metrics.whale_panic < 0.25 ? 'DOWN' : 'STABLE',
      history: 'ftx_collapse',
      desc: 'Measures the rate of wallets holding substantial assets moving tokens to exchange deposit addresses.',
      icon: '🐋',
    },
    {
      key: 'funding',
      title: 'Funding Anomaly Risk',
      score: Math.round(metrics.funding_rate_anomaly * 100),
      trend: metrics.funding_rate_anomaly > 0.6 ? 'UP' : 'STABLE',
      history: 'terra_luna',
      desc: 'Detects extreme deviations in derivatives funding rates signaling massive long or short leverage concentration.',
      icon: '📊',
    },
    {
      key: 'liquidation',
      title: 'Liquidation Risk',
      score: Math.round(metrics.open_interest_drop * 100),
      trend: metrics.open_interest_drop > 0.5 ? 'UP' : 'DOWN',
      history: 'covid_crash',
      desc: 'Analyzes near-order book debt and open interest leverage ratios to predict cascade liquidations.',
      icon: '💥',
    },
    {
      key: 'news',
      title: 'News Panic Risk',
      score: Math.round(metrics.news_panic * 100),
      trend: metrics.news_panic > 0.6 ? 'UP' : 'STABLE',
      history: 'ftx_collapse',
      desc: 'Sentiment NLP score processed across news nodes, social streams, and FUD panic indicators.',
      icon: '📰',
    },
    {
      key: 'volume',
      title: 'Volume Manipulation',
      score: Math.round(metrics.volume_anomaly * 100),
      trend: metrics.volume_anomaly > 0.7 ? 'UP' : 'DOWN',
      history: 'china_mining',
      desc: 'Identifies spoofing wall patterns, wash trades, and volume anomalies across exchanges.',
      icon: '📈',
    },
    {
      key: 'onchain',
      title: 'On-Chain Flow Risk',
      score: Math.round(metrics.onchain_outflow * 100),
      trend: metrics.onchain_outflow > 0.6 ? 'UP' : 'DOWN',
      history: 'ftx_collapse',
      desc: 'Tracks large scale token migrations, bridge outflows, and exchange reserve declines in real time.',
      icon: '🏦',
    },
  ];

  const activeThreatDetail = THREATS_CONFIG.find(t => t.key === selectedThreat) || THREATS_CONFIG[0];

  // 5. Opportunities calculations
  const OPPORTUNITIES = [
    { coin: 'BTC', name: 'Bitcoin', confidence: 88, risk: 'Low', regime: 'Bullish Breakout', summary: 'Macro momentum remains high. Stable support at $102K, recommended DCA.', score: Math.round(88 - threatScore * 0.2) },
    { coin: 'ETH', name: 'Ethereum', confidence: 82, risk: 'Low', regime: 'Staking Inflows', summary: 'Pectra catalyst approaching. High accumulation by long-term addresses.', score: Math.round(82 - threatScore * 0.1) },
    { coin: 'SOL', name: 'Solana', confidence: 74, risk: 'Medium', regime: 'OI Expansion', summary: 'Open interest spikes indicate short squeeze potential. Watch entry.', score: Math.round(74 - threatScore * 0.3) },
    { coin: 'BNB', name: 'BNB Chain', confidence: 68, risk: 'Medium', regime: 'Neutral Range', summary: 'Trading range bound. Launchpool utilities holding current floors.', score: Math.round(68 - threatScore * 0.1) },
  ];

  // 6. Connect exchange account
  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !apiSecret.trim()) return;
    setConnectedExchange(selectedExchange);
    setApiKey('');
    setApiSecret('');
  };

  // 7. Quick Chat Prompts
  const QUICK_PROMPTS = [
    'Should I buy BTC right now?',
    'Give me a trade setup for ETH',
    'What leverage should I use?',
    'What are the TP and SL?',
    'How much should I invest?',
    'Explain funding rate risk',
  ];

  const handleQuickPrompt = (p: string) => {
    onSendChat(p);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput.trim());
    setChatInput('');
  };

  const formatPrice = (p: number) => {
    if (p > 1000) return p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (p < 0.1) return p.toFixed(5);
    return p.toFixed(2);
  };

  const getThreatColor = (score: number) => {
    if (score >= 70) return 'var(--color-danger)';
    if (score >= 40) return 'var(--color-warning)';
    return 'var(--color-success)';
  };

  return (
    <div className="command-center-container">
      {/* 1. HERO SECTION: AI Market Command Center */}
      <div className="cc-hero-grid">
        {/* Risk Dial Card */}
        <div className="cc-card cc-hero-left">
          <div className="cc-section-title">System Risk Overview</div>
          <div className={`cc-hero-status-glow cc-status-${status.toLowerCase().replace(' ', '-')}`}>
            Market Status: {status}
          </div>
          <svg viewBox="0 0 120 120" style={{ width: 140, height: 140 }}>
            <circle cx="60" cy="60" r="50" fill="none" stroke="#1b2026" strokeWidth="8" />
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke={getThreatColor(threatScore)}
              strokeWidth="8"
              strokeDasharray={`${threatScore * 3.14} 314`}
              strokeLinecap="round"
              transform="rotate(-90 60 60)"
              style={{ transition: 'stroke-dasharray 0.8s ease-in-out' }}
            />
            <text x="60" y="56" textAnchor="middle" fill="#eaecef" fontSize="20" fontWeight="800">
              {threatScore}%
            </text>
            <text x="60" y="74" textAnchor="middle" fill="#848e9c" fontSize="8" fontWeight="600">
              RISK INDEX
            </text>
          </svg>
        </div>

        {/* AI Summary Card */}
        <div className="cc-card cc-hero-summary-card">
          <div>
            <div className="cc-section-title">🤖 AI Agent Market Assessment</div>
            <div className="cc-hero-summary-text">
              "Market conditions currently reside in a state of <strong>{marketRegime}</strong>. The Sentinel AI Engine reports 
              an aggregate risk score of <strong>{threatScore}%</strong>. The primary active vector is 
              <strong> {analysis.primary_threat_type}</strong>. Automated bots should adjust leverage to 
              <strong> {analysis.immune_response.max_leverage}</strong> with recommended overall exposure capped 
              at <strong>{recommendedExposure}</strong>."
            </div>
          </div>
          <div className="cc-hero-metadata-grid">
            <div className="cc-hero-metadata-item">
              <span className="cc-hero-meta-label">Health Score</span>
              <span className="cc-hero-meta-val" style={{ color: 'var(--color-success)' }}>
                {healthScore}%
              </span>
            </div>
            <div className="cc-hero-metadata-item">
              <span className="cc-hero-meta-label">Confidence</span>
              <span className="cc-hero-meta-val" style={{ color: 'var(--color-primary)' }}>
                {confidenceScore}%
              </span>
            </div>
            <div className="cc-hero-metadata-item">
              <span className="cc-hero-meta-label">Regime</span>
              <span className="cc-hero-meta-val">{threatScore >= 40 ? 'Volatility' : 'Accumulation'}</span>
            </div>
            <div className="cc-hero-metadata-item">
              <span className="cc-hero-meta-label">Risk Level</span>
              <span className="cc-hero-meta-val" style={{ color: getThreatColor(threatScore) }}>
                {threatScore >= 70 ? 'High' : threatScore >= 40 ? 'Moderate' : 'Low'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. LIVE MARKET INTELLIGENCE FEED */}
      <div className="cc-card cc-market-feed">
        <div className="cc-section-title">
          🌐 Multi-Exchange Ticker Feed
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
            {[
              { id: 'all', label: 'All', logo: '' },
              { id: 'binance', label: 'Binance', logo: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/270.png' },
              { id: 'bitget', label: 'Bitget', logo: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/513.png' },
              { id: 'bybit', label: 'Bybit', logo: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/521.png' },
              { id: 'okx', label: 'OKX', logo: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/302.png' },
              { id: 'coinbase', label: 'Coinbase', logo: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/89.png' },
            ].map(ex => (
              <button
                key={ex.id}
                onClick={() => setExchangeFilter(ex.id)}
                style={{
                  background: exchangeFilter === ex.id ? 'var(--bg-tertiary)' : 'transparent',
                  border: exchangeFilter === ex.id ? '1px solid var(--color-primary)' : '1px solid rgba(255,255,255,0.05)',
                  color: exchangeFilter === ex.id ? 'var(--color-primary)' : 'var(--text-muted)',
                  fontSize: 9,
                  padding: '3px 8px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {ex.logo && <img src={ex.logo} alt={ex.label} style={{ width: 14, height: 14, borderRadius: '50%' }} />}
                {ex.label}
              </button>
            ))}
          </div>
        </div>
        <div className="cc-market-exchange-row">
          <div className="cc-exchange-ticker-grid">
            {SYMBOLS.map(sym => {
              const activeExchanges = exchangeFilter === 'all' ? EXCHANGES : [exchangeFilter];
              return activeExchanges.map(ex => {
                const price = getExchangePrice(sym, ex);
                if (price === 0) return null;
                const change24h = sym.startsWith('BTC') ? 2.45 : sym.startsWith('ETH') ? 1.82 : sym.startsWith('SOL') ? 4.60 : -0.52;
                return (
                  <div
                    key={`${sym}-${ex}`}
                    className={`cc-ticker-cell ${sym === activeSymbol ? 'cc-threat-card-active' : ''}`}
                    onClick={() => onSelectSymbol(sym)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="cc-ticker-top">
                      <span>{sym.replace('USDT', '')}</span>
                      <span style={{ color: change24h >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                        {change24h >= 0 ? '+' : ''}{change24h}%
                      </span>
                    </div>
                    <div className="cc-ticker-price">${formatPrice(price)}</div>
                    <div className="cc-ticker-exchange-tag">{ex}</div>
                  </div>
                );
              });
            })}
          </div>
        </div>
      </div>

      {/* THREE COLUMN GRID: Threat Detection, Memory Match, Opportunities */}
      <div className="cc-three-col-row">
        {/* 4. Threat Detection Center */}
        <div className="cc-card">
          <div className="cc-section-title">🛡️ Threat Vectors</div>
          <div className="cc-threat-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            {THREATS_CONFIG.map(t => (
              <div
                key={t.key}
                className={`cc-threat-card ${selectedThreat === t.key ? 'cc-threat-card-active' : ''}`}
                onClick={() => setSelectedThreat(t.key)}
              >
                <div className="cc-threat-header">
                  <span className="cc-threat-title-wrap">
                    {t.icon} {t.title.replace(' Risk', '').replace(' Manipulation', '')}
                  </span>
                  <span className={`cc-threat-trend cc-trend-${t.trend.toLowerCase()}`}>
                    {t.trend === 'UP' ? '▲' : t.trend === 'DOWN' ? '▼' : '■'}
                  </span>
                </div>
                <div className="cc-threat-score-row">
                  <span className="cc-threat-score-val" style={{ color: getThreatColor(t.score) }}>
                    {t.score}
                  </span>
                  <span className="cc-threat-score-pct">%</span>
                </div>
                <div className="cc-threat-visual-bar">
                  <div
                    className="cc-threat-fill"
                    style={{ width: `${t.score}%`, backgroundColor: getThreatColor(t.score) }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.015)',
              border: '1px solid rgba(255,255,255,0.03)',
              borderRadius: 8,
              padding: 12,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 12, marginBottom: 4, display: 'flex', gap: 6, alignItems: 'center' }}>
              {activeThreatDetail.icon} {activeThreatDetail.title} Details
            </div>
            <div className="cc-threat-explanation">{activeThreatDetail.desc}</div>
            <div className="cc-threat-history-match">
              Matches Event Signature: <strong>{activeThreatDetail.history.toUpperCase().replace('_', ' ')}</strong>
            </div>
          </div>
        </div>

        {/* 5. Historical Threat Memory Engine */}
        <div className="cc-card">
          <div className="cc-section-title">🧠 Historical DNA Memory Match</div>
          <div className="cc-memory-dna-row">
            {analysis.matches.slice(0, 5).map((match, i) => {
              const p = match.match_percentage;
              return (
                <div key={i} className="cc-dna-bar-item">
                  <div className="cc-dna-labels">
                    <span className="cc-dna-event-name">🧬 {match.event_name}</span>
                    <span className="cc-dna-match-pct" style={{ color: getThreatColor(p) }}>
                      {p}%
                    </span>
                  </div>
                  <div className="cc-dna-track">
                    <div className="cc-dna-fill" style={{ width: `${p}%`, backgroundColor: getThreatColor(p) }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 6. AI Trading Opportunities */}
        <div className="cc-card">
          <div className="cc-section-title">🎯 AI Alpha Opportunities</div>
          <div className="cc-opp-list">
            {OPPORTUNITIES.map(opp => (
              <div
                key={opp.coin}
                className={`cc-opp-item ${opp.coin + 'USDT' === activeSymbol ? 'cc-threat-card-active' : ''}`}
                onClick={() => onSelectSymbol(`${opp.coin}USDT`)}
                style={{ cursor: 'pointer' }}
              >
                <div className="cc-opp-coin">
                  <div className="cc-opp-avatar">{opp.coin.slice(0, 2)}</div>
                  <span className="cc-opp-symbol">{opp.coin}</span>
                </div>
                <div className="cc-opp-confidence">
                  <span className="cc-opp-conf-label">Confidence</span>
                  <div className="cc-opp-conf-bar-wrap">
                    <span className="cc-opp-conf-num">{opp.score}%</span>
                    <div className="cc-opp-conf-bar">
                      <div className="cc-opp-conf-fill" style={{ width: `${opp.score}%` }} />
                    </div>
                  </div>
                </div>
                <div
                  className="cc-opp-risk"
                  style={{
                    color: opp.risk === 'Low' ? 'var(--color-success)' : 'var(--color-warning)',
                    borderColor: opp.risk === 'Low' ? 'rgba(14,203,129,0.1)' : 'rgba(240,185,11,0.1)',
                  }}
                >
                  {opp.risk}
                </div>
                <div className="cc-opp-summary">{opp.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TWO COLUMN GRID: Social intelligence feed + Sentinel AI Chat */}
      <div className="cc-two-col-row">
        {/* 3. AI Social Intelligence Feed */}
        <div className="cc-card">
          <div className="cc-section-title">📡 AI Social telemetry</div>
          <div className="cc-social-feed-container">
            {socialEvents.map(event => (
              <div key={event.id} className={`cc-social-event cc-event-level-${event.severity}`}>
                <div className="cc-event-meta">
                  <span className={`cc-event-badge cc-badge-${event.severity}`}>{event.severity}</span>
                  <span className="cc-event-time">{event.time}</span>
                </div>
                <div className="cc-event-title">{event.title}</div>
                <div className="cc-event-analysis">AI Interpretation: {event.analysis}</div>
                <div className="cc-event-impact-row">
                  <span>Suggested Action: <em>{event.impact}</em></span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 9. Sentinel AI Chat Assistant */}
        <div className="cc-card cc-chat-widget">
          <div>
            <div className="cc-chat-header">
              <span className="cc-chat-avatar">🤖</span>
              <div className="cc-chat-meta">
                <span className="cc-chat-title">Sentinel Tactical Analyst</span>
                <span className="cc-chat-status">● Surveillance Core Online</span>
              </div>
            </div>
            <div className="cc-chat-body">
              {chatMessages.map((msg, i) => (
                <div key={i} className={`cc-chat-msg ${msg.sender === 'user' ? 'cc-msg-user' : 'cc-msg-agent'}`}>
                  <div className="cc-chat-bubble">{msg.text}</div>
                  <span className="cc-chat-time">{msg.timestamp}</span>
                </div>
              ))}
              {isTyping && (
                <div className="cc-chat-msg cc-msg-agent">
                  <div className="cc-chat-bubble cc-chat-typing">
                    <span className="cc-typing-dot" />
                    <span className="cc-typing-dot" />
                    <span className="cc-typing-dot" />
                  </div>
                </div>
              )}
            </div>
          </div>
          <div>
            <div className="cc-chat-prompts-row">
              {QUICK_PROMPTS.map(p => (
                <button key={p} className="cc-chat-prompt-btn" onClick={() => handleQuickPrompt(p)}>
                  {p}
                </button>
              ))}
            </div>
            <form className="cc-chat-input-row" onSubmit={handleChatSubmit}>
              <input
                className="cc-chat-text-input"
                type="text"
                placeholder="Ask Sentinel AI..."
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                disabled={isTyping}
              />
              <button type="submit" className="cc-chat-send" disabled={!chatInput.trim() || isTyping}>
                Send
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* TWO COLUMN ROW: Portfolio Intelligence & Intel Hub (News/Learn) */}
      <div className="cc-two-col-row">
        {/* 7. Portfolio Intelligence */}
        <div className="cc-card">
          <div className="cc-section-title">💼 Portfolio Risk Analytics</div>
          <div className="cc-portfolio-grid">
            {/* Score */}
            <div className="cc-portfolio-mini-score">
              <span className="cc-portfolio-health-val" style={{ color: threatScore >= 70 ? 'var(--color-danger)' : threatScore >= 40 ? 'var(--color-warning)' : 'var(--color-success)' }}>
                {Math.max(100 - threatScore, 12)}
              </span>
              <span className="cc-portfolio-health-label">Portfolio Health Score</span>
            </div>

            {/* Metrics */}
            <div className="cc-portfolio-info-col">
              <div className="cc-portfolio-metric">
                <span>Risk Concentration</span>
                <span className="cc-portfolio-metric-val" style={{ color: threatScore >= 70 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                  {threatScore >= 70 ? 'HIGH (Concentrated in BTC)' : 'MODERATE (Balanced)'}
                </span>
              </div>
              <div className="cc-portfolio-metric">
                <span>Stablecoin Buffer</span>
                <span className="cc-portfolio-metric-val" style={{ color: 'var(--color-primary)' }}>
                  {threatScore >= 70 ? '55% Allocation' : '15% Allocation'}
                </span>
              </div>
              <div className="cc-portfolio-suggest-box">
                {threatScore >= 70
                  ? '💡 Portfolio Warning: High correlated exposure detected. Reallocate 25% of spot assets to USDT immediately to hedge volatility.'
                  : '💡 Allocation Normal: Keep baseline exposures. Market supports multi-asset diversification.'}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 16, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
              Connect API Key to Import Exchanges
            </div>
            {connectedExchange ? (
              <div style={{ fontSize: 12, color: 'var(--color-success)', display: 'flex', gap: 6, alignItems: 'center' }}>
                🟢 Exchange API connected: <strong>{connectedExchange.toUpperCase()}</strong> (Mock Mode)
                <button
                  onClick={() => setConnectedExchange(null)}
                  style={{
                    marginLeft: 'auto',
                    background: 'transparent',
                    border: '1px solid rgba(255,0,85,0.2)',
                    color: 'var(--color-danger)',
                    fontSize: 8,
                    borderRadius: 4,
                    padding: '2px 6px',
                    cursor: 'pointer',
                  }}
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <form className="cc-portfolio-connect-form" onSubmit={handleConnect}>
                <div className="cc-port-connect-row">
                  <select
                    className="cc-port-input"
                    value={selectedExchange}
                    onChange={e => setSelectedExchange(e.target.value)}
                    style={{ flex: 'none', width: '100px' }}
                  >
                    <option value="binance">Binance</option>
                    <option value="bitget">Bitget</option>
                    <option value="bybit">Bybit</option>
                    <option value="okx">OKX</option>
                  </select>
                  <input
                    className="cc-port-input"
                    type="text"
                    placeholder="API Key"
                    value={apiKey}
                    onChange={e => setApiKey(e.target.value)}
                    required
                  />
                  <input
                    className="cc-port-input"
                    type="password"
                    placeholder="API Secret"
                    value={apiSecret}
                    onChange={e => setApiSecret(e.target.value)}
                    required
                  />
                  <button type="submit" className="cc-port-btn">
                    Connect
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* 8. Sentinel Intel Hub (News & Learn) */}
        <div className="cc-card">
          <div className="cc-section-title">📚 Intel & Education Hub</div>
          <div className="cc-intel-grid">
            {/* News */}
            <div className="cc-news-list">
              <div className="cc-news-item">
                <div className="cc-news-header">
                  <span>Reuters</span>
                  <span>5 mins ago</span>
                </div>
                <div className="cc-news-title">BlackRock Files Amends for Multi-Asset ETF Options Trading</div>
                <div className="cc-news-summary">
                  Institutional options trading approval expected by next month. Large institutional capital expected to flow to altcoins.
                </div>
                <div className="cc-news-badges">
                  <span style={{ fontSize: 9, color: 'var(--color-success)', background: 'rgba(14,203,129,0.1)', padding: '1px 4px', borderRadius: 2 }}>
                    🟢 BULLISH (+72)
                  </span>
                  <span style={{ fontSize: 9, color: 'var(--color-primary)', background: 'rgba(0,240,255,0.1)', padding: '1px 4px', borderRadius: 2 }}>
                    ⚡ IMPACT: HIGH
                  </span>
                </div>
              </div>
              <div className="cc-news-item">
                <div className="cc-news-header">
                  <span>CryptoQuant</span>
                  <span>45 mins ago</span>
                </div>
                <div className="cc-news-title">Exchange Inflows Reach Local Highs on BNB & SOL</div>
                <div className="cc-news-summary">
                  Whales deposited 450,000 SOL and 50,000 BNB onto Bybit. Spikes in potential distribution detected on orderbooks.
                </div>
                <div className="cc-news-badges">
                  <span style={{ fontSize: 9, color: 'var(--color-danger)', background: 'rgba(246,70,93,0.1)', padding: '1px 4px', borderRadius: 2 }}>
                    🔴 BEARISH (-48)
                  </span>
                  <span style={{ fontSize: 9, color: 'var(--text-muted)', background: 'rgba(255,255,255,0.05)', padding: '1px 4px', borderRadius: 2 }}>
                    ⚡ IMPACT: MEDIUM
                  </span>
                </div>
              </div>
            </div>

            {/* Learn */}
            <div className="cc-learn-list">
              <div className="cc-learn-item">
                <span className="cc-learn-icon">📊</span>
                <div className="cc-learn-info">
                  <span className="cc-learn-title">What is Funding Rate?</span>
                  <p className="cc-learn-desc">
                    Periodic fee between long and short futures traders. Positive values mean longs pay shorts (bullish sentiment). Negative indicates shorts pay longs (bearish).
                  </p>
                </div>
              </div>
              <div className="cc-learn-item">
                <span className="cc-learn-icon">💥</span>
                <div className="cc-learn-info">
                  <span className="cc-learn-title">Understanding Liquidation Cascades</span>
                  <p className="cc-learn-desc">
                    A price drop triggers margin liquidations (forced sells), which drops price further, triggering more liquidations in a rapid domino effect.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
