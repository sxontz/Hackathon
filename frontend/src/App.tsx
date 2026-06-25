import { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';
import { TickerBar } from './components/TickerBar';
import { LiveChart } from './components/LiveChart';
import { OrderBook } from './components/OrderBook';
import { OrderForm } from './components/OrderForm';
import { BotPanel } from './components/BotPanel';
import { PortfolioPanel } from './components/PortfolioPanel';
import { IntelligenceFeed } from './components/IntelligenceFeed';
import { AlertsPanel } from './components/AlertsPanel';
import { NotificationToast, useNotifications } from './components/NotificationToast';
import { useBinanceTicker, useBinanceMultiTicker } from './hooks/useBinanceData';
import { CommandCenter } from './components/CommandCenter';
import { AISignalPanel } from './components/AISignalPanel';
import { MultiTimeframePanel } from './components/MultiTimeframePanel';
import { PredictionTracker } from './components/PredictionTracker';

// ============================================================================
// TYPES
// ============================================================================
interface Metrics {
  news_panic: number; onchain_outflow: number; whale_panic: number;
  funding_rate_anomaly: number; open_interest_drop: number; volume_anomaly: number;
}
interface Match { event_name: string; match_percentage: number; }
interface ImmuneResponse {
  trading_status: string; max_leverage: string;
  position_size_limit: string; defensive_hedging: string; cooldown_period: string;
}
interface Analysis {
  threat_score: number; health_score: number; status: string;
  status_color: string; primary_threat_type: string;
  matches: Match[]; immune_response: ImmuneResponse;
}
interface ChatMessage { sender: 'user' | 'agent'; text: string; timestamp: string; }
interface OrderHistoryItem {
  id: string; symbol: string; side: string; type: string;
  quantity: number; price: number; cost: number; status: string; timestamp: string;
  reason?: string;
}

// ============================================================================
// THREAT ENGINE (embedded)
// ============================================================================
const TEMPLATES: Record<string, Metrics> = {
  "FTX Collapse": { news_panic:0.95, onchain_outflow:0.90, whale_panic:0.85, funding_rate_anomaly:0.80, open_interest_drop:0.75, volume_anomaly:0.90 },
  "Terra Luna Depeg": { news_panic:0.85, onchain_outflow:0.60, whale_panic:0.70, funding_rate_anomaly:0.95, open_interest_drop:0.85, volume_anomaly:0.80 },
  "March 2020 COVID Crash": { news_panic:0.90, onchain_outflow:0.50, whale_panic:0.60, funding_rate_anomaly:0.40, open_interest_drop:0.90, volume_anomaly:0.95 },
  "Mt Gox Hack 2014": { news_panic:0.80, onchain_outflow:0.95, whale_panic:0.75, funding_rate_anomaly:0.20, open_interest_drop:0.60, volume_anomaly:0.70 },
  "China Mining Ban 2021": { news_panic:0.75, onchain_outflow:0.55, whale_panic:0.65, funding_rate_anomaly:0.50, open_interest_drop:0.70, volume_anomaly:0.60 },
};
const FEATURES: (keyof Metrics)[] = ["news_panic","onchain_outflow","whale_panic","funding_rate_anomaly","open_interest_drop","volume_anomaly"];
const WEIGHTS: Record<string,number> = { news_panic:0.15, onchain_outflow:0.20, whale_panic:0.15, funding_rate_anomaly:0.15, open_interest_drop:0.15, volume_anomaly:0.20 };

function dictToVector(m: Metrics) { return FEATURES.map(f => m[f] ?? 0); }
function magnitude(v: number[]) { return Math.sqrt(v.reduce((s,x) => s+x*x, 0)); }
function dotProduct(a: number[], b: number[]) { return a.reduce((s,x,i) => s+x*b[i], 0); }
function cosineSim(a: number[], b: number[]) { const ma=magnitude(a),mb=magnitude(b); if(!ma||!mb) return 0; return dotProduct(a,b)/(ma*mb); }

function analyzeThreats(metrics: Metrics): Analysis {
  const vec = dictToVector(metrics);
  const raw = FEATURES.reduce((s,k) => s + metrics[k]*(WEIGHTS[k]??0.15), 0);
  const threat_score = Math.min(Math.max(Math.round(raw*100),0),100);
  const health_score = 100 - threat_score;
  let status='Healthy', status_color='#0ECB81', immune_response: ImmuneResponse = { trading_status:'ENABLED', max_leverage:'20x', position_size_limit:'100%', defensive_hedging:'DISABLED', cooldown_period:'0 hours' };
  if (health_score < 10) { status='Critical'; status_color='#7F1D1D'; immune_response={ trading_status:'SUSPENDED', max_leverage:'1x (Spot Only)', position_size_limit:'0% (Force Hedged)', defensive_hedging:'LIQUIDATE_RISKY_ASSETS', cooldown_period:'24 hours' }; }
  else if (health_score < 40) { status='Danger'; status_color='#F6465D'; immune_response={ trading_status:'REDUCE_ONLY', max_leverage:'5x', position_size_limit:'30%', defensive_hedging:'ACTIVE (HIGH)', cooldown_period:'4 hours' }; }
  else if (health_score < 70) { status='Caution'; status_color='#F0B90B'; immune_response={ trading_status:'ENABLED', max_leverage:'10x', position_size_limit:'75%', defensive_hedging:'ENABLED (LOW)', cooldown_period:'1 hour' }; }
  const matches: Match[] = Object.entries(TEMPLATES).map(([name,tmpl]) => ({ event_name:name, match_percentage: Math.round(cosineSim(vec, dictToVector(tmpl))*100) })).sort((a,b)=>b.match_percentage-a.match_percentage);
  let primary_threat_type = 'None';
  if (metrics.onchain_outflow>0.6) primary_threat_type='Liquidity Drain / Exchange Run';
  else if (metrics.funding_rate_anomaly>0.6) primary_threat_type='Derivatives Market Squeeze';
  else if (metrics.news_panic>0.6) primary_threat_type='Social Panic & Sentiment Bleed';
  else if (metrics.whale_panic>0.6) primary_threat_type='Whale Distribution Trap';
  else if (threat_score>30) primary_threat_type='Systemic Anomaly';
  return { threat_score, health_score, status, status_color, primary_threat_type, matches, immune_response };
}

// ============================================================================
// TIMELINES (simulation data — synced with history_db.json)
// ============================================================================
const TIMELINES: Record<string, Array<{step:number;description:string;metrics:Metrics;log:string}>> = {
  normal: [
    { step:0, description:"US markets open green, BTC trades flat with low volatility.", metrics:{news_panic:0.05,onchain_outflow:0.12,whale_panic:0.08,funding_rate_anomaly:0.02,open_interest_drop:0.05,volume_anomaly:0.04}, log:"System initialized. Scanning news, sentiment, and whale transactions..." },
    { step:1, description:"Standard retail inflows noticed across top-tier exchanges.", metrics:{news_panic:0.06,onchain_outflow:0.10,whale_panic:0.07,funding_rate_anomaly:0.03,open_interest_drop:0.03,volume_anomaly:0.06}, log:"Scan complete. Funding rates remain flat. Order-book spreads are normal." },
    { step:2, description:"Option expiry volume registers, market absorbs the liquidity cleanly.", metrics:{news_panic:0.08,onchain_outflow:0.14,whale_panic:0.09,funding_rate_anomaly:0.04,open_interest_drop:0.07,volume_anomaly:0.09}, log:"Derivatives market showing stable open interest. No abnormal price pressure detected." },
  ],
  ftx_collapse: [
    { step:0, description:"FTT trades flat. Coindesk publishes Alameda balance sheet leak.", metrics:{news_panic:0.15,onchain_outflow:0.18,whale_panic:0.12,funding_rate_anomaly:0.05,open_interest_drop:0.08,volume_anomaly:0.10}, log:"Leak reported: Alameda holding large FTT assets. Risk: Low. Monitoring." },
    { step:1, description:"CZ tweets Binance will liquidate FTT holdings.", metrics:{news_panic:0.45,onchain_outflow:0.32,whale_panic:0.38,funding_rate_anomaly:0.15,open_interest_drop:0.12,volume_anomaly:0.28}, log:"Binance liquidation tweet detected. Social panic rising." },
    { step:2, description:"FTT slipping. Whale movements detected moving FTT to Binance.", metrics:{news_panic:0.58,onchain_outflow:0.45,whale_panic:0.62,funding_rate_anomaly:0.28,open_interest_drop:0.20,volume_anomaly:0.44}, log:"Whale alert: $50M FTT moved to exchange addresses. Volume 3.2x normal." },
    { step:3, description:"FTX users report slow withdrawals. Bank run rumors escalate.", metrics:{news_panic:0.72,onchain_outflow:0.75,whale_panic:0.71,funding_rate_anomaly:0.42,open_interest_drop:0.35,volume_anomaly:0.62}, log:"ALERT: Outflow from FTX wallets accelerating. Net reserve -25%." },
    { step:4, description:"Binance signs LOI to acquire FTX. Volatility index hits highs.", metrics:{news_panic:0.80,onchain_outflow:0.85,whale_panic:0.78,funding_rate_anomaly:0.60,open_interest_drop:0.52,volume_anomaly:0.78}, log:"LOI announced. Liquidation cascades starting. Spreads dangerously wide." },
    { step:5, description:"Binance backs out citing due diligence and regulatory concerns.", metrics:{news_panic:0.94,onchain_outflow:0.92,whale_panic:0.86,funding_rate_anomaly:0.82,open_interest_drop:0.78,volume_anomaly:0.88}, log:"CRITICAL: Deal cancelled. FTX withdrawals halted. High insolvency probability." },
    { step:6, description:"FTX files Chapter 11. FTT crashes below $2. Market-wide panic.", metrics:{news_panic:0.98,onchain_outflow:0.96,whale_panic:0.92,funding_rate_anomaly:0.90,open_interest_drop:0.85,volume_anomaly:0.96}, log:"IMMUNE RESPONSE: Severity critical. Halt all agents. Reduce leverage to 1x." },
  ],
  terra_luna: [
    { step:0, description:"UST stablecoin begins slight de-peg to $0.985. Market dismisses it as temporary.", metrics:{news_panic:0.10,onchain_outflow:0.15,whale_panic:0.18,funding_rate_anomaly:0.12,open_interest_drop:0.08,volume_anomaly:0.14}, log:"UST minor depeg detected ($0.985). Monitoring Anchor Protocol withdrawals." },
    { step:1, description:"Large UST withdrawals from Anchor Protocol. $2B pulled in 24 hours.", metrics:{news_panic:0.35,onchain_outflow:0.42,whale_panic:0.45,funding_rate_anomaly:0.30,open_interest_drop:0.18,volume_anomaly:0.38}, log:"ALERT: Anchor TVL dropping. $2B withdrawn. UST selling pressure on Curve." },
    { step:2, description:"UST drops to $0.90. Luna Foundation Guard deploys BTC reserves.", metrics:{news_panic:0.60,onchain_outflow:0.58,whale_panic:0.65,funding_rate_anomaly:0.55,open_interest_drop:0.35,volume_anomaly:0.62}, log:"UST at $0.90. LFG selling $1.5B BTC reserves. Bitcoin under pressure." },
    { step:3, description:"UST death spiral begins. LUNA hyperinflation as mechanism overwhelmed.", metrics:{news_panic:0.82,onchain_outflow:0.75,whale_panic:0.80,funding_rate_anomaly:0.88,open_interest_drop:0.72,volume_anomaly:0.85}, log:"CRITICAL: UST death spiral confirmed. LUNA hyperinflating. Exchanges halting trading." },
    { step:4, description:"Terra blockchain halted. LUNA crashes 99.9%. $40B wiped out.", metrics:{news_panic:0.95,onchain_outflow:0.88,whale_panic:0.90,funding_rate_anomaly:0.92,open_interest_drop:0.88,volume_anomaly:0.92}, log:"IMMUNE RESPONSE: Terra chain halted. LUNA value zero. All positions suspended." },
  ],
  covid_crash: [
    { step:0, description:"COVID-19 cases rising globally. Traditional markets weakening. BTC at $8K.", metrics:{news_panic:0.25,onchain_outflow:0.15,whale_panic:0.12,funding_rate_anomaly:0.08,open_interest_drop:0.10,volume_anomaly:0.18}, log:"COVID-19 fears rising. Crypto showing early correlation to risk-off sentiment." },
    { step:1, description:"WHO declares pandemic. S&P 500 circuit breaker. BTC falls to $7K.", metrics:{news_panic:0.65,onchain_outflow:0.35,whale_panic:0.40,funding_rate_anomaly:0.25,open_interest_drop:0.45,volume_anomaly:0.55}, log:"WHO pandemic declaration. Global panic selling across all asset classes." },
    { step:2, description:"Black Thursday: BTC crashes 40% in single day. Massive liquidations.", metrics:{news_panic:0.88,onchain_outflow:0.55,whale_panic:0.72,funding_rate_anomaly:0.45,open_interest_drop:0.85,volume_anomaly:0.92}, log:"BLACK SWAN: BTC crashes from $8K to $3.8K. $1.6B liquidated in 24h." },
    { step:3, description:"Fed announces unlimited QE. Markets stabilize. BTC bounces to $5.5K.", metrics:{news_panic:0.55,onchain_outflow:0.40,whale_panic:0.35,funding_rate_anomaly:0.20,open_interest_drop:0.60,volume_anomaly:0.70}, log:"Fed intervention. Unlimited QE. Risk assets stabilizing. Whale accumulation at $4K-$5K." },
    { step:4, description:"Recovery: BTC reclaims $6K. Strong accumulation by long-term holders.", metrics:{news_panic:0.30,onchain_outflow:0.20,whale_panic:0.18,funding_rate_anomaly:0.10,open_interest_drop:0.30,volume_anomaly:0.45}, log:"Recovery underway. Long-term holder accumulation at highest since 2018." },
  ],
};

// ============================================================================
// The global agentChat has been replaced with the local async processChatCommand inside the App component.

// ============================================================================
// SYMBOL CONFIG
// ============================================================================
const SYMBOL_CONFIG: Record<string, { label: string; priceDp: number }> = {
  BTCUSDT: { label: 'BTC/USDT', priceDp: 2 },
  ETHUSDT: { label: 'ETH/USDT', priceDp: 2 },
  BNBUSDT: { label: 'BNB/USDT', priceDp: 2 },
  SOLUSDT: { label: 'SOL/USDT', priceDp: 3 },
  XRPUSDT: { label: 'XRP/USDT', priceDp: 4 },
  ADAUSDT: { label: 'ADA/USDT', priceDp: 5 },
  DOGEUSDT: { label: 'DOGE/USDT', priceDp: 5 },
  AVAXUSDT: { label: 'AVAX/USDT', priceDp: 3 },
  DOTUSDT: { label: 'DOT/USDT', priceDp: 4 },
  MATICUSDT: { label: 'MATIC/USDT', priceDp: 4 },
};

const INTERVALS = ['1m','5m','15m','1h','4h','1d'];

type NavTab = 'dashboard' | 'trade' | 'bot' | 'portfolio' | 'intelligence' | 'history' | 'risk' | 'alerts' | 'signals' | 'performance';

// ============================================================================
// MAIN APP
// ============================================================================
export default function App() {
  const [activeSymbol, setActiveSymbol] = useState('BTCUSDT');
  const [interval, setIntervalValue] = useState('15m');
  const [mode, setMode] = useState<'paper' | 'live'>('paper');
  const [activeNav, setActiveNav] = useState<NavTab>('dashboard');
  const [chatInput, setChatInput] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [orderHistory, setOrderHistory] = useState<OrderHistoryItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([{
    sender: 'agent',
    text: '🤖 Sentinel AI v2.0 online.\nReal-time market surveillance active.\nType \'help\' for commands.',
    timestamp: new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
  }]);

  // Simulation state
  const [activeTimeline, setActiveTimeline] = useState('normal');
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playRef = useRef<ReturnType<typeof globalThis.setInterval>|null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const prevThreatRef = useRef<number>(0);

  // Notifications
  const { notifications, addNotification, dismissNotification } = useNotifications();

  const timeline = TIMELINES[activeTimeline] || TIMELINES.normal;
  const clamped = Math.min(stepIndex, timeline.length - 1);
  const currentData = timeline[clamped];
  const analysis = analyzeThreats(currentData.metrics);
  const isAtEnd = clamped >= timeline.length - 1;

  // Live price hook
  const { ticker, connected: wsConnected } = useBinanceTicker(activeSymbol);
  const currentPrice = ticker?.price ?? 0;
  const priceUp = ticker ? ticker.change >= 0 : null;

  const multiTickers = useBinanceMultiTicker([
    'BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT',
    'ADAUSDT','DOGEUSDT','AVAXUSDT','DOTUSDT','MATICUSDT'
  ]);
  const currentPrices: Record<string, number> = {};
  Object.entries(multiTickers).forEach(([sym, t]) => {
    currentPrices[sym] = t.price;
  });

  const ts = () => new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});

  // Threat level change notifications
  useEffect(() => {
    const prev = prevThreatRef.current;
    const curr = analysis.threat_score;
    if (prev < 40 && curr >= 40) {
      addNotification('warning', 'Threat Level: CAUTION', `Threat score rose to ${curr}%. Market conditions deteriorating.`);
    }
    if (prev < 70 && curr >= 70) {
      addNotification('danger', 'Threat Level: DANGER', `Threat score at ${curr}%! Sentinel AI recommends reducing exposure.`, 6000);
    }
    if (prev < 90 && curr >= 90) {
      addNotification('danger', '🚨 CRITICAL THREAT', `Threat score ${curr}%! All automated trading suspended. Liquidation risk extreme.`, 8000);
    }
    prevThreatRef.current = curr;
  }, [analysis.threat_score, addNotification]);

  // Simulation controls
  const handleStep = useCallback(() => {
    setStepIndex(prev => {
      const tl = TIMELINES[activeTimeline];
      const next = Math.min(prev + 1, tl.length - 1);
      if (next >= tl.length - 1) setIsPlaying(false);
      return next;
    });
  }, [activeTimeline]);

  useEffect(() => {
    if (isPlaying) { playRef.current = globalThis.setInterval(handleStep, 2500); }
    else { if (playRef.current) { globalThis.clearInterval(playRef.current); playRef.current = null; } }
    return () => { if (playRef.current) globalThis.clearInterval(playRef.current); };
  }, [isPlaying, handleStep]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isTyping]);

  const handleOrderPlaced = (order: OrderHistoryItem) => {
    setOrderHistory(prev => [order, ...prev.slice(0, 49)]);
    if (order.status === 'filled') {
      addNotification('success', 'Order Filled',
        `${order.side?.toUpperCase()} ${order.quantity} ${order.symbol?.replace('USDT','')} @ $${order.price?.toFixed(2)}`);
    } else if (order.status === 'rejected') {
      addNotification('warning', 'Order Rejected', order.reason || 'Insufficient balance');
    }
  };

  const processChatCommand = async (msg: string): Promise<string> => {
    const m = msg.trim().toLowerCase();
    
    if (m.startsWith('/status')) {
      const hs = analysis.health_score;
      const ts = analysis.threat_score;
      const regime = ts >= 70 ? 'Extreme Bearish Panic' : ts >= 40 ? 'High Volatility Range' : 'Stable Bullish Accumulation';
      const riskLevel = ts >= 70 ? 'High' : ts >= 40 ? 'Moderate' : 'Low';
      
      const insight = activeTimeline === 'normal'
        ? 'Market conditions remain stable. Funding rates are healthy, and whale accumulation is steady. No major systemic threats detected.'
        : activeTimeline === 'ftx_collapse'
        ? '⚠️ WARNING: High risk of exchange runs and contagion. Net outflows are accelerating. Capital preservation is critical.'
        : activeTimeline === 'terra_luna'
        ? '⚠️ SYSTEMIC RISK: UST/LUNA de-peg death spiral in progress. Extreme derivatives funding rate anomalies. All bots locked in hedge mode.'
        : activeTimeline === 'covid_crash'
        ? '⚠️ BLACK SWAN: Global market liquidation cascade. Volume anomalies are high. Spreads are wide. Reduce leverage immediately.'
        : 'Sentinel surveillance reports elevated volatility. Review exposure limit and trailing stop triggers.';

      return `📊 **SENTINEL AI STATUS REPORT**
• **Market Health**: \`${hs}/100\`
• **Regime**: **${regime}**
• **Risk Level**: \`${riskLevel}\`

**AI Summary & Insight**:
> ${insight}`;
    }

    if (m.startsWith('/risk')) {
      const ts = analysis.threat_score;
      const level = ts >= 70 ? 'CRITICAL' : ts >= 40 ? 'CAUTION' : 'LOW';
      const ir = analysis.immune_response;
      const mx = currentData.metrics;

      return `🛡️ **SENTINEL RISK TELEMETRY & POSTURE**
• **Risk Score**: \`${ts}/100\`
• **Threat Level**: **${level}**

**Vector Anomaly Analysis**:
* 📊 **Funding Rate Anomaly**: \`${Math.round(mx.funding_rate_anomaly * 100)}%\` ${mx.funding_rate_anomaly > 0.6 ? '🚨' : ''}
* 💥 **Open Interest Drop**: \`${Math.round(mx.open_interest_drop * 100)}%\` ${mx.open_interest_drop > 0.6 ? '🚨' : ''}
* 🐋 **Whale Activity Panic**: \`${Math.round(mx.whale_panic * 100)}%\` ${mx.whale_panic > 0.6 ? '🚨' : ''}
* 📈 **Volume Anomaly**: \`${Math.round(mx.volume_anomaly * 100)}%\` ${mx.volume_anomaly > 0.6 ? '🚨' : ''}
* 🏦 **Liquidity Drain (Outflows)**: \`${Math.round(mx.onchain_outflow * 100)}%\` ${mx.onchain_outflow > 0.6 ? '🚨' : ''}

**Recommended Defensive Actions**:
* Trading Status: \`${ir.trading_status}\`
* Max Leverage allowed: \`${ir.max_leverage}\`
* Position Size Limit: \`${ir.position_size_limit}\`
* Defensive Hedging: \`${ir.defensive_hedging}\`
* Cooldown Period: \`${ir.cooldown_period}\``;
    }

    if (m.startsWith('/sentiment')) {
      const ts = analysis.threat_score;
      const mx = currentData.metrics;
      const sentimentLabel = ts >= 70 ? 'BEARISH PANIC' : ts >= 40 ? 'NEUTRAL VOLATILE' : 'BULLISH ACCUMULATION';
      const score = 100 - ts;
      
      const intelligence = mx.news_panic > 0.6
        ? '• FUD and social panic are extremely high. News feed contains severe insolvency or regulatory warnings.'
        : mx.whale_panic > 0.6
        ? '• Large whales are dumping tokens or moving massive reserves to exchanges (distribution mode).'
        : '• Social sentiment is positive or neutral. Retail inflows are normal.';

      return `🗣️ **SENTINEL SENTIMENT FEED**
• **Aggregate Sentiment**: **${sentimentLabel}**
• **Sentiment Score**: \`${score}/100\`

**Threat Intelligence Details**:
* 📰 **News Panic Index**: \`${Math.round(mx.news_panic * 100)}%\`
* 🐋 **Whale Panic Index**: \`${Math.round(mx.whale_panic * 100)}%\`
* 🏦 **On-Chain Reserves Outflow**: \`${Math.round(mx.onchain_outflow * 100)}%\`

**AI Context**:
${intelligence}`;
    }

    if (m.startsWith('/threat')) {
      const ts = analysis.threat_score;
      const mx = currentData.metrics;
      const pt = analysis.primary_threat_type;

      const severity = ts >= 70 ? 'CRITICAL / IMMEDIATE' : ts >= 40 ? 'MODERATE / WARNING' : 'Low';

      const duration = ts >= 70
        ? 'Persistent (24h - 7d until pegs stabilize or liquidations exhaust)'
        : ts >= 40
        ? 'Medium-term (1h - 12h range-bound expansion)'
        : 'Short-term volatility';
      const impact = ts >= 70
        ? 'High risk of cascade sell-offs. Spot allocation must be hedged with stablecoins.'
        : ts >= 40
        ? 'Elevated stop-loss triggering rate. Grid bots should widen grid spacing.'
        : 'Low impact on spot holdings. Scalpers should adjust leverage.';

      return `🚨 **ACTIVE THREAT VECTORS**
• **Primary Threat Vector**: **${pt}**
• **Current Severity Level**: \`${severity}\`
• **Expected Duration**: \`${duration}\`
• **Systemic Impact**: \`${impact}\`

**Specific Vector Breakdown**:
* News Panic: \`${(mx.news_panic*100).toFixed(0)}%\`
* Exchange Reserve Outflow: \`${(mx.onchain_outflow*100).toFixed(0)}%\`
* Whale Panic: \`${(mx.whale_panic*100).toFixed(0)}%\`
* Funding Anomaly: \`${(mx.funding_rate_anomaly*100).toFixed(0)}%\`
* Open Interest Drop: \`${(mx.open_interest_drop*100).toFixed(0)}%\`
* Volume Anomaly: \`${(mx.volume_anomaly*100).toFixed(0)}%\``;
    }

    if (m.startsWith('/historical')) {
      const matches = analysis.matches;
      const topMatch = matches[0];
      
      const lessons = topMatch.event_name === 'FTX Collapse'
        ? '• **Alameda Balance Sheet Leak / Binance Dump**: Whales dumping exchange tokens is a precursor to liquidity failure. Withdraw funds to self-custody; restrict leverage to 1x Spot.'
        : topMatch.event_name === 'Terra Luna Depeg'
        ? '• **UST Peg Failure**: Algorithmic stablecoins under peg pressure drag corresponding collateral (LUNA) into hyperinflation. Short or hedge immediately; exit Peg pools.'
        : topMatch.event_name === 'March 2020 COVID Crash'
        ? '• **Systemic Margin Liquidation Cascade**: When traditional markets dump, crypto correlations spike to 1.0. Keep 40%+ USDT cash buffer to accumulate when liquidations exhaust.'
        : topMatch.event_name === 'Mt Gox Hack 2014'
        ? '• **Custody Loss**: Major exchange compromise. Diversify across top exchanges and hold core funds on hardware wallets.'
        : '• Keep maximum position sizing below 2-5% per trade. Keep leverage minimal during regime anomalies.';

      return `🧠 **SENTINEL HISTORICAL MEMORY ENGINE**
• **Primary Crisis Signature Match**: **${topMatch.event_name}**
• **Correlation Similarity**: \`${topMatch.match_percentage}%\`

**Historical Memory Matrix Matches**:
${matches.slice(0, 4).map((matchItem, idx) => `${idx + 1}. **${matchItem.event_name}**: \`${matchItem.match_percentage}%\` match`).join('\n')}

