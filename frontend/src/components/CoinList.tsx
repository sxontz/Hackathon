import { useBinanceMultiTicker } from '../hooks/useBinanceData';

export function CoinList() {
  const tickers = useBinanceMultiTicker([
    'BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT',
    'ADAUSDT','DOGEUSDT','AVAXUSDT','DOTUSDT','MATICUSDT'
  ]);

  const sorted = Object.entries(tickers).sort((a,b)=> b[1].price - a[1].price);

  return (
    <div className="coin-list-panel">
      <h2 className="coin-list-title">Live Coin Prices</h2>
      <table className="coin-list-table">
        <thead>
          <tr>
            <th>Symbol</th>
            <th>Price</th>
            <th>24h %</th>
            <th>Volume (USDT)</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map(([sym, data]) => (
            <tr key={sym}>
              <td>{sym}</td>
              <td>{data.price.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
              <td className={data.changePct>=0?'price-up':'price-down'}>{data.changePct.toFixed(2)}%</td>
              <td>{(data.quoteVolume/1e6).toFixed(1)}M</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
