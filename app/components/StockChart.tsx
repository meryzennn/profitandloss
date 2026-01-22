"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as LW from "lightweight-charts";

export type Candle = {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export default function StockChart({
  candles,
  loading,
}: {
  candles: Candle[];
  loading?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<any>(null);
  const candleSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);

  const candleData = useMemo(
    () =>
      candles.map((c) => ({
        time: c.time as any,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    [candles]
  );

  const volData = useMemo(
    () =>
      candles.map((c, idx) => {
        const prev = idx > 0 ? candles[idx - 1].close : c.open;
        const up = c.close >= prev;
        return {
          time: c.time as any,
          value: c.volume ?? 0,
          color: up ? "rgba(16,185,129,0.35)" : "rgba(244,63,94,0.35)",
        };
      }),
    [candles]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart: any = LW.createChart(el, {
      width: el.clientWidth,
      height: 360,
      layout: { background: { color: "transparent" }, textColor: "#a3a3a3" },
      grid: {
        vertLines: { color: "rgba(0,0,0,0.06)" },
        horzLines: { color: "rgba(0,0,0,0.06)" },
      },
      rightPriceScale: { borderColor: "rgba(0,0,0,0.08)" },
      timeScale: { borderColor: "rgba(0,0,0,0.08)" },
    });

    // candlestick series
    let cs: any = null;
    if (typeof chart.addCandlestickSeries === "function") {
      cs = chart.addCandlestickSeries({
        upColor: "#10b981",
        downColor: "#f43f5e",
        wickUpColor: "#10b981",
        wickDownColor: "#f43f5e",
        borderVisible: false,
      });
    } else if (
      typeof chart.addSeries === "function" &&
      (LW as any).CandlestickSeries
    ) {
      cs = chart.addSeries((LW as any).CandlestickSeries, {
        upColor: "#10b981",
        downColor: "#f43f5e",
        wickUpColor: "#10b981",
        wickDownColor: "#f43f5e",
        borderVisible: false,
      });
    } else if (typeof chart.addBarSeries === "function") {
      cs = chart.addBarSeries();
    }

    // volume series
    let vs: any = null;
    if (typeof chart.addHistogramSeries === "function") {
      vs = chart.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "",
      });
    } else if (
      typeof chart.addSeries === "function" &&
      (LW as any).HistogramSeries
    ) {
      vs = chart.addSeries((LW as any).HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "",
      });
    }

    if (vs?.priceScale) {
      vs.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    }

    chartRef.current = chart;
    candleSeriesRef.current = cs;
    volumeSeriesRef.current = vs;

    const ro = new ResizeObserver(() =>
      chart.applyOptions({ width: el.clientWidth })
    );
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const cs = candleSeriesRef.current;
    const vs = volumeSeriesRef.current;
    if (!chart || !cs) return;

    cs.setData(candleData);
    if (vs) vs.setData(volData);
    chart.timeScale?.fitContent?.();
  }, [candleData, volData]);

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
      {loading ? (
        <div className="h-[360px] w-full animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-800" />
      ) : (
        <div ref={containerRef} className="w-full" />
      )}

      {!loading && candles.length === 0 && (
        <div className="px-2 pb-2 pt-2 text-sm text-neutral-500 dark:text-neutral-400">
          Belum ada data chart. Pilih saham dulu.
        </div>
      )}
    </div>
  );
}