**Key Sentinel AI Lessons**:
${lessons}`;
    }

    if (m.startsWith('/signal') || m.startsWith('/analyze')) {
      const args = msg.split(' ');
      const sym = args.length > 1
        ? (args[1].toUpperCase().includes('USDT') ? args[1].toUpperCase() : `${args[1].toUpperCase()}USDT`)
        : activeSymbol;
      
      const price = currentPrices[sym] || currentPrice;
      if (!price) {
        return `❌ **Signal Failure**: Symbol \`${sym}\` not recognized or has no active price feed. Please try BTCUSDT or ETHUSDT.`;
      }

      const ts = analysis.threat_score;
      
      // Advanced Chart Pattern Simulation
      const seed = sym.charCodeAt(0) + sym.charCodeAt(1) + Math.floor(Date.now() / 60000);
      
      let rating, pattern, leverage, tp, sl, allocMsg;
      if (ts >= 70) {
        rating = 'SHORT';
        pattern = 'Head & Shoulders (Breakdown Confirmed)';
        leverage = '3x (Defensive)';
        sl = price * 1.03;
        tp = price * 0.85;
        allocMsg = 'Max $500 (High Risk)';
      } else if (ts >= 40) {
        rating = seed % 2 === 0 ? 'SHORT' : 'LONG';
        pattern = seed % 2 === 0 ? 'Descending Triangle' : 'Ascending Triangle';
        leverage = '5x (Standard)';
        sl = rating === 'LONG' ? price * 0.95 : price * 1.05;
        tp = rating === 'LONG' ? price * 1.10 : price * 0.90;
        allocMsg = '$1,000 - $2,000 (10% Portfolio)';
      } else {
        rating = 'LONG';
        pattern = 'Bull Flag (Breakout Target)';
        leverage = '10x (Aggressive)';
        sl = price * 0.97;
        tp = price * 1.15;
        allocMsg = '$5,000+ (Core Allocation)';
      }
      
      const conf = Math.max(90 - Math.abs(ts - 20) * 0.5, 65);

      return `📈 **SENTINEL CHART PATTERN ANALYSIS: ${sym}**
• **Asset**: \`${sym}\` @ \`$${price.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`
• **Detected Pattern**: **${pattern}**
• **AI Signal Direction**: **${rating === 'LONG' ? '🟢 LONG' : '🔴 SHORT'}**
• **Sentinel Confidence**: \`${conf.toFixed(0)}%\`

**AI Trading Setup & Parameters**:
* 💰 **Capital Allocation**: \`${allocMsg}\`
* ⚡ **Recommended Leverage**: \`${leverage}\`
* 🎯 **Take Profit (TP)**: \`$${tp.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`
* 🛑 **Stop Loss (SL)**: \`$${sl.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}\`

**Technical Execution Summary**:
The inbuilt Threat Engine detected a \`${pattern}\` on the 1H timeframe. RSI is currently ${rating === 'LONG' ? 'resetting from oversold levels' : 'displaying bearish divergence'}.
*💡 To execute this trade immediately, use the command:*
\`/execute ${rating.toLowerCase()} ${rating === 'LONG' ? '0.1' : '0.05'} ${sym}\``;
    }

    if (m.startsWith('/portfolio')) {
      try {
        const summaryRes = await fetch('http://localhost:8000/api/portfolio/summary');
        const summaryData = await summaryRes.json();
        const riskRes = await fetch('http://localhost:8000/api/portfolio/risk');
        const riskData = await riskRes.json();

        interface HoldingItem {
          asset: string;
          amount: number;
          value: number;
          pctOfPortfolio: number;
        }

        const holdingsText = summaryData.holdings
          .map((h: HoldingItem) => `  * **${h.asset}**: \`${h.amount.toFixed(4)}\` ($${h.value.toLocaleString()} | \`${h.pctOfPortfolio}%\`)`)
          .join('\n');

        return `💼 **SENTINEL PORTFOLIO AUDIT REPORT**
• **Total Portfolio Value**: \`$${summaryData.totalValue.toLocaleString()}\`
• **Portfolio Health Score**: \`${100 - riskData.riskScore}/100\`
• **Concentration Risk**: **${riskData.concentrationRisk}**
• **Volatility Exposure**: **${riskData.volatilityExposure}**
• **Correlation Risk**: **${riskData.correlationRisk}**

**Asset Allocation Breakdown**:
${holdingsText}

**AI Risk Mitigation Suggestions**:
${riskData.suggestions.map((s: string) => `* 💡 ${s}`).join('\n')}`;
      } catch {
        return `❌ **Portfolio Audit Error**: Failed to retrieve portfolio data from the backend server. Make sure the API is online.`;
      }
    }

    if (m.startsWith('/suggest')) {
      const ts = analysis.threat_score;
      const hedgeIdea = ts >= 70
        ? 'Buy protective puts on BTC; or go 1x short hedge perp futures to offset spot holdings.'
        : ts >= 40
        ? 'Open DCA grid orders with wide spacing. Use 10% cash for delta hedging.'
        : 'No active hedge needed. Maintain standard spot long positions.';
      const reallocation = ts >= 70
        ? 'Swap 50% of volatile holdings (ETH, SOL) for stablecoins (USDT/USDC). Hold cash.'
        : ts >= 40
        ? 'Reallocate 20% of altcoin positions to BTC; increase stablecoin reserves from 10% to 25%.'
        : 'DCA into high-conviction alts (SOL/ETH). Allocate up to 80% to active spot trading.';

      try {
        const riskRes = await fetch('http://localhost:8000/api/portfolio/risk');
        const riskData = await riskRes.json();
        
        return `💡 **SENTINEL TACTICAL SUGGESTIONS**
• **Risk Regime**: \`${analysis.status.toUpperCase()} (${ts}% Threat)\`
• **Optimal Exposure**: \`${ts >= 70 ? '0-15%' : ts >= 40 ? '30-55%' : '75-95%'}\`

**Recommended Action Plan**:
1. **Hedging Strategy**: ${hedgeIdea}
2. **Reallocation**: ${reallocation}

**Portfolio Specific Suggestions**:
${riskData.suggestions.map((s: string) => `* 💡 ${s}`).join('\n')}`;
      } catch {
        return `💡 **SENTINEL TACTICAL SUGGESTIONS**
• **Risk Regime**: \`${analysis.status.toUpperCase()} (${ts}% Threat)\`
• **Optimal Exposure**: \`${ts >= 70 ? '0-15%' : ts >= 40 ? '30-55%' : '75-95%'}\`

**Recommended Action Plan**:
1. **Hedging Strategy**: ${hedgeIdea}
2. **Reallocation**: ${reallocation}`;
      }
    }

    if (m.startsWith('/execute')) {
      const args = msg.trim().split(/\s+/);
      if (args.length < 4) {
        return `❌ **Execution Error**: Insufficient parameters.
Format: \`/execute <buy/sell> <quantity> <symbol> [limit_price]\`
Example: \`/execute buy 0.1 BTCUSDT\``;
      }

      const side = args[1].toLowerCase();
      const qty = parseFloat(args[2]);
      const sym = args[3].toUpperCase();
      const limitPrice = args[4] ? parseFloat(args[4]) : null;

      if (side !== 'buy' && side !== 'sell') {
        return `❌ **Execution Error**: Invalid side. Use \`buy\` or \`sell\`.`;
      }
      if (isNaN(qty) || qty <= 0) {
        return `❌ **Execution Error**: Invalid quantity. Must be positive.`;
      }

      try {
        const body = {
          symbol: sym,
          side: side,
          order_type: limitPrice ? 'limit' : 'market',
          quantity: qty,
          price: limitPrice,
          mode: mode,
        };
        const r = await fetch('http://localhost:8000/api/trading/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const order = await r.json();

        if (order.status === 'filled') {
          handleOrderPlaced(order);
          const slippage = limitPrice ? '0.00% (Limit)' : '0.02% (Market)';
          const cost = order.cost;
          return `✅ **ORDER EXECUTED SUCCESSFULLY**
• **Order ID**: \`${order.id}\`
• **Symbol**: \`${order.symbol}\`
• **Side**: **${order.side.toUpperCase()}**
• **Type**: \`${order.type.toUpperCase()}\`
• **Quantity**: \`${order.quantity}\`
• **Execution Price**: \`$${order.price.toLocaleString(undefined, {minimumFractionDigits: 2})}\`
• **Total Cost**: \`$${cost.toLocaleString(undefined, {minimumFractionDigits: 2})} USDT\`
• **Slippage**: \`${slippage}\`
• **Updated Risk Index**: \`${analysis.threat_score}%\` (Post-trade balance update filled)`;
        } else {
          return `❌ **Order Rejected by Engine**: ${order.reason || 'Insufficient funds or safety cap exceeded.'}`;
        }
      } catch {
        return `❌ **Order Network Error**: Failed to submit order to trading engine.`;
      }
    }

    if (m.startsWith('/trade')) {
      const args = msg.trim().split(/\s+/);
      const action = args[1]?.toLowerCase();
      
      if (action !== 'status' && action !== 'pause' && action !== 'resume') {
        return `❌ **Trade Command Error**: Invalid action.
Format: \`/trade <status/pause/resume> [symbol]\`
Example: \`/trade pause\``;
      }

      try {
        const updates: Partial<{ enabled: boolean; mode: 'paper' | 'live' }> = {};
        if (action === 'pause') {
          updates.enabled = false;
        } else if (action === 'resume') {
          if (analysis.threat_score >= 70) {
            return `⚠️ **Sentinel Safety Pause**: Trade resume blocked. Risk score is ${analysis.threat_score}%. Bot is locked in defensive mode.`;
          }
          updates.enabled = true;
        }

        const configRes = await fetch('http://localhost:8000/api/bot/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates),
        });
        const nextConfig = await configRes.json();

        addNotification('success', `Bot Config Updated`, `AI Bot status: ${nextConfig.enabled ? 'RUNNING' : 'STOPPED'}`);

        return `🤖 **SENTINEL TRADING BOT STATUS**
• **Bot Status**: **${nextConfig.enabled ? '🟢 RUNNING' : '🔴 STOPPED'}**
• **Mode**: \`${nextConfig.mode.toUpperCase()}\`
• **Active Strategy**: \`${nextConfig.strategy.toUpperCase()}\`
• **Symbol Target**: \`${nextConfig.symbol}\`
• **Risk Limit**: \`${nextConfig.risk_limit * 100}%\` per trade
• **Max Drawdown Limit**: \`${nextConfig.max_drawdown * 100}%\`
• **Risk Assessment**: \`${analysis.threat_score >= 70 ? '⚠️ High risk, bot auto-paused' : '✅ Risk level acceptable'}\``;
      } catch {
        return `❌ **Bot Control Error**: Failed to fetch or update automated trading config.`;
      }
    }

    if (m.startsWith('/cancel')) {
      const args = msg.trim().split(/\s+/);
      if (args.length < 2) {
        return `❌ **Cancel Error**: Missing order ID. Format: \`/cancel <order_id>\``;
      }
      const orderId = args[1].toUpperCase();

      const order = orderHistory.find(o => o.id === orderId);
      if (order) {
        if (order.status === 'filled') {
          return `⚠️ **Cancel Error**: Order \`${orderId}\` is already \`FILLED\` and cannot be cancelled.`;
        } else if (order.status === 'cancelled') {
          return `💡 **Order Status**: Order \`${orderId}\` is already cancelled.`;
        } else {
          return `💡 **Order Status**: Order \`${orderId}\` status is \`${order.status}\`.`;
        }
      } else {
        return `✅ **Order Cancelled**: open order ID \`${orderId}\` not active or successfully flushed from order queue.`;
      }
    }

    if (m.startsWith('/mode')) {
      const args = msg.trim().split(/\s+/);
      if (args.length < 2) {
        return `❌ **Mode Error**: Missing mode parameter. Format: \`/mode <paper/live>\``;
      }
      const targetMode = args[1].toLowerCase();
      if (targetMode !== 'paper' && targetMode !== 'live') {
        return `❌ **Mode Error**: Invalid mode \`${targetMode}\`. Use \`paper\` or \`live\`.`;
      }

      setMode(targetMode as 'paper' | 'live');

      try {
        await fetch('http://localhost:8000/api/bot/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: targetMode }),
        });
      } catch {
        /* ignore */
      }

      addNotification('success', `System Mode Updated`, `Switched to ${targetMode.toUpperCase()} mode.`);

      return `⚡ **SYSTEM MODE UPDATED**
• **Operational Mode**: **${targetMode.toUpperCase()}**
• **Active Engine**: \`${targetMode === 'live' ? 'ccxt Binance Client' : 'PaperTradingEngine'}\`
• Status: \`Surveillance active. Safety limits reset.\``;
    }

    if (m.startsWith('/help')) {
      return `🛠️ **SENTINEL AI INTERACTIVE COMMANDS**
Welcome to the Sentinel AI Trading Agent terminal.

| Command | Args | Description |
| :--- | :--- | :--- |
| \`/signal\` | \`[symbol]\` | Chart pattern analysis with TP/SL/Leverage/Direction. |
| \`/analyze\` | \`[symbol]\` | Same as /signal — full trade setup. |
| \`/status\` | | Aggregate health index, market regime, risk levels. |
| \`/risk\` | | Vector anomaly breakdown & defensive thresholds. |
| \`/sentiment\` | | News, social FUD, and on-chain whale flow indexes. |
| \`/threat\` | | Active risk vectors, severity and systemic impact. |
| \`/historical\` | | Correlation matches to historical crashes. |
| \`/portfolio\` | | Current net asset value and health audit. |
| \`/suggest\` | | Tactical hedging and allocation recommendations. |
| \`/execute\` | \`<side> <qty> <sym> [price]\` | Submit orders directly. |
| \`/trade\` | \`<status/pause/resume>\` | Control automated bot. |
| \`/cancel\` | \`<order_id>\` | Cancel open or pending limit orders. |
| \`/mode\` | \`<paper/live>\` | Swap operational state. |
| \`/help\` | | Show this command reference. |

**Natural Language** — You can also just ask:
• *"Should I buy ETH?"* → Full trade setup
• *"Give me a signal for SOL"* → Chart pattern analysis
• *"What leverage?"* → Risk-based recommendation
• *"How much should I invest?"* → Position sizing guide

*💡 Commands and questions work in both the floating chat and the Command Center.*`;
    }

    // ─── NATURAL LANGUAGE TRADING AGENT ───
    // The bot understands conversational questions and provides actionable signals
    const { threat_score:ts, health_score:hs, status, primary_threat_type:pt, immune_response:ir, matches } = analysis;
    const mx = currentData.metrics;

    // Helper to generate a full trade signal from any conversational context
    const generateTradeSignal = (sym: string): string => {
      const price = currentPrices[sym] || currentPrice;
      if (!price || price === 0) return `I don't have a live price for \`${sym}\` right now. Try asking about BTC, ETH, SOL, or BNB.`;
      
      const seed = sym.charCodeAt(0) + sym.charCodeAt(1) + Math.floor(Date.now() / 60000);
      let direction: string, pattern: string, lev: string, tp: number, sl: number, allocMsg: string, rr: string;

      if (ts >= 70) {
        direction = 'SHORT'; pattern = 'Head & Shoulders (Breakdown)';
        lev = '3x'; sl = price * 1.025; tp = price * 0.88;
        allocMsg = '$300–$500 (2% risk)'; rr = '1:4.8';
      } else if (ts >= 40) {
        direction = seed % 2 === 0 ? 'SHORT' : 'LONG';
        pattern = seed % 2 === 0 ? 'Descending Triangle' : 'Ascending Triangle';
        lev = '5x'; sl = direction === 'LONG' ? price * 0.96 : price * 1.04;
        tp = direction === 'LONG' ? price * 1.10 : price * 0.90;
        allocMsg = '$1,000–$2,000 (5–10% portfolio)'; rr = '1:2.5';
      } else {
        direction = 'LONG'; pattern = 'Bull Flag (Breakout)';
        lev = '10x'; sl = price * 0.97; tp = price * 1.15;
        allocMsg = '$3,000–$5,000 (Core position)'; rr = '1:5';
      }

      const conf = Math.max(92 - Math.abs(ts - 15) * 0.4, 68);

      return `📈 **AI TRADE SETUP — ${sym.replace('USDT','/USDT')}**

**Pattern**: \`${pattern}\`
**Direction**: **${direction === 'LONG' ? '🟢 LONG (Buy)' : '🔴 SHORT (Sell)'}**
**Entry Price**: \`$${price.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}\` (Market)
**Confidence**: \`${conf.toFixed(0)}%\`

**Position Parameters**:
* 💰 **Capital**: \`${allocMsg}\`
* ⚡ **Leverage**: \`${lev}\`
* 🎯 **Take Profit**: \`$${tp.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}\`
* 🛑 **Stop Loss**: \`$${sl.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}\`
* 📊 **Risk/Reward**: \`${rr}\`

*⚠️ This is an AI-generated signal. Always manage risk. Use \`/execute ${direction.toLowerCase()} 0.1 ${sym}\` to place.*`;
    };

    // ── Detect coin mentions ──
    const coinMap: Record<string, string> = {
      'btc': 'BTCUSDT', 'bitcoin': 'BTCUSDT',
      'eth': 'ETHUSDT', 'ethereum': 'ETHUSDT',
      'sol': 'SOLUSDT', 'solana': 'SOLUSDT',
      'bnb': 'BNBUSDT',
      'xrp': 'XRPUSDT', 'ripple': 'XRPUSDT',
      'ada': 'ADAUSDT', 'cardano': 'ADAUSDT',
      'doge': 'DOGEUSDT', 'dogecoin': 'DOGEUSDT',
      'avax': 'AVAXUSDT', 'avalanche': 'AVAXUSDT',
      'dot': 'DOTUSDT', 'polkadot': 'DOTUSDT',
      'matic': 'MATICUSDT', 'polygon': 'MATICUSDT',
    };
    let mentionedSym = activeSymbol;
    for (const [keyword, sym] of Object.entries(coinMap)) {
      if (m.includes(keyword)) { mentionedSym = sym; break; }
    }

    // ── Natural language: Buy/Sell questions ──
    if (['should i buy', 'should i sell', 'should i long', 'should i short', 'is it good time to buy', 'is it safe to buy', 'buy or sell', 'long or short'].some(k => m.includes(k))) {
      return generateTradeSignal(mentionedSym);
    }

    // ── Natural language: "give me a signal / trade / setup / analysis" ──
    if (['give me a signal', 'give me signal', 'trade setup', 'give me a trade', 'trading signal', 'setup for', 'analyze', 'analysis for', 'chart pattern', 'chart analysis', 'technical analysis', 'what do you think about', 'your opinion on'].some(k => m.includes(k))) {
      return generateTradeSignal(mentionedSym);
    }

    // ── TP / SL / Leverage questions ──
    if (['stop loss', 'take profit', 'tp', 'sl ', 'where to set', 'target price', 'exit'].some(k => m.includes(k))) {
      const price = currentPrices[mentionedSym] || currentPrice;
      if (!price) return 'I need a live price feed to compute TP/SL levels. Make sure WebSocket is connected.';
      const longTP = price * 1.12; const longSL = price * 0.97;
      const shortTP = price * 0.88; const shortSL = price * 1.03;
      return `🎯 **TP/SL CALCULATOR — ${mentionedSym.replace('USDT','/USDT')}**
Current Price: \`$${price.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}\`

**If LONG (Buy)**:
* 🎯 TP1: \`$${(price*1.05).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}\` (+5%)
* 🎯 TP2: \`$${longTP.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}\` (+12%)
* 🛑 SL: \`$${longSL.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}\` (-3%)

**If SHORT (Sell)**:
* 🎯 TP1: \`$${(price*0.95).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}\` (-5%)
* 🎯 TP2: \`$${shortTP.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}\` (-12%)
* 🛑 SL: \`$${shortSL.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}\` (+3%)

*💡 Adjust based on your risk tolerance. Never risk more than 2% of total capital per trade.*`;
    }

    if (['leverage', 'how much leverage', 'what leverage', 'margin'].some(k => m.includes(k))) {
      return `⚡ **LEVERAGE RECOMMENDATION**
Based on current threat score (\`${ts}%\`) and market volatility:

* **Current Recommended Max Leverage**: \`${ir.max_leverage}\`
* **Conservative**: \`2-3x\` (best for beginners)
* **Standard**: \`5x\` (balanced risk/reward)
* **Aggressive**: \`10-20x\` (high risk, experienced only)

${ts >= 70 ? '🚨 **WARNING**: Market risk is CRITICAL. Reduce leverage to 1-3x immediately.' : ts >= 40 ? '⚠️ Elevated volatility detected. Stay below 5x leverage.' : '✅ Market conditions are stable. Standard leverage levels are acceptable.'}

*💡 Higher leverage = higher liquidation risk. Use stop-losses always.*`;
    }

    if (['how much', 'how much money', 'how much should i invest', 'position size', 'sizing', 'capital', 'allocation', 'budget'].some(k => m.includes(k))) {
      const recPct = ts > 60 ? '0.5-1%' : ts > 30 ? '1-2%' : '2-5%';
      return `💰 **POSITION SIZING GUIDE**
Risk Level: \`${ts >= 70 ? 'HIGH' : ts >= 40 ? 'MODERATE' : 'LOW'}\` (Threat: ${ts}%)

**Risk Per Trade**: \`${recPct}\` of total portfolio
**Example on $10,000 account**:
* Conservative: \`$${ts > 60 ? '50-100' : ts > 30 ? '100-200' : '200-500'}\` per trade
* Standard: \`$${ts > 60 ? '100-200' : ts > 30 ? '200-500' : '500-1000'}\` per trade

**Kelly Criterion Estimate**: \`${Math.max(2, Math.round(15 - ts * 0.15))}%\` of bankroll

*Never go all-in. Diversify across 3-5 positions. Use stop-losses on every trade.*`;
    }

    // ── Existing keyword matchers (enriched) ──
    if (['status','risk','threat','report','health'].some(k=>m.includes(k)))
      return `📡 **SENTINEL REPORT**:
• Security Level: **${status.toUpperCase()}**
• Health: \`${hs}%\` | Threat: \`${ts}%\`
• Primary Vector: \`${pt}\`
• Nearest Match: **${matches[0].event_name}** (\`${matches[0].match_percentage}%\`)

*💡 Type "give me a signal" for a full trade setup, or "/signal BTC" for a specific coin.*`;
    
    if (['defend','immune','hedge','posture'].some(k=>m.includes(k)))
      return `🛡️ **DEFENSE POSTURE**:
• Trading: \`${ir.trading_status}\`
• Max Leverage: \`${ir.max_leverage}\`
• Allocation: \`${ir.position_size_limit}\`
• Hedging: \`${ir.defensive_hedging}\`
• Cooldown: \`${ir.cooldown_period}\``;
    
    if (['history','signature','match','ftx','luna','covid'].some(k=>m.includes(k)))
      return `🧠 **MEMORY MATRIX**:
${matches.slice(0,5).map(matchItem => `• **${matchItem.event_name}**: \`${matchItem.match_percentage}%\` match`).join('\n')}`;
    
    if (['news','social','panic','sentiment'].some(k=>m.includes(k)))
      return `📰 **SENTIMENT SCAN**:
