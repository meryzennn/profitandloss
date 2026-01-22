"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import StockChart, { type Candle } from "./StockChart";
import PnLCalculator from "./PnLCalculator";
import ThemeToggle from "./ThemeToggle";
import MarketTicker from "./MarketTicker";
import { formatNumber } from "../lib/number";

type StockItem = { symbol: string; name: string; exch: string };

type ChartResponse = {
  symbol: string;
  range: string;
  interval: string;
  lastClose: number | null;
  candles: Candle[];
};

type NewsItem = {
  title: string;
  source: string;
  url: string;
  publishedAt: number | null;
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
};

function useDebounced<T>(value: T, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function hashColor(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return `hsl(${hue} 70% 45%)`;
}

function TickerAvatar({ symbol }: { symbol: string }) {
  const base = symbol.replace(".JK", "").replace("^", "");
  const bg = hashColor(base);
  return (
    <div
      className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white"
      style={{ background: bg }}
    >
      {base.slice(0, 4)}
    </div>
  );
}

function toTvSlug(name: string) {
  return (name || "")
    .toLowerCase()
    .replace(/\bpt\b/g, "")
    .replace(/\btbk\b/g, "")
    .replace(/\b(persero)\b/g, "")
    .replace(/[()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function TvLogo({
  symbol,
  name,
  size = 36,
}: {
  symbol: string;
  name: string;
  size?: number;
}) {
  if (symbol === "^JKSE") {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/20 text-xs font-bold text-sky-200 border border-sky-500/20">
        IHSG
      </div>
    );
  }

  const base = symbol.replace(".JK", "");
  const slug1 = useMemo(() => toTvSlug(name), [name]);
  const slug2 = useMemo(() => base.toLowerCase(), [base]);
  const [src, setSrc] = useState<string | null>(
    slug1 ? `https://s3-symbol-logo.tradingview.com/${slug1}--big.svg` : null
  );
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    const s1 = slug1
      ? `https://s3-symbol-logo.tradingview.com/${slug1}--big.svg`
      : null;
    setSrc(s1);
    setStage(0);
  }, [slug1, symbol]);

  if (!src) return <TickerAvatar symbol={symbol} />;

  return (
    <div className="flex h-9 w-9 items-center justify-center">
      <img
        src={src}
        alt={`${symbol} logo`}
        width={size}
        height={size}
        style={{ objectFit: "contain" }}
        onError={() => {
          if (stage === 0) {
            setStage(1);
            setSrc(`https://s3-symbol-logo.tradingview.com/${slug2}--big.svg`);
          } else {
            setStage(2);
            setSrc(null);
          }
        }}
      />
      {stage === 2 && <TickerAvatar symbol={symbol} />}
    </div>
  );
}

function NewsSkeleton() {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="shimmer h-4 w-3/4" />
      <div className="shimmer mt-2 h-3 w-1/2" />
    </div>
  );
}

const dtJakarta = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
function formatJakarta(ms: number | null) {
  if (!ms) return "-";
  return dtJakarta.format(new Date(ms));
}

function formatSigned(n: number, digits = 2) {
  const s = n >= 0 ? "+" : "";
  return s + formatNumber(n, digits);
}

const IHSG_ITEM: StockItem = {
  symbol: "^JKSE",
  name: "IHSG (IDX Composite)",
  exch: "IDX",
};

