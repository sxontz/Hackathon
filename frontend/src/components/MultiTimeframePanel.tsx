// MultiTimeframePanel.tsx — Multi-timeframe trend alignment panel for Sentinel AI
import { useState, useEffect, useCallback } from 'react';

interface TFResult {
  interval: string;
  direction: string;
  confidence: number;
  rsi: number;
  rsi_signal: string;
  macd_signal: string;
  trend_signal: string;
  bb_position: number;
}

interface MTFData {
  symbol: string;
  timeframes: TFResult[];
  alignment: string;
  alignment_score: string;
  longs: number;
  shorts: number;
}

interface MultiTimeframePanelProps {
  activeSymbol: string;
  threatScore: number;
}

const INTERVAL_LABELS: Record<string, string> = {
  '5m':  '5 Min',
  '15m': '15 Min',
  '1h':  '1 Hour',
  '4h':  '4 Hour',
  '1d':  'Daily',
};

const dirColor  = (d: string) => d === 'LONG' ? '#0ECB81' : d === 'SHORT' ? '#F6465D' : '#F0B90B';
const dirIcon   = (d: string) => d === 'LONG' ? '▲' : d === 'SHORT' ? '▼' : '—';
const alignIcon = (a: string) => a === 'bullish' ? '🟢' : a === 'bearish' ? '🔴' : '🟡';

function TFRow({ tf }: { tf: TFResult }) {
  const dc = dirColor(tf.direction);
  const rsiColor = tf.rsi >= 70 ? '#F6465D' : tf.rsi <= 30 ? '#0ECB81' : '#EAECEF';
  const macdColor = tf.macd_signal === 'bullish' ? '#0ECB81' : tf.macd_signal === 'bearish' ? '#F6465D' : '#848E9C';
  const trendColor = tf.trend_signal.includes('up') ? '#0ECB81' : tf.trend_signal.includes('down') ? '#F6465D' : '#848E9C';

  return (
    <div className="mtf-row">
      <div className="mtf-row-interval">{INTERVAL_LABELS[tf.interval] || tf.interval}</div>

      <div className="mtf-row-dir" style={{ color: dc, background: `${dc}18`, borderColor: `${dc}44` }}>
        <span>{dirIcon(tf.direction)}</span>
        <span>{tf.direction}</span>
      </div>

      <div className="mtf-conf-bar">
        <div className="mtf-conf-fill" style={{ width: `${tf.confidence}%`, background: dc }} />
        <span className="mtf-conf-label" style={{ color: dc }}>{tf.confidence}%</span>
      </div>

      <div className="mtf-indicator-col" style={{ color: rsiColor }}>
        RSI {tf.rsi.toFixed(0)}
      </div>

      <div className="mtf-indicator-col" style={{ color: macdColor }}>
        MACD {tf.macd_signal.toUpperCase()}
      </div>

      <div className="mtf-indicator-col" style={{ color: trendColor, fontSize: 11 }}>
        {tf.trend_signal.replace('_', ' ').replace('strong ', '').toUpperCase()}
      </div>
    </div>
  );
}