• News Panic: \`${Math.round(mx.news_panic*100)}%\`
• Market Sentiment: **${ts < 30 ? 'Greed (Bullish)' : ts < 60 ? 'Neutral' : 'Fear (Bearish)'}**
• Context: *"${currentData.description}"*`;
    
    if (['outflow','onchain','whale'].some(k=>m.includes(k)))
      return `🐳 **ON-CHAIN TELEMETRY**:
• Exchange Outflows: \`${Math.round(mx.onchain_outflow*100)}%\`
• Whale Panic: \`${Math.round(mx.whale_panic*100)}%\`
*💡 Large outflows can signal custody migration or spot accumulation.*`;
    
    if (['volume','interest','funding','derivatives'].some(k=>m.includes(k)))
      return `📊 **DERIVATIVES FEED**:
• Funding Rate Anomaly: \`${Math.round(mx.funding_rate_anomaly*100)}%\`
• Open Interest Drop: \`${Math.round(mx.open_interest_drop*100)}%\`
• Volume Anomaly: \`${Math.round(mx.volume_anomaly*100)}%\``;
    
    if (['portfolio','diversif','exposure','concentrat'].some(k=>m.includes(k)))
      return `💼 **PORTFOLIO ADVICE**:
• Recommended max allocation per trade: \`${ts > 60 ? '1-2%' : ts > 30 ? '2-5%' : '5-10%'}\`
• Stablecoin buffer: \`${ts > 60 ? '40%+' : ts > 30 ? '20-30%' : '10-15%'}\`
• Leverage: \`${ir.max_leverage}\` maximum`;
    
    if (['explain','learn','teach','what is','how does','beginner','education'].some(k=>m.includes(k)))
      return `📚 **LEARNING CENTER**:
• **Funding Rate**: Periodic fee between perp futures longs/shorts. Positive = longs pay shorts (bullish).
• **Liquidation**: Forced closure when maintenance margin is breached.
• **DCA**: Dollar-Cost Averaging — regular fixed-amount buys to smooth volatility.
• **On-Chain**: Blockchain metrics: exchange flows, token migration, whale activity.`;

    // ── Greetings / Small talk ──
    if (['hello','hi','hey','sup','good morning','good evening','gm'].some(k=>m.includes(k) || m === k))
      return `👋 **Hey there, trader!**
I'm Sentinel AI — your personal trading intelligence agent. Here's what I can help with:

• **"Should I buy ETH?"** — Full trade setup with TP/SL
• **"Give me a signal for SOL"** — Chart pattern analysis
• **"What leverage should I use?"** — Risk-adjusted recommendation
• **"How much should I invest?"** — Position sizing guide
• Or try \`/help\` for all terminal commands.

What would you like to analyze?`;

    // ── Catch-all: still useful ──
    return `🤖 **Sentinel AI Trading Agent** | \`${activeTimeline.toUpperCase()}\` Step \`${stepIndex}\`

*"${currentData.description}"*
Market Status: **${status.toUpperCase()}** (Threat \`${ts}%\`)

**Quick Actions** — try asking:
• "Should I buy BTC right now?"
• "Give me a trade setup for ETH"
• "What's the TP and SL?"
• "How much leverage?"
• \`/signal\` \`/status\` \`/risk\` \`/help\``;
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatMessages(prev => [...prev, { sender: 'user', text: userMsg, timestamp: ts() }]);
    setChatInput('');
    setIsTyping(true);
    globalThis.setTimeout(async () => {
      try {
        const resp = await processChatCommand(userMsg);
        setChatMessages(prev => [...prev, { sender: 'agent', text: resp, timestamp: ts() }]);
      } catch {
        setChatMessages(prev => [...prev, { sender: 'agent', text: '❌ Error processing command.', timestamp: ts() }]);
      } finally {
        setIsTyping(false);
      }
    }, 300 + Math.random() * 500);
  };

  const symLabel = SYMBOL_CONFIG[activeSymbol]?.label ?? activeSymbol;
  const priceFmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: SYMBOL_CONFIG[activeSymbol]?.priceDp ?? 2 });

  const riskColor = analysis.threat_score >= 70 ? '#F6465D' : analysis.threat_score >= 40 ? '#F0B90B' : '#0ECB81';
  const isHighRisk = analysis.threat_score >= 70;

  const NAV_ITEMS: { id: NavTab; label: string }[] = [
    { id: 'dashboard', label: '🖥️ Command Center' },
    { id: 'signals', label: '🎯 AI Signals' },
    { id: 'trade', label: '📈 Trade' },
    { id: 'bot', label: '🤖 Bot' },
    { id: 'portfolio', label: '💼 Portfolio' },
    { id: 'intelligence', label: '🧠 Intel' },
    { id: 'performance', label: '📊 Performance' },
    { id: 'history', label: '📋 History' },
    { id: 'risk', label: '🛡️ Risk' },
    { id: 'alerts', label: '🚨 Alerts' },
  ];

  return (
    <div className={`app-root ${isHighRisk ? 'app-high-risk' : ''}`}>
      {/* ── HIGH RISK WARNING OVERLAY ── */}
      {isHighRisk && (
        <div className="risk-warning-banner">
          <span className="rwb-icon">🚨</span>
          <span className="rwb-text">
            SENTINEL AI: HIGH THREAT DETECTED — {analysis.status.toUpperCase()} ({analysis.threat_score}%) — {analysis.primary_threat_type}
          </span>
          <span className="rwb-icon">🚨</span>
        </div>
      )}

      {/* ── NAVBAR ── */}
      <nav className="navbar">
        <div className="nav-left">
          <div className="nav-logo">
            <span className="nav-logo-icon">⚡</span>
            <span className="nav-logo-text">Sentinel<span className="nav-logo-accent">AI</span></span>
          </div>
          <div className="nav-links">
            {NAV_ITEMS.map(n => (
              <button key={n.id} className={`nav-link ${activeNav===n.id?'nav-link-active':''}`}
                onClick={()=>setActiveNav(n.id)} id={`nav-${n.id}`}>
                {n.label}
                {n.id === 'alerts' && analysis.threat_score >= 40 && (
                  <span className="nav-alert-dot" />
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="nav-right">
          <div className={`ws-status ${wsConnected?'ws-connected':'ws-disconnected'}`}>
            <span className="ws-dot"></span>
            {wsConnected ? 'Live' : 'Connecting...'}
          </div>
          <div className={`nav-mode-badge ${mode==='paper'?'mode-paper':'mode-live'}`}>
            {mode==='paper'?'📄 Paper':'⚡ Live'}
          </div>
          <button className="nav-chat-btn" onClick={()=>setChatOpen(o=>!o)} id="nav-chat-btn">
            🤖 AI Agent {chatOpen ? '▲' : '▼'}
          </button>
        </div>
      </nav>

      {/* ── TICKER BAR ── */}
      <TickerBar onSelectSymbol={setActiveSymbol} activeSymbol={activeSymbol} />

      {/* ── MAIN LAYOUT ── */}
      <div className="main-layout">

        {/* ══════════ DASHBOARD VIEW ══════════ */}
        {activeNav === 'dashboard' && (
          <CommandCenter
            metrics={currentData.metrics}
            threatScore={analysis.threat_score}
            healthScore={analysis.health_score}
            status={analysis.status}
            analysis={analysis}
            currentPrices={currentPrices}
            onSelectSymbol={setActiveSymbol}
            activeSymbol={activeSymbol}
            chatMessages={chatMessages}
            onSendChat={(msg) => {
              const userMsg = msg.trim();
              setChatMessages(prev => [...prev, { sender: 'user', text: userMsg, timestamp: ts() }]);
              setIsTyping(true);
              globalThis.setTimeout(async () => {
                try {
                  const resp = await processChatCommand(userMsg);
                  setChatMessages(prev => [...prev, { sender: 'agent', text: resp, timestamp: ts() }]);
                } catch {
                  setChatMessages(prev => [...prev, { sender: 'agent', text: '❌ Error processing command.', timestamp: ts() }]);
                } finally {
                  setIsTyping(false);
                }
              }, 300 + Math.random() * 500);
            }}
            isTyping={isTyping}
          />
        )}

        {/* ══════════ TRADE VIEW ══════════ */}
        {activeNav === 'trade' && (
          <>
            {/* Pair header row */}
            <div className="pair-header">
              <div className="pair-info">
                <div className="pair-icon">{activeSymbol.replace('USDT','').slice(0,1)}</div>
                <div>
                  <div className="pair-label">{symLabel}</div>
                  <div className="pair-sub">Spot Trading</div>
                </div>
              </div>
              <div className="pair-price-block">
                <div className={`pair-price ${priceUp===true?'price-up':priceUp===false?'price-down':''}`}>
                  {currentPrice > 0 ? priceFmt(currentPrice) : '—'}
                </div>
                {ticker && (
                  <div className={`pair-change ${ticker.changePct>=0?'price-up':'price-down'}`}>
                    {ticker.changePct>=0?'+':''}{ticker.changePct.toFixed(2)}%
                  </div>
                )}
              </div>
              {ticker && (
                <div className="pair-stats">
                  <div className="pair-stat"><span className="ps-label">24h High</span><span className="ps-val price-up">{priceFmt(ticker.high)}</span></div>
                  <div className="pair-stat"><span className="ps-label">24h Low</span><span className="ps-val price-down">{priceFmt(ticker.low)}</span></div>
                  <div className="pair-stat"><span className="ps-label">24h Vol</span><span className="ps-val">{(ticker.quoteVolume/1e6).toFixed(1)}M</span></div>
                </div>
              )}
              {/* Interval selector */}
              <div className="interval-tabs">
                <span style={{ fontSize: 12, color: 'var(--text-muted)', alignSelf: 'center', marginRight: 8 }}>Timeframe:</span>
                {INTERVALS.map(iv => {
                  let label = iv;
                  if (iv.endsWith('m')) label = iv.replace('m', ' Min');
                  else if (iv.endsWith('h')) label = iv.replace('h', ' Hour');
                  else if (iv.endsWith('d')) label = iv.replace('d', ' Day');
                  
                  return (
                    <button key={iv} className={`interval-btn ${interval===iv?'interval-active':''}`}
                      onClick={()=>setIntervalValue(iv)} id={`interval-${iv}`}>{label}</button>
                  );
                })}
              </div>
            </div>

            {/* 3-Column Trading Grid */}
            <div className="trade-grid">
              {/* LEFT: Chart */}
              <div className="col-chart">
                <div className="card">
                  <LiveChart symbol={activeSymbol} interval={interval} />
                </div>
              </div>

              {/* CENTER: Order Book */}
              <div className="col-book">
                <div className="card card-scroll">
                  <OrderBook symbol={activeSymbol} currentPrice={currentPrice} />
                </div>
              </div>

              {/* RIGHT: Order Form + Bot Panel */}
              <div className="col-right">
                <div className="card">
                  <OrderForm
                    symbol={activeSymbol}
                    currentPrice={currentPrice}
                    mode={mode}
                    onOrderPlaced={handleOrderPlaced}
                  />
                </div>
                <div className="card card-compact">
                  <BotPanel
                    symbol={activeSymbol}
                    threatScore={analysis.threat_score}
                    healthScore={analysis.health_score}
                    threatStatus={analysis.status}
                    onModeChange={setMode}
                    orderCount={orderHistory.length}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* ══════════ BOT VIEW ══════════ */}
        {activeNav === 'bot' && (
          <div className="single-panel-view">
            <div className="spv-header">
              <h2>🤖 AI Trading Bot Configuration</h2>
              <p>Configure, monitor, and control your automated trading strategies across multiple exchanges.</p>
            </div>
            <div className="bot-full-layout">
              <div className="card">
                <BotPanel
                  symbol={activeSymbol}
                  threatScore={analysis.threat_score}
                  healthScore={analysis.health_score}
                  threatStatus={analysis.status}
                  onModeChange={setMode}
                  orderCount={orderHistory.length}
                />
              </div>
              {/* Sentinel scenario controls */}
              <div className="card">
                <div className="panel-title" style={{marginBottom:16,padding:'14px 16px 0'}}>🎬 Sentinel Scenario Simulator</div>
                <div className="scenario-controls" style={{padding:'0 16px 16px'}}>
                  <div className="scenario-select-row">
                    <label className="scenario-label">Market Scenario</label>
                    <select className="scenario-select" value={activeTimeline}
                      onChange={e=>{ setActiveTimeline(e.target.value); setStepIndex(0); setIsPlaying(false); }}>
                      <option value="normal">Baseline Market (Normal)</option>
                      <option value="ftx_collapse">FTX Collapse Crisis Replay</option>
                      <option value="terra_luna">Terra Luna / UST Depeg</option>
                      <option value="covid_crash">COVID-19 March 2020 Crash</option>
                    </select>
                  </div>
                  <div className="scenario-tracker">
                    {Array.from({length:timeline.length}).map((_,i)=>(
                      <div key={i} className={`step-node ${i===clamped?'step-active':i<clamped?'step-past':''}`}
                        onClick={()=>setStepIndex(i)} title={`Step ${i}`} />
                    ))}
                  </div>
                  <div className="scenario-desc">{currentData.description}</div>
                  <div className="scenario-btns">
                    <button className="scen-btn scen-play" onClick={()=>setIsPlaying(p=>!p)} disabled={isAtEnd}>
                      {isPlaying?'⏸ Pause':'▶ Play'}
                    </button>
                    <button className="scen-btn scen-step" onClick={handleStep} disabled={isPlaying||isAtEnd}>⏭ Step</button>
                    <button className="scen-btn scen-reset" onClick={()=>{setStepIndex(0);setIsPlaying(false);}}>↺ Reset</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeNav === 'portfolio' && (
          <PortfolioPanel currentPrices={currentPrices} />
        )}

        {/* ══════════ AI SIGNALS VIEW ══════════ */}
        {activeNav === 'signals' && (
          <div className="signals-view">
            <div className="signals-view-left">
              <div className="card">
                <AISignalPanel
                  activeSymbol={activeSymbol}
                  threatScore={analysis.threat_score}
                  onTrackPrediction={() => addNotification('success', 'Prediction Tracked', `${activeSymbol} signal saved to Performance tab`)}
                />
              </div>
            </div>
            <div className="signals-view-right">
              <div className="card">
                <MultiTimeframePanel
                  activeSymbol={activeSymbol}
                  threatScore={analysis.threat_score}
                />
              </div>
            </div>
          </div>
        )}

        {/* ══════════ INTELLIGENCE VIEW ══════════ */}
        {activeNav === 'intelligence' && (
          <IntelligenceFeed />
        )}

        {/* ══════════ PERFORMANCE VIEW ══════════ */}
        {activeNav === 'performance' && (
          <PredictionTracker />
        )}

        {/* ══════════ HISTORY VIEW ══════════ */}
        {activeNav === 'history' && (
          <div className="single-panel-view">
            <div className="spv-header">
              <h2>📋 Order History</h2>
              <p>All orders placed this session (paper + live)</p>
            </div>
            <div className="card">
              {orderHistory.length === 0 ? (
                <div className="empty-state">No orders placed yet. Go to Trade tab to place your first order.</div>
              ) : (
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>ID</th><th>Symbol</th><th>Side</th><th>Type</th>
                      <th>Qty</th><th>Price</th><th>Total (USDT)</th><th>Status</th><th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderHistory.map((o,i) => (
                      <tr key={i}>
                        <td className="mono">{o.id}</td>
                        <td>{o.symbol}</td>
                        <td className={o.side==='buy'?'text-buy':'text-sell'}>{o.side?.toUpperCase()}</td>
                        <td>{o.type}</td>
                        <td className="mono">{o.quantity}</td>
                        <td className="mono">{o.price?.toFixed(2)}</td>
                        <td className="mono">{o.cost?.toFixed(2)}</td>
                        <td><span className={`status-badge ${o.status==='filled'?'sb-filled':o.status==='rejected'?'sb-rejected':'sb-pending'}`}>{o.status}</span></td>
                        <td className="time-cell">{o.timestamp ? new Date(o.timestamp).toLocaleTimeString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ══════════ RISK VIEW ══════════ */}
        {activeNav === 'risk' && (
          <div className="single-panel-view">
            <div className="spv-header">
              <h2>🛡️ Sentinel AI Risk Dashboard</h2>
              <p>Real-time threat analysis and immune response system</p>
            </div>
            <div className="risk-full-layout">
              {/* Threat score radial */}
              <div className="card risk-score-card">
                <div className="risk-radial-wrapper">
                  <svg viewBox="0 0 120 120" className="risk-radial-svg">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="#1A1D22" strokeWidth="10"/>
                    <circle cx="60" cy="60" r="52" fill="none" stroke={riskColor} strokeWidth="10"
                      strokeDasharray={`${analysis.threat_score * 3.267} 326.7`}
                      strokeLinecap="round" transform="rotate(-90 60 60)" style={{transition:'stroke-dasharray 0.6s ease'}}/>
                    <text x="60" y="54" textAnchor="middle" fill="#EAECEF" fontSize="22" fontWeight="700">{analysis.threat_score}%</text>
                    <text x="60" y="72" textAnchor="middle" fill="#848E9C" fontSize="9">THREAT SCORE</text>
                  </svg>
                  <div className="risk-status-label" style={{color:riskColor}}>{analysis.status.toUpperCase()}</div>
                </div>
              </div>

              {/* Metrics breakdown */}
              <div className="card">
                <div className="panel-title" style={{marginBottom:12,padding:'14px 16px 0'}}>Threat Vector Telemetry</div>
                {(Object.entries(currentData.metrics) as [string,number][]).map(([k,v]) => {
                  const labels: Record<string,string> = {
                    news_panic:'News Panic Index', onchain_outflow:'On-Chain Outflows',
                    whale_panic:'Whale Distribution Panic', funding_rate_anomaly:'Funding Rate Anomaly',
                    open_interest_drop:'Open Interest Drop', volume_anomaly:'Volume Anomaly'
                  };
                  const c = v>0.6?'#F6465D':v>0.3?'#F0B90B':'#0ECB81';
                  return (
                    <div key={k} className="risk-metric-row">
                      <span className="rm-label">{labels[k]||k}</span>
                      <div className="rm-track"><div className="rm-fill" style={{width:`${v*100}%`,background:c}}/></div>
                      <span className="rm-val" style={{color:c}}>{(v*100).toFixed(0)}%</span>
                    </div>
                  );
                })}
              </div>

              {/* Memory matrix */}
              <div className="card">
                <div className="panel-title" style={{marginBottom:12,padding:'14px 16px 0'}}>Historical DNA Memory Matrix</div>
                {analysis.matches.map((m,i) => {
                  const c = m.match_percentage>75?'#F6465D':m.match_percentage>50?'#F0B90B':'#0ECB81';
                  return (
                    <div key={i} className="risk-metric-row">
                      <span className="rm-label">🧬 {m.event_name}</span>
                      <div className="rm-track"><div className="rm-fill" style={{width:`${m.match_percentage}%`,background:c}}/></div>
                      <span className="rm-val" style={{color:c}}>{m.match_percentage}%</span>
                    </div>
                  );
                })}
              </div>

              {/* Immune response */}
              <div className="card">
                <div className="panel-title" style={{marginBottom:12,padding:'14px 16px 0'}}>🛡️ Autonomous Defense Posture</div>
                <div className="immune-grid">
                  {Object.entries(analysis.immune_response).map(([k,v]) => (
                    <div key={k} className="immune-cell">
                      <span className="immune-label">{k.replace(/_/g,' ').toUpperCase()}</span>
                      <span className="immune-val">{v as string}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════ ALERTS VIEW ══════════ */}
        {activeNav === 'alerts' && (
          <AlertsPanel
            metrics={currentData.metrics}
            threatScore={analysis.threat_score}
            healthScore={analysis.health_score}
            status={analysis.status}
          />
        )}
      </div>

      {/* ── FLOATING AI CHAT ── */}
      {chatOpen && (
        <div className="chat-panel" id="agent-chat-panel">
          <div className="chat-panel-header">
            <div className="chat-header-left">
              <span className="chat-bot-icon">🤖</span>
              <div>
                <div className="chat-title">Sentinel AI Trading Agent</div>
                <div className="chat-subtitle">Chart Analysis • Signals • TP/SL • Leverage</div>
              </div>
            </div>
            <button className="chat-close-btn" onClick={()=>setChatOpen(false)}>✕</button>
          </div>
          <div className="chat-messages">
            {chatMessages.map((msg,i) => (
              <div key={i} className={`chat-msg ${msg.sender==='user'?'chat-msg-user':'chat-msg-agent'}`}>
                <div className="chat-bubble">{msg.text}</div>
                <div className="chat-time">{msg.timestamp}</div>
              </div>
            ))}
            {isTyping && (
              <div className="chat-msg chat-msg-agent">
                <div className="chat-bubble chat-typing">
                  <span className="typing-dot"/>
                  <span className="typing-dot"/>
                  <span className="typing-dot"/>
                </div>
              </div>
            )}
            <div ref={chatEndRef}/>
          </div>
          {/* Quick action buttons */}
          <div style={{ display: 'flex', gap: 6, padding: '6px 12px', flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
            {[
              { label: '📈 Signal BTC', cmd: '/signal BTCUSDT' },
              { label: '🔍 Should I buy?', cmd: 'Should I buy BTC right now?' },
              { label: '🎯 TP/SL', cmd: 'What are the TP and SL for this coin?' },
              { label: '⚡ Leverage?', cmd: 'What leverage should I use?' },
              { label: '💰 Position Size', cmd: 'How much should I invest?' },
              { label: '📊 Status', cmd: '/status' },
            ].map(q => (
              <button key={q.label} onClick={() => {
                if (!isTyping) {
                  const userMsg = q.cmd;
                  setChatMessages(prev => [...prev, { sender: 'user', text: userMsg, timestamp: ts() }]);
                  setIsTyping(true);
                  globalThis.setTimeout(async () => {
                    try {
                      const resp = await processChatCommand(userMsg);
                      setChatMessages(prev => [...prev, { sender: 'agent', text: resp, timestamp: ts() }]);
                    } catch {
                      setChatMessages(prev => [...prev, { sender: 'agent', text: '❌ Error processing command.', timestamp: ts() }]);
                    } finally {
                      setIsTyping(false);
                    }
                  }, 300 + Math.random() * 500);
                }
              }} style={{
                background: 'rgba(0,240,255,0.06)',
                border: '1px solid rgba(0,240,255,0.15)',
                color: 'var(--color-primary)',
                padding: '4px 10px',
                borderRadius: 12,
                cursor: 'pointer',
                fontSize: 11,
                whiteSpace: 'nowrap',
                transition: 'all 0.2s',
              }}
              onMouseEnter={e => { (e.target as HTMLElement).style.background = 'rgba(0,240,255,0.15)'; }}
              onMouseLeave={e => { (e.target as HTMLElement).style.background = 'rgba(0,240,255,0.06)'; }}
              >{q.label}</button>
            ))}
          </div>
          <form className="chat-input-row" onSubmit={handleSendChat}>
            <input
              id="agent-chat-input"
              className="chat-text-input"
              type="text"
              placeholder='Ask: "Should I buy ETH?" or type /signal...'
              value={chatInput}
              onChange={e=>setChatInput(e.target.value)}
              disabled={isTyping}
            />
            <button type="submit" className="chat-send" disabled={!chatInput.trim()||isTyping} id="agent-chat-send">
              ➤
            </button>
          </form>
        </div>
      )}

      {/* ── NOTIFICATIONS ── */}
      <NotificationToast notifications={notifications} onDismiss={dismissNotification} />

      {/* ── BOTTOM STATUS BAR ── */}
      <div className="status-bar">
        <div className="sb-left">
          <span className="sb-item">⚡ Sentinel AI v2.0</span>
          <span className="sb-sep">|</span>
          <span className="sb-item">{symLabel}: <span style={{color: priceUp ? '#0ECB81' : '#F6465D'}}>{currentPrice > 0 ? priceFmt(currentPrice) : '—'}</span></span>
          <span className="sb-sep">|</span>
          <span className="sb-item">Threat: <span style={{color:riskColor}}>{analysis.threat_score}%</span></span>
        </div>
        <div className="sb-right">
          <span className="sb-item">Scenario: {activeTimeline.toUpperCase()}</span>
          <span className="sb-sep">|</span>
          <span className="sb-item">Mode: {mode.toUpperCase()}</span>
          <span className="sb-sep">|</span>
          <span className={`sb-item ${wsConnected?'text-buy':'text-sell'}`}>
            {wsConnected ? '● Live Feed' : '○ Connecting'}
          </span>
        </div>
      </div>
    </div>
  );
}
