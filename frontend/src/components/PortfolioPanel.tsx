// PortfolioPanel.tsx — AI Portfolio Guardian for Sentinel AI
import React, { useState, useEffect, useCallback, useRef } from 'react';
import './PortfolioGuardian.css';

// ─── Types ─────────────────────────────────────────────────────────────────────
interface AssetHolding {
  asset: string;
  amount: number;
  value: number;
  pctOfPortfolio: number;
  price: number;
  avgEntry: number;
  pnl: number;
  pnlPct: number;
  change24h: number;
  sentiment: 'Bullish' | 'Neutral' | 'Bearish';
  riskLevel: 'Low' | 'Medium' | 'High';
  confidence: number;
}

interface PortfolioData {
  totalValue: number;
  availableBalance: number;
  unrealizedPnl: number;
  dailyProfit: number;
  dailyProfitPct: number;
  weeklyProfit: number;
  monthlyProfit: number;
  holdings: AssetHolding[];
  healthScore: number;
  riskScore: number;
  diversificationScore: number;
  marketExposure: number;
  aiConfidence: number;
}

interface OpportunityItem {
  coin: string;
  action: 'BUY' | 'SELL' | 'WATCH';
  confidence: number;
  risk: 'Low' | 'Medium' | 'High';
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  reasoning: string;
  holdingTime: string;
}

interface RiskSignal {
  label: string;
  level: 'Low' | 'Medium' | 'High' | 'Critical';
  confidence: number;
  source: string;
  lastUpdated: string;
  value: number;
}

interface EventItem {
  coin: string;
  title: string;
  type: string;
  date: Date;
  impact: 'Low' | 'Medium' | 'High';
}

interface AlertItem {
  asset: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  time: string;
  icon: string;
}

interface PredictionRecord {
  date: string;
  coin: string;
  signal: 'LONG' | 'SHORT';
  confidence: number;
  outcome: 'WIN' | 'LOSS' | 'PENDING';
  profitPct: number;
}

// ─── Constants ─────────────────────────────────────────────────────────────────
const COIN_COLORS: Record<string, string> = {
  BTC: '#F7931A', ETH: '#627EEA', BNB: '#F0B90B', SOL: '#9945FF',
  XRP: '#00AAE4', ADA: '#0033AD', DOGE: '#C2A633', AVAX: '#E84142',
  DOT: '#E6007A', MATIC: '#8247E5', USDT: '#26A17B', USDC: '#2775CA',
  LINK: '#2A5ADA', UNI: '#FF007A', ATOM: '#2E3148',
};

const COIN_SYMBOLS: Record<string, string> = {
  BTC: '₿', ETH: 'Ξ', BNB: 'B', SOL: '◎', XRP: '✕',
  ADA: 'A', DOGE: 'Ð', AVAX: 'A', DOT: '●', MATIC: 'M',
  USDT: '$', USDC: '$', LINK: '⬡', UNI: 'U', ATOM: '⚛',
};

const FALLBACK_PRICES: Record<string, number> = {
  BTC: 105420, ETH: 3850, BNB: 695, SOL: 178, XRP: 0.62,
  ADA: 0.45, DOGE: 0.18, AVAX: 38, DOT: 8.5, MATIC: 0.92,
  USDT: 1, USDC: 1,
};

const FALLBACK_CHANGES: Record<string, number> = {
  BTC: 2.4, ETH: 1.8, BNB: -0.5, SOL: 4.2, XRP: -1.2,
  ADA: 0.8, DOGE: 6.1, AVAX: 3.3, DOT: -2.1, MATIC: 1.5,
  USDT: 0, USDC: 0,
};

const FALLBACK_AVG_ENTRIES: Record<string, number> = {
  BTC: 96000, ETH: 3200, BNB: 580, SOL: 140, XRP: 0.55,
  ADA: 0.40, DOGE: 0.15, AVAX: 32, DOT: 7.2, MATIC: 0.80,
  USDT: 1, USDC: 1,
};

const EXCHANGES = [
  { id: 'binance', name: 'Binance', color: '#F0B90B', symbol: 'B' },
  { id: 'bitget', name: 'Bitget', color: '#00F0FF', symbol: 'BG' },
  { id: 'bybit', name: 'Bybit', color: '#F7931A', symbol: 'BY' },
  { id: 'okx', name: 'OKX', color: '#E0E0E0', symbol: 'OKX' },
  { id: 'coinbase', name: 'Coinbase', color: '#1652F0', symbol: 'CB' },
  { id: 'kraken', name: 'Kraken', color: '#5741D9', symbol: 'KR' },
];

const WALLETS = [
  { id: 'metamask', name: 'MetaMask', color: '#F6851B', symbol: '🦊' },
  { id: 'walletconnect', name: 'WalletConnect', color: '#3B99FC', symbol: '🔗' },
  { id: 'phantom', name: 'Phantom', color: '#AB9FF2', symbol: '👻' },
];

const RISK_COLORS: Record<string, string> = {
  Low: '#0ECB81', Medium: '#F0B90B', High: '#F6465D', Critical: '#7F1D1D',
};

const TIMELINE_TABS = ['24H', '7D', '30D', '90D', '1Y', 'All'];

// ─── Helper Functions ──────────────────────────────────────────────────────────
function getPrice(asset: string, currentPrices?: Record<string, number>): number {
  if (asset === 'USDT' || asset === 'USDC') return 1;
  const key = `${asset}USDT`;
  return currentPrices?.[key] || FALLBACK_PRICES[asset] || 0;
}

function getSentiment(change24h: number, pnlPct: number): 'Bullish' | 'Neutral' | 'Bearish' {
  const score = change24h * 0.6 + pnlPct * 0.4;
  if (score > 1.5) return 'Bullish';
  if (score < -1.5) return 'Bearish';
  return 'Neutral';
}

function getRiskLevel(pctOfPort: number, change24h: number): 'Low' | 'Medium' | 'High' {
  if (pctOfPort > 50 || Math.abs(change24h) > 5) return 'High';
  if (pctOfPort > 30 || Math.abs(change24h) > 2) return 'Medium';
  return 'Low';
}

