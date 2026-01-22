"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";

import MarketTicker from "./MarketTicker";
import PnLCalculator from "./PnLCalculator";
import StockChartTV from "@/app/components/StockChartTV";

type StockItem = { symbol: string; name: string; exch: string };

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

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
  finalUrl: string;
  publishedAt: number | null;
  thumbnail: string | null;
  favicon: string | null;
  domain: string | null;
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

function toTvSymbol(sym: string) {
  if (sym === "^JKSE") return "IDX:COMPOSITE";
  const base = sym.replace(".JK", "");
  return `IDX:${base}`;
}

function toStockQuery(sym: string, name: string) {
  if (sym === "^JKSE")
    return `IHSG IDX saham indonesia (IPO OR emiten OR bursa)`;
  const ticker = sym.replace(".JK", "");
  const cleanName = name
    .replace(/\bTbk\.?\b/gi, "")
    .replace(/\bPT\b/gi, "")
    .trim();

  let q = `"${ticker}" saham "${cleanName}" (IDX OR bursa OR emiten OR IHSG)`;
  if (ticker.toUpperCase() === "BUMI")
    q += " -planet -matahari -sun -earth -astronomi -galaksi -tabrakan";
  return q;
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

function hashColor(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return `hsl(${hue} 70% 45%)`;
}

function FallbackAvatar({ label }: { label: string }) {
  const bg = hashColor(label);
  return (
    <div
      className="flex h-9 w-9 items-center justify-center rounded-md text-[11px] font-bold text-white"
      style={{ background: bg }}
    >
      {label.slice(0, 4)}
    </div>
  );
}

function TvLogo({ symbol, name }: { symbol: string; name: string }) {
  if (symbol === "^JKSE") {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-md border border-sky-500/20 bg-sky-500/20 text-[11px] font-bold text-sky-200">
        IHSG
      </div>
    );
  }

  const base = symbol.replace(".JK", "");
  const slug1 = toTvSlug(name);
  const slug2 = base.toLowerCase();

  const [src, setSrc] = useState<string | null>(
    slug1 ? `https://s3-symbol-logo.tradingview.com/${slug1}--big.svg` : null
  );
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setSrc(
      slug1 ? `https://s3-symbol-logo.tradingview.com/${slug1}--big.svg` : null
    );
    setStage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  if (!src) return <FallbackAvatar label={base} />;

  return (
    <div className="flex h-9 w-9 items-center justify-center">
      <img
        src={src}
        alt=""
        className="h-9 w-9 object-contain"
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
      {stage === 2 ? <FallbackAvatar label={base} /> : null}
    </div>
  );
}

