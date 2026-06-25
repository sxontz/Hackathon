// OrderBook.tsx — Real-time Binance order book with depth visualization
import { memo, useMemo } from 'react';
import { useBinanceOrderBook, useBinanceTrades } from '../hooks/useBinanceData';

interface OrderBookProps {
  symbol: string;
  currentPrice: number;
}

export const OrderBook = memo(function OrderBook({ symbol, currentPrice }: OrderBookProps) {
  const book = useBinanceOrderBook(symbol);
  const trades = useBinanceTrades(symbol);

  const maxAskTotal = useMemo(() => Math.max(...book.asks.map(a => a.total), 1), [book.asks]);
  const maxBidTotal = useMemo(() => Math.max(...book.bids.map(b => b.total), 1), [book.bids]);

  const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtQty = (n: number) => n < 0.001 ? n.toFixed(6) : n < 1 ? n.toFixed(4) : n.toFixed(3);
  const fmtTime = (ms: number) => {
    const d = new Date(ms);
    return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <div className="orderbook-panel">
      <div className="ob-header">
        <span className="panel-title">Order Book</span>
        <span className="ob-symbol">{symbol.replace('USDT', '/USDT')}</span>
      </div>

      <div className="ob-cols-header">
        <span>Price (USDT)</span>
        <span>Amount</span>
        <span>Total</span>
      </div>

      {/* Asks (sells) — shown in reverse, red */}
      <div className="ob-asks">
        {book.asks.slice().reverse().map((row, i) => (
          <div key={i} className="ob-row ob-ask-row">
            <div className="ob-depth-bar ob-depth-ask" style={{ width: `${(row.total / maxAskTotal) * 100}%` }} />
            <span className="ob-price ob-price-ask">{fmt(row.price)}</span>
            <span className="ob-qty">{fmtQty(row.qty)}</span>
            <span className="ob-total">{fmtQty(row.total)}</span>
          </div>
        ))}
      </div>

      {/* Mid price */}
      <div className="ob-mid-price">
        <span className="ob-mid-val">{fmt(currentPrice)}</span>
        <span className="ob-mid-usd">≈ ${fmt(currentPrice)}</span>
      </div>

      {/* Bids (buys) — green */}
      <div className="ob-bids">
        {book.bids.map((row, i) => (
          <div key={i} className="ob-row ob-bid-row">
            <div className="ob-depth-bar ob-depth-bid" style={{ width: `${(row.total / maxBidTotal) * 100}%` }} />
            <span className="ob-price ob-price-bid">{fmt(row.price)}</span>
            <span className="ob-qty">{fmtQty(row.qty)}</span>
            <span className="ob-total">{fmtQty(row.total)}</span>
          </div>
        ))}
      </div>

      {/* Recent Trades */}
      <div className="ob-trades-section">
        <div className="ob-trades-header">
          <span className="panel-title">Recent Trades</span>
        </div>
        <div className="ob-cols-header">
          <span>Price</span>
          <span>Amount</span>
          <span>Time</span>
        </div>
        <div className="ob-trades-list">
          {trades.slice(0, 18).map((t, i) => (
            <div key={i} className="ob-row ob-trade-row">
              <span className={`ob-price ${t.side === 'buy' ? 'ob-price-bid' : 'ob-price-ask'}`}>
                {fmt(t.price)}
              </span>
              <span className="ob-qty">{fmtQty(t.qty)}</span>
              <span className="ob-total">{fmtTime(t.time)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
