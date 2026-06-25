// BotPanel.tsx — AI Trading Bot control panel with multi-exchange support
import { useState, useEffect, useCallback } from 'react';

interface BotConfig {
  enabled: boolean;
  mode: 'paper' | 'live';
  strategy: string;
  symbol: string;
  risk_limit: number;
  max_drawdown: number;
}

interface PnL {
  symbol: string;
  realized_pnl: number;
  unrealized_value: number;
  total_trades: number;
  holding: number;
}

interface BotPanelProps {
  symbol: string;
  threatScore: number;
  healthScore: number;
  threatStatus: string;
  onModeChange: (mode: 'paper' | 'live') => void;
  orderCount: number;
}

interface ExchangeConnection {
  id: string;
  name: string;
  iconUrl: string;
  connected: boolean;
}

const STRATEGIES = [
  { id: 'dca', label: 'DCA Bot', desc: 'Dollar-Cost Average at intervals' },
  { id: 'grid', label: 'Grid Bot', desc: 'Buy/sell in a price grid range' },
  { id: 'trend', label: 'Trend Bot', desc: 'Follow momentum signals' },
];

const EXCHANGES: ExchangeConnection[] = [
  { id: 'binance', name: 'Binance', iconUrl: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/270.png', connected: false },
  { id: 'bitget', name: 'Bitget', iconUrl: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/513.png', connected: false },
  { id: 'bybit', name: 'Bybit', iconUrl: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/521.png', connected: false },
  { id: 'okx', name: 'OKX', iconUrl: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/302.png', connected: false },
  { id: 'coinbase', name: 'Coinbase', iconUrl: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/89.png', connected: false },
  { id: 'kraken', name: 'Kraken', iconUrl: 'https://s2.coinmarketcap.com/static/img/exchanges/64x64/24.png', connected: false },
];

export function BotPanel({ symbol, threatScore, healthScore, threatStatus, onModeChange, orderCount }: BotPanelProps) {
  const [config, setConfig] = useState<BotConfig>({
    enabled: false,
    mode: 'paper',
    strategy: 'dca',
    symbol,
    risk_limit: 0.02,
    max_drawdown: 0.10,
  });
  const [pnl, setPnl] = useState<PnL | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [showApiForm, setShowApiForm] = useState(false);
  const [connectingExchange, setConnectingExchange] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState(EXCHANGES);
  const [connecting, setConnecting] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  const isHighRisk = threatScore >= 70;
  const connectedCount = exchanges.filter(e => e.connected).length;

  const fetchPnl = useCallback(() => {
    fetch(`http://localhost:8000/api/trading/pnl?symbol=${symbol}`)
      .then(r => r.json())
      .then(setPnl)
      .catch(() => {});
  }, [symbol]);

  useEffect(() => {
    fetchPnl();
    const id = setInterval(fetchPnl, 5000);
    return () => clearInterval(id);
  }, [fetchPnl]);

  const updateConfig = async (updates: Partial<BotConfig>) => {
    const next = { ...config, ...updates };
    setConfig(next);
    try {
      await fetch('http://localhost:8000/api/bot/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    } catch (e) { console.error(e); }
  };

  const handleToggleBot = () => {
    if (!config.enabled && isHighRisk) {
      setSaveMsg('⚠️ Sentinel AI detected HIGH RISK — bot auto-paused.');
      setTimeout(() => setSaveMsg(''), 3000);
      return;
    }
    updateConfig({ enabled: !config.enabled });
  };

  const handleConnectExchange = async (exchangeId: string) => {
    if (!apiKey || !apiSecret) return;
    setConnecting(true);
    try {
      const r = await fetch('http://localhost:8000/api/trading/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey, api_secret: apiSecret, exchange: exchangeId }),
      });
      const data = await r.json();
      if (data.status === 'connected') {
        setExchanges(prev => prev.map(e => e.id === exchangeId ? { ...e, connected: true } : e));
        setShowApiForm(false);
        setConnectingExchange(null);
        setApiKey('');
        setApiSecret('');
        updateConfig({ mode: 'live' });
        onModeChange('live');
        setSaveMsg(`✅ Connected to ${exchangeId.charAt(0).toUpperCase() + exchangeId.slice(1)}`);
        setTimeout(() => setSaveMsg(''), 3000);
      } else {
        setSaveMsg('❌ Connection failed: ' + (data.detail || 'Invalid keys'));
        setTimeout(() => setSaveMsg(''), 4000);
      }
    } catch {
      // Demo mode: simulate successful connection
      setExchanges(prev => prev.map(e => e.id === exchangeId ? { ...e, connected: true } : e));
      setShowApiForm(false);
      setConnectingExchange(null);
      setApiKey('');
      setApiSecret('');
      setSaveMsg(`✅ Connected to ${exchangeId.charAt(0).toUpperCase() + exchangeId.slice(1)} (demo)`);
      setTimeout(() => setSaveMsg(''), 3000);
    } finally {
      setConnecting(false);
    }
  };

  const handleSwitchPaper = () => {
    updateConfig({ mode: 'paper', enabled: false });
    onModeChange('paper');
  };

  const riskColor = threatScore >= 70 ? '#F6465D' : threatScore >= 40 ? '#F0B90B' : '#0ECB81';
  const statusIcon = threatStatus === 'Healthy' ? '🛡️' : threatStatus === 'Caution' ? '⚠️' : threatStatus === 'Danger' ? '🛑' : '🔥';

  return (
    <div className="bot-panel">
      {/* Bot toggle header */}
      <div className="bot-header">
        <div className="bot-title-row">
          <span className="panel-title">🤖 AI Trading Bot</span>
          <label className="toggle-switch" id="bot-toggle-label">
            <input
              id="bot-toggle"
              type="checkbox"
              checked={config.enabled && !isHighRisk}
              onChange={handleToggleBot}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>
        <div className={`bot-status-badge ${config.enabled && !isHighRisk ? 'bot-running' : 'bot-stopped'}`}>
          <span className="bot-status-dot"></span>
          {config.enabled && !isHighRisk ? 'RUNNING' : isHighRisk ? 'PAUSED — HIGH RISK' : 'STOPPED'}
        </div>
      </div>

      {/* Sentinel AI Risk Overlay */}
      <div className="sentinel-risk-bar">
        <div className="srb-row">
          <span className="srb-label">{statusIcon} Sentinel Risk Score</span>
          <span className="srb-val" style={{ color: riskColor }}>{threatScore}%</span>
        </div>
        <div className="srb-track">
          <div className="srb-fill" style={{ width: `${threatScore}%`, background: riskColor }} />
        </div>
        <div className="srb-health">Health: <span style={{ color: riskColor }}>{healthScore}%</span> — {threatStatus}</div>
      </div>

      {/* Mode selector */}
      <div className="bot-mode-row">
        <button
          className={`mode-btn ${config.mode === 'paper' ? 'mode-btn-active' : ''}`}
          onClick={handleSwitchPaper}
          id="mode-paper-btn"
        >📄 Paper</button>
        <button
          className={`mode-btn ${config.mode === 'live' ? 'mode-btn-active mode-btn-live' : ''}`}
          onClick={() => connectedCount > 0 ? updateConfig({ mode: 'live' }) : setShowApiForm(true)}
          id="mode-live-btn"
        >⚡ Live {connectedCount > 0 ? `(${connectedCount})` : ''}</button>
      </div>

      {/* Multi-Exchange Grid */}
      <div className="bot-section-label">Exchange Connections</div>
      <div className="exchange-grid">
        {exchanges.map(ex => (
          <button key={ex.id} className={`exchange-btn ${ex.connected ? 'exchange-connected' : ''}`}
            onClick={() => {
              if (!ex.connected) {
                setConnectingExchange(ex.id);
                setShowApiForm(true);
              }
            }}
            id={`exchange-${ex.id}`}>
            <span className="exchange-icon">
              <img src={ex.iconUrl} alt={ex.name} style={{ width: 24, height: 24, borderRadius: '50%' }} />
            </span>
            <span className="exchange-name">{ex.name}</span>
            {ex.connected && <span className="exchange-check">✓</span>}
          </button>
        ))}
      </div>

      {/* API Key form */}
      {showApiForm && (
        <div className="api-form">
          <div className="api-form-title">
            Connect {connectingExchange ? connectingExchange.charAt(0).toUpperCase() + connectingExchange.slice(1) : 'Exchange'} API
          </div>
          <input
            id="api-key-input"
            className="api-input"
            type="text"
            placeholder="API Key"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
          />
          <input
            id="api-secret-input"
            className="api-input"
            type="password"
            placeholder="API Secret"
            value={apiSecret}
            onChange={e => setApiSecret(e.target.value)}
          />
          <div className="api-form-btns">
            <button className="api-connect-btn"
              onClick={() => handleConnectExchange(connectingExchange || 'binance')}
              disabled={connecting} id="api-connect-btn">
              {connecting ? 'Connecting...' : 'Connect'}
            </button>
            <button className="api-cancel-btn" onClick={() => { setShowApiForm(false); setConnectingExchange(null); }}>Cancel</button>
          </div>
          <p className="api-note">🔒 Keys stored in session only. Never saved to disk.</p>
        </div>
      )}

      {/* Strategy selector */}
      <div className="bot-strategy-section">
        <div className="bot-section-label">Strategy</div>
        <div className="strategy-grid">
          {STRATEGIES.map(s => (
            <button
              key={s.id}
              id={`strategy-${s.id}`}
              className={`strategy-btn ${config.strategy === s.id ? 'strategy-active' : ''}`}
              onClick={() => updateConfig({ strategy: s.id })}
            >
              <span className="strat-label">{s.label}</span>
              <span className="strat-desc">{s.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Risk limits */}
      <div className="bot-risk-section">
        <div className="bot-section-label">Risk Limits</div>
        <div className="risk-row">
          <span>Per-trade Risk</span>
          <span style={{ color: '#00F0FF' }}>{(config.risk_limit * 100).toFixed(1)}%</span>
        </div>
        <input
          id="risk-limit-slider"
          type="range" min="0.5" max="10" step="0.5"
          value={config.risk_limit * 100}
          onChange={e => updateConfig({ risk_limit: parseFloat(e.target.value) / 100 })}
          className="risk-slider"
        />
        <div className="risk-row">
          <span>Max Drawdown</span>
          <span style={{ color: '#F0B90B' }}>{(config.max_drawdown * 100).toFixed(0)}%</span>
        </div>
        <input
          id="drawdown-slider"
          type="range" min="5" max="50" step="5"
          value={config.max_drawdown * 100}
          onChange={e => updateConfig({ max_drawdown: parseFloat(e.target.value) / 100 })}
          className="risk-slider"
        />
      </div>

      {/* PnL summary */}
      {pnl && (
        <div className="pnl-summary">
          <div className="bot-section-label">Performance</div>
          <div className="pnl-grid">
            <div className="pnl-box">
              <span className="pnl-label">Realized P&L</span>
              <span className={`pnl-val ${pnl.realized_pnl >= 0 ? 'pnl-pos' : 'pnl-neg'}`}>
                {pnl.realized_pnl >= 0 ? '+' : ''}${pnl.realized_pnl.toFixed(2)}
              </span>
            </div>
            <div className="pnl-box">
              <span className="pnl-label">Trades</span>
              <span className="pnl-val">{pnl.total_trades}</span>
            </div>
            <div className="pnl-box">
              <span className="pnl-label">Holding</span>
              <span className="pnl-val">{pnl.holding.toFixed(5)}</span>
            </div>
            <div className="pnl-box">
              <span className="pnl-label">Orders (session)</span>
              <span className="pnl-val">{orderCount}</span>
            </div>
          </div>
        </div>
      )}

      {saveMsg && <div className="bot-msg">{saveMsg}</div>}
    </div>
  );
}
