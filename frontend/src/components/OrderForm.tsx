// OrderForm.tsx — Buy/sell order form with position sizing controls
import { useState, useCallback, useEffect } from 'react';

interface OrderFormProps {
  symbol: string;
  currentPrice: number;
  mode: 'paper' | 'live';
  onOrderPlaced: (order: any) => void;
}

type Side = 'buy' | 'sell';
type OrderType = 'market' | 'limit';
type SizingMode = 'amount' | 'fixed_usd' | 'pct_portfolio';

interface Balance {
  free: Record<string, number>;
  total_usdt_value: number;
}

const FIXED_AMOUNTS = [10, 25, 50, 100, 250];

export function OrderForm({ symbol, currentPrice, mode, onOrderPlaced }: OrderFormProps) {
  const [side, setSide] = useState<Side>('buy');
  const [orderType, setOrderType] = useState<OrderType>('market');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState(currentPrice.toString());
  const [pct, setPct] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lastOrder, setLastOrder] = useState<any>(null);
  const [balance, setBalance] = useState<Balance | null>(null);

  // Position sizing
  const [sizingMode, setSizingMode] = useState<SizingMode>('amount');
  const [fixedUsd, setFixedUsd] = useState('50');
  const [maxAllocation, setMaxAllocation] = useState(25); // % of total balance

  const baseAsset = symbol.replace('USDT', '');
  const quoteAsset = 'USDT';

  // Fetch balance
  const fetchBalance = useCallback(() => {
    fetch(`http://localhost:8000/api/trading/balance?mode=${mode}`)
      .then(r => r.json())
      .then(setBalance)
      .catch(() => {});
  }, [mode]);

  // Fixed: proper useEffect instead of useState for side effects
  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  const fillPrice = orderType === 'limit' ? parseFloat(price) || currentPrice : currentPrice;

  const handlePctSelect = (p: number) => {
    setPct(p);
    if (!balance) return;
    if (side === 'buy') {
      const usdt = balance.free?.[quoteAsset] || 0;
      if (fillPrice > 0) setQuantity(((usdt * p / 100) / fillPrice).toFixed(6));
    } else {
      const base = balance.free?.[baseAsset] || 0;
      setQuantity((base * p / 100).toFixed(6));
    }
  };

  const handleFixedUsdSelect = (amount: number) => {
    setFixedUsd(amount.toString());
    if (fillPrice > 0) {
      // Enforce max allocation cap
      const totalUsdt = balance?.total_usdt_value || balance?.free?.[quoteAsset] || 10000;
      const maxAmount = (totalUsdt * maxAllocation) / 100;
      const cappedAmount = Math.min(amount, maxAmount);
      setQuantity((cappedAmount / fillPrice).toFixed(6));
    }
  };

  const handleSizingModeChange = (newMode: SizingMode) => {
    setSizingMode(newMode);
    setQuantity('');
    setPct(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(quantity);
    if (!qty || qty <= 0) return;

    // Enforce max allocation safety
    const totalUsdt = balance?.total_usdt_value || 10000;
    const tradeCost = qty * fillPrice;
    const tradeAllocationPct = (tradeCost / totalUsdt) * 100;
    if (tradeAllocationPct > maxAllocation) {
      setLastOrder({ status: 'rejected', reason: `Trade exceeds max allocation of ${maxAllocation}% (would use ${tradeAllocationPct.toFixed(1)}%)` });
      return;
    }

    setLoading(true);
    try {
      const body = {
        symbol: symbol.toUpperCase(),
        side,
        order_type: orderType,
        quantity: qty,
        price: orderType === 'limit' ? parseFloat(price) || null : null,
        mode,
      };
      const r = await fetch('http://localhost:8000/api/trading/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const order = await r.json();
      setLastOrder(order);
      onOrderPlaced(order);
      fetchBalance();
      setQuantity('');
      setPct(0);
    } catch (err) {
      setLastOrder({ status: 'error', reason: 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const usdt = balance?.free?.[quoteAsset] || 0;
  const base = balance?.free?.[baseAsset] || 0;
  const totalCost = (parseFloat(quantity) || 0) * fillPrice;

  return (
    <div className="order-form-panel">
      {/* Mode badge */}
      <div className="order-mode-badge">
        <span className={`mode-pill ${mode === 'paper' ? 'mode-paper' : 'mode-live'}`}>
          {mode === 'paper' ? '📄 Paper Trading' : '⚡ Live Trading'}
        </span>
      </div>

      {/* Buy / Sell tabs */}
      <div className="order-side-tabs">
        <button
          id="order-buy-tab"
          className={`side-tab side-tab-buy ${side === 'buy' ? 'active' : ''}`}
          onClick={() => { setSide('buy'); setQuantity(''); setPct(0); }}
        >Buy</button>
        <button
          id="order-sell-tab"
          className={`side-tab side-tab-sell ${side === 'sell' ? 'active' : ''}`}
          onClick={() => { setSide('sell'); setQuantity(''); setPct(0); }}
        >Sell</button>
      </div>

      {/* Order type */}
      <div className="order-type-tabs">
        {(['market', 'limit'] as OrderType[]).map(t => (
          <button
            key={t}
            className={`type-tab ${orderType === t ? 'type-tab-active' : ''}`}
            onClick={() => setOrderType(t)}
          >{t.charAt(0).toUpperCase() + t.slice(1)}</button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="order-fields">
        {/* Available balance */}
        <div className="order-balance-row">
          <span className="ob-label">Available</span>
          <span className="ob-value">
            {side === 'buy'
              ? `${usdt.toFixed(2)} USDT`
              : `${base.toFixed(6)} ${baseAsset}`}
          </span>
        </div>

        {/* Position Sizing Mode */}
        <div className="sizing-mode-tabs">
          <button type="button" className={`sizing-tab ${sizingMode === 'amount' ? 'sizing-tab-active' : ''}`}
            onClick={() => handleSizingModeChange('amount')}>Amount</button>
          <button type="button" className={`sizing-tab ${sizingMode === 'fixed_usd' ? 'sizing-tab-active' : ''}`}
            onClick={() => handleSizingModeChange('fixed_usd')}>Fixed $</button>
          <button type="button" className={`sizing-tab ${sizingMode === 'pct_portfolio' ? 'sizing-tab-active' : ''}`}
            onClick={() => handleSizingModeChange('pct_portfolio')}>% Portfolio</button>
        </div>

        {/* Price (limit only) */}
        {orderType === 'limit' && (
          <div className="order-input-group">
            <label className="order-label">Price (USDT)</label>
            <input
              id="order-price-input"
              className="order-input"
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={e => setPrice(e.target.value)}
              placeholder={currentPrice.toFixed(2)}
            />
          </div>
        )}

        {/* Sizing: Amount mode */}
        {sizingMode === 'amount' && (
          <>
            <div className="order-input-group">
              <label className="order-label">Amount ({baseAsset})</label>
              <input
                id="order-qty-input"
                className="order-input"
                type="number"
                step="0.000001"
                min="0"
                value={quantity}
                onChange={e => { setQuantity(e.target.value); setPct(0); }}
                placeholder="0.000000"
              />
            </div>
            <div className="order-pct-row">
              {[25, 50, 75, 100].map(p => (
                <button
                  key={p}
                  type="button"
                  className={`pct-btn ${pct === p ? 'pct-btn-active' : ''}`}
                  onClick={() => handlePctSelect(p)}
                >{p}%</button>
              ))}
            </div>
          </>
        )}

        {/* Sizing: Fixed USD mode */}
        {sizingMode === 'fixed_usd' && (
          <>
            <div className="order-input-group">
              <label className="order-label">Trade Size (USDT)</label>
              <input
                id="order-fixed-usd-input"
                className="order-input"
                type="number"
                step="1"
                min="1"
                value={fixedUsd}
                onChange={e => {
                  setFixedUsd(e.target.value);
                  const amt = parseFloat(e.target.value) || 0;
                  if (fillPrice > 0) setQuantity((amt / fillPrice).toFixed(6));
                }}
                placeholder="50"
              />
            </div>
            <div className="order-pct-row">
              {FIXED_AMOUNTS.map(amt => (
                <button key={amt} type="button"
                  className={`pct-btn ${fixedUsd === amt.toString() ? 'pct-btn-active' : ''}`}
                  onClick={() => handleFixedUsdSelect(amt)}>
                  ${amt}
                </button>
              ))}
            </div>
          </>
        )}

        {/* Sizing: % of Portfolio mode */}
        {sizingMode === 'pct_portfolio' && (
          <>
            <div className="order-input-group">
              <label className="order-label">Portfolio Allocation (%)</label>
              <div className="order-pct-row">
                {[1, 2, 5, 10, 15].map(p => (
                  <button key={p} type="button"
                    className={`pct-btn ${pct === p ? 'pct-btn-active' : ''}`}
                    onClick={() => {
                      setPct(p);
                      const totalUsdt = balance?.total_usdt_value || 10000;
                      const amt = (totalUsdt * p / 100);
                      if (fillPrice > 0) setQuantity((amt / fillPrice).toFixed(6));
                    }}>
                    {p}%
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Max allocation slider */}
        <div className="max-alloc-row">
          <div className="order-balance-row">
            <span className="ob-label">Max Single Trade</span>
            <span className="ob-value" style={{ color: '#F0B90B' }}>{maxAllocation}% of portfolio</span>
          </div>
          <input
            id="max-alloc-slider"
            type="range" min="5" max="100" step="5"
            value={maxAllocation}
            onChange={e => setMaxAllocation(parseInt(e.target.value))}
            className="risk-slider"
          />
        </div>

        {/* Total */}
        <div className="order-total-row">
          <span className="ob-label">Total</span>
          <span className="ob-value">{totalCost > 0 ? `≈ ${totalCost.toFixed(2)} USDT` : '—'}</span>
        </div>

        {/* Submit */}
        <button
          id={`order-submit-${side}`}
          type="submit"
          disabled={loading || !quantity || parseFloat(quantity) <= 0}
          className={`order-submit-btn ${side === 'buy' ? 'btn-buy' : 'btn-sell'}`}
        >
          {loading ? '⏳ Processing...' : `${side === 'buy' ? 'Buy' : 'Sell'} ${baseAsset}`}
        </button>
      </form>

      {/* Last order result */}
      {lastOrder && (
        <div className={`order-result ${lastOrder.status === 'filled' ? 'order-ok' : lastOrder.status === 'rejected' ? 'order-fail' : 'order-pending'}`}>
          {lastOrder.status === 'filled' && (
            <span>✅ {lastOrder.side?.toUpperCase()} {lastOrder.quantity} {baseAsset} @ {lastOrder.price?.toFixed(2)}</span>
          )}
          {lastOrder.status === 'rejected' && (
            <span>❌ {lastOrder.reason || 'Order rejected'}</span>
          )}
          {lastOrder.status === 'error' && (
            <span>❌ {lastOrder.reason || 'Error'}</span>
          )}
        </div>
      )}
    </div>
  );
}
