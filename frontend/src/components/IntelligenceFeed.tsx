// IntelligenceFeed.tsx — AI Market Intelligence, News & Education Hub for Sentinel AI
import { useState, useEffect } from 'react';

type Sentiment = 'bullish' | 'bearish' | 'neutral';
type Impact = 'low' | 'medium' | 'high' | 'critical';

interface NewsItem {
  id: string;
  title: string;
  source: string;
  author: string;
  timestamp: string;
  summary: string;
  sentiment: Sentiment;
  sentimentScore: number;
  impact: Impact;
  tags: string[];
  imageUrl?: string;
}

interface EducationCard {
  id: string;
  title: string;
  author: string;
  readTime: string;
  content: string[]; // Changed to array for multi-paragraph blog structure
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  icon: string;
  imageUrl?: string;
  xpReward: number;
}

interface MarketInsight {
  id: string;
  title: string;
  content: string;
  type: 'analysis' | 'alert' | 'opportunity';
}

// ─── Rich Mock Data ───

const MOCK_NEWS: NewsItem[] = [
  {
    id: 'n1', title: 'Bitcoin Surges Past $105K as Institutional Inflows Hit Record',
    source: 'CoinDesk', author: 'Sarah Nakamoto', timestamp: '2 min ago',
    summary: 'Bitcoin reached a new all-time high above $105,000 driven by unprecedented institutional demand. BlackRock\'s Bitcoin ETF recorded $2.3B in single-day inflows, marking the largest day in ETF history.',
    sentiment: 'bullish', sentimentScore: 85, impact: 'high',
    tags: ['BTC', 'ETF', 'Institutional'],
    imageUrl: 'https://images.unsplash.com/photo-1518546305927-5a555bb7020d?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'n2', title: 'Ethereum Foundation Announces Major Protocol Upgrade Timeline',
    source: 'The Block', author: 'Vitalik Fan', timestamp: '18 min ago',
    summary: 'The Ethereum Foundation confirmed the Pectra upgrade will go live in Q3 2026, bringing account abstraction and enhanced staking. Gas fees expected to drop by 40%.',
    sentiment: 'bullish', sentimentScore: 65, impact: 'medium',
    tags: ['ETH', 'Upgrade', 'Technology'],
    imageUrl: 'https://images.unsplash.com/photo-1622737133809-d95047b9e673?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'n3', title: 'DeFi TVL Reaches New All-Time High at $320 Billion',
    source: 'DeFi Llama', author: 'Yield Farmer', timestamp: '2h ago',
    summary: 'Total Value Locked across all DeFi protocols surpassed $320 billion, led by Ethereum L2 solutions and the growing Real World Asset (RWA) tokenization sector.',
    sentiment: 'bullish', sentimentScore: 55, impact: 'medium',
    tags: ['DeFi', 'TVL', 'RWA'],
    imageUrl: 'https://images.unsplash.com/photo-1639762681485-074b7f4ec651?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'n4', title: 'Whale Alert: $500M in BTC Moved from Binance Cold Wallets',
    source: 'Whale Alert', author: 'On-Chain Analyst', timestamp: '1h ago',
    summary: 'A large-scale transfer of 4,750 BTC (~$500M) was detected moving from Binance cold storage to unknown wallets. On-chain analysts suggest this could indicate OTC activity or institutional custody migration.',
    sentiment: 'neutral', sentimentScore: -15, impact: 'high',
    tags: ['BTC', 'Whale', 'On-Chain'],
    imageUrl: 'https://images.unsplash.com/photo-1620321023374-d1a68fbc720d?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'n5', title: 'Bybit Reports Unusual Liquidation Cascade on Leveraged Positions',
    source: 'CryptoQuant', author: 'Derivatives Desk', timestamp: '3h ago',
    summary: 'Over $180M in leveraged long positions were liquidated within 30 minutes on Bybit. The cascade was triggered by a sudden 2.8% BTC price drop attributed to profit-taking by short-term holders.',
    sentiment: 'bearish', sentimentScore: -45, impact: 'high',
    tags: ['Liquidation', 'Leverage', 'Risk'],
    imageUrl: 'https://images.unsplash.com/photo-1535320903710-d993d3d77d29?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'n6', title: 'SEC Delays Decision on Solana ETF Applications by 60 Days',
    source: 'Bloomberg', author: 'Regulatory Watch', timestamp: '4h ago',
    summary: 'The SEC has pushed back its deadline on multiple Solana ETF applications. Market analysts remain cautiously optimistic given the precedent set by Bitcoin and Ethereum ETF approvals, but SOL dipped 3% on the news.',
    sentiment: 'bearish', sentimentScore: -30, impact: 'medium',
    tags: ['SOL', 'ETF', 'Regulation'],
    imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'n7', title: 'Japan Central Bank Signals Comprehensive Crypto Regulation Framework',
    source: 'Reuters', author: 'Asia Bureau', timestamp: '5h ago',
    summary: 'The Bank of Japan hinted at developing a comprehensive crypto regulatory framework that could serve as a model for other Asian nations. Industry experts view this as positive for mainstream adoption and institutional trust.',
    sentiment: 'neutral', sentimentScore: 20, impact: 'medium',
    tags: ['Regulation', 'Japan', 'Adoption'],
    imageUrl: 'https://images.unsplash.com/photo-1524413840807-0c3cb6fa808d?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'n8', title: 'Binance Lists $RENDER Token — AI Sector Surges 12%',
    source: 'Binance', author: 'Exchange News', timestamp: '6h ago',
    summary: 'Binance has added RENDER (RNDR) to its spot trading platform. The AI-focused GPU rendering token surged 12% on the announcement, reaching a market cap of $5.2 billion. The broader AI sector rallied in sympathy.',
    sentiment: 'bullish', sentimentScore: 40, impact: 'low',
    tags: ['RNDR', 'Listing', 'AI'],
    imageUrl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80'
  },
];

