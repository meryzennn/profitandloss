"use client";

import React, { useEffect, useId, useMemo, useRef } from "react";

declare global {
  interface Window {
    TradingView?: any;
  }
}

type Props = {
  tvSymbol: string;
  interval?: string; // "D", "W", "1", "60", etc
  theme?: "dark" | "light";
  /** ✅ boleh string/number, biar bisa pakai selected.symbol */
  resetKey?: string | number;
};

let tvScriptLoading: Promise<void> | null = null;

function loadTradingViewScript() {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.TradingView?.widget) return Promise.resolve();

  if (!tvScriptLoading) {
    tvScriptLoading = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[data-tv="true"]'
      );
      if (existing) {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () =>
          reject(new Error("Failed to load tv.js"))
        );
        return;
      }

      const s = document.createElement("script");
      s.src = "https://s3.tradingview.com/tv.js";
      s.async = true;
      s.dataset.tv = "true";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load tv.js"));
      document.head.appendChild(s);
    });
  }

  return tvScriptLoading;
}

export default function StockChartTV({
  tvSymbol,
  interval = "D",
  theme = "dark",
  resetKey,
}: Props) {
  const reactId = useId(); // ✅ stabil SSR/CSR
  const containerId = useMemo(
    () => `tv_${reactId.replace(/:/g, "_")}`,
    [reactId]
  );

  const widgetRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      await loadTradingViewScript();
      if (cancelled) return;

      // cleanup lama
      try {
        widgetRef.current?.remove?.();
      } catch {}
      widgetRef.current = null;

      const el = document.getElementById(containerId);
      if (!el) return;
      el.innerHTML = "";

      // init widget baru
      // Docs: https://www.tradingview.com/widget/advanced-chart/
      widgetRef.current = new window.TradingView.widget({
        container_id: containerId,
        autosize: true,
        symbol: tvSymbol,
        interval,
        timezone: "Asia/Jakarta",
        locale: "id",
        theme,
        style: "1",
        hide_top_toolbar: false,
        hide_side_toolbar: true,
        allow_symbol_change: false,
        save_image: false,
        withdateranges: true,
        details: false,
        hotlist: false,
        calendar: false,
        show_popup_button: false,
        studies: [],
      });
    }

    init();

    return () => {
      cancelled = true;
      try {
        widgetRef.current?.remove?.();
      } catch {}
      widgetRef.current = null;

      const el = document.getElementById(containerId);
      if (el) el.innerHTML = "";
    };
    // ✅ resetKey boleh string/number, jadi aman
  }, [containerId, tvSymbol, interval, theme, resetKey]);

  return (
    <div className="h-[420px] w-full overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
      <div id={containerId} className="h-full w-full" />
    </div>
  );
}
