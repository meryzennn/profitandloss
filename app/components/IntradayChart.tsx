"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as lwc from "lightweight-charts";

type Candle = {
  time: number; // seconds epoch
  open: number;
  high: number;
  low: number;
  close: number;
};

export default function IntradayChart({
  candles,
  loading,
  resetKey,
  theme,
}: {
  candles: Candle[];
  loading?: boolean;
  resetKey: number;
  theme: "light" | "dark";
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<lwc.IChartApi | null>(null);
  const seriesRef = useRef<any>(null);

  const mapped = useMemo(() => {
    return (candles ?? []).map((c) => ({
      time: c.time as lwc.UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
  }, [candles]);

  useEffect(() => {
    if (!containerRef.current) return;

    // cleanup old
    try {
      chartRef.current?.remove();
    } catch {}
    chartRef.current = null;
    seriesRef.current = null;

    const isDark = theme === "dark";

    const chart = lwc.createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: 420,
      layout: {
        background: { color: isDark ? "#0b0f16" : "#ffffff" },
        textColor: isDark ? "#cbd5e1" : "#0f172a",
      },
      grid: {
        vertLines: {
          color: isDark ? "rgba(148,163,184,0.10)" : "rgba(15,23,42,0.08)",
        },
        horzLines: {
          color: isDark ? "rgba(148,163,184,0.10)" : "rgba(15,23,42,0.08)",
        },
      },
      crosshair: { mode: lwc.CrosshairMode.Normal },
      rightPriceScale: {
        borderColor: isDark ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.12)",
      },
      timeScale: {
        borderColor: isDark ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.12)",
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    // ✅ v5: addSeries(...) | v4: addCandlestickSeries / addBarSeries
    const chartAny = chart as any;

    const candleOpts = {
      upColor: "#10b981",
      downColor: "#f43f5e",
      borderUpColor: "#10b981",
      borderDownColor: "#f43f5e",
      wickUpColor: "#10b981",
      wickDownColor: "#f43f5e",
    };

    const barOpts = {
      upColor: "#10b981",
      downColor: "#f43f5e",
      thinBars: true,
    };

    let series: any = null;

    if (typeof chartAny.addSeries === "function") {
      // kemungkinan 1: addSeries(SeriesDefinition, opts)
      const CandleDef = (lwc as any).CandlestickSeries;
      const BarDef = (lwc as any).BarSeries;

      try {
        if (CandleDef) series = chartAny.addSeries(CandleDef, candleOpts);
      } catch {}

      try {
        if (!series && BarDef) series = chartAny.addSeries(BarDef, barOpts);
      } catch {}

      // kemungkinan 2: addSeries("Candlestick"|"Bar", opts)
      try {
        if (!series) series = chartAny.addSeries("Candlestick", candleOpts);
      } catch {}

      try {
        if (!series) series = chartAny.addSeries("Bar", barOpts);
      } catch {}
    }

    // fallback old API
    if (!series && typeof chartAny.addCandlestickSeries === "function") {
      series = chartAny.addCandlestickSeries(candleOpts);
    }
    if (!series && typeof chartAny.addBarSeries === "function") {
      series = chartAny.addBarSeries(barOpts);
    }

    // kalau tetap null, bikin error yang jelas
    if (!series) {
      chart.remove();
      throw new Error(
        "Cannot create series: unsupported lightweight-charts API"
      );
    }

    chartRef.current = chart;
    seriesRef.current = series;

    series.setData(mapped);
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => {
      if (!containerRef.current || !chartRef.current) return;
      chartRef.current.applyOptions({
        width: containerRef.current.clientWidth,
      });
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      try {
        chart.remove();
      } catch {}
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [theme]); // re-init on theme

  // update data
  useEffect(() => {
    if (!seriesRef.current) return;
    seriesRef.current.setData(mapped);
  }, [mapped]);

  // resetKey => fit
  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.timeScale().fitContent();
  }, [resetKey]);

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <div ref={containerRef} className="h-full w-full" />

      {loading ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/10 text-sm text-neutral-700 dark:bg-black/20 dark:text-neutral-200">
          Loading chart...
        </div>
      ) : null}

      {!loading && (candles?.length ?? 0) === 0 ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-neutral-500 dark:text-neutral-400">
          Data intraday belum tersedia untuk simbol ini.
        </div>
      ) : null}
    </div>
  );
}
