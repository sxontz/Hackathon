// PredictionTracker.tsx — AI Prediction History, Accuracy & Performance Dashboard
import { useState, useEffect, useCallback } from 'react';

interface Prediction {
  id: string;
  symbol: string;
  direction: 'LONG' | 'SHORT' | 'HOLD';
  entry: number;
  tp1: number;
  tp2: number;
  tp3: number;
  stop_loss: number;
  confidence: number;
  sl_pct: number;
  tp2_pct: number;
  rr_ratio: number;
  leverage: string;
  reasoning: string[];
  interval: string;
  timestamp: string;
  status: 'pending' | 'closed';
  outcome: 'win' | 'loss' | 'breakeven' | null;
  exit_price: number | null;
  pnl_pct: number | null;
  closed_at?: string;
}

interface PredStats {
  total: number;
  pending: number;
  wins: number;
  losses: number;
  win_rate: number;
  avg_pnl: number;
  total_pnl: number;
  best_trade: number;
  worst_trade: number;
}

const fmt = (n: number, dp = 2) =>
  n?.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }) ?? '—';

const dirColor = (d: string) =>
  d === 'LONG' ? '#0ECB81' : d === 'SHORT' ? '#F6465D' : '#F0B90B';

function StatCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="pred-stat-card">
      <div className="pred-stat-label">{label}</div>
      <div className="pred-stat-value" style={{ color: color || '#EAECEF' }}>{value}</div>
      {sub && <div className="pred-stat-sub">{sub}</div>}
    </div>
  );
}

