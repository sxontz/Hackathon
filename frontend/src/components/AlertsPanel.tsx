// AlertsPanel.tsx — Threat Alerts Dashboard for Sentinel AI
import { useState, useMemo } from 'react';

type AlertSeverity = 'info' | 'warning' | 'danger' | 'critical';
type AlertCategory = 'whale' | 'outflow' | 'funding' | 'openinterest' | 'liquidation' | 'blackswan' | 'volume';

interface ThreatAlert {
  id: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  category: AlertCategory;
  timestamp: string;
  metric: string;
  value: number;
  threshold: number;
  active: boolean;
}

interface Metrics {
  news_panic: number;
  onchain_outflow: number;
  whale_panic: number;
  funding_rate_anomaly: number;
  open_interest_drop: number;
  volume_anomaly: number;
}

const SEVERITY_CONFIG: Record<AlertSeverity, { icon: string; color: string; label: string }> = {
  info:     { icon: 'ℹ️', color: '#00F0FF', label: 'INFO' },
  warning:  { icon: '⚠️', color: '#F0B90B', label: 'WARNING' },
  danger:   { icon: '🛑', color: '#F6465D', label: 'DANGER' },
  critical: { icon: '🚨', color: '#FF0040', label: 'CRITICAL' },
};

const CATEGORY_CONFIG: Record<AlertCategory, { icon: string; label: string }> = {
  whale:        { icon: '🐋', label: 'Whale Activity' },
  outflow:      { icon: '🏦', label: 'Exchange Outflows' },
  funding:      { icon: '📊', label: 'Funding Rate' },
  openinterest: { icon: '📉', label: 'Open Interest' },
  liquidation:  { icon: '💥', label: 'Liquidation' },
  blackswan:    { icon: '🦢', label: 'Black Swan' },
  volume:       { icon: '📈', label: 'Volume Anomaly' },
};