export default function PnLDashboard() {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query, 220);

  const [selected, setSelected] = useState<StockItem | null>(null);
  const [range, setRange] = useState<"1mo" | "3mo" | "6mo" | "1y" | "5y">(
    "6mo"
  );

  const [openSuggest, setOpenSuggest] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!searchWrapRef.current) return;
      if (!searchWrapRef.current.contains(e.target as Node))
        setOpenSuggest(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const { data: searchData, isLoading: searchLoading } = useSWR<{
    quotes: StockItem[];
  }>(
    debouncedQuery
      ? `/api/yahoo/search?q=${encodeURIComponent(debouncedQuery)}`
      : null,
    fetcher
  );

  const popular: StockItem[] = useMemo(
    () => [
      IHSG_ITEM,
      { symbol: "BBCA.JK", name: "PT Bank Central Asia Tbk", exch: "IDX" },
      { symbol: "BBRI.JK", name: "PT Bank Rakyat Indonesia Tbk", exch: "IDX" },
      { symbol: "BMRI.JK", name: "PT Bank Mandiri Tbk", exch: "IDX" },
      { symbol: "TLKM.JK", name: "PT Telkom Indonesia Tbk", exch: "IDX" },
      { symbol: "ASII.JK", name: "Astra International Tbk", exch: "IDX" },
    ],
    []
  );

  const suggestions: StockItem[] = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const base = (searchData?.quotes ?? []).filter((x) =>
      x.symbol.endsWith(".JK")
    );

    const wantsIhsg =
      q.includes("ihsg") || q.includes("jkse") || q.includes("idx composite");
    const withIHSG = wantsIhsg ? [IHSG_ITEM, ...base] : base;

    if (!q) return popular;

    const map = new Map<string, StockItem>();
    for (const it of withIHSG) map.set(it.symbol, it);
    if (wantsIhsg) map.set(IHSG_ITEM.symbol, IHSG_ITEM);

    return Array.from(map.values()).slice(0, 12);
  }, [debouncedQuery, searchData, popular]);

  const chartKey = selected
    ? `/api/yahoo/chart?symbol=${encodeURIComponent(
        selected.symbol
      )}&range=${range}&interval=1d`
    : null;

  const { data: chartData, isLoading: chartLoading } = useSWR<ChartResponse>(
    chartKey,
    fetcher
  );
  const candles = chartData?.candles ?? [];
  const lastClose = chartData?.lastClose ?? null;

  const prevClose =
    candles.length >= 2 ? candles[candles.length - 2].close : null;
  const change =
    lastClose != null && prevClose != null ? lastClose - prevClose : null;
  const changePct =
    lastClose != null && prevClose != null && prevClose !== 0
      ? (change! / prevClose) * 100
      : null;

  const isUp = (change ?? 0) >= 0;
  const changeColor = isUp ? "text-emerald-400" : "text-rose-400";
  const changeBg = isUp ? "bg-emerald-500/10" : "bg-rose-500/10";

  const newsKey = useMemo(() => {
    // default: general + IPO biar update IPO terbaru juga
    if (!selected) {
      const q = `saham indonesia bursa idx (IPO OR pencatatan OR listing OR emiten)`;
      return `/api/news?q=${encodeURIComponent(q)}`;
    }

    if (selected.symbol === "^JKSE") {
      const q = `IHSG OR "IDX Composite" saham (IPO OR emiten OR bursa)`;
      return `/api/news?q=${encodeURIComponent(q)}`;
    }

    const ticker = selected.symbol.replace(".JK", "");
    const cleanName = selected.name
      .replace(/\bTbk\.?\b/gi, "")
      .replace(/\bPT\b/gi, "")
      .trim();

    // base query: ticker + company name + saham + IDX
    let q = `"${ticker}" saham "${cleanName}" (IDX OR bursa OR emiten)`;

    // khusus ticker yang ambigu (BUMI = earth)
    if (ticker.toUpperCase() === "BUMI") {
      q += " -planet -matahari -sun -earth -astronomi -galaksi -tabrakan";
    }

    return `/api/news?q=${encodeURIComponent(q)}`;
  }, [selected]);

  const { data: newsData, isLoading: newsLoading } = useSWR<{
    query: string;
    news: NewsItem[];
  }>(newsKey, fetcher);

  return (
    <main
      className={[
        "min-h-screen",
        "bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.12),transparent_55%)]",
        "dark:bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.10),transparent_55%)]",
        "mx-auto max-w-5xl px-4 py-8",
      ].join(" ")}
    >
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
            IDX Chart • PNL • News
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Chart di atas, kalkulator di bawah chart, news di bawah kalkulator.
          </p>
        </div>
        <ThemeToggle />
      </div>

      {/* ✅ Running text ticker di header */}
      <div className="mb-6">
        <MarketTicker />
      </div>

      {/* SEARCH + CHART */}
      <section className="rounded-2xl border border-neutral-200 bg-white/70 p-5 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/60">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <div ref={searchWrapRef}>
            <label className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
              Cari saham IDX
            </label>

            <div className="mt-2 flex items-center gap-2">
              {selected ? (
                <TvLogo symbol={selected.symbol} name={selected.name} />
              ) : null}

              <div className="relative w-full">
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOpenSuggest(true);
                  }}
                  onFocus={() => setOpenSuggest(true)}
                  placeholder="Ketik: BBCA / TLKM / IHSG ..."
                  className="w-full rounded-xl border border-neutral-200 bg-white/80 px-4 py-3 text-base outline-none ring-offset-2 focus:ring-2 focus:ring-neutral-900/20 dark:border-neutral-800 dark:bg-neutral-950/70 dark:text-neutral-100 dark:focus:ring-neutral-100/10"
                  inputMode="search"
                />

                <button
                  type="button"
                  onClick={() => setOpenSuggest((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg border border-neutral-200 bg-white/90 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-50 active:scale-[0.98] transition dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  title="Toggle list"
                >
                  {openSuggest ? "▲" : "▼"}
                </button>

                {openSuggest && (
                  <div className="animate-fade-up absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-lg dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="flex items-center justify-between px-3 py-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span>
                        {searchLoading
                          ? "Searching..."
                          : debouncedQuery.trim()
                          ? "Hasil"
                          : "Popular"}
                      </span>
                      {selected ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(null);
                            setQuery("");
                            setOpenSuggest(false);
                          }}
                          className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs hover:bg-neutral-50 active:scale-[0.98] transition dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                        >
                          Clear
                        </button>
                      ) : null}
                    </div>

                    <div className="max-h-72 overflow-auto">
                      {suggestions.map((it) => (
                        <button
                          key={it.symbol}
                          type="button"
                          onClick={() => {
                            setSelected(it);
                            setQuery(
                              it.symbol === "^JKSE"
                                ? "IHSG"
                                : it.symbol.replace(".JK", "")
                            );
                            setOpenSuggest(false);
                          }}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-neutral-50 active:bg-neutral-100 transition dark:hover:bg-neutral-900 dark:active:bg-neutral-800"
                        >
                          <TvLogo symbol={it.symbol} name={it.name} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-neutral-900 dark:text-neutral-100">
                                {it.symbol}
                              </span>
                              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                                {it.exch}
                              </span>
                            </div>
                            <div className="truncate text-xs text-neutral-600 dark:text-neutral-400">
                              {it.name}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {selected ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    setQuery("");
                    setOpenSuggest(false);
                  }}
                  className="h-12 w-12 rounded-xl border border-neutral-200 bg-white/80 text-sm text-neutral-700 hover:bg-neutral-50 active:scale-[0.98] transition dark:border-neutral-800 dark:bg-neutral-950/70 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  title="Clear selected"
                >
                  ✕
                </button>
              ) : null}
            </div>

            <div className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              {selected
                ? `${selected.symbol} — ${selected.name}`
                : "Belum pilih. News tampil general saham Indonesia."}
            </div>
          </div>

          <div className="md:justify-self-end">
            <label className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
              Range
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["1mo", "3mo", "6mo", "1y", "5y"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={[
                    "rounded-xl border px-3 py-2 text-sm transition active:scale-[0.98]",
                    range === r
                      ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-200 dark:bg-neutral-100 dark:text-neutral-900"
                      : "border-neutral-200 bg-white/80 text-neutral-800 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-200 dark:hover:bg-neutral-800",
                  ].join(" ")}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="mt-3 rounded-2xl border border-neutral-200 bg-white/70 p-4 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/50">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    Last close
                  </div>
                  <div className="mt-1 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                    {lastClose != null
                      ? formatNumber(lastClose, 2)
                      : selected
                      ? chartLoading
                        ? "Loading..."
                        : "-"
                      : "-"}
                  </div>
                </div>

                {change != null && changePct != null ? (
                  <div className={`rounded-xl px-3 py-2 ${changeBg}`}>
                    <div className={`text-sm font-semibold ${changeColor}`}>
                      {isUp ? "▲" : "▼"} {formatSigned(change, 2)}
                    </div>
                    <div className={`text-xs ${changeColor}`}>
                      {formatSigned(changePct, 2)}%
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    {selected ? (chartLoading ? "…" : "No Δ") : "—"}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <StockChart candles={candles} loading={!!selected && chartLoading} />
        </div>
      </section>

      <div className="mt-6">
        <PnLCalculator
          currentPrice={lastClose ?? undefined}
          symbol={selected?.symbol}
        />
      </div>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white/70 p-5 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/60">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50">
            News
          </h2>
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            {selected
              ? selected.symbol === "^JKSE"
                ? "IHSG"
                : selected.symbol
              : "Indonesia"}{" "}
            {newsLoading ? "• loading..." : ""}
          </div>
        </div>

        {newsLoading ? (
          <div className="grid gap-3">
            <NewsSkeleton />
            <NewsSkeleton />
            <NewsSkeleton />
            <NewsSkeleton />
            <NewsSkeleton />
          </div>
        ) : (
          <div className="grid gap-3">
            {(newsData?.news ?? []).slice(0, 12).map((n) => (
              <a
                key={n.url}
                href={n.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-neutral-200 bg-white/80 p-4 hover:bg-neutral-50 active:scale-[0.99] transition dark:border-neutral-800 dark:bg-neutral-950/60 dark:hover:bg-neutral-800"
              >
                <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  {n.title}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                  <span>{n.source}</span>
                  <span>•</span>
                  <span>{formatJakarta(n.publishedAt)}</span>
                </div>
              </a>
            ))}

            {(newsData?.news?.length ?? 0) === 0 && (
              <div className="text-sm text-neutral-500 dark:text-neutral-400">
                Belum ada news kebaca untuk query ini.
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