export function PredictionTracker() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [stats, setStats] = useState<PredStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [exitInput, setExitInput] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'closed'>('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [predsRes, statsRes] = await Promise.all([
        fetch('http://localhost:8000/api/predictions'),
        fetch('http://localhost:8000/api/predictions/stats'),
      ]);
      setPredictions(await predsRes.json());
      setStats(await statsRes.json());
    } catch {
      // Mock data for offline demo
      const mockPreds: Prediction[] = [
        {
          id: 'pred_1_demo', symbol: 'BTCUSDT', direction: 'LONG', entry: 104500,
          tp1: 106500, tp2: 108500, tp3: 112000, stop_loss: 101500,
          confidence: 78, sl_pct: 2.87, tp2_pct: 3.83, rr_ratio: 2.67,
          leverage: '5x–10x', interval: '1h',
          reasoning: ['🟢 RSI oversold', '🟢 MACD bullish', '✅ Low threat score'],
          timestamp: new Date(Date.now() - 3600000).toISOString(),
          status: 'closed', outcome: 'win', exit_price: 108200, pnl_pct: 3.54,
          closed_at: new Date(Date.now() - 1800000).toISOString(),
        },
        {
          id: 'pred_2_demo', symbol: 'ETHUSDT', direction: 'LONG', entry: 3380,
          tp1: 3500, tp2: 3620, tp3: 3900, stop_loss: 3260,
          confidence: 71, sl_pct: 3.55, tp2_pct: 7.1, rr_ratio: 2.0,
          leverage: '3x–5x', interval: '4h',
          reasoning: ['🟢 Bull flag breakout', '🟢 Volume confirmation'],
          timestamp: new Date(Date.now() - 7200000).toISOString(),
          status: 'closed', outcome: 'win', exit_price: 3590, pnl_pct: 6.21,
          closed_at: new Date().toISOString(),
        },
        {
          id: 'pred_3_demo', symbol: 'SOLUSDT', direction: 'SHORT', entry: 228,
          tp1: 218, tp2: 208, tp3: 195, stop_loss: 238,
          confidence: 65, sl_pct: 4.39, tp2_pct: 8.77, rr_ratio: 2.0,
          leverage: '3x–5x', interval: '1h',
          reasoning: ['🔴 RSI overbought', '🔴 MACD bearish crossover'],
          timestamp: new Date(Date.now() - 14400000).toISOString(),
          status: 'closed', outcome: 'loss', exit_price: 238, pnl_pct: -4.39,
          closed_at: new Date(Date.now() - 10800000).toISOString(),
        },
        {
          id: 'pred_4_demo', symbol: 'BTCUSDT', direction: 'LONG', entry: 105200,
          tp1: 107200, tp2: 109400, tp3: 113000, stop_loss: 102100,
          confidence: 82, sl_pct: 2.95, tp2_pct: 4.0, rr_ratio: 2.71,
          leverage: '5x–10x', interval: '1h',
          reasoning: ['🟢 Strong uptrend alignment', '🟢 Bullish MACD + RSI momentum'],
          timestamp: new Date(Date.now() - 900000).toISOString(),
          status: 'pending', outcome: null, exit_price: null, pnl_pct: null,
        },
      ];
      setPredictions(mockPreds);
      const closed = mockPreds.filter(p => p.status === 'closed');
      const wins = closed.filter(p => p.outcome === 'win').length;
      const losses = closed.filter(p => p.outcome === 'loss').length;
      const pnls = closed.map(p => p.pnl_pct || 0);
      
      const totalPnl = pnls.reduce((a, b) => a + b, 0);
      const avgPnl = pnls.length ? totalPnl / pnls.length : 0;
      const bestTrade = pnls.length ? Math.max(...pnls) : 0;
      const worstTrade = pnls.length ? Math.min(...pnls) : 0;
      const winRate = closed.length ? (wins / closed.length) * 100 : 0;

      setStats({
        total: closed.length,
        pending: mockPreds.filter(p => p.status === 'pending').length,
        wins,
        losses,
        win_rate: Math.round(winRate * 10) / 10,
        avg_pnl: Math.round(avgPnl * 100) / 100,
        total_pnl: Math.round(totalPnl * 100) / 100,
        best_trade: Math.round(bestTrade * 100) / 100,
        worst_trade: Math.round(worstTrade * 100) / 100,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, []);

  const markResult = async (id: string, outcome: 'win' | 'loss' | 'breakeven') => {
    const exitPrice = parseFloat(exitInput);
    const pred = predictions.find(p => p.id === id);
    if (!pred) return;

    const pnl_pct = exitPrice && pred.entry
      ? ((exitPrice - pred.entry) / pred.entry * 100 * (pred.direction === 'SHORT' ? -1 : 1))
      : outcome === 'win' ? pred.tp2_pct : outcome === 'loss' ? -pred.sl_pct : 0;

    try {
      await fetch(`http://localhost:8000/api/predictions/${id}/result`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outcome, exit_price: exitPrice || pred.tp2, pnl_pct }),
      });
    } catch {}

    // Optimistic update
    setPredictions(prev => prev.map(p =>
      p.id === id ? { ...p, status: 'closed', outcome, exit_price: exitPrice || null, pnl_pct } : p
    ));
    setMarkingId(null);
    setExitInput('');
    loadData();
  };

  const filtered = predictions.filter(p =>
    filterStatus === 'all' || p.status === filterStatus
  );

  const winRate = stats?.win_rate ?? 0;
  const winRateColor = winRate >= 60 ? '#0ECB81' : winRate >= 45 ? '#F0B90B' : '#F6465D';
  const totalPnlColor = (stats?.total_pnl ?? 0) >= 0 ? '#0ECB81' : '#F6465D';

  return (
    <div className="single-panel-view">
      <div className="spv-header">
        <h2>📊 AI Prediction Performance Tracker</h2>
        <p>Track every AI-generated signal, measure accuracy, and analyze your trading performance</p>
      </div>

      {/* ─── Stats Row ─── */}
      {stats && (
        <div className="pred-stats-row">
          <StatCard label="Total Predictions" value={String(stats.total)} sub={`${stats.pending} pending`} />
          <StatCard label="Win Rate" value={`${stats.win_rate}%`}
            sub={`${stats.wins}W / ${stats.losses}L`} color={winRateColor} />
          <StatCard label="Avg P&L" value={`${stats.avg_pnl >= 0 ? '+' : ''}${stats.avg_pnl}%`}
            color={stats.avg_pnl >= 0 ? '#0ECB81' : '#F6465D'} />
          <StatCard label="Total P&L" value={`${stats.total_pnl >= 0 ? '+' : ''}${stats.total_pnl}%`}
            color={totalPnlColor} />
          <StatCard label="Best Trade" value={`+${stats.best_trade}%`} color="#0ECB81" />
          <StatCard label="Worst Trade" value={`${stats.worst_trade}%`} color="#F6465D" />
        </div>
      )}

      {/* Win-rate progress bar */}
      {stats && (
        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 12 }}>
            <span style={{ color: '#848E9C' }}>Win Rate Progress</span>
            <span style={{ color: winRateColor, fontWeight: 700 }}>{stats.win_rate}%</span>
          </div>
          <div style={{ height: 8, background: 'rgba(255,255,255,0.08)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 4, background: `linear-gradient(90deg, ${winRateColor}88, ${winRateColor})`,
              width: `${stats.win_rate}%`, transition: 'width 0.8s ease',
            }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 10, color: '#848E9C' }}>
            <span>0%</span><span>50% Target</span><span>100%</span>
          </div>
        </div>
      )}

      {/* ─── Filter Row ─── */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {(['all', 'pending', 'closed'] as const).map(f => (
          <button key={f}
            className={`news-filter-btn ${filterStatus === f ? 'news-filter-active' : ''}`}
            onClick={() => setFilterStatus(f)}>
            {f === 'all' ? '🌐 All' : f === 'pending' ? '⏳ Pending' : '✅ Closed'}
          </button>
        ))}
        <button className="asp-refresh-btn" style={{ marginLeft: 'auto' }} onClick={loadData} id="pred-refresh" disabled={loading}>
          {loading ? '⏳ Loading...' : '↻ Refresh'}
        </button>
      </div>

      {/* ─── Predictions List ─── */}
      {filtered.length === 0 ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: '#848E9C' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📌</div>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No predictions yet</div>
          <div style={{ fontSize: 13 }}>
            Go to the <strong>🎯 AI Signals</strong> tab, analyze a symbol, and click
            <strong> Track Prediction</strong> to start building your track record.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(pred => {
            const dc = dirColor(pred.direction);
            const outcomeColor = pred.outcome === 'win' ? '#0ECB81' : pred.outcome === 'loss' ? '#F6465D' : '#F0B90B';
            const isExpanded = expanded === pred.id;
            const isMarking = markingId === pred.id;

            return (
              <div key={pred.id} className="card pred-card" id={`pred-${pred.id}`}>
                <div className="pred-card-header" onClick={() => setExpanded(isExpanded ? null : pred.id)}>
                  {/* Direction badge */}
                  <div className="pred-dir-badge" style={{ color: dc, background: `${dc}18`, borderColor: `${dc}44` }}>
                    {pred.direction === 'LONG' ? '▲' : pred.direction === 'SHORT' ? '▼' : '—'} {pred.direction}
                  </div>

                  {/* Symbol + interval */}
                  <div className="pred-symbol-col">
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{pred.symbol.replace('USDT', '/USDT')}</div>
                    <div style={{ fontSize: 11, color: '#848E9C' }}>{pred.interval} · {new Date(pred.timestamp).toLocaleDateString()}</div>
                  </div>

                  {/* Prices */}
                  <div className="pred-prices-col">
                    <div style={{ fontSize: 12, color: '#848E9C' }}>Entry</div>
                    <div style={{ fontWeight: 700 }}>${fmt(pred.entry)}</div>
                  </div>
                  <div className="pred-prices-col">
                    <div style={{ fontSize: 12, color: '#848E9C' }}>SL / TP2</div>
                    <div style={{ fontSize: 12 }}>
                      <span style={{ color: '#F6465D' }}>-{pred.sl_pct}%</span>
                      {' / '}
                      <span style={{ color: '#0ECB81' }}>+{pred.tp2_pct}%</span>
                    </div>
                  </div>

                  {/* Confidence */}
                  <div className="pred-prices-col">
                    <div style={{ fontSize: 12, color: '#848E9C' }}>Confidence</div>
                    <div style={{ fontWeight: 700, color: dc }}>{pred.confidence}%</div>
                  </div>

                  {/* Status */}
                  <div className="pred-status-col">
                    {pred.status === 'pending' ? (
                      <span className="pred-badge-pending">⏳ Pending</span>
                    ) : (
                      <span className="pred-badge-closed" style={{ color: outcomeColor, borderColor: `${outcomeColor}44`, background: `${outcomeColor}15` }}>
                        {pred.outcome === 'win' ? '✅ Win' : pred.outcome === 'loss' ? '❌ Loss' : '🟡 Even'}
                        {pred.pnl_pct !== null && <> {pred.pnl_pct >= 0 ? '+' : ''}{pred.pnl_pct?.toFixed(2)}%</>}
                      </span>
                    )}
                  </div>

                  <div style={{ marginLeft: 'auto', color: '#848E9C', fontSize: 18, userSelect: 'none' }}>
                    {isExpanded ? '▲' : '▼'}
                  </div>
                </div>

                {/* ─── Expanded detail ─── */}
                {isExpanded && (
                  <div className="pred-card-detail">
                    <div className="pred-levels-row">
                      <div className="pred-level-item">
                        <div style={{ fontSize: 11, color: '#848E9C' }}>Stop Loss</div>
                        <div style={{ color: '#F6465D', fontWeight: 700 }}>${fmt(pred.stop_loss)}</div>
                      </div>
                      <div className="pred-level-item">
                        <div style={{ fontSize: 11, color: '#848E9C' }}>TP1</div>
                        <div style={{ color: '#0ECB81', fontWeight: 700 }}>${fmt(pred.tp1)}</div>
                      </div>
                      <div className="pred-level-item">
                        <div style={{ fontSize: 11, color: '#0ECB81' }}>TP2 🎯</div>
                        <div style={{ color: '#0ECB81', fontWeight: 700 }}>${fmt(pred.tp2)}</div>
                      </div>
                      <div className="pred-level-item">
                        <div style={{ fontSize: 11, color: '#848E9C' }}>TP3</div>
                        <div style={{ color: '#0ECB81', fontWeight: 700 }}>${fmt(pred.tp3)}</div>
                      </div>
                      <div className="pred-level-item">
                        <div style={{ fontSize: 11, color: '#848E9C' }}>Risk/Reward</div>
                        <div style={{ color: '#00d4ff', fontWeight: 700 }}>1:{pred.rr_ratio}</div>
                      </div>
                      <div className="pred-level-item">
                        <div style={{ fontSize: 11, color: '#848E9C' }}>Leverage</div>
                        <div style={{ color: '#F0B90B', fontWeight: 700 }}>{pred.leverage}</div>
                      </div>
                    </div>

                    {pred.reasoning.length > 0 && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ fontSize: 11, color: '#848E9C', marginBottom: 6, textTransform: 'uppercase' }}>AI Reasoning</div>
                        {pred.reasoning.slice(0, 4).map((r, i) => (
                          <div key={i} style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', marginBottom: 4, paddingLeft: 8 }}>{r}</div>
                        ))}
                      </div>
                    )}

                    {/* Mark result */}
                    {pred.status === 'pending' && (
                      <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                        {!isMarking ? (
                          <button
                            className="asp-refresh-btn"
                            onClick={() => setMarkingId(pred.id)}
                            id={`pred-mark-${pred.id}`}
                          >
                            📝 Mark Result
                          </button>
                        ) : (
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <input
                              type="number"
                              placeholder="Exit price (optional)"
                              value={exitInput}
                              onChange={e => setExitInput(e.target.value)}
                              style={{
                                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                                color: '#EAECEF', borderRadius: 6, padding: '6px 12px', fontSize: 13, width: 180,
                              }}
                            />
                            <button onClick={() => markResult(pred.id, 'win')}
                              style={{ background: 'rgba(14,203,129,0.15)', color: '#0ECB81', border: '1px solid rgba(14,203,129,0.3)', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontWeight: 700 }}>
                              ✅ Win
                            </button>
                            <button onClick={() => markResult(pred.id, 'loss')}
                              style={{ background: 'rgba(246,70,93,0.15)', color: '#F6465D', border: '1px solid rgba(246,70,93,0.3)', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontWeight: 700 }}>
                              ❌ Loss
                            </button>
                            <button onClick={() => markResult(pred.id, 'breakeven')}
                              style={{ background: 'rgba(240,185,11,0.1)', color: '#F0B90B', border: '1px solid rgba(240,185,11,0.3)', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontWeight: 700 }}>
                              🟡 B/E
                            </button>
                            <button onClick={() => { setMarkingId(null); setExitInput(''); }}
                              style={{ background: 'transparent', color: '#848E9C', border: '1px solid rgba(255,255,255,0.1)', padding: '6px 12px', borderRadius: 6, cursor: 'pointer' }}>
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