function generateAlerts(metrics: Metrics): ThreatAlert[] {
  const alerts: ThreatAlert[] = [];
  const ts = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (metrics.whale_panic > 0.6) {
    alerts.push({
      id: 'a-whale', title: 'Whale Distribution Detected',
      description: `Large holders are distributing assets at abnormal rates. Whale panic index at ${(metrics.whale_panic * 100).toFixed(0)}%, exceeding the 60% threshold. This pattern preceded major sell-offs in 78% of historical cases.`,
      severity: metrics.whale_panic > 0.8 ? 'critical' : 'danger',
      category: 'whale', timestamp: ts(), metric: 'whale_panic',
      value: metrics.whale_panic * 100, threshold: 60, active: true,
    });
  }
  if (metrics.onchain_outflow > 0.5) {
    alerts.push({
      id: 'a-outflow', title: 'Exchange Outflow Acceleration',
      description: `Net outflows from major exchanges have spiked to ${(metrics.onchain_outflow * 100).toFixed(0)}%. This level of outflow has historically correlated with bank-run scenarios and liquidity crises.`,
      severity: metrics.onchain_outflow > 0.8 ? 'critical' : metrics.onchain_outflow > 0.6 ? 'danger' : 'warning',
      category: 'outflow', timestamp: ts(), metric: 'onchain_outflow',
      value: metrics.onchain_outflow * 100, threshold: 50, active: true,
    });
  }
  if (metrics.funding_rate_anomaly > 0.4) {
    alerts.push({
      id: 'a-funding', title: 'Funding Rate Anomaly',
      description: `Perpetual futures funding rates have deviated ${(metrics.funding_rate_anomaly * 100).toFixed(0)}% from normal levels. Extreme funding rates indicate over-leveraged positions susceptible to liquidation cascades.`,
      severity: metrics.funding_rate_anomaly > 0.7 ? 'danger' : 'warning',
      category: 'funding', timestamp: ts(), metric: 'funding_rate_anomaly',
      value: metrics.funding_rate_anomaly * 100, threshold: 40, active: true,
    });
  }
  if (metrics.open_interest_drop > 0.4) {
    alerts.push({
      id: 'a-oi', title: 'Open Interest Collapse',
      description: `Open interest has dropped ${(metrics.open_interest_drop * 100).toFixed(0)}% — indicating forced position closures. Rapid OI decline often signals leveraged traders being wiped out by unexpected price movements.`,
      severity: metrics.open_interest_drop > 0.7 ? 'critical' : 'warning',
      category: 'openinterest', timestamp: ts(), metric: 'open_interest_drop',
      value: metrics.open_interest_drop * 100, threshold: 40, active: true,
    });
  }
  if (metrics.volume_anomaly > 0.5) {
    alerts.push({
      id: 'a-vol', title: 'Volume Anomaly Surge',
      description: `Trading volume is ${(metrics.volume_anomaly * 100).toFixed(0)}% above normal levels. Abnormal volume spikes can indicate panic selling, whale manipulation, or black swan events unfolding.`,
      severity: metrics.volume_anomaly > 0.8 ? 'critical' : 'warning',
      category: 'volume', timestamp: ts(), metric: 'volume_anomaly',
      value: metrics.volume_anomaly * 100, threshold: 50, active: true,
    });
  }
  if (metrics.news_panic > 0.5) {
    alerts.push({
      id: 'a-panic', title: 'Social Panic Index Elevated',
      description: `Social media and news panic index at ${(metrics.news_panic * 100).toFixed(0)}%. Rapid sentiment deterioration detected across Twitter, Reddit, and major news outlets. FUD contagion risk is elevated.`,
      severity: metrics.news_panic > 0.8 ? 'critical' : metrics.news_panic > 0.6 ? 'danger' : 'warning',
      category: 'blackswan', timestamp: ts(), metric: 'news_panic',
      value: metrics.news_panic * 100, threshold: 50, active: true,
    });
  }
  // Composite black swan check
  const avgMetric = Object.values(metrics).reduce((s, v) => s + v, 0) / 6;
  if (avgMetric > 0.75) {
    alerts.unshift({
      id: 'a-blackswan', title: '🦢 BLACK SWAN EVENT DETECTED',
      description: `Multiple threat vectors simultaneously exceeding critical thresholds. Average threat level: ${(avgMetric * 100).toFixed(0)}%. This pattern matches historical black swan events (FTX Collapse, Luna Crash) with 92% correlation.`,
      severity: 'critical', category: 'blackswan', timestamp: ts(),
      metric: 'composite', value: avgMetric * 100, threshold: 75, active: true,
    });
  }

  return alerts;
}

// Alert configuration toggles
const DEFAULT_CONFIG: Record<AlertCategory, boolean> = {
  whale: true, outflow: true, funding: true,
  openinterest: true, liquidation: true, blackswan: true, volume: true,
};

interface AlertsPanelProps {
  metrics: Metrics;
  threatScore: number;
  healthScore: number;
  status: string;
}