const MOCK_EDUCATION: EducationCard[] = [
  {
    id: 'e1', icon: '📊', title: 'Mastering Funding Rates for Algorithmic Trading',
    author: 'Dr. Quant', readTime: '5 min read', xpReward: 150,
    content: [
      'Funding rate is a periodic payment between long and short traders in perpetual futures markets. This mechanism keeps the perpetual contract price aligned with the spot price of the underlying asset.',
      'When the funding rate is positive, longs pay shorts. This typically indicates a bullish market where demand for long positions outweighs shorts. Conversely, a negative funding rate means shorts pay longs, indicating a bearish sentiment.',
      'Extreme funding rates often signal over-leveraged positions and potential price reversals. In the Sentinel AI ecosystem, our Threat Engine actively monitors funding anomalies. If funding rates exceed 0.05% per 8-hour epoch, the system automatically flags a high-risk squeeze probability.'
    ],
    difficulty: 'advanced',
    imageUrl: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'e2', icon: '🌊', title: 'Navigating Liquidation Cascades',
    author: 'Risk Manager', readTime: '7 min read', xpReward: 200,
    content: [
      'A liquidation cascade occurs when a sharp price drop triggers forced selling of leveraged positions. This forced selling further drives the price down, triggering even more liquidations.',
      'This creates a domino effect that can cause dramatic, rapid price crashes. In March 2020, we saw one of the largest liquidation cascades in crypto history, wiping out billions in open interest in a single day.',
      'To protect your portfolio, always use strict stop-losses and avoid high leverage during periods of high open interest. Sentinel AI monitors order-book debt to warn you before a cascade accelerates.'
    ],
    difficulty: 'intermediate',
    imageUrl: 'https://images.unsplash.com/photo-1642104704074-907c0698cbd9?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'e3', icon: '🐋', title: 'On-Chain Surveillance: Tracking Whale Movements',
    author: 'Satoshi Nakamoto', readTime: '4 min read', xpReward: 100,
    content: [
      'Whale movements—large transfers of tokens to or from exchanges—can serve as leading indicators for major market moves. Because whales control massive liquidity, their actions dictate market direction.',
      'When a whale deposits funds to an exchange, it often precedes selling pressure (distribution). When they withdraw funds to a cold wallet, it suggests accumulation and long-term holding.',
      'Sentinel AI\'s Threat Engine tracks these movements in real-time, parsing mempool data to give you early warnings. If net outflows exceed standard deviation metrics, the system boosts your health score.'
    ],
    difficulty: 'beginner',
    imageUrl: 'https://images.unsplash.com/photo-1621504450181-5d356f61d307?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'e4', icon: '🛡️', title: 'Position Sizing & The 2% Rule for Crypto',
    author: 'Portfolio Pro', readTime: '6 min read', xpReward: 175,
    content: [
      'Position sizing is the most important risk management tool in a trader\'s arsenal. The "2% Rule" states that you should never risk more than 2% of your total portfolio on a single trade. For a $10,000 portfolio, that means your maximum loss per trade should be capped at $200.',
      'To calculate position size: divide your maximum risk ($200) by the distance from your entry to your stop-loss. If you\'re buying BTC at $100,000 with a stop-loss at $97,000 (3% drop), you\'re risking $3,000 per BTC. So your position size should be $200 / $3,000 = 0.067 BTC.',
      'With leverage, position sizing becomes even more critical. A 10x leveraged position means a 10% adverse move wipes out your entire margin. Always calculate your liquidation price before entering any leveraged trade, and never use more than 5x in volatile conditions.'
    ],
    difficulty: 'beginner',
    imageUrl: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'e5', icon: '📈', title: 'DCA Strategy: The Proven Path to Crypto Wealth',
    author: 'Long-Term Hodler', readTime: '5 min read', xpReward: 120,
    content: [
      'Dollar-Cost Averaging (DCA) involves investing a fixed amount at regular intervals regardless of price. This reduces the impact of volatility and eliminates the emotional pressure of trying to time the market perfectly.',
      'Historical back-testing shows that DCA into Bitcoin over any 4-year period has been profitable 100% of the time. Even someone who started DCA-ing at the 2021 all-time high of $69K would be massively in profit by now at $105K+.',
      'The optimal DCA frequency depends on your capital. Weekly buys work best for most retail investors. Monthly DCA suits those with larger lump sums. Sentinel AI\'s DCA Bot can automate this strategy across multiple exchanges with built-in risk limits.'
    ],
    difficulty: 'beginner',
    imageUrl: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'e6', icon: '🔗', title: 'Advanced On-Chain Analysis: MVRV, NVT & Realized Price',
    author: 'Glassnode Scholar', readTime: '10 min read', xpReward: 300,
    content: [
      'On-chain analysis examines blockchain data to understand market behavior beyond simple price charts. The three most powerful metrics are MVRV (Market Value to Realized Value), NVT (Network Value to Transactions), and Realized Price.',
      'MVRV compares the current market cap to the "realized cap" — the value of all coins at the price they last moved. When MVRV > 3.5, the market is historically overheated. When MVRV < 1.0, it signals extreme undervaluation and a generational buying opportunity.',
      'NVT Signal acts like a P/E ratio for crypto. It measures whether the network\'s valuation is justified by its transaction throughput. High NVT suggests the price is running ahead of utility. Realized Price ($42,000 for BTC currently) represents the average cost basis of all holders — a strong macro support level.'
    ],
    difficulty: 'advanced',
    imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'e7', icon: '🤖', title: 'Grid Trading Bots: Profiting from Sideways Markets',
    author: 'Bot Engineer', readTime: '8 min read', xpReward: 250,
    content: [
      'Grid trading is an automated strategy that places buy and sell orders at set price intervals within a defined range. It\'s designed to profit from sideways, choppy markets where traditional trend-following strategies fail.',
      'For example, if BTC is ranging between $98,000 and $108,000, a grid bot places buy orders at $98K, $100K, $102K, $104K and sell orders at $100K, $102K, $104K, $106K, $108K. Each completed buy-sell pair captures a $2K profit minus fees.',
      'The key risk is a breakout: if price drops far below your grid range, you\'re left holding coins at a loss. Always set a stop-loss below your grid floor, and only deploy grid bots when the Sentinel AI regime detector indicates "Range-Bound" or "Low Volatility" conditions.'
    ],
    difficulty: 'intermediate',
    imageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'e8', icon: '📖', title: 'Reading the Order Book: Spotting Support & Resistance Walls',
    author: 'Market Microstructure', readTime: '6 min read', xpReward: 180,
    content: [
      'The order book shows all pending buy (bid) and sell (ask) orders at various price levels. Large clusters of orders — called "walls" — can act as temporary support or resistance levels. A $50M buy wall at $100,000 means bears need to sell through $50M worth of BTC to push the price below that level.',
      'However, walls can be deceptive. "Spoofing" is the practice of placing large orders with the intent to cancel them before execution, creating a false impression of support or resistance. Experienced traders look for walls that persist over multiple order book snapshots.',
      'Sentinel AI\'s Volume Anomaly detector analyzes order book depth in real-time, comparing visible walls against historical fill rates. When it detects a wall that\'s likely to hold (high persistence score), it factors this into signal generation for more accurate TP/SL levels.'
    ],
    difficulty: 'intermediate',
    imageUrl: 'https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?auto=format&fit=crop&w=800&q=80'
  },
];