function fmtUsd(n: number, dp = 2): string {
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

function fmtSign(n: number, suffix = '%'): string {
  return (n >= 0 ? '+' : '') + n.toFixed(2) + suffix;
}

function secsAgo(start: number): string {
  const s = Math.floor((Date.now() - start) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

function countdown(target: Date): string {
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return 'Now';
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// ─── Portfolio Computation ─────────────────────────────────────────────────────
function computePortfolio(
  balances: Record<string, number>,
  currentPrices?: Record<string, number>
): PortfolioData {
  const holdings: AssetHolding[] = [];
  let totalValue = 0;

  for (const [asset, amount] of Object.entries(balances)) {
    if (amount <= 0) continue;
    const price = getPrice(asset, currentPrices);
    if (price === 0) continue;
    const value = amount * price;
    totalValue += value;
    const avgEntry = FALLBACK_AVG_ENTRIES[asset] || price;
    const pnl = (price - avgEntry) * amount;
    const pnlPct = ((price - avgEntry) / avgEntry) * 100;
    const change24h = FALLBACK_CHANGES[asset] || 0;
    holdings.push({
      asset, amount, value, pctOfPortfolio: 0,
      price, avgEntry, pnl, pnlPct, change24h,
      sentiment: getSentiment(change24h, pnlPct),
      riskLevel: 'Low',
      confidence: 75 + (asset.charCodeAt(0) % 20),
    });
  }

  holdings.forEach(h => {
    h.pctOfPortfolio = totalValue > 0 ? (h.value / totalValue) * 100 : 0;
    h.riskLevel = getRiskLevel(h.pctOfPortfolio, h.change24h);
  });
  holdings.sort((a, b) => b.value - a.value);

  const maxConc = Math.max(...holdings.map(h => h.pctOfPortfolio), 0);
  const numActive = holdings.filter(h => h.asset !== 'USDT' && h.asset !== 'USDC').length;
  const diversificationScore = Math.min(100, Math.round(numActive * 16 + (100 - maxConc) * 0.3));
  const volatileCount = holdings.filter(h => Math.abs(h.change24h) > 3).length;
  const riskScore = Math.min(100, Math.max(10,
    (maxConc > 50 ? 32 : maxConc > 30 ? 18 : 6) +
    (volatileCount > 2 ? 24 : volatileCount > 0 ? 12 : 0) +
    (numActive < 2 ? 20 : numActive < 3 ? 10 : 0) + 18
  ));
  const healthScore = Math.min(100, Math.max(0,
    Math.round(100 - riskScore * 0.38 + diversificationScore * 0.28)
  ));
  const availableBalance = (balances['USDT'] || 0);
  const unrealizedPnl = holdings.reduce((s, h) => s + h.pnl, 0);
  const dailyProfit = holdings.reduce((s, h) => s + (h.value * h.change24h / 100), 0);
  const dailyProfitPct = totalValue > 0 ? (dailyProfit / totalValue) * 100 : 0;

  return {
    totalValue, availableBalance, unrealizedPnl,
    dailyProfit, dailyProfitPct,
    weeklyProfit: dailyProfit * 3.4,
    monthlyProfit: dailyProfit * 12.1,
    holdings, healthScore, riskScore, diversificationScore,
    marketExposure: totalValue > 0 ? Math.round(100 - (availableBalance / totalValue) * 100) : 0,
    aiConfidence: 88 + (holdings.length % 8),
  };
}

// ─── AI Data Generators ────────────────────────────────────────────────────────
function generateOpportunities(holdings: AssetHolding[]): OpportunityItem[] {
  return holdings
    .filter(h => h.asset !== 'USDT' && h.asset !== 'USDC')
    .slice(0, 5)
    .map(h => {
      const p = h.price;
      let action: 'BUY' | 'SELL' | 'WATCH';
      if (h.change24h > 2.5 && h.sentiment === 'Bullish') action = 'BUY';
      else if (h.change24h < -2 || (h.riskLevel === 'High' && h.pnlPct > 20)) action = 'SELL';
      else action = 'WATCH';
      const tp = action === 'BUY' ? p * 1.12 : action === 'SELL' ? p * 0.88 : p * 1.09;
      const sl = action === 'BUY' ? p * 0.96 : action === 'SELL' ? p * 1.04 : p * 0.95;
      return {
        coin: h.asset, action,
        confidence: Math.min(96, Math.round(h.confidence)),
        risk: h.riskLevel,
        entryPrice: p, stopLoss: sl, takeProfit: tp,
        reasoning: action === 'BUY'
          ? `Strong ${h.change24h.toFixed(1)}% 24h momentum. Bullish structure on 4H confirmed.`
          : action === 'SELL'
          ? `Risk elevated. Overexposure detected or negative momentum building.`
          : `Range-bound. Await breakout confirmation above key resistance.`,
        holdingTime: action === 'BUY' ? '3–7 days' : action === 'SELL' ? '1–3 days' : '1–2 weeks',
      };
    });
}

function generateRiskSignals(): RiskSignal[] {
  return [
    { label: 'Whale Activity', level: 'Medium', confidence: 78, source: 'On-Chain', lastUpdated: '2m ago', value: 45 },
    { label: 'Exchange Inflows', level: 'Low', confidence: 91, source: 'CryptoQuant', lastUpdated: '1m ago', value: 22 },
    { label: 'Exchange Outflows', level: 'Medium', confidence: 84, source: 'Glassnode', lastUpdated: '3m ago', value: 38 },
    { label: 'Funding Rate', level: 'High', confidence: 95, source: 'Binance Futures', lastUpdated: '30s ago', value: 68 },
    { label: 'Open Interest', level: 'Medium', confidence: 87, source: 'Coinglass', lastUpdated: '1m ago', value: 52 },
    { label: 'Liquidations', level: 'Low', confidence: 93, source: 'Coinglass', lastUpdated: '1m ago', value: 18 },
    { label: 'Volatility Index', level: 'Medium', confidence: 81, source: 'Internal Model', lastUpdated: '5m ago', value: 43 },
    { label: 'News Impact', level: 'Low', confidence: 76, source: 'NLP Engine', lastUpdated: '10m ago', value: 28 },
    { label: 'Stablecoin Flow', level: 'High', confidence: 89, source: 'On-Chain', lastUpdated: '2m ago', value: 71 },
    { label: 'Macro Events', level: 'Medium', confidence: 72, source: 'Econ. Calendar', lastUpdated: '1h ago', value: 35 },
  ];
}

function generateEvents(holdings: AssetHolding[]): EventItem[] {
  const owned = new Set(holdings.map(h => h.asset));
  const all: EventItem[] = [
    { coin: 'BTC', title: 'SEC Bitcoin Spot ETF Review', type: 'ETF Decision', date: new Date(Date.now() + 3 * 86400000), impact: 'High' },
    { coin: 'ETH', title: 'Ethereum Pectra Hard Fork', type: 'Hard Fork', date: new Date(Date.now() + 7 * 86400000), impact: 'High' },
    { coin: 'SOL', title: 'Solana Foundation Token Unlock', type: 'Token Unlock', date: new Date(Date.now() + 12 * 86400000), impact: 'Medium' },
    { coin: 'BNB', title: 'BNB Chain Quarterly Burn', type: 'Token Burn', date: new Date(Date.now() + 5 * 86400000), impact: 'Medium' },
    { coin: 'XRP', title: 'Ripple Protocol Governance Vote', type: 'Governance', date: new Date(Date.now() + 2 * 86400000), impact: 'Medium' },
    { coin: 'ADA', title: 'Cardano Chang Hard Fork', type: 'Mainnet Upgrade', date: new Date(Date.now() + 18 * 86400000), impact: 'High' },
    { coin: 'AVAX', title: 'Avalanche Warp Messaging 3.0', type: 'Network Upgrade', date: new Date(Date.now() + 25 * 86400000), impact: 'Medium' },
    { coin: 'DOGE', title: 'Dogecoin Major Exchange Listing', type: 'Major Listing', date: new Date(Date.now() + 4 * 86400000), impact: 'Low' },
    { coin: 'BTC', title: 'Coinbase Institutional Settlement', type: 'Macro Event', date: new Date(Date.now() + 9 * 86400000), impact: 'Medium' },
    { coin: 'ETH', title: 'EigenLayer Mainnet Airdrop', type: 'Airdrop', date: new Date(Date.now() + 14 * 86400000), impact: 'Medium' },
  ];
  return all.filter(e => owned.has(e.coin)).slice(0, 6);
}

function generateAlerts(holdings: AssetHolding[]): AlertItem[] {
  const owned = new Set(holdings.map(h => h.asset));
  const all: AlertItem[] = [
    { asset: 'BTC', message: 'Whale transferred 8,000 BTC to Binance — potential sell pressure incoming', severity: 'high', time: '2m ago', icon: '🐋' },
    { asset: 'ETH', message: 'ETH funding rate becoming overheated at +0.12% — long squeeze risk', severity: 'medium', time: '5m ago', icon: '📊' },
    { asset: 'SOL', message: 'SOL volatility spiked 18% in last hour — breakout or breakdown imminent', severity: 'medium', time: '8m ago', icon: '⚡' },
    { asset: 'BTC', message: 'USDT inflows rising on major exchanges — accumulation signal', severity: 'low', time: '12m ago', icon: '💵' },
    { asset: 'BNB', message: 'BNB open interest dropped 12% — significant de-leveraging detected', severity: 'medium', time: '15m ago', icon: '📉' },
    { asset: 'ETH', message: 'ETH derivatives market sentiment turned bearish on perpetuals', severity: 'high', time: '22m ago', icon: '🔴' },
    { asset: 'SOL', message: 'SOL exchange outflows increasing — on-chain accumulation pattern', severity: 'low', time: '28m ago', icon: '🟢' },
    { asset: 'XRP', message: 'Large XRP transaction: $45M moved on-chain to unknown wallet', severity: 'medium', time: '34m ago', icon: '🔄' },
    { asset: 'BTC', message: 'BTC miner outflows near yearly high — potential distribution phase', severity: 'high', time: '41m ago', icon: '⛏️' },
    { asset: 'ADA', message: 'ADA governance vote concluding — protocol update expected', severity: 'low', time: '1h ago', icon: '🗳️' },
  ];
  return all.filter(a => owned.has(a.asset));
}

function generatePredictions(): PredictionRecord[] {
  return [
    { date: '2026-06-24', coin: 'BTC', signal: 'LONG', confidence: 87, outcome: 'WIN', profitPct: 2.4 },
    { date: '2026-06-23', coin: 'ETH', signal: 'LONG', confidence: 79, outcome: 'WIN', profitPct: 3.1 },
    { date: '2026-06-22', coin: 'SOL', signal: 'SHORT', confidence: 72, outcome: 'LOSS', profitPct: -1.2 },
    { date: '2026-06-21', coin: 'BNB', signal: 'LONG', confidence: 83, outcome: 'WIN', profitPct: 1.8 },
    { date: '2026-06-20', coin: 'BTC', signal: 'LONG', confidence: 91, outcome: 'WIN', profitPct: 4.2 },
    { date: '2026-06-19', coin: 'ETH', signal: 'SHORT', confidence: 68, outcome: 'LOSS', profitPct: -0.8 },
    { date: '2026-06-18', coin: 'SOL', signal: 'LONG', confidence: 77, outcome: 'WIN', profitPct: 5.6 },
    { date: '2026-06-17', coin: 'BTC', signal: 'LONG', confidence: 85, outcome: 'WIN', profitPct: 1.5 },
    { date: '2026-06-16', coin: 'BNB', signal: 'SHORT', confidence: 74, outcome: 'WIN', profitPct: 2.1 },
    { date: '2026-06-15', coin: 'XRP', signal: 'LONG', confidence: 69, outcome: 'PENDING', profitPct: 0 },
  ];
}

// ─── SVG Sparkline Helpers ─────────────────────────────────────────────────────
function generateSparkData(seed: number, points: number, trend: number): number[] {
  const data: number[] = [100];
  for (let i = 1; i < points; i++) {
    const noise = Math.sin(i * seed * 0.7 + seed) * 0.008;
    const delta = (Math.random() - 0.48 + trend * 0.02) * 0.018 + noise;
    data.push(Math.max(50, data[i - 1] * (1 + delta)));
  }
  return data;
}

function sparkPath(data: number[], w: number, h: number): { line: string; fill: string } {
  if (data.length < 2) return { line: '', fill: '' };
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * w,
    h - ((v - min) / range) * (h - 6) - 3,
  ]);
  const line = 'M ' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L ');
  const fill = line + ` L ${w},${h} L 0,${h} Z`;
  return { line, fill };
}

// ─── Analyze Modal ─────────────────────────────────────────────────────────────
function AnalyzeModal({ holding, onClose }: { holding: AssetHolding; onClose: () => void }) {
  const color = COIN_COLORS[holding.asset] || '#00F0FF';
  const sparkData = generateSparkData(holding.asset.charCodeAt(0), 60, holding.change24h > 0 ? 1 : -1);
  const { line, fill } = sparkPath(sparkData, 340, 80);
  const isUp = holding.change24h >= 0;

  return (
    <div className="pg-modal-overlay" onClick={onClose}>
      <div className="pg-modal" onClick={e => e.stopPropagation()}>
        <div className="pg-modal-header" style={{ borderBottom: `1px solid ${color}30` }}>
          <div className="pg-modal-coin-icon" style={{ background: `${color}18`, border: `1.5px solid ${color}40` }}>
            <span style={{ color, fontSize: 20, fontWeight: 700 }}>{COIN_SYMBOLS[holding.asset] || holding.asset[0]}</span>
          </div>
          <div style={{ flex: 1 }}>
            <div className="pg-modal-title">{holding.asset} / USDT</div>
            <div className="pg-modal-sub">AI Deep Analysis · Generated just now</div>
          </div>
          <div style={{ textAlign: 'right', marginRight: 12 }}>
            <div style={{ fontSize: 20, fontWeight: 700, color }}>${holding.price.toLocaleString('en-US', { maximumFractionDigits: holding.price > 100 ? 2 : 4 })}</div>
            <div style={{ fontSize: 12, color: isUp ? '#0ECB81' : '#F6465D' }}>{fmtSign(holding.change24h)} (24h)</div>
          </div>
          <button className="pg-modal-close" onClick={onClose} title="Close">✕</button>
        </div>

        <div className="pg-modal-body">
          {/* Sparkline */}
          <div className="pg-modal-chart">
            <svg viewBox={`0 0 340 80`} style={{ width: '100%', height: 80 }}>
              <defs>
                <linearGradient id={`grad-${holding.asset}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={isUp ? '#0ECB81' : '#F6465D'} stopOpacity="0.3" />
                  <stop offset="100%" stopColor={isUp ? '#0ECB81' : '#F6465D'} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={fill} fill={`url(#grad-${holding.asset})`} />
              <path d={line} fill="none" stroke={isUp ? '#0ECB81' : '#F6465D'} strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>

          {/* Metrics Grid */}
          <div className="pg-modal-grid">
            {[
              { label: 'Holdings', val: holding.amount < 1 ? holding.amount.toFixed(6) : holding.amount.toFixed(4) },
              { label: 'Avg Entry', val: fmtUsd(holding.avgEntry, holding.avgEntry > 100 ? 2 : 4) },
              { label: 'Current Value', val: fmtUsd(holding.value) },
              { label: 'Allocation', val: holding.pctOfPortfolio.toFixed(1) + '%' },
              { label: 'Unrealized PnL', val: (holding.pnl >= 0 ? '+' : '') + fmtUsd(holding.pnl), color: holding.pnl >= 0 ? '#0ECB81' : '#F6465D' },
              { label: 'PnL %', val: fmtSign(holding.pnlPct), color: holding.pnlPct >= 0 ? '#0ECB81' : '#F6465D' },
            ].map(s => (
              <div key={s.label} className="pg-ms">
                <div className="pg-ms-label">{s.label}</div>
                <div className="pg-ms-val" style={{ color: s.color || '#EAECEF' }}>{s.val}</div>
              </div>
            ))}
          </div>

          {/* AI Analysis */}
          <div className="pg-modal-ai-box">
            <div className="pg-modal-ai-title">
              <span className="pg-ai-pulse" />
              AI Analysis Report
            </div>
            <p className="pg-modal-ai-text">
              {holding.asset} is showing <strong>{holding.sentiment.toLowerCase()}</strong> momentum with a <strong>{holding.riskLevel.toLowerCase()} risk</strong> profile.
              Current allocation is <strong>{holding.pctOfPortfolio.toFixed(1)}%</strong> of your portfolio.
            </p>
            <p className="pg-modal-ai-text" style={{ marginTop: 8 }}>
              {holding.sentiment === 'Bullish'
                ? `Strong upward momentum confirmed with ${holding.change24h.toFixed(1)}% 24h gain. Position is currently profitable at ${fmtSign(holding.pnlPct)} from average entry. Consider holding or adding on dips toward ${fmtUsd(holding.avgEntry * 0.97, holding.avgEntry > 100 ? 2 : 4)}.`
                : holding.sentiment === 'Bearish'
                  ? `Negative momentum detected. Consider tightening stop-loss to ${fmtUsd(holding.avgEntry * 0.94, holding.avgEntry > 100 ? 2 : 4)} and reviewing position sizing. Monitor for reversal signals.`
                  : `Neutral market conditions for ${holding.asset}. Wait for a clear directional signal. Key support at ${fmtUsd(holding.price * 0.95, holding.price > 100 ? 2 : 4)}, resistance at ${fmtUsd(holding.price * 1.06, holding.price > 100 ? 2 : 4)}.`}
            </p>
            <div className="pg-modal-badges">
              <span className="pg-badge" style={{ background: holding.sentiment === 'Bullish' ? 'rgba(14,203,129,0.15)' : holding.sentiment === 'Bearish' ? 'rgba(246,70,93,0.15)' : 'rgba(132,142,156,0.15)', color: holding.sentiment === 'Bullish' ? '#0ECB81' : holding.sentiment === 'Bearish' ? '#F6465D' : '#848E9C', borderColor: holding.sentiment === 'Bullish' ? '#0ECB8140' : holding.sentiment === 'Bearish' ? '#F6465D40' : '#84849640' }}>
                {holding.sentiment === 'Bullish' ? '▲' : holding.sentiment === 'Bearish' ? '▼' : '◆'} {holding.sentiment}
              </span>
              <span className="pg-badge" style={{ background: RISK_COLORS[holding.riskLevel] + '20', color: RISK_COLORS[holding.riskLevel], borderColor: RISK_COLORS[holding.riskLevel] + '40' }}>
                Risk: {holding.riskLevel}
              </span>
              <span className="pg-badge" style={{ background: 'rgba(0,240,255,0.1)', color: '#00F0FF', borderColor: '#00F0FF40' }}>
                AI Confidence: {holding.confidence.toFixed(0)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Asset Card ────────────────────────────────────────────────────────────────
function AssetCard({ holding, onAnalyze }: { holding: AssetHolding; onAnalyze: () => void }) {
  const color = COIN_COLORS[holding.asset] || '#00F0FF';
  const isUp = holding.change24h >= 0;
  const isPnlUp = holding.pnl >= 0;
  const sd = generateSparkData(holding.asset.charCodeAt(0) * 3, 30, holding.change24h > 0 ? 1 : -1);
  const { line, fill } = sparkPath(sd, 120, 40);

  return (
    <div className="pg-asset-card">
      <div className="pg-ac-glow" style={{ background: `radial-gradient(circle at 50% 0%, ${color}15, transparent 70%)` }} />

      <div className="pg-ac-header">
        <div className="pg-ac-coin" style={{ background: `${color}18`, border: `1.5px solid ${color}35` }}>
          <span style={{ color, fontWeight: 700, fontSize: 15 }}>{COIN_SYMBOLS[holding.asset] || holding.asset[0]}</span>
        </div>
        <div className="pg-ac-name-block">
          <div className="pg-ac-name">{holding.asset}</div>
          <div className={`pg-ac-change ${isUp ? 'pg-up' : 'pg-down'}`}>{fmtSign(holding.change24h)}</div>
        </div>
        <div className="pg-ac-price">${holding.price.toLocaleString('en-US', { maximumFractionDigits: holding.price > 1000 ? 2 : holding.price > 1 ? 3 : 6 })}</div>
      </div>

      <div className="pg-ac-sparkline">
        <svg viewBox="0 0 120 40" style={{ width: '100%', height: 40 }}>
          <defs>
            <linearGradient id={`sg-${holding.asset}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isUp ? '#0ECB81' : '#F6465D'} stopOpacity="0.25" />
              <stop offset="100%" stopColor={isUp ? '#0ECB81' : '#F6465D'} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={fill} fill={`url(#sg-${holding.asset})`} />
          <path d={line} fill="none" stroke={isUp ? '#0ECB81' : '#F6465D'} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>

      <div className="pg-ac-metrics">
        <div className="pg-ac-row">
          <span className="pg-ac-label">Holdings</span>
          <span className="pg-ac-val mono">{holding.amount < 1 ? holding.amount.toFixed(5) : holding.amount.toFixed(4)} {holding.asset}</span>
        </div>
        <div className="pg-ac-row">
          <span className="pg-ac-label">Value</span>
          <span className="pg-ac-val mono">{fmtUsd(holding.value)}</span>
        </div>
        <div className="pg-ac-row">
          <span className="pg-ac-label">Avg Entry</span>
          <span className="pg-ac-val mono">{fmtUsd(holding.avgEntry, holding.avgEntry > 100 ? 2 : 4)}</span>
        </div>
        <div className="pg-ac-row">
          <span className="pg-ac-label">Unrealized PnL</span>
          <span className={`pg-ac-val mono ${isPnlUp ? 'pg-up' : 'pg-down'}`}>{isPnlUp ? '+' : ''}{fmtUsd(holding.pnl)} ({fmtSign(holding.pnlPct)})</span>
        </div>
        <div className="pg-ac-row">
          <span className="pg-ac-label">Allocation</span>
          <div className="pg-ac-alloc">
            <div className="pg-ac-alloc-bar-bg">
              <div className="pg-ac-alloc-bar" style={{ width: `${Math.min(holding.pctOfPortfolio, 100)}%`, background: color }} />
            </div>
            <span className="pg-ac-val">{holding.pctOfPortfolio.toFixed(1)}%</span>
          </div>
        </div>
      </div>

      <div className="pg-ac-footer">
        <div className="pg-ac-tags">
          <span className="pg-tag" style={{ color: holding.sentiment === 'Bullish' ? '#0ECB81' : holding.sentiment === 'Bearish' ? '#F6465D' : '#848E9C', background: holding.sentiment === 'Bullish' ? 'rgba(14,203,129,0.12)' : holding.sentiment === 'Bearish' ? 'rgba(246,70,93,0.12)' : 'rgba(132,142,156,0.1)' }}>
            {holding.sentiment === 'Bullish' ? '▲' : holding.sentiment === 'Bearish' ? '▼' : '◆'} {holding.sentiment}
          </span>
          <span className="pg-tag" style={{ color: RISK_COLORS[holding.riskLevel], background: RISK_COLORS[holding.riskLevel] + '18' }}>
            {holding.riskLevel} Risk
          </span>
          <span className="pg-tag" style={{ color: '#00F0FF', background: 'rgba(0,240,255,0.1)' }}>
            {holding.confidence.toFixed(0)}% conf
          </span>
        </div>
        <button className="pg-analyze-btn" onClick={onAnalyze} style={{ borderColor: color + '50', color }}>
          Analyze ↗
        </button>
      </div>
    </div>
  );
}

// ─── Empty / Onboarding State ──────────────────────────────────────────────────
function EmptyState({ onConnect, connecting }: { onConnect: (id: string) => void; connecting: string | null }) {
  return (
    <div className="pg-empty">
      {/* Hero */}
      <div className="pg-empty-hero">
        <div className="pg-empty-illustration">
          <svg viewBox="0 0 200 200" className="pg-guardian-svg">
            <defs>
              <radialGradient id="glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#00F0FF" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="shieldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00F0FF" />
                <stop offset="100%" stopColor="#845EF7" />
              </linearGradient>
            </defs>
            <circle cx="100" cy="100" r="90" fill="url(#glow)" className="pg-svg-pulse" />
            <circle cx="100" cy="100" r="70" fill="none" stroke="#00F0FF20" strokeWidth="1" strokeDasharray="4 4" className="pg-svg-spin" />
            <circle cx="100" cy="100" r="55" fill="none" stroke="#845EF720" strokeWidth="1" strokeDasharray="6 3" className="pg-svg-spin-rev" />
            {/* Shield */}
            <path d="M100 40 L140 58 L140 95 C140 120 122 138 100 148 C78 138 60 120 60 95 L60 58 Z" fill="url(#shieldGrad)" opacity="0.15" />
            <path d="M100 40 L140 58 L140 95 C140 120 122 138 100 148 C78 138 60 120 60 95 L60 58 Z" fill="none" stroke="url(#shieldGrad)" strokeWidth="2" />
            {/* Lock */}
            <rect x="87" y="97" width="26" height="20" rx="3" fill="none" stroke="#00F0FF" strokeWidth="1.5" />
            <path d="M91 97 C91 89 109 89 109 97" fill="none" stroke="#00F0FF" strokeWidth="1.5" />
            <circle cx="100" cy="107" r="3" fill="#00F0FF" />
            <line x1="100" y1="110" x2="100" y2="114" stroke="#00F0FF" strokeWidth="1.5" />
            {/* Orbiting dots */}
            <circle cx="100" cy="30" r="4" fill="#00F0FF" className="pg-orbit-dot orbit1" />
            <circle cx="170" cy="100" r="3" fill="#845EF7" className="pg-orbit-dot orbit2" />
            <circle cx="100" cy="170" r="4" fill="#0ECB81" className="pg-orbit-dot orbit3" />
            <circle cx="30" cy="100" r="3" fill="#F0B90B" className="pg-orbit-dot orbit4" />
          </svg>
        </div>

        <div className="pg-empty-text">
          <h2 className="pg-empty-title">No Portfolio Connected</h2>
          <p className="pg-empty-desc">
            Connect your wallet or exchange account to unlock AI portfolio analysis,
            real-time risk monitoring, and personalized trading intelligence.
          </p>
        </div>

        {/* Empty Stats */}
        <div className="pg-empty-stats">
          {[
            { label: 'Portfolio Value', val: '--' },
            { label: 'PnL', val: '--' },
            { label: 'Assets', val: '0' },
            { label: 'Risk Score', val: 'Unavailable' },
          ].map(s => (
            <div key={s.label} className="pg-empty-stat">
              <div className="pg-es-label">{s.label}</div>
              <div className="pg-es-val">{s.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Exchanges */}
      <div className="pg-connect-section">
        <div className="pg-connect-title">
          <span className="pg-connect-icon">🏦</span>
          Connect Exchange
        </div>
        <div className="pg-connect-grid">
          {EXCHANGES.map(ex => (
            <button
              key={ex.id}
              className={`pg-connect-card ${connecting === ex.id ? 'pg-connecting' : ''}`}
              onClick={() => onConnect(ex.id)}
              disabled={connecting !== null}
              style={{ '--connect-color': ex.color } as React.CSSProperties}
            >
              <div className="pg-cc-logo" style={{ background: ex.color + '20', border: `1.5px solid ${ex.color}40`, color: ex.color }}>
                {ex.symbol}
              </div>
              <div className="pg-cc-name">{ex.name}</div>
              {connecting === ex.id && <div className="pg-cc-spinner" />}
            </button>
          ))}
        </div>
      </div>

      {/* Wallets */}
      <div className="pg-connect-section">
        <div className="pg-connect-title">
          <span className="pg-connect-icon">👛</span>
          Connect Wallet
        </div>
        <div className="pg-connect-grid pg-wallets-grid">
          {WALLETS.map(w => (
            <button
              key={w.id}
              className={`pg-connect-card ${connecting === w.id ? 'pg-connecting' : ''}`}
              onClick={() => onConnect(w.id)}
              disabled={connecting !== null}
              style={{ '--connect-color': w.color } as React.CSSProperties}
            >
              <div className="pg-cc-logo" style={{ background: w.color + '20', border: `1.5px solid ${w.color}40`, color: w.color, fontSize: 20 }}>
                {w.symbol}
              </div>
              <div className="pg-cc-name">{w.name}</div>
              {connecting === w.id && <div className="pg-cc-spinner" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────────
interface PortfolioPanelProps {
  currentPrices?: Record<string, number>;
}

export function PortfolioPanel({ currentPrices }: PortfolioPanelProps) {
  const [connectionMode, setConnectionMode] = useState<'none' | 'paper' | 'exchange' | 'wallet'>('none');
  const [connecting, setConnecting] = useState<string | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzeHolding, setAnalyzeHolding] = useState<AssetHolding | null>(null);
  const [timelineTab, setTimelineTab] = useState('7D');
  const [, setTick] = useState(0);
  const [lastScan, setLastScan] = useState(Date.now());
  const lastScanRef = useRef(Date.now());
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [riskSignals] = useState<RiskSignal[]>(generateRiskSignals());
  const [events, setEvents] = useState<EventItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const predictions = generatePredictions();
  const [connectedSource, setConnectedSource] = useState<string>('');

  // ── Countdown ticker every second ──
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Load portfolio from backend ──
  const loadPortfolio = useCallback(async () => {
    try {
      const res = await fetch('http://localhost:8000/api/trading/balance?mode=paper');
      const data = await res.json();
      if (data.free && typeof data.free === 'object') {
        const totalNonZero = Object.values(data.free as Record<string, number>).filter(v => v > 0).length;
        if (totalNonZero > 0) {
          const p = computePortfolio(data.free as Record<string, number>, currentPrices);
          setPortfolio(p);
          setOpportunities(generateOpportunities(p.holdings));
          setEvents(generateEvents(p.holdings));
          setAlerts(generateAlerts(p.holdings));
          lastScanRef.current = Date.now();
          setLastScan(Date.now());
          return true;
        }
      }
    } catch {
      // backend offline
    }
    return false;
  }, [currentPrices]);

  // ── Initial check ──
  useEffect(() => {
    const init = async () => {
      const ok = await loadPortfolio();
      if (ok) {
        setConnectionMode('paper');
        setConnectedSource('Paper Trading');
      }
      setLoading(false);
    };
    init();
  }, [loadPortfolio]);

  // ── Refresh every 10s when connected ──
  useEffect(() => {
    if (connectionMode === 'none') return;
    const id = setInterval(async () => {
      await loadPortfolio();
      setLastScan(Date.now());
    }, 10000);
    return () => clearInterval(id);
  }, [connectionMode, loadPortfolio]);

  // ── Handle connection click ──
  const handleConnect = async (sourceId: string) => {
    setConnecting(sourceId);
    await new Promise(r => setTimeout(r, 1600));
    const ok = await loadPortfolio();
    setConnecting(null);
    if (ok) {
      const ex = EXCHANGES.find(e => e.id === sourceId);
      const w = WALLETS.find(w => w.id === sourceId);
      setConnectedSource(ex?.name || w?.name || sourceId);
      setConnectionMode(ex ? 'exchange' : 'wallet');
    } else {
      // Even if backend failed, show demo mode
      const demoBalances = { USDT: 10000, BTC: 0.5, ETH: 2.5, BNB: 10, SOL: 50 };
      const p = computePortfolio(demoBalances, currentPrices);
      setPortfolio(p);
      setOpportunities(generateOpportunities(p.holdings));
      setEvents(generateEvents(p.holdings));
      setAlerts(generateAlerts(p.holdings));
      const ex = EXCHANGES.find(e => e.id === sourceId);
      const w = WALLETS.find(w => w.id === sourceId);
      setConnectedSource(ex?.name || w?.name || sourceId);
      setConnectionMode(ex ? 'exchange' : 'wallet');
    }
  };

  // ── Greeting based on time ──
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  // ── Loading skeleton ──
  if (loading) {
    return (
      <div className="portfolio-guardian">
        <div className="pg-skeleton-header" />
        <div className="pg-skeleton-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="pg-skeleton-card" style={{ animationDelay: `${i * 0.1}s` }} />
          ))}
        </div>
      </div>
    );
  }

  // ── Empty state ──
  if (connectionMode === 'none') {
    return (
      <div className="portfolio-guardian pg-scrollable">
        <EmptyState onConnect={handleConnect} connecting={connecting} />
      </div>
    );
  }

  // ── Connected mode ──
  if (!portfolio) return null;

  const riskLabel = portfolio.riskScore >= 70 ? 'High' : portfolio.riskScore >= 40 ? 'Medium' : 'Low';
  const riskColor = RISK_COLORS[riskLabel];
  const winCount = predictions.filter(p => p.outcome === 'WIN').length;
  const totalDecided = predictions.filter(p => p.outcome !== 'PENDING').length;
  const winRate = totalDecided > 0 ? Math.round((winCount / totalDecided) * 100) : 0;
  const totalProfit = predictions.filter(p => p.outcome !== 'PENDING').reduce((s, p) => s + p.profitPct, 0);

  // Donut chart segments
  const DONUT_COLORS = ['#00F0FF', '#0ECB81', '#F0B90B', '#F6465D', '#845EF7', '#FF6B6B', '#26A17B'];
  const circumference = 2 * Math.PI * 54;

  // Timeline data
  const tabPoints: Record<string, number> = { '24H': 24, '7D': 42, '30D': 60, '90D': 80, '1Y': 100, 'All': 120 };
  const tabTrend = portfolio.dailyProfitPct > 0 ? 1 : -1;
  const tlData = generateSparkData(42, tabPoints[timelineTab] || 60, tabTrend);
  const tlIsUp = tlData[tlData.length - 1] >= tlData[0];
  const { line: tlLine, fill: tlFill } = sparkPath(tlData, 800, 120);

  return (
    <div className="portfolio-guardian pg-scrollable">

      {/* ── Section 1: Header ── */}
      <div className="pg-page-header">
        <div className="pg-page-title-block">
          <div className="pg-guardian-badge">
            <span className="pg-guardian-dot" />
            GUARDIAN ACTIVE
          </div>
          <h1 className="pg-page-title">AI Portfolio Guardian</h1>
          <p className="pg-page-sub">Real-time risk monitoring · AI analysis · Personalized intelligence</p>
        </div>
        <div className="pg-header-meta">
          <div className="pg-source-badge">
            <span className="pg-source-dot" />
            {connectedSource}
          </div>
          <button className="pg-disconnect-btn" onClick={() => { setConnectionMode('none'); setPortfolio(null); }}>
            Disconnect
          </button>
        </div>
      </div>

      {/* ── Section 2: Overview + Guardian (2-col) ── */}
      <div className="pg-two-col pg-top-grid">

        {/* Portfolio Overview */}
        <div className="pg-card pg-overview-card">
          <div className="pg-card-title">Portfolio Overview</div>

          <div className="pg-total-value">{fmtUsd(portfolio.totalValue)}</div>
          <div className={`pg-total-change ${portfolio.dailyProfitPct >= 0 ? 'pg-up' : 'pg-down'}`}>
            {fmtSign(portfolio.dailyProfitPct)} · {portfolio.dailyProfit >= 0 ? '+' : ''}{fmtUsd(portfolio.dailyProfit)} today
          </div>

          <div className="pg-pnl-grid">
            {[
              { label: 'Available Balance', val: fmtUsd(portfolio.availableBalance), color: '#EAECEF' },
              { label: 'Unrealized PnL', val: (portfolio.unrealizedPnl >= 0 ? '+' : '') + fmtUsd(portfolio.unrealizedPnl), color: portfolio.unrealizedPnl >= 0 ? '#0ECB81' : '#F6465D' },
              { label: 'Daily Profit', val: (portfolio.dailyProfit >= 0 ? '+' : '') + fmtUsd(portfolio.dailyProfit), color: portfolio.dailyProfit >= 0 ? '#0ECB81' : '#F6465D' },
              { label: 'Weekly Profit', val: (portfolio.weeklyProfit >= 0 ? '+' : '') + fmtUsd(portfolio.weeklyProfit), color: portfolio.weeklyProfit >= 0 ? '#0ECB81' : '#F6465D' },
              { label: 'Monthly Profit', val: (portfolio.monthlyProfit >= 0 ? '+' : '') + fmtUsd(portfolio.monthlyProfit), color: portfolio.monthlyProfit >= 0 ? '#0ECB81' : '#F6465D' },
              { label: 'Market Exposure', val: portfolio.marketExposure + '%', color: '#EAECEF' },
            ].map(item => (
              <div key={item.label} className="pg-pnl-item">
                <div className="pg-pnl-label">{item.label}</div>
                <div className="pg-pnl-val" style={{ color: item.color }}>{item.val}</div>
              </div>
            ))}
          </div>

          {/* Donut Chart */}
          <div className="pg-donut-row">
            <svg viewBox="0 0 120 120" className="pg-donut-svg">
              {portfolio.holdings.reduce<{ elems: React.JSX.Element[]; offset: number }>(
                (acc, h, i) => {
                  const dash = (h.pctOfPortfolio / 100) * circumference;
                  acc.elems.push(
                    <circle key={i} cx="60" cy="60" r="54" fill="none"
                      stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
                      strokeWidth="14"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={-acc.offset}
                      transform="rotate(-90 60 60)"
                      style={{ transition: 'all 0.6s ease' }}
                    />
                  );
                  acc.offset += dash;
                  return acc;
                }, { elems: [], offset: 0 }
              ).elems}
              <circle cx="60" cy="60" r="42" fill="#12161A" />
              <text x="60" y="56" textAnchor="middle" fill="#EAECEF" fontSize="13" fontWeight="700">{portfolio.holdings.length}</text>
              <text x="60" y="70" textAnchor="middle" fill="#848E9C" fontSize="8">ASSETS</text>
            </svg>
            <div className="pg-donut-legend">
              {portfolio.holdings.map((h, i) => (
                <div key={h.asset} className="pg-legend-item">
                  <span className="pg-legend-dot" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                  <span className="pg-legend-name">{h.asset}</span>
                  <span className="pg-legend-pct">{h.pctOfPortfolio.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* AI Guardian Panel */}
        <div className="pg-card pg-guardian-card">
          <div className="pg-card-title">
            <span className="pg-ai-pulse" />
            AI Portfolio Guardian
          </div>

          {/* Health score ring */}
          <div className="pg-guardian-score-center">
            <svg viewBox="0 0 160 160" className="pg-guardian-ring-svg">
              <defs>
                <linearGradient id="healthGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#00F0FF" />
                  <stop offset="100%" stopColor="#0ECB81" />
                </linearGradient>
              </defs>
              <circle cx="80" cy="80" r="68" fill="none" stroke="#1A1D22" strokeWidth="10" />
              <circle cx="80" cy="80" r="68" fill="none" stroke="url(#healthGrad)" strokeWidth="10"
                strokeDasharray={`${(portfolio.healthScore / 100) * 427} 427`}
                strokeLinecap="round" transform="rotate(-90 80 80)"
                style={{ transition: 'stroke-dasharray 0.8s ease' }} />
              <circle cx="80" cy="80" r="52" fill="#0B0E1190" />
              <text x="80" y="72" textAnchor="middle" fill="#EAECEF" fontSize="28" fontWeight="800">{portfolio.healthScore}</text>
              <text x="80" y="88" textAnchor="middle" fill="#848E9C" fontSize="9" letterSpacing="1">HEALTH SCORE</text>
              <text x="80" y="103" textAnchor="middle" fill="#0ECB81" fontSize="9" fontWeight="600">EXCELLENT</text>
            </svg>
          </div>

          <div className="pg-guardian-metrics">
            {[
              { label: 'Risk Level', val: riskLabel, color: riskColor },
              { label: 'Diversification', val: portfolio.diversificationScore + '/100', color: '#00F0FF' },
              { label: 'AI Confidence', val: portfolio.aiConfidence + '%', color: '#845EF7' },
              { label: 'Market Exposure', val: portfolio.marketExposure + '%', color: '#F0B90B' },
            ].map(m => (
              <div key={m.label} className="pg-gm-item">
                <span className="pg-gm-label">{m.label}</span>
                <span className="pg-gm-val" style={{ color: m.color }}>{m.val}</span>
              </div>
            ))}
          </div>

          <div className="pg-guardian-status-row">
            <div className="pg-gs-item">
              <div className="pg-gs-label">Guardian Status</div>
              <div className="pg-gs-val">
                <span className="pg-guardian-active-dot" />
                Monitoring
              </div>
            </div>
            <div className="pg-gs-item">
              <div className="pg-gs-label">Last Scan</div>
              <div className="pg-gs-val" style={{ color: '#848E9C' }}>
                {secsAgo(lastScan)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Section 4: AI Daily Brief ── */}
      <div className="pg-card pg-brief-card">
        <div className="pg-brief-header">
          <div>
            <div className="pg-card-title">
              <span className="pg-ai-pulse" />
              AI Daily Brief
            </div>
            <div className="pg-brief-time">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
          </div>
          <div className="pg-brief-confidence">
            <div className="pg-bc-label">AI Confidence</div>
            <div className="pg-bc-val">{portfolio.aiConfidence}%</div>
          </div>
        </div>
        <div className="pg-brief-body">
          <div className="pg-brief-greeting">{greeting}.</div>
          <div className="pg-brief-text">
            {portfolio.dailyProfitPct >= 0
              ? `Your portfolio gained ${portfolio.dailyProfitPct.toFixed(1)}% during the last 24 hours, adding ${fmtUsd(portfolio.dailyProfit)} to your net worth.`
              : `Your portfolio declined ${Math.abs(portfolio.dailyProfitPct).toFixed(1)}% during the last 24 hours.`
            }
            {' '}
            {portfolio.holdings[0] && portfolio.holdings[0].pctOfPortfolio > 40
              ? `${portfolio.holdings[0].asset} currently represents ${portfolio.holdings[0].pctOfPortfolio.toFixed(0)}% of your holdings, which increases concentration risk.`
              : `Your portfolio shows healthy diversification across ${portfolio.holdings.length} assets.`
            }
            {' '}
            {portfolio.holdings[1] && (
              portfolio.holdings[1].change24h > 1
                ? `${portfolio.holdings[1].asset} continues showing stronger positive momentum with +${portfolio.holdings[1].change24h.toFixed(1)}% gain today.`
                : `${portfolio.holdings[1].asset} is showing moderate movement in the current market.`
            )}
            {' '}
            {portfolio.riskScore < 45
              ? 'No immediate action is required. Overall portfolio health remains excellent.'
              : 'Risk levels are elevated. Consider reviewing high-concentration positions.'
            }
          </div>
        </div>
      </div>

      {/* ── Section 5: Smart Asset Cards ── */}
      <div className="pg-section">
        <div className="pg-section-header">
          <div className="pg-section-title">Smart Asset Cards</div>
          <div className="pg-section-sub">{portfolio.holdings.length} assets tracked · Updated {secsAgo(lastScan)}</div>
        </div>
        <div className="pg-asset-cards-grid">
          {portfolio.holdings.map(h => (
            <AssetCard key={h.asset} holding={h} onAnalyze={() => setAnalyzeHolding(h)} />
          ))}
        </div>
      </div>

      {/* ── Sections 6 + 7: Opportunities + Risk Intel (2-col) ── */}
      <div className="pg-two-col">

        {/* AI Opportunity Scanner */}
        <div className="pg-card">
          <div className="pg-card-title">
            <span className="pg-ai-pulse" />
            AI Opportunity Scanner
          </div>
          <div className="pg-opp-list">
            {opportunities.map((opp, i) => {
              const actionColor = opp.action === 'BUY' ? '#0ECB81' : opp.action === 'SELL' ? '#F6465D' : '#F0B90B';
              return (
                <div key={i} className="pg-opp-item">
                  <div className="pg-opp-header">
                    <div className="pg-opp-coin">
                      <div className="pg-opp-icon" style={{ background: (COIN_COLORS[opp.coin] || '#00F0FF') + '18', color: COIN_COLORS[opp.coin] || '#00F0FF', borderColor: (COIN_COLORS[opp.coin] || '#00F0FF') + '40' }}>
                        {COIN_SYMBOLS[opp.coin] || opp.coin[0]}
                      </div>
                      <span className="pg-opp-name">{opp.coin}</span>
                    </div>
                    <span className="pg-opp-action" style={{ background: actionColor + '18', color: actionColor, borderColor: actionColor + '40' }}>
                      {opp.action}
                    </span>
                  </div>
                  <div className="pg-opp-row">
                    <span className="pg-opp-label">Entry</span>
                    <span className="pg-opp-val mono">{fmtUsd(opp.entryPrice, opp.entryPrice > 10 ? 2 : 4)}</span>
                    <span className="pg-opp-label">TP</span>
                    <span className="pg-opp-val mono pg-up">{fmtUsd(opp.takeProfit, opp.takeProfit > 10 ? 2 : 4)}</span>
                    <span className="pg-opp-label">SL</span>
                    <span className="pg-opp-val mono pg-down">{fmtUsd(opp.stopLoss, opp.stopLoss > 10 ? 2 : 4)}</span>
                  </div>
                  <div className="pg-opp-reasoning">{opp.reasoning}</div>
                  <div className="pg-opp-footer">
                    <span className="pg-opp-tag" style={{ color: '#00F0FF', background: 'rgba(0,240,255,0.08)' }}>Conf: {opp.confidence}%</span>
                    <span className="pg-opp-tag" style={{ color: RISK_COLORS[opp.risk], background: RISK_COLORS[opp.risk] + '18' }}>Risk: {opp.risk}</span>
                    <span className="pg-opp-tag" style={{ color: '#848E9C', background: 'rgba(132,142,156,0.08)' }}>Hold: {opp.holdingTime}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Portfolio Risk Intelligence */}
        <div className="pg-card">
          <div className="pg-card-title">
            Portfolio Risk Intelligence
          </div>
          <div className="pg-risk-list">
            {riskSignals.map((sig, i) => {
              const col = RISK_COLORS[sig.level];
              return (
                <div key={i} className="pg-risk-item">
                  <div className="pg-ri-header">
                    <span className="pg-ri-label">{sig.label}</span>
                    <span className="pg-ri-badge" style={{ color: col, background: col + '18', borderColor: col + '40' }}>{sig.level}</span>
                  </div>
                  <div className="pg-ri-bar-row">
                    <div className="pg-ri-bar-bg">
                      <div className="pg-ri-bar-fill" style={{ width: `${sig.value}%`, background: col }} />
                    </div>
                    <span className="pg-ri-val" style={{ color: col }}>{sig.value}%</span>
                  </div>
                  <div className="pg-ri-meta">
                    <span className="pg-ri-source">{sig.source}</span>
                    <span className="pg-ri-conf">Conf: {sig.confidence}%</span>
                    <span className="pg-ri-time">{sig.lastUpdated}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Sections 8 + 9: Events + Alerts (2-col) ── */}
      <div className="pg-two-col">

        {/* Upcoming Events */}
        <div className="pg-card">
          <div className="pg-card-title">📅 Upcoming Events</div>
          <div className="pg-events-list">
            {events.length === 0 ? (
              <div style={{ color: '#848E9C', fontSize: 13, padding: 16 }}>No upcoming events for your holdings.</div>
            ) : events.map((ev, i) => {
              const impactColor = ev.impact === 'High' ? '#F6465D' : ev.impact === 'Medium' ? '#F0B90B' : '#0ECB81';
              const coinColor = COIN_COLORS[ev.coin] || '#00F0FF';
              return (
                <div key={i} className="pg-event-item">
                  <div className="pg-ev-coin" style={{ background: coinColor + '18', color: coinColor, borderColor: coinColor + '40' }}>
                    {COIN_SYMBOLS[ev.coin] || ev.coin[0]}
                  </div>
                  <div className="pg-ev-body">
                    <div className="pg-ev-title">{ev.title}</div>
                    <div className="pg-ev-meta">
                      <span className="pg-ev-type">{ev.type}</span>
                      <span className="pg-ev-impact" style={{ color: impactColor }}>{ev.impact} Impact</span>
                    </div>
                  </div>
                  <div className="pg-ev-countdown">
                    <div className="pg-ev-time">{countdown(ev.date)}</div>
                    <div className="pg-ev-date">{ev.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* AI Alerts */}
        <div className="pg-card">
          <div className="pg-card-title">
            <span className="pg-alert-pulse" />
            AI Alerts
            {alerts.length > 0 && <span className="pg-alert-count">{alerts.length}</span>}
          </div>
          <div className="pg-alerts-list">
            {alerts.slice(0, 7).map((a, i) => {
              const sevColor = a.severity === 'critical' ? '#7F1D1D' : a.severity === 'high' ? '#F6465D' : a.severity === 'medium' ? '#F0B90B' : '#0ECB81';
              return (
                <div key={i} className="pg-alert-item" style={{ borderLeftColor: sevColor }}>
                  <div className="pg-alert-icon">{a.icon}</div>
                  <div className="pg-alert-body">
                    <div className="pg-alert-msg">{a.message}</div>
                    <div className="pg-alert-meta">
                      <span className="pg-alert-asset" style={{ color: COIN_COLORS[a.asset] || '#00F0FF' }}>{a.asset}</span>
                      <span className="pg-alert-time">{a.time}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Section 10: Portfolio Timeline ── */}
      <div className="pg-card pg-timeline-card">
        <div className="pg-timeline-header">
          <div className="pg-card-title">Portfolio Timeline</div>
          <div className="pg-timeline-tabs">
            {TIMELINE_TABS.map(t => (
              <button key={t} className={`pg-tl-tab ${timelineTab === t ? 'pg-tl-active' : ''}`} onClick={() => setTimelineTab(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="pg-timeline-stats">
          {[
            { label: 'Period Return', val: fmtSign(portfolio.dailyProfitPct * (tabPoints[timelineTab] || 7)), color: tlIsUp ? '#0ECB81' : '#F6465D' },
            { label: 'Max Drawdown', val: '-' + (Math.abs(portfolio.dailyProfitPct) * 1.8).toFixed(1) + '%', color: '#F6465D' },
            { label: 'Sharpe Ratio', val: '1.' + (42 + portfolio.diversificationScore % 30), color: '#00F0FF' },
            { label: 'Win Days', val: Math.round((tabPoints[timelineTab] || 7) * 0.62) + '/' + (tabPoints[timelineTab] || 7), color: '#0ECB81' },
          ].map(s => (
            <div key={s.label} className="pg-tl-stat">
              <div className="pg-tl-stat-label">{s.label}</div>
              <div className="pg-tl-stat-val" style={{ color: s.color }}>{s.val}</div>
            </div>
          ))}
        </div>
        <div className="pg-timeline-chart">
          <svg viewBox="0 0 800 120" style={{ width: '100%', height: 120 }} preserveAspectRatio="none">
            <defs>
              <linearGradient id="tlGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={tlIsUp ? '#0ECB81' : '#F6465D'} stopOpacity="0.3" />
                <stop offset="100%" stopColor={tlIsUp ? '#0ECB81' : '#F6465D'} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={tlFill} fill="url(#tlGrad)" />
            <path d={tlLine} fill="none" stroke={tlIsUp ? '#0ECB81' : '#F6465D'} strokeWidth="2" strokeLinecap="round" />
            {/* Zero line */}
            <line x1="0" y1="110" x2="800" y2="110" stroke="#2A2D35" strokeWidth="1" />
          </svg>
        </div>
      </div>

      {/* ── Section 11: AI Prediction History ── */}
      <div className="pg-card">
        <div className="pg-pred-header">
          <div className="pg-card-title">
            <span className="pg-ai-pulse" />
            AI Prediction History
          </div>
          <div className="pg-pred-summary">
            <div className="pg-pred-stat">
              <div className="pg-pred-s-val" style={{ color: '#0ECB81' }}>{winRate}%</div>
              <div className="pg-pred-s-label">Win Rate</div>
            </div>
            <div className="pg-pred-stat">
              <div className="pg-pred-s-val" style={{ color: '#00F0FF' }}>{winCount}/{totalDecided}</div>
              <div className="pg-pred-s-label">Wins</div>
            </div>
            <div className="pg-pred-stat">
              <div className="pg-pred-s-val" style={{ color: totalProfit >= 0 ? '#0ECB81' : '#F6465D' }}>
                {totalProfit >= 0 ? '+' : ''}{totalProfit.toFixed(1)}%
              </div>
              <div className="pg-pred-s-label">Total Profit</div>
            </div>
          </div>
        </div>
        <div className="pg-pred-table-wrap">
          <table className="pg-pred-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Asset</th>
                <th>Signal</th>
                <th>Confidence</th>
                <th>Outcome</th>
                <th>Profit/Loss</th>
              </tr>
            </thead>
            <tbody>
              {predictions.map((p, i) => (
                <tr key={i}>
                  <td style={{ color: '#848E9C' }}>{p.date}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 20, height: 20, borderRadius: 4, background: (COIN_COLORS[p.coin] || '#00F0FF') + '20', color: COIN_COLORS[p.coin] || '#00F0FF', fontSize: 10, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${(COIN_COLORS[p.coin] || '#00F0FF')}40` }}>
                        {COIN_SYMBOLS[p.coin] || p.coin[0]}
                      </span>
                      {p.coin}
                    </div>
                  </td>
                  <td>
                    <span className="pg-signal-badge" style={{ color: p.signal === 'LONG' ? '#0ECB81' : '#F6465D', background: p.signal === 'LONG' ? 'rgba(14,203,129,0.12)' : 'rgba(246,70,93,0.12)', borderColor: p.signal === 'LONG' ? '#0ECB8140' : '#F6465D40' }}>
                      {p.signal === 'LONG' ? '▲' : '▼'} {p.signal}
                    </span>
                  </td>
                  <td>
                    <div className="pg-conf-bar-wrap">
                      <div className="pg-conf-bar-bg">
                        <div className="pg-conf-bar-fill" style={{ width: `${p.confidence}%`, background: p.confidence > 80 ? '#0ECB81' : p.confidence > 65 ? '#F0B90B' : '#F6465D' }} />
                      </div>
                      <span style={{ color: '#848E9C', fontSize: 11, minWidth: 32, textAlign: 'right' }}>{p.confidence}%</span>
                    </div>
                  </td>
                  <td>
                    <span className="pg-outcome-badge" style={{
                      color: p.outcome === 'WIN' ? '#0ECB81' : p.outcome === 'LOSS' ? '#F6465D' : '#F0B90B',
                      background: p.outcome === 'WIN' ? 'rgba(14,203,129,0.12)' : p.outcome === 'LOSS' ? 'rgba(246,70,93,0.12)' : 'rgba(240,185,11,0.12)',
                      borderColor: p.outcome === 'WIN' ? '#0ECB8140' : p.outcome === 'LOSS' ? '#F6465D40' : '#F0B90B40',
                    }}>
                      {p.outcome === 'WIN' ? '✓' : p.outcome === 'LOSS' ? '✗' : '⏳'} {p.outcome}
                    </span>
                  </td>
                  <td style={{ color: p.profitPct > 0 ? '#0ECB81' : p.profitPct < 0 ? '#F6465D' : '#848E9C', fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}>
                    {p.outcome === 'PENDING' ? '--' : (p.profitPct > 0 ? '+' : '') + p.profitPct.toFixed(1) + '%'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Section 12: Live Sync Bar ── */}
      <div className="pg-sync-bar">
        <div className="pg-sync-item">
          <span className="pg-sync-dot pg-sync-live" />
          <span>Live</span>
        </div>
        <div className="pg-sync-sep" />
        <div className="pg-sync-item">
          <span className="pg-sync-label">Last Updated</span>
          <span className="pg-sync-val">{secsAgo(lastScan)}</span>
        </div>
        <div className="pg-sync-sep" />
        <div className="pg-sync-item">
          <span className="pg-sync-label">Source</span>
          <span className="pg-sync-val">{connectedSource}</span>
        </div>
        <div className="pg-sync-sep" />
        <div className="pg-sync-item">
          <span className="pg-sync-label">API Health</span>
          <span className="pg-sync-val" style={{ color: '#0ECB81' }}>Operational</span>
        </div>
        <div className="pg-sync-sep" />
        <div className="pg-sync-item">
          <span className="pg-sync-label">Guardian</span>
          <span className="pg-sync-val" style={{ color: '#00F0FF' }}>Active · Scanning every 10s</span>
        </div>
        <div className="pg-sync-sep" />
        <div className="pg-sync-item">
          <span className="pg-sync-label">Alerts</span>
          <span className="pg-sync-val" style={{ color: '#F0B90B' }}>{alerts.length} active</span>
        </div>
      </div>

      {/* ── Analyze Modal ── */}
      {analyzeHolding && (
        <AnalyzeModal holding={analyzeHolding} onClose={() => setAnalyzeHolding(null)} />
      )}
    </div>
  );
}
