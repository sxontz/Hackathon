// TickerBar.tsx — Scrolling live price ticker bar (Bitget style)
import { useRef } from 'react';
import { useBinanceMultiTicker } from '../hooks/useBinanceData';

const SYMBOLS = [
  'BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT',
  'ADAUSDT','DOGEUSDT','AVAXUSDT','DOTUSDT','MATICUSDT'
];

const DISPLAY: Record<string, string> = {
  BTCUSDT:'BTC/USDT', ETHUSDT:'ETH/USDT', BNBUSDT:'BNB/USDT',
  SOLUSDT:'SOL/USDT', XRPUSDT:'XRP/USDT', ADAUSDT:'ADA/USDT',
  DOGEUSDT:'DOGE/USDT', AVAXUSDT:'AVAX/USDT', DOTUSDT:'DOT/USDT',
  MATICUSDT:'MATIC/USDT'
};

interface TickerBarProps {
  onSelectSymbol: (sym: string) => void;
  activeSymbol: string;
}

export function TickerBar({ onSelectSymbol, activeSymbol }: TickerBarProps) {
  const tickers = useBinanceMultiTicker(SYMBOLS);
  const prevPrices = useRef<Record<string, number>>({});

  const formatPrice = (sym: string, price: number) => {
    if (sym.startsWith('BTC')) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (price < 0.01) return price.toFixed(6);
    if (price < 1) return price.toFixed(4);
    return price.toFixed(2);
  };

  return (
    <div className="ticker-bar">
      <div className="ticker-label">LIVE</div>
      <div className="ticker-scroll-wrapper">
        <div className="ticker-scroll">
          {SYMBOLS.map(sym => {
            const t = tickers[sym];
            if (!t) return (
              <div key={sym} className="ticker-item ticker-skeleton">
                <span className="ticker-sym">{DISPLAY[sym]}</span>
                <span className="ticker-price">—</span>
              </div>
            );
            const prev = prevPrices.current[sym];
            const dir = prev ? (t.price > prev ? 'up' : t.price < prev ? 'down' : '') : '';
            prevPrices.current[sym] = t.price;
            const pos = t.changePct >= 0;
            return (
              <button
                key={sym}
                className={`ticker-item ${sym === activeSymbol ? 'ticker-item-active' : ''}`}
                onClick={() => onSelectSymbol(sym)}
                id={`ticker-${sym}`}
              >
                <span className="ticker-sym">{DISPLAY[sym]}</span>
                <span className={`ticker-price ticker-flash-${dir}`}>
                  {formatPrice(sym, t.price)}
                </span>
                <span className={`ticker-change ${pos ? 'ticker-pos' : 'ticker-neg'}`}>
                  {pos ? '+' : ''}{t.changePct.toFixed(2)}%
                </span>
              </button>
            );
          })}
          {/* Duplicate for seamless loop */}
          {SYMBOLS.map(sym => {
            const t = tickers[sym];
            if (!t) return null;
            const pos = t.changePct >= 0;
            return (
              <button
                key={`${sym}-dup`}
                className={`ticker-item ${sym === activeSymbol ? 'ticker-item-active' : ''}`}
                onClick={() => onSelectSymbol(sym)}
                aria-hidden="true"
              >
                <span className="ticker-sym">{DISPLAY[sym]}</span>
                <span className="ticker-price">{formatPrice(sym, t.price)}</span>
                <span className={`ticker-change ${pos ? 'ticker-pos' : 'ticker-neg'}`}>
                  {pos ? '+' : ''}{t.changePct.toFixed(2)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