function NewsSkeleton() {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white/80 p-4 dark:border-neutral-800 dark:bg-neutral-950/60">
      <div className="shimmer h-4 w-2/3" />
      <div className="shimmer mt-2 h-3 w-1/3" />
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

type TF = "1W" | "1M" | "3M" | "6M" | "1Y" | "5Y";

const TF_TV_INTERVAL: Record<TF, "D" | "W" | "M"> = {
  "1W": "D",
  "1M": "D",
  "3M": "D",
  "6M": "D",
  "1Y": "W",
  "5Y": "W",
};

const TF_YAHOO: Record<TF, { range: string; interval: string }> = {
  "1W": { range: "5d", interval: "1d" },
  "1M": { range: "1mo", interval: "1d" },
  "3M": { range: "3mo", interval: "1d" },
  "6M": { range: "6mo", interval: "1d" },
  "1Y": { range: "1y", interval: "1d" },
  "5Y": { range: "5y", interval: "1wk" },
};

const IHSG_ITEM: StockItem = {
  symbol: "^JKSE",
  name: "IHSG (IDX Composite)",
  exch: "IDX",
};

function DomainTile({
  domain,
  favicon,
}: {
  domain?: string | null;
  favicon?: string | null;
}) {
  const label = (domain || "news").replace(/^www\./, "");
  const bg = hashColor(label);
  return (
    <div className="relative h-20 w-28 flex-shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900">
      <div
        className="h-full w-full"
        style={{ background: bg, opacity: 0.18 }}
      />
      <div className="absolute inset-0 grid place-items-center px-2 text-center text-[10px] font-semibold text-neutral-700 dark:text-neutral-200">
        {label}
      </div>
      {favicon ? (
        <div className="absolute left-2 top-2 rounded-md bg-black/40 p-1 backdrop-blur">
          <img src={favicon} alt="" className="h-4 w-4" />
        </div>
      ) : null}
    </div>
  );
}

export default function PnLDashboard() {
  // ✅ forced dark mode (chart juga dark)
  const theme: "dark" | "light" = "dark";

  // search term (kosong by default biar dropdown = Popular)
  const [searchTerm, setSearchTerm] = useState("");
  const debounced = useDebounced(searchTerm, 220);

  const [selected, setSelected] = useState<StockItem>(IHSG_ITEM);
  const [tf, setTf] = useState<TF>("6M");
  const [openSuggest, setOpenSuggest] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  const [chartResetKey, setChartResetKey] = useState(0);

  // news paging
  const [newsPage, setNewsPage] = useState(1);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!searchWrapRef.current) return;
      if (!searchWrapRef.current.contains(e.target as Node))
        setOpenSuggest(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // SEARCH (hanya fetch kalau user ngetik)
  const doSearch = debounced.trim().length > 0;
  const { data: searchData, isLoading: searchLoading } = useSWR<{
    quotes: StockItem[];
  }>(
    doSearch ? `/api/yahoo/search?q=${encodeURIComponent(debounced)}` : null,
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
    const q = debounced.trim().toLowerCase();
    if (!q) return popular;

    const base = (searchData?.quotes ?? []).filter((x) =>
      x.symbol.endsWith(".JK")
    );
    const wantsIhsg =
      q.includes("ihsg") || q.includes("jkse") || q.includes("idx composite");
    const merged = wantsIhsg ? [IHSG_ITEM, ...base] : base;

    const map = new Map<string, StockItem>();
    for (const it of merged) map.set(it.symbol, it);
    return Array.from(map.values()).slice(0, 12);
  }, [debounced, searchData, popular]);

  // chart props
  const tvSymbol = useMemo(
    () => toTvSymbol(selected.symbol),
    [selected.symbol]
  );
  const tvInterval = TF_TV_INTERVAL[tf];

  // yahoo last close for calculator
  const y = TF_YAHOO[tf];
  const chartKey = `/api/yahoo/chart?symbol=${encodeURIComponent(
    selected.symbol
  )}&range=${encodeURIComponent(y.range)}&interval=${encodeURIComponent(
    y.interval
  )}`;

  const { data: chartData, isLoading: chartLoading } = useSWR<ChartResponse>(
    chartKey,
    fetcher,
    { refreshInterval: 0, revalidateOnFocus: false }
  );

  const candles = chartData?.candles ?? [];
  const lastClose = chartData?.lastClose ?? null;
  const prevClose =
    candles.length >= 2 ? candles[candles.length - 2].close : null;

  const isIndex = selected.symbol === "^JKSE";
  const priceText = useMemo(() => {
    if (lastClose == null) return chartLoading ? "Loading..." : "-";
    if (isIndex) {
      return new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(lastClose);
    }
    // saham: Rp + ribuan pakai titik, no desimal
    return `Rp ${new Intl.NumberFormat("id-ID", {
      maximumFractionDigits: 0,
    }).format(lastClose)}`;
  }, [lastClose, chartLoading, isIndex]);

  const change =
    lastClose != null && prevClose != null ? lastClose - prevClose : null;
  const changePct =
    lastClose != null && prevClose != null && prevClose !== 0
      ? (change! / prevClose) * 100
      : null;

  const isUp = (change ?? 0) >= 0;
  const badgeBg = isUp ? "bg-emerald-500/10" : "bg-rose-500/10";
  const badgeText = isUp ? "text-emerald-400" : "text-rose-400";

  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (lastClose == null) return;
    setFlash(isUp ? "up" : "down");
    const t = window.setTimeout(() => setFlash(null), 950);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected.symbol, tf, lastClose]);

  // news
  const newsQuery = useMemo(
    () => toStockQuery(selected.symbol, selected.name),
    [selected]
  );
  useEffect(() => setNewsPage(1), [newsQuery]);

  const newsKey = `/api/news?q=${encodeURIComponent(
    newsQuery
  )}&page=${newsPage}&pageSize=10`;
  const { data: newsData, isLoading: newsLoading } = useSWR<{
    query: string;
    page: number;
    pageSize: number;
    total: number;
    news: NewsItem[];
  }>(newsKey, fetcher);

  const totalPages = Math.max(1, Math.ceil((newsData?.total ?? 0) / 10));

  return (
    <main
      className={[
        "min-h-screen",
        "bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.10),transparent_55%)]",
        "mx-auto max-w-5xl px-4 py-8",
      ].join(" ")}
    >
      {/* Header (no toggle, always dark) */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-50">
            IDX Chart • PNL • News
          </h1>
          <p className="mt-2 text-sm text-neutral-400">
            Periode ngaruh ke <b>harga terakhir & %</b>. Chart TradingView tetap
            bisa zoom/pan manual.
          </p>
        </div>
      </div>

      <div className="mb-6">
        <MarketTicker />
      </div>

      {/* SEARCH + PERIODE + BADGE + CHART */}
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 shadow-sm backdrop-blur">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          {/* Search */}
          <div ref={searchWrapRef}>
            <label className="text-sm font-medium text-neutral-200">
              Cari saham IDX
            </label>

            <div className="mt-2 flex items-center gap-2">
              <TvLogo symbol={selected.symbol} name={selected.name} />

              <div className="relative w-full">
                <input
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setOpenSuggest(true);
                  }}
                  onFocus={() => setOpenSuggest(true)}
                  placeholder="Ketik: BBCA / TLKM / IHSG ..."
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-950/70 px-4 py-3 text-base text-neutral-100 outline-none ring-offset-2 focus:ring-2 focus:ring-neutral-100/10"
                  inputMode="search"
                />

                <button
                  type="button"
                  onClick={() => setOpenSuggest((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg border border-neutral-800 bg-neutral-900 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-800 active:scale-[0.98] transition"
                >
                  {openSuggest ? "▲" : "▼"}
                </button>

                {openSuggest && (
                  <div className="animate-fade-up absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 shadow-lg">
                    <div className="flex items-center justify-between px-3 py-2 text-xs text-neutral-400">
                      <span>
                        {searchLoading
                          ? "Searching..."
                          : debounced.trim()
                          ? "Hasil"
                          : "Popular"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(IHSG_ITEM);
                          setSearchTerm("");
                          setTf("6M");
                          setChartResetKey((k) => k + 1);
                          setOpenSuggest(false);
                        }}
                        className="rounded-md border border-neutral-800 bg-neutral-900 px-2 py-1 text-xs hover:bg-neutral-800 active:scale-[0.98] transition"
                      >
                        Reset
                      </button>
                    </div>

                    <div className="max-h-72 overflow-auto">
                      {suggestions.map((it) => (
                        <button
                          key={it.symbol}
                          type="button"
                          onClick={() => {
                            setSelected(it);
                            setSearchTerm("");
                            setOpenSuggest(false);
                            setChartResetKey((k) => k + 1);
                          }}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-neutral-900 active:bg-neutral-800 transition"
                        >
                          <TvLogo symbol={it.symbol} name={it.name} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-neutral-100">
                                {it.symbol === "^JKSE" ? "IHSG" : it.symbol}
                              </span>
                              <span className="text-xs text-neutral-400">
                                {it.exch}
                              </span>
                            </div>
                            <div className="truncate text-xs text-neutral-400">
                              {it.name}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelected(IHSG_ITEM);
                  setSearchTerm("");
                  setTf("6M");
                  setChartResetKey((k) => k + 1);
                }}
                className="h-12 rounded-xl border border-neutral-800 bg-neutral-950/70 px-3 text-xs text-neutral-200 hover:bg-neutral-900 active:scale-[0.98] transition"
              >
                Reset
              </button>
            </div>

            <div className="mt-2 text-xs text-neutral-400">
              {selected.symbol === "^JKSE"
                ? "IHSG (IDX Composite)"
                : `${selected.symbol} — ${selected.name}`}
            </div>
          </div>

          {/* Periode + Badge */}
          <div className="md:justify-self-end">
            <label className="text-sm font-medium text-neutral-200">
              Periode
            </label>

            <div className="mt-2 flex flex-wrap gap-2">
              {(["1W", "1M", "3M", "6M", "1Y", "5Y"] as TF[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setTf(k);
                    setChartResetKey((x) => x + 1);
                  }}
                  className={[
                    "rounded-xl border px-3 py-2 text-sm transition active:scale-[0.98]",
                    tf === k
                      ? "border-neutral-200 bg-neutral-100 text-neutral-900"
                      : "border-neutral-800 bg-neutral-950/60 text-neutral-200 hover:bg-neutral-900",
                  ].join(" ")}
                  title="Ngubah data buat harga terakhir & %"
                >
                  {k}
                </button>
              ))}
            </div>

            <div className="mt-3 rounded-2xl border border-neutral-800 bg-neutral-950/50 p-4 shadow-sm backdrop-blur">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-neutral-400">Harga Terakhir</div>
                  <div className="mt-1 text-lg font-semibold text-neutral-100">
                    {priceText}
                  </div>
                  <div className="mt-1 text-[11px] text-neutral-400">
                    {selected.symbol === "^JKSE"
                      ? "IHSG"
                      : selected.symbol.replace(".JK", "")}{" "}
                    • {tf}
                  </div>
                </div>

                {change != null && changePct != null ? (
                  <div
                    className={[
                      "rounded-xl px-3 py-2 transition",
                      badgeBg,
                      flash === "up" ? "price-beat-up" : "",
                      flash === "down" ? "price-beat-down" : "",
                    ].join(" ")}
                  >
                    <div className={`text-sm font-semibold ${badgeText}`}>
                      {isUp ? "▲" : "▼"}{" "}
                      {isIndex
                        ? new Intl.NumberFormat("id-ID", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }).format(change)
                        : new Intl.NumberFormat("id-ID", {
                            maximumFractionDigits: 0,
                          }).format(change)}
                    </div>
                    <div className={`text-xs ${badgeText}`}>
                      {(changePct >= 0 ? "+" : "") + changePct.toFixed(2)}%
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-neutral-400">
                    {chartLoading ? "…" : "No Δ"}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* TradingView 1 chart */}
        <div className="mt-5">
          <StockChartTV
            tvSymbol={tvSymbol}
            interval={tvInterval}
            theme={theme}
            resetKey={chartResetKey}
          />
        </div>
      </section>

      {/* Calculator */}
      <div className="mt-6">
        <PnLCalculator
          currentPrice={lastClose ?? undefined}
          symbol={selected.symbol}
        />
      </div>

      {/* NEWS */}
      <section className="mt-6 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 shadow-sm backdrop-blur">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-neutral-50">News</h2>
            <div className="mt-1 text-xs text-neutral-400">
              {selected.symbol === "^JKSE"
                ? "IHSG / IDX"
                : selected.symbol.replace(".JK", "")}{" "}
              • urut terbaru
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNewsPage((p) => Math.max(1, p - 1))}
              disabled={newsPage <= 1}
              className="rounded-lg border border-neutral-800 bg-neutral-950/60 px-3 py-2 text-xs text-neutral-200 disabled:opacity-50 hover:bg-neutral-900 active:scale-[0.98] transition"
            >
              Prev
            </button>
            <div className="text-xs text-neutral-400">
              {newsPage} / {totalPages}
            </div>
            <button
              type="button"
              onClick={() => setNewsPage((p) => Math.min(totalPages, p + 1))}
              disabled={newsPage >= totalPages}
              className="rounded-lg border border-neutral-800 bg-neutral-950/60 px-3 py-2 text-xs text-neutral-200 disabled:opacity-50 hover:bg-neutral-900 active:scale-[0.98] transition"
            >
              Next
            </button>
          </div>
        </div>

        {newsLoading ? (
          <div className="grid gap-3">
            <NewsSkeleton />
            <NewsSkeleton />
            <NewsSkeleton />
            <NewsSkeleton />
          </div>
        ) : (
          <div className="grid gap-3">
            {(newsData?.news ?? []).slice(0, 10).map((n) => (
              <a
                key={n.url}
                href={n.finalUrl || n.url}
                target="_blank"
                rel="noreferrer"
                className="group flex gap-4 rounded-2xl border border-neutral-800 bg-neutral-950/50 p-4 transition hover:-translate-y-[1px] hover:bg-neutral-900 hover:shadow-md active:scale-[0.99]"
              >
                {/* Thumbnail: OG image kalau ada, kalau nggak -> domain tile */}
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-950/40 dark:border-neutral-800">
                  {n.thumbnail ? (
                    <img
                      src={`/api/img?url=${encodeURIComponent(n.thumbnail)}`}
                      alt=""
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-gradient-to-br from-neutral-800 to-neutral-950 text-xs font-semibold text-neutral-100">
                      {(n.domain || n.source || "NEWS")
                        .slice(0, 4)
                        .toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-neutral-100 line-clamp-2">
                    {n.title}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-400">
                    <span>{n.source}</span>
                    <span>•</span>
                    <span>{formatJakarta(n.publishedAt)}</span>
                  </div>
                </div>

                {/* Hover icon anim */}
                <div className="flex items-center">
                  <div className="grid h-10 w-10 place-items-center rounded-xl border border-neutral-800 bg-neutral-950 transition group-hover:-rotate-6 group-hover:scale-105 group-hover:shadow-sm">
                    <span className="text-lg transition group-hover:translate-x-[1px]">
                      ↗
                    </span>
                  </div>
                </div>
              </a>
            ))}

            {(newsData?.news?.length ?? 0) === 0 && (
              <div className="text-sm text-neutral-400">
                Belum ada news kebaca.
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
