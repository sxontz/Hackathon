// LiveChart.tsx — TradingView lightweight-charts candlestick chart
import { useEffect, useRef, memo } from 'react';
import { createChart, ColorType, CrosshairMode, CandlestickSeries, HistogramSeries } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, Time } from 'lightweight-charts';
import { useBinanceCandles } from '../hooks/useBinanceData';
import type { Candle } from '../hooks/useBinanceData';

interface LiveChartProps {
  symbol: string;
  interval: string;
}

export const LiveChart = memo(function LiveChart({ symbol, interval }: LiveChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const candles = useBinanceCandles(symbol, interval);

  // Init chart once
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#12161A' },
        textColor: '#848E9C',
      },
      grid: {
        vertLines: { color: '#1A1D22' },
        horzLines: { color: '#1A1D22' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#00F0FF33', style: 0, labelBackgroundColor: '#0B0E11' },
        horzLine: { color: '#00F0FF33', style: 0, labelBackgroundColor: '#0B0E11' },
      },
      rightPriceScale: {
        borderColor: '#1A1D22',
        textColor: '#848E9C',
      },
      timeScale: {
        borderColor: '#1A1D22',
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: true,
      handleScale: true,
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight || 400,
    });

    // Use addSeries with SeriesType for v5 compatibility
    // Try v4 API first, fall back to v5
    let cSeries: ISeriesApi<'Candlestick'>;
    let vSeries: ISeriesApi<'Histogram'>;
    // Use v5 API directly; remove any cast
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const chartAny = chart as unknown as { addSeries: any, addCandlestickSeries: any };

    if (typeof chartAny.addCandlestickSeries === 'function') {
      // Using v5 addSeries for Candlestick
      cSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#0ECB81',
        downColor: '#F6465D',
        borderUpColor: '#0ECB81',
        borderDownColor: '#F6465D',
        wickUpColor: '#0ECB81',
        wickDownColor: '#F6465D',
      });
      // Using v5 addSeries for Histogram
      vSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
    } else {
      // v5 API
      cSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#0ECB81',
        downColor: '#F6465D',
        borderUpColor: '#0ECB81',
        borderDownColor: '#F6465D',
        wickUpColor: '#0ECB81',
        wickDownColor: '#F6465D',
      });
      vSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: 'volume',
      });
    }

    try {
      chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    } catch (e) { console.error('BotPanel config update failed', e); }

    chartRef.current = chart;
    candleSeriesRef.current = cSeries;
    volumeSeriesRef.current = vSeries;

    const resizeObserver = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight || 400,
        });
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, []);

  const lastSymbolRef = useRef<string>(symbol);
  const firstDataLoadedRef = useRef<boolean>(false);

  if (lastSymbolRef.current !== symbol) {
    lastSymbolRef.current = symbol;
    firstDataLoadedRef.current = false;
  }

  // Push candle data
  useEffect(() => {
    if (!candleSeriesRef.current || candles.length === 0) return;

    // Deduplicate candles by time to prevent lightweight-charts from crashing
    const uniqueCandlesMap = new Map();
    candles.forEach(c => uniqueCandlesMap.set(c.time, c));
    
    const sorted = Array.from(uniqueCandlesMap.values())
      .sort((a, b) => a.time - b.time)
      .map(c => ({ ...c, time: c.time as Time }));

    try {
      candleSeriesRef.current.setData(sorted);

      if (volumeSeriesRef.current) {
        volumeSeriesRef.current.setData(
          sorted.map(c => ({
            time: c.time,
            value: (c as Candle).volume,
            color: (c as Candle).close >= (c as Candle).open ? '#0ECB8133' : '#F6465D33',
          }))
        );
      }

      if (!firstDataLoadedRef.current) {
        chartRef.current?.timeScale().scrollToRealTime();
        firstDataLoadedRef.current = true;
      }
    } catch (e) {
      console.error('Failed to set chart data', e);
    }
  }, [candles]);

  return (
    <div className="chart-wrapper">
      <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: 380 }} />
    </div>
  );
});