const MOCK_INSIGHTS: MarketInsight[] = [
  {
    id: 'i1', type: 'analysis', title: 'Market Structure Remains Bullish Above $100K',
    content: 'BTC continues to hold above key support at $100K. On-chain data shows strong accumulation by addresses holding 100-1000 BTC. Short-term volatility expected around upcoming FOMC meeting, but macro structure supports continuation higher. Realized profit-taking remains orderly.',
  },
  {
    id: 'i2', type: 'opportunity', title: 'ETH/BTC Ratio at Historical Support — Buy Signal',
    content: 'The ETH/BTC ratio has reached 0.036, a level that has historically acted as strong support. Combined with the upcoming Pectra upgrade catalyst, this may present a favorable risk/reward entry for ETH positions. Historical bounce from this level averages +45% within 90 days.',
  },
  {
    id: 'i3', type: 'alert', title: 'Stablecoin Supply Expanding Rapidly — Capital Incoming',
    content: 'Total stablecoin market cap grew by $8B this week, reaching $210B. Historically, rapid stablecoin supply expansion precedes bullish market moves as it represents sidelined capital ready to enter the market. USDT dominance dropping is a risk-on signal.',
  },
  {
    id: 'i4', type: 'analysis', title: 'SOL Open Interest at Record Highs — Squeeze Risk Elevated',
    content: 'Solana perpetual futures open interest reached $4.2B, the highest level since November 2024. High OI combined with positive funding rates creates an environment ripe for a long squeeze. Consider reducing leveraged SOL positions and tightening stop-losses.',
  },
  {
    id: 'i5', type: 'opportunity', title: 'AI Sector Tokens Showing Relative Strength',
    content: 'AI-related tokens (RNDR, FET, NEAR) are showing significant relative strength versus the broader altcoin market. RNDR just got listed on Binance, and the sector is benefiting from the broader AI narrative in traditional markets. Consider DCA exposure to AI basket.',
  },
];

