"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as lwc from "lightweight-charts";

type Candle = {
  time: number; // seconds epoch
  open: number;
  high: number;
  low: number;
  close: number;
};

export default function PriceChart({
  candles,
  loading,
  resetKey,
  theme,
  priceDigits = 0, // saham 0, IHSG 2
}: {
  candles: Candle[];
  loading?: boolean;
  resetKey: number;
  theme: "light" | "dark";
  priceDigits?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<lwc.IChartApi | null>(null);
  const seriesRef = useRef<any>(null);

  const [hover, setHover] = useState<{
    o?: number;
    h?: number;
    l?: number;
    c?: number;
  } | null>(null);

  const mapped = useMemo(() => {
    return (candles ?? []).map((c) => ({
      time: c.time as lwc.UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));
  }, [candles]);

  const nf = useMemo(() => {
    return new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: priceDigits,
      maximumFractionDigits: priceDigits,
    });
  }, [priceDigits]);

  useEffect(() => {
    if (!containerRef.current) return;

    // cleanup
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
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
      },
      grid: {
        vertLines: {
          color: isDark ? "rgba(148,163,184,0.10)" : "rgba(15,23,42,0.07)",
        },
        horzLines: {
          color: isDark ? "rgba(148,163,184,0.10)" : "rgba(15,23,42,0.07)",
        },
      },
      crosshair: {
        mode: lwc.CrosshairMode.Normal,
        vertLine: {
          color: isDark ? "rgba(148,163,184,0.35)" : "rgba(15,23,42,0.25)",
          width: 1,
        },
        horzLine: {
          color: isDark ? "rgba(148,163,184,0.35)" : "rgba(15,23,42,0.25)",
          width: 1,
        },
      },
      rightPriceScale: {
        borderColor: isDark ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.12)",
        entireTextOnly: true,
      },
      timeScale: {
        borderColor: isDark ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.12)",
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 8,
        barSpacing: 10,
        minBarSpacing: 3,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
      localization: {
        locale: "id-ID",
        priceFormatter: (p: number) => nf.format(p),
      },
    });

    const candleOpts = {
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderUpColor: "#22c55e",
      borderDownColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
      priceLineVisible: true,
      lastValueVisible: true,
    };

    // compat v5 addSeries / v4 addCandlestickSeries
    const chartAny = chart as any;
    let series: any = null;

    if (typeof chartAny.addSeries === "function") {
      const CandleDef = (lwc as any).CandlestickSeries;
      try {
        if (CandleDef) series = chartAny.addSeries(CandleDef, candleOpts);
      } catch {}
      try {
        if (!series) series = chartAny.addSeries("Candlestick", candleOpts);
      } catch {}
    }

    if (!series && typeof chartAny.addCandlestickSeries === "function") {
      series = chartAny.addCandlestickSeries(candleOpts);
    }

    if (!series) {
      chart.remove();
      throw new Error("Cannot create candlestick series");
    }

    chartRef.current = chart;
    seriesRef.current = series;

    series.setData(mapped);
    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param: any) => {
      if (!param || !param.time || !param.seriesData) {
        setHover(null);
        return;
      }
      const d = param.seriesData.get(seriesRef.current);
      if (!d) {
        setHover(null);
        return;
      }
      setHover({ o: d.open, h: d.high, l: d.low, c: d.close });
    });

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, nf]);

  useEffect(() => {
    if (!seriesRef.current) return;
    seriesRef.current.setData(mapped);
  }, [mapped]);

  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.timeScale().fitContent();
  }, [resetKey]);

  const last = candles?.length ? candles[candles.length - 1] : null;

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <div ref={containerRef} className="h-full w-full" />

      {/* OHLC mini */}
      <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-neutral-200 bg-white/80 px-3 py-2 text-xs text-neutral-700 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/70 dark:text-neutral-200">
        {hover?.c != null ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <span>O {nf.format(hover.o ?? 0)}</span>
            <span>H {nf.format(hover.h ?? 0)}</span>
            <span>L {nf.format(hover.l ?? 0)}</span>
            <span className="font-semibold">C {nf.format(hover.c ?? 0)}</span>
          </div>
        ) : last ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1 opacity-80">
            <span>O {nf.format(last.open)}</span>
            <span>H {nf.format(last.high)}</span>
            <span>L {nf.format(last.low)}</span>
            <span className="font-semibold">C {nf.format(last.close)}</span>
          </div>
        ) : (
          <span className="opacity-70">—</span>
        )}
      </div>

      {loading ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/10 text-sm text-neutral-700 dark:bg-black/20 dark:text-neutral-200">
          Loading chart...
        </div>
      ) : null}

      {!loading && (candles?.length ?? 0) === 0 ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-neutral-500 dark:text-neutral-400">
          Data chart belum tersedia.
        </div>
      ) : null}
    </div>
  );
}