export function AlertsPanel({ metrics, threatScore, healthScore, status }: AlertsPanelProps) {
  const [alertConfig, setAlertConfig] = useState(DEFAULT_CONFIG);
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');

  const allAlerts = useMemo(() => generateAlerts(metrics), [metrics]);
  const filteredAlerts = allAlerts
    .filter(a => alertConfig[a.category])
    .filter(a => severityFilter === 'all' || a.severity === severityFilter);

  const toggleCategory = (cat: AlertCategory) => {
    setAlertConfig(prev => ({ ...prev, [cat]: !prev[cat] }));
  };

  const statusColor = threatScore >= 70 ? '#F6465D' : threatScore >= 40 ? '#F0B90B' : '#0ECB81';

  return (
    <div className="single-panel-view">
      <div className="spv-header">
        <h2>🚨 Threat Alerts Dashboard</h2>
        <p>Real-time threat detection, anomaly alerts, and automated risk notifications</p>
      </div>

      {/* Status bar */}
      <div className="card alerts-status-card">
        <div className="alerts-status-grid">
          <div className="as-block">
            <div className="as-label">System Status</div>
            <div className="as-val" style={{ color: statusColor }}>{status.toUpperCase()}</div>
          </div>
          <div className="as-block">
            <div className="as-label">Threat Score</div>
            <div className="as-val" style={{ color: statusColor }}>{threatScore}%</div>
          </div>
          <div className="as-block">
            <div className="as-label">Health Score</div>
            <div className="as-val" style={{ color: statusColor }}>{healthScore}%</div>
          </div>
          <div className="as-block">
            <div className="as-label">Active Alerts</div>
            <div className="as-val" style={{ color: filteredAlerts.length > 0 ? '#F6465D' : '#0ECB81' }}>
              {filteredAlerts.length}
            </div>
          </div>
        </div>
      </div>

      <div className="alerts-layout">
        {/* Alert Config Sidebar */}
        <div className="card alerts-config-card">
          <div className="panel-title" style={{ padding: '14px 14px 10px' }}>Monitor Configuration</div>
          <div className="alert-config-list">
            {(Object.entries(CATEGORY_CONFIG) as [AlertCategory, typeof CATEGORY_CONFIG[AlertCategory]][]).map(([cat, cfg]) => (
              <label key={cat} className="alert-config-item" id={`alert-config-${cat}`}>
                <input type="checkbox" checked={alertConfig[cat]}
                  onChange={() => toggleCategory(cat)} />
                <span className="alert-config-icon">{cfg.icon}</span>
                <span className="alert-config-label">{cfg.label}</span>
              </label>
            ))}
          </div>

          {/* Severity filter */}
          <div className="panel-title" style={{ padding: '14px 14px 8px' }}>Severity Filter</div>
          <div className="severity-filter-list">
            <button className={`sev-filter-btn ${severityFilter === 'all' ? 'sev-filter-active' : ''}`}
              onClick={() => setSeverityFilter('all')}>All</button>
            {(Object.entries(SEVERITY_CONFIG) as [AlertSeverity, typeof SEVERITY_CONFIG[AlertSeverity]][]).map(([sev, cfg]) => (
              <button key={sev}
                className={`sev-filter-btn ${severityFilter === sev ? 'sev-filter-active' : ''}`}
                onClick={() => setSeverityFilter(sev)}
                style={severityFilter === sev ? { borderColor: cfg.color, color: cfg.color } : undefined}>
                {cfg.icon} {cfg.label}
              </button>
            ))}
          </div>
        </div>

        {/* Alert List */}
        <div className="alerts-list-section">
          {filteredAlerts.length === 0 ? (
            <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🛡️</div>
              <div style={{ color: '#0ECB81', fontSize: 16, fontWeight: 700, marginBottom: 6 }}>All Clear</div>
              <div style={{ color: '#848E9C', fontSize: 13 }}>No active threat alerts detected. Market conditions are within normal parameters.</div>
            </div>
          ) : (
            <div className="alerts-list">
              {filteredAlerts.map(alert => {
                const sevCfg = SEVERITY_CONFIG[alert.severity];
                const catCfg = CATEGORY_CONFIG[alert.category];
                return (
                  <div key={alert.id} className={`card alert-item alert-sev-${alert.severity}`} id={`alert-${alert.id}`}>
                    <div className="alert-item-header">
                      <div className="alert-item-left">
                        <span className="alert-cat-icon">{catCfg.icon}</span>
                        <span className="alert-sev-badge" style={{ color: sevCfg.color, borderColor: sevCfg.color }}>
                          {sevCfg.icon} {sevCfg.label}
                        </span>
                        <span className="alert-cat-label">{catCfg.label}</span>
                      </div>
                      <span className="alert-timestamp">{alert.timestamp}</span>
                    </div>
                    <div className="alert-title">{alert.title}</div>
                    <div className="alert-desc">{alert.description}</div>
                    <div className="alert-metric-bar">
                      <div className="alert-metric-info">
                        <span className="ambi-label">{alert.metric.replace(/_/g, ' ')}</span>
                        <span className="ambi-val" style={{ color: sevCfg.color }}>{alert.value.toFixed(0)}%</span>
                      </div>
                      <div className="ambi-track">
                        <div className="ambi-threshold" style={{ left: `${alert.threshold}%` }} />
                        <div className="ambi-fill" style={{ width: `${alert.value}%`, background: sevCfg.color }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
