"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    TradingView?: any;
  }
}

type Props = {
  tvSymbol: string; // e.g. "IDX:BBCA" or "IDX:COMPOSITE"
  theme: "light" | "dark";
};

export default function TradingViewChart({ tvSymbol, theme }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const loadScript = () =>
      new Promise<void>((resolve) => {
        if (window.TradingView) return resolve();
        const s = document.createElement("script");
        s.src = "https://s3.tradingview.com/tv.js";
        s.async = true;
        s.onload = () => resolve();
        document.head.appendChild(s);
      });

    const mount = async () => {
      await loadScript();
      if (!containerRef.current || !window.TradingView) return;

      // reset
      containerRef.current.innerHTML = "";
      widgetRef.current = new window.TradingView.widget({
        symbol: tvSymbol,
        interval: "D",
        autosize: true,
        container_id: containerRef.current.id,
        theme: theme === "dark" ? "dark" : "light",
        locale: "id",
        style: "1",
        hide_top_toolbar: true,
        allow_symbol_change: false,
        withdateranges: true,
        enable_publishing: false,
        save_image: false,
      });
    };

    mount();
  }, [tvSymbol, theme]);

  return (
    <div className="h-[360px] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <div ref={containerRef} id="tv-chart" className="h-full w-full" />
    </div>
  );
}
