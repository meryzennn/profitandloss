"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Script from "next/script";

declare global {
  interface Window {
    TradingView?: any;
  }
}

type Props = {
  tvSymbol: string; // "IDX:BBCA" / "IDX:COMPOSITE"
  interval: "D" | "W" | "M";
  theme: "light" | "dark";
  resetKey: number;
};

export default function StockChartTV({
  tvSymbol,
  interval,
  theme,
  resetKey,
}: Props) {
  const rid = useId();
  const containerId = `tv_${rid.replace(/:/g, "_")}`;
  const mounted = useRef(false);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const el = document.getElementById(containerId);
    if (el) el.innerHTML = "";

    let cancelled = false;

    const init = () => {
      if (cancelled) return;
      if (!window.TradingView) return;

      // clear container
      const c = document.getElementById(containerId);
      if (c) c.innerHTML = "";

      new window.TradingView.widget({
        autosize: true,
        symbol: tvSymbol,
        interval,
        timezone: "Asia/Jakarta",
        theme: theme === "dark" ? "dark" : "light",
        style: "1",
        locale: "id",
        enable_publishing: false,
        allow_symbol_change: false,
        hide_top_toolbar: true,
        hide_side_toolbar: true,
        withdateranges: true,
        details: false,
        hotlist: false,
        calendar: false,
        save_image: false,
        container_id: containerId,
      });
    };

    const t = window.setInterval(() => {
      if (window.TradingView) {
        window.clearInterval(t);
        init();
      }
    }, 200);

    init();

    return () => {
      cancelled = true;
      window.clearInterval(t);
      const el2 = document.getElementById(containerId);
      if (el2) el2.innerHTML = "";
    };
  }, [containerId, tvSymbol, interval, theme, resetKey]);

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <Script
        src="https://s3.tradingview.com/tv.js"
        strategy="afterInteractive"
        onLoad={() => {
          if (mounted.current) setScriptReady(true);
        }}
      />
      <div id={containerId} className="h-full w-full" />
      {!scriptReady ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/10 text-sm text-neutral-700 dark:bg-black/20 dark:text-neutral-200">
          Loading TradingView...
        </div>
      ) : null}
    </div>
  );
}
