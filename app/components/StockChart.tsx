"use client";

import React, { useEffect, useMemo, useRef, useId } from "react";

declare global {
  interface Window {
    TradingView?: any;
    __TV_SCRIPT_PROMISE__?: Promise<void>;
  }
}

type TVInterval = "1" | "5" | "15" | "60" | "D" | "W" | "M";

export default function StockChart({
  tvSymbol,
  interval,
  theme,
  resetKey,
}: {
  tvSymbol: string; // IDX:BBCA, IDX:COMPOSITE
  interval: TVInterval;
  theme: "light" | "dark";
  resetKey: number;
}) {
  const reactId = useId(); // ✅ stable between server & client
  const containerId = useMemo(() => {
    // useId biasanya ada ":" -> bersihin biar valid id
    const clean = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
    return `tv_${clean}`;
  }, [reactId]);

  const widgetRef = useRef<any>(null);

  const loadScript = () => {
    if (window.__TV_SCRIPT_PROMISE__) return window.__TV_SCRIPT_PROMISE__;
    window.__TV_SCRIPT_PROMISE__ = new Promise<void>((resolve) => {
      if (window.TradingView) return resolve();
      const s = document.createElement("script");
      s.src = "https://s3.tradingview.com/tv.js";
      s.async = true;
      s.onload = () => resolve();
      document.head.appendChild(s);
    });
    return window.__TV_SCRIPT_PROMISE__;
  };

  useEffect(() => {
    let alive = true;

    const mount = async () => {
      await loadScript();
      if (!alive || !window.TradingView) return;

      // cleanup old widget
      try {
        widgetRef.current?.remove?.();
      } catch {}
      widgetRef.current = null;

      const el = document.getElementById(containerId);
      if (!el) return;
      el.innerHTML = "";

      widgetRef.current = new window.TradingView.widget({
        autosize: true,
        symbol: tvSymbol,
        interval,
        timezone: "Asia/Jakarta",
        locale: "id",
        theme: theme === "dark" ? "dark" : "light",
        style: "1",
        container_id: containerId,

        allow_symbol_change: false,
        withdateranges: true,
        hide_top_toolbar: true,
        hide_side_toolbar: true,
        hide_legend: true,
        hide_volume: true,
        details: false,
        calendar: false,

        enable_publishing: false,
        save_image: false,

        // optional: ilangin beberapa UI noisy
        disabled_features: [
          "header_symbol_search",
          "symbol_search_hot_key",
          "header_compare",
          "header_screenshot",
          "header_fullscreen_button",
          "header_settings",
          "use_localstorage_for_settings",
        ],
      });
    };

    mount();

    return () => {
      alive = false;
      try {
        widgetRef.current?.remove?.();
      } catch {}
      widgetRef.current = null;
    };
  }, [tvSymbol, interval, theme, resetKey, containerId]);

  return (
    <div className="h-[420px] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <div id={containerId} className="h-full w-full" />
    </div>
  );
}