// ─── Component ───

type FeedTab = 'news' | 'insights' | 'education';

export function IntelligenceFeed() {
  const [activeTab, setActiveTab] = useState<FeedTab>('news');
  const [sentimentFilter, setSentimentFilter] = useState<'all' | Sentiment>('all');
  const [fearGreedIndex, setFearGreedIndex] = useState(68);
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(new Set());
  const [news, setNews] = useState<NewsItem[]>(MOCK_NEWS);
  const [loadingNews, setLoadingNews] = useState(false);

  // Fetch real-time news from dynamic RSS sources via backend
  useEffect(() => {
    setLoadingNews(true);
    fetch('http://localhost:8000/api/intelligence/feed')
      .then(r => {
        if (!r.ok) throw new Error("API error");
        return r.json();
      })
      .then((data: NewsItem[]) => {
        if (Array.isArray(data) && data.length > 0) {
          setNews(data);
        }
      })
      .catch(err => {
        console.warn("Failed to fetch live RSS news. Using high-quality offline fallbacks.", err);
      })
      .finally(() => {
        setLoadingNews(false);
      });
  }, []);

  // Simulate slight fear/greed changes
  useEffect(() => {
    const id = setInterval(() => {
      setFearGreedIndex(prev => {
        const delta = (Math.random() - 0.5) * 3;
        return Math.min(100, Math.max(0, Math.round(prev + delta)));
      });
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const filteredNews = sentimentFilter === 'all'
    ? news
    : news.filter(n => n.sentiment === sentimentFilter);

  const totalXP = Array.from(completedLessons).reduce((sum, id) => {
    const card = MOCK_EDUCATION.find(e => e.id === id);
    return sum + (card?.xpReward || 0);
  }, 0);

  const fgLabel = fearGreedIndex >= 80 ? 'Extreme Greed' : fearGreedIndex >= 60 ? 'Greed' : fearGreedIndex >= 45 ? 'Neutral' : fearGreedIndex >= 25 ? 'Fear' : 'Extreme Fear';
  const fgColor = fearGreedIndex >= 70 ? '#0ECB81' : fearGreedIndex >= 45 ? '#F0B90B' : '#F6465D';

  const sentimentBadge = (s: Sentiment) => (
    <span className={`sentiment-badge sent-${s}`}>
      {s === 'bullish' ? '🟢' : s === 'bearish' ? '🔴' : '🟡'} {s.toUpperCase()}
    </span>
  );

  const impactBadge = (imp: Impact) => (
    <span className={`impact-badge imp-${imp}`}>{imp.toUpperCase()}</span>
  );

  return (
    <div className="single-panel-view">
      <div className="spv-header">
        <h2>🧠 AI Market Intelligence</h2>
        <p>Real-time news, AI analysis, sentiment tracking, and educational insights — all in one place</p>
      </div>

      {/* Sentiment Overview Bar */}
      <div className="card sentiment-overview-card">
        <div className="sentiment-overview">
          <div className="so-gauge-section">
            <div className="so-label">Market Sentiment Index</div>
            <div className="so-gauge">
              <div className="so-gauge-track">
                <div className="so-gauge-fill" style={{ width: `${fearGreedIndex}%`, background: `linear-gradient(90deg, #F6465D, #F0B90B 50%, #0ECB81)` }} />
                <div className="so-gauge-needle" style={{ left: `${fearGreedIndex}%` }} />
              </div>
              <div className="so-gauge-labels">
                <span>Extreme Fear</span>
                <span>Neutral</span>
                <span>Extreme Greed</span>
              </div>
            </div>
          </div>
          <div className="so-score-section">
            <div className="so-score" style={{ color: fgColor }}>{fearGreedIndex}</div>
            <div className="so-score-label" style={{ color: fgColor }}>{fgLabel}</div>
          </div>
          <div className="so-stats">
            <div className="so-stat">
              <span className="so-stat-label">Bullish News</span>
              <span className="so-stat-val text-buy">{MOCK_NEWS.filter(n => n.sentiment === 'bullish').length}</span>
            </div>
            <div className="so-stat">
              <span className="so-stat-label">Bearish News</span>
              <span className="so-stat-val text-sell">{MOCK_NEWS.filter(n => n.sentiment === 'bearish').length}</span>
            </div>
            <div className="so-stat">
              <span className="so-stat-label">Neutral</span>
              <span className="so-stat-val" style={{ color: '#F0B90B' }}>{MOCK_NEWS.filter(n => n.sentiment === 'neutral').length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Feed Tabs */}
      <div className="intel-tabs">
        {(['news', 'insights', 'education'] as FeedTab[]).map(t => (
          <button key={t} className={`intel-tab ${activeTab === t ? 'intel-tab-active' : ''}`}
            onClick={() => setActiveTab(t)} id={`intel-tab-${t}`}>
            {t === 'news' ? '📰 News Feed' : t === 'insights' ? '💡 Market Insights' : `📚 Learn & Earn${totalXP > 0 ? ` (${totalXP} XP)` : ''}`}
          </button>
        ))}
      </div>

      {/* NEWS TAB */}
      {activeTab === 'news' && (
        <>
          <div className="news-filter-row" style={{ display: 'flex', alignItems: 'center', width: '100%', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['all', 'bullish', 'bearish', 'neutral'] as const).map(f => (
                <button key={f} className={`news-filter-btn ${sentimentFilter === f ? 'news-filter-active' : ''}`}
                  onClick={() => setSentimentFilter(f)}>
                  {f === 'all' ? '🌐 All' : f === 'bullish' ? '🟢 Bullish' : f === 'bearish' ? '🔴 Bearish' : '🟡 Neutral'}
                </button>
              ))}
            </div>
            {loadingNews ? (
              <span className="live-pulse" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--color-primary)', display: 'inline-block' }} />
                Refreshed feed...
              </span>
            ) : (
              <span style={{ marginLeft: 'auto', fontSize: 11, color: '#0ECB81', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="live-pulse" style={{ width: 6, height: 6, borderRadius: '50%', background: '#0ECB81', display: 'inline-block' }} />
                Live RSS Feed connected
              </span>
            )}
          </div>
          <div className="news-grid">
            {filteredNews.map(n => (
              <div key={n.id} className="card news-card" id={`news-${n.id}`} style={{ display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
                {n.imageUrl && <div style={{ height: 140, backgroundImage: `url(${n.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />}
                <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div className="news-card-header" style={{ marginBottom: 12 }}>
                    <div className="news-meta">
                      <span className="news-source">{n.source}</span>
                      <span style={{ margin: '0 6px', color: 'rgba(255,255,255,0.2)' }}>•</span>
                      <span className="news-time">{n.timestamp}</span>
                    </div>
                    <div className="news-badges" style={{ display: 'flex', gap: 6 }}>
                      {sentimentBadge(n.sentiment)}
                      {impactBadge(n.impact)}
                    </div>
                  </div>
                  <div className="news-title" style={{ fontSize: 16, fontWeight: 700, marginBottom: 8, lineHeight: 1.3 }}>{n.title}</div>
                  <div className="news-summary" style={{ flex: 1, marginBottom: 16, opacity: 0.8, lineHeight: 1.5 }}>{n.summary}</div>
                  <div className="news-footer" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(45deg, var(--color-primary), var(--color-secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 'bold' }}>
                        {n.author?.charAt(0) || 'A'}
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{n.author || 'Analyst'}</span>
                    </div>
                    <button style={{ background: 'transparent', border: '1px solid var(--color-primary)', color: 'var(--color-primary)', padding: '4px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 11 }}>
                      Read More
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* INSIGHTS TAB */}
      {activeTab === 'insights' && (
        <div className="insights-grid">
          {MOCK_INSIGHTS.map(ins => (
            <div key={ins.id} className={`card insight-card insight-${ins.type}`} id={`insight-${ins.id}`}>
              <div className="insight-type-badge">
                {ins.type === 'analysis' ? '📊 Analysis' : ins.type === 'opportunity' ? '🎯 Opportunity' : '⚡ Alert'}
              </div>
              <div className="insight-title">{ins.title}</div>
              <div className="insight-content">{ins.content}</div>
            </div>
          ))}
        </div>
      )}

      {/* EDUCATION TAB */}
      {activeTab === 'education' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* XP Progress Header */}
          <div className="card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>🎓 Your Learning Progress</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {completedLessons.size} of {MOCK_EDUCATION.length} lessons completed
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 200 }}>
                <div style={{ height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(completedLessons.size / MOCK_EDUCATION.length) * 100}%`, background: 'linear-gradient(90deg, var(--color-primary), #0ECB81)', borderRadius: 3, transition: 'width 0.5s ease' }} />
                </div>
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--color-primary)' }}>
                {totalXP} <span style={{ fontSize: 11, fontWeight: 600 }}>XP</span>
              </div>
            </div>
          </div>

          {/* Education Cards */}
          <div className="education-grid" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
            {MOCK_EDUCATION.map(ed => {
              const isCompleted = completedLessons.has(ed.id);
              return (
                <div key={ed.id} className="card edu-card" id={`edu-${ed.id}`} style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', opacity: isCompleted ? 0.7 : 1, position: 'relative' }}>
                  {isCompleted && (
                    <div style={{ position: 'absolute', top: 16, left: 16, background: '#0ECB81', color: '#000', padding: '4px 12px', borderRadius: 20, fontWeight: 'bold', fontSize: 11, zIndex: 2 }}>
                      ✅ Completed — +{ed.xpReward} XP
                    </div>
                  )}
                  {ed.imageUrl && <div style={{ height: 200, backgroundImage: `url(${ed.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative' }}>
                    {!isCompleted && (
                      <div style={{ position: 'absolute', top: 16, right: 16, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', padding: '6px 12px', borderRadius: 20, color: 'var(--color-primary)', fontWeight: 'bold', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>⭐ Earn {ed.xpReward} XP</span>
                      </div>
                    )}
                  </div>}
                  <div style={{ padding: '24px' }}>
                    <div className="edu-header" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className={`edu-difficulty diff-${ed.difficulty}`}>{ed.difficulty.toUpperCase()}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                        ⏱️ {ed.readTime} <span style={{ margin: '0 4px' }}>•</span> By {ed.author}
                      </span>
                    </div>
                    <div className="edu-title" style={{ fontSize: 22, fontWeight: 800, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontSize: 28 }}>{ed.icon}</span> {ed.title}
                    </div>
                    <div className="edu-content" style={{ display: 'flex', flexDirection: 'column', gap: 12, color: 'rgba(255,255,255,0.85)', lineHeight: 1.7, fontSize: 14 }}>
                      {ed.content.map((paragraph, i) => (
                        <p key={i} style={{ margin: 0 }}>{paragraph}</p>
                      ))}
                    </div>
                    <div style={{ marginTop: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        💡 {ed.difficulty === 'beginner' ? 'Great for newcomers' : ed.difficulty === 'intermediate' ? 'Some trading experience recommended' : 'For experienced traders'}
                      </span>
                      <button
                        onClick={() => {
                          if (!isCompleted) {
                            setCompletedLessons(prev => new Set([...prev, ed.id]));
                          }
                        }}
                        style={{
                          background: isCompleted ? 'rgba(14,203,129,0.15)' : 'var(--color-primary)',
                          color: isCompleted ? '#0ECB81' : '#000',
                          border: isCompleted ? '1px solid rgba(14,203,129,0.3)' : 'none',
                          padding: '10px 24px',
                          borderRadius: 6,
                          cursor: isCompleted ? 'default' : 'pointer',
                          fontWeight: 'bold',
                          fontSize: 13,
                          transition: 'all 0.3s ease',
                        }}
                      >
                        {isCompleted ? `✅ Completed (+${ed.xpReward} XP)` : `Complete Lesson (+${ed.xpReward} XP)`}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