export function MultiTimeframePanel({ activeSymbol, threatScore }: MultiTimeframePanelProps) {
  const [mtf, setMtf] = useState<MTFData | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchMTF = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`http://localhost:8000/api/market/mtf?symbol=${activeSymbol}`);
      if (!r.ok) throw new Error('API error');
      setMtf(await r.json());
    } catch {
      // Generate mock MTF data when backend offline
      const dirs: Array<'LONG' | 'SHORT' | 'HOLD'> = ['LONG', 'LONG', 'LONG', 'HOLD', 'SHORT'];
      const mock: MTFData = {
        symbol: activeSymbol,
        timeframes: ['5m', '15m', '1h', '4h', '1d'].map((iv, i) => ({
          interval: iv,
          direction: dirs[i],
          confidence: [65, 72, 78, 55, 45][i],
          rsi: [38, 42, 45, 52, 61][i],
          rsi_signal: ['neutral', 'neutral', 'neutral', 'neutral', 'bearish'][i],
          macd_signal: ['bullish', 'bullish', 'bullish', 'neutral', 'bearish'][i],
          trend_signal: ['uptrend', 'uptrend', 'uptrend', 'sideways', 'downtrend'][i],
          bb_position: [35, 42, 48, 55, 65][i],
        })),
        alignment: 'bullish',
        alignment_score: '3/5',
        longs: 3,
        shorts: 1,
      };
      setMtf(mock);
    } finally {
      setLoading(false);
    }
  }, [activeSymbol]);

  useEffect(() => { fetchMTF(); }, [activeSymbol]);

  const alignColor = mtf?.alignment === 'bullish' ? '#0ECB81' : mtf?.alignment === 'bearish' ? '#F6465D' : '#F0B90B';
  const alignBg = mtf?.alignment === 'bullish' ? 'rgba(14,203,129,0.06)' : mtf?.alignment === 'bearish' ? 'rgba(246,70,93,0.06)' : 'rgba(240,185,11,0.06)';

  return (
    <div className="mtf-panel">
      <div className="mtf-header">
        <div>
          <div className="mtf-title">⏱️ Multi-Timeframe Analysis</div>
          <div className="mtf-subtitle">{activeSymbol.replace('USDT', '/USDT')} — Trend alignment across all timeframes (Threat Score: {threatScore}%)</div>
        </div>
        <button className="asp-refresh-btn" onClick={fetchMTF} disabled={loading} id="mtf-refresh">
          {loading ? '⟳' : '↻'}
        </button>
      </div>

      {mtf && (
        <>
          {/* ─── Alignment Summary ─── */}
          <div className="mtf-alignment-card" style={{ background: alignBg, borderColor: alignColor }}>
            <div className="mtf-align-icon">{alignIcon(mtf.alignment)}</div>
            <div className="mtf-align-body">
              <div className="mtf-align-title" style={{ color: alignColor }}>
                {mtf.alignment.toUpperCase()} ALIGNMENT
              </div>
              <div className="mtf-align-sub">
                {mtf.alignment_score} timeframes agree · {mtf.longs} Long, {mtf.shorts} Short, {5 - mtf.longs - mtf.shorts} Neutral
              </div>
            </div>
            <div className="mtf-align-score" style={{ color: alignColor }}>
              {mtf.alignment_score}
            </div>
          </div>

          {/* ─── Visual alignment bar ─── */}
          <div className="mtf-vis-bar">
            {mtf.timeframes.map(tf => (
              <div key={tf.interval} className="mtf-vis-col">
                <div className="mtf-vis-block" style={{
                  background: dirColor(tf.direction),
                  opacity: tf.confidence / 100,
                }} />
                <div className="mtf-vis-label" style={{ color: dirColor(tf.direction) }}>
                  {INTERVAL_LABELS[tf.interval]?.split(' ')[0]}
                </div>
              </div>
            ))}
          </div>

          {/* ─── Row-by-row breakdown ─── */}
          <div className="mtf-table-header">
            <span>Timeframe</span>
            <span>Direction</span>
            <span>Confidence</span>
            <span>RSI</span>
            <span>MACD</span>
            <span>Trend</span>
          </div>
          <div className="mtf-rows">
            {mtf.timeframes.map(tf => <TFRow key={tf.interval} tf={tf} />)}
          </div>

          {/* ─── Interpretation ─── */}
          <div className="mtf-insight">
            {mtf.alignment === 'bullish'
              ? `✅ Strong bullish confluence detected. ${mtf.longs}/5 timeframes point Long. Best setups: buy dips on lower timeframes with trend direction as your edge.`
              : mtf.alignment === 'bearish'
              ? `🔴 Strong bearish confluence detected. ${mtf.shorts}/5 timeframes point Short. Caution: avoid aggressive longs until higher timeframe trend reverses.`
              : `🟡 Mixed signals across timeframes. Avoid over-leveraged positions. Wait for alignment before committing capital.`
            }
          </div>
        </>
      )}
    </div>
  );
}
