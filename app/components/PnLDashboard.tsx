"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import StockChartTV from "./StockChartTV";
import PnLCalculator from "./PnLCalculator";
import MarketTicker from "./MarketTicker";
import StockKeyStats, { QuoteResponse } from "./StockKeyStats";

type StockItem = {
  symbol: string;
  name: string;
  exch: string;
  display: string;
};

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
  domain: string | null;
  favicon: string | null;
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

function StockLogo({
  display,
  symbol,
  name,
}: {
  display: string;
  symbol: string;
  name: string;
}) {
  const base = display || symbol.replace(".JK", "").replace("^", "");
  const bg = hashColor(base);

  if (symbol === "^JKSE") {
    return (
      <div className="grid h-9 w-9 shrink-0 place-items-center border border-sky-500/25 bg-sky-500/15 text-[10px] font-extrabold text-sky-200">
        IHSG
      </div>
    );
  }

  const slugName = toTvSlug(name);
  const slugTicker = base.toLowerCase();
  const cand1 = slugName
    ? `https://s3-symbol-logo.tradingview.com/${slugName}--big.svg`
    : "";
  const cand2 = `https://s3-symbol-logo.tradingview.com/${slugTicker}--big.svg`;

  return (
    <div className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden border border-neutral-800 bg-neutral-950/60">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cand1 || cand2}
        data-fallback={cand1 ? cand2 : ""}
        alt={`${base} logo`}
        className="h-7 w-7 object-contain"
        onError={(e) => {
          const img = e.currentTarget;
          const fb = img.dataset.fallback;
          if (fb && img.src !== fb) {
            img.src = fb;
            img.dataset.fallback = "";
            return;
          }
          img.style.display = "none";
          const avatar = img.nextElementSibling as HTMLElement | null;
          if (avatar) avatar.style.display = "grid";
        }}
      />
      <div
        style={{ background: bg, display: "none" }}
        className="absolute inset-0 grid place-items-center text-[10px] font-extrabold text-white"
        title={base}
      >
        {base.slice(0, 4).toUpperCase()}
      </div>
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

const IHSG_ITEM: StockItem = {
  symbol: "^JKSE",
  name: "IHSG (IDX Composite)",
  exch: "IDX",
  display: "IHSG",
};

function toTvSymbol(yahooSymbol: string) {
  if (yahooSymbol === "^JKSE") return "IDX:COMPOSITE";
  const base = yahooSymbol.replace(".JK", "");
  return `IDX:${base}`;
}

export default function PnLDashboard() {
  const [selected, setSelected] = useState<StockItem>(IHSG_ITEM);
  const [chartReset, setChartReset] = useState(0);

  const [query, setQuery] = useState("IHSG");
  const debouncedQuery = useDebounced(query, 220);
  const [openSuggest, setOpenSuggest] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  const [beatClass, setBeatClass] = useState("");
  const lastPriceRef = useRef<number | null>(null);
  const [quoteUpdatedAt, setQuoteUpdatedAt] = useState<number | null>(null);

  const [newsPage, setNewsPage] = useState(1);
  const [knownTotalPages, setKnownTotalPages] = useState(1);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!searchWrapRef.current) return;
      if (!searchWrapRef.current.contains(e.target as Node))
        setOpenSuggest(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => {
    setQuoteUpdatedAt(null);
    lastPriceRef.current = null;
    setBeatClass("");
    setNewsPage(1);
  }, [selected.symbol]);

  const popular: StockItem[] = useMemo(
    () => [
      IHSG_ITEM,
      {
        symbol: "BBCA.JK",
        name: "PT Bank Central Asia Tbk",
        exch: "IDX",
        display: "BBCA",
      },
      {
        symbol: "BBRI.JK",
        name: "PT Bank Rakyat Indonesia Tbk",
        exch: "IDX",
        display: "BBRI",
      },
      {
        symbol: "BMRI.JK",
        name: "PT Bank Mandiri Tbk",
        exch: "IDX",
        display: "BMRI",
      },
      {
        symbol: "TLKM.JK",
        name: "PT Telkom Indonesia Tbk",
        exch: "IDX",
        display: "TLKM",
      },
      {
        symbol: "ASII.JK",
        name: "Astra International Tbk",
        exch: "IDX",
        display: "ASII",
      },
      {
        symbol: "BUMI.JK",
        name: "Bumi Resources Tbk",
        exch: "IDX",
        display: "BUMI",
      },
    ],
    []
  );

  const { data: searchData, isLoading: searchLoading } = useSWR<{
    quotes: { symbol: string; name: string; exch: string }[];
  }>(
    debouncedQuery
      ? `/api/yahoo/search?q=${encodeURIComponent(debouncedQuery)}`
      : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const suggestions: StockItem[] = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return popular;

    const base = (searchData?.quotes ?? [])
      .filter((x) => x.symbol.endsWith(".JK"))
      .map<StockItem>((x) => ({
        symbol: x.symbol,
        name: x.name,
        exch: x.exch || "IDX",
        display: x.symbol.replace(".JK", ""),
      }));

    const wantsIhsg =
      q.includes("ihsg") || q.includes("jkse") || q.includes("idx composite");

    const merged = new Map<string, StockItem>();
    if (wantsIhsg) merged.set(IHSG_ITEM.symbol, IHSG_ITEM);
    for (const it of base) merged.set(it.symbol, it);

    return Array.from(merged.values()).slice(0, 12);
  }, [debouncedQuery, searchData, popular]);

  // history
  const chartKey = useMemo(() => {
    return `/api/yahoo/chart?symbol=${encodeURIComponent(
      selected.symbol
    )}&range=1mo&interval=1d`;
  }, [selected.symbol]);

  const { data: chartData, isLoading: chartLoading } = useSWR<ChartResponse>(
    chartKey,
    fetcher,
    { revalidateOnFocus: false }
  );

  const candles = chartData?.candles ?? [];
  const lastClose = chartData?.lastClose ?? null;

  // quote (fix route)
  const quoteKey = useMemo(
    () => `/api/yahoo/quote?symbol=${encodeURIComponent(selected.symbol)}`,
    [selected.symbol]
  );

  const {
    data: quoteData,
    error: quoteError,
    isLoading: quoteLoading,
  } = useSWR<QuoteResponse>(quoteKey, fetcher, {
    refreshInterval: 8000,
    dedupingInterval: 3000,
    revalidateOnFocus: true,
    onSuccess: () => setQuoteUpdatedAt(Date.now()),
  });

  const livePrice = quoteData?.price ?? lastClose;

  useEffect(() => {
    if (livePrice == null) return;

    const prev = lastPriceRef.current;
    lastPriceRef.current = livePrice;
    if (prev == null) return;

    const diff = livePrice - prev;
    if (diff === 0) return;

    setBeatClass(diff > 0 ? "price-beat-up" : "price-beat-down");
    const t = setTimeout(() => setBeatClass(""), 700);
    return () => clearTimeout(t);
  }, [livePrice]);

  const updateAt =
    quoteData?.marketTime ??
    quoteUpdatedAt ??
    (candles.length ? candles[candles.length - 1].time * 1000 : null);

  const tvSymbol = useMemo(
    () => toTvSymbol(selected.symbol),
    [selected.symbol]
  );

  // news
  const newsKey = useMemo(() => {
    const q =
      selected.symbol === "^JKSE"
        ? "IHSG IDX saham indonesia"
        : `${selected.display} saham IDX ${selected.name}`;
    return `/api/news?q=${encodeURIComponent(q)}&page=${newsPage}&pageSize=10`;
  }, [selected, newsPage]);

  const { data: newsData, isLoading: newsLoading } = useSWR<{
    query: string;
    page: number;
    pageSize: number;
    total: number;
    news: NewsItem[];
  }>(newsKey, fetcher, { revalidateOnFocus: false });

  const totalPages = useMemo(() => {
    const total = newsData?.total ?? 0;
    const size = newsData?.pageSize ?? 10;
    return Math.max(1, Math.ceil(total / size));
  }, [newsData]);

  useEffect(() => {
    if (!newsLoading && totalPages) setKnownTotalPages(totalPages);
  }, [newsLoading, totalPages]);

  const inputBase =
    "w-full border border-neutral-800 bg-neutral-950/70 px-4 py-3 text-base text-neutral-100 outline-none ring-offset-2 focus:ring-2 focus:ring-sky-400/20";

  const pickLabel = (it: StockItem) =>
    it.symbol === "^JKSE" ? "IHSG" : it.display;

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.10),transparent_55%)]">
      <div className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-50">
          IDX Chart • PNL • News
        </h1>
        <p className="mt-2 text-sm text-neutral-400">
          Chart di atas, stats di bawah chart, kalkulator di bawahnya, news
          paling bawah.
        </p>
      </div>

      <div className="mb-6">
        <MarketTicker />
      </div>

      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 shadow-sm backdrop-blur">
        {/* SEARCH */}
        <div ref={searchWrapRef}>
          <label className="text-sm font-medium text-neutral-200">
            Cari saham IDX
          </label>

          <div className="mt-2 flex items-center gap-2">
            <StockLogo
              display={selected.display}
              symbol={selected.symbol}
              name={selected.name}
            />

            <div className="relative w-full">
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpenSuggest(true);
                }}
                onFocus={() => setOpenSuggest(true)}
                placeholder="Ketik: BBCA / TLKM / IHSG ..."
                className={inputBase}
                inputMode="search"
              />

              <button
                type="button"
                onClick={() => setOpenSuggest((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 border border-neutral-800 bg-neutral-950/60 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-800 active:scale-[0.98] transition"
                title="Toggle list"
              >
                {openSuggest ? "▲" : "▼"}
              </button>

              {openSuggest && (
                <div className="animate-fade-up absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 shadow-lg">
                  <div className="flex items-center justify-between px-3 py-2 text-xs text-neutral-400">
                    <span>
                      {searchLoading
                        ? "Searching..."
                        : debouncedQuery.trim()
                        ? "Hasil"
                        : "Popular"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="rounded-md border border-neutral-800 bg-neutral-950 px-2 py-1 text-xs hover:bg-neutral-800 active:scale-[0.98] transition"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="max-h-72 overflow-auto">
                    {(debouncedQuery.trim() ? suggestions : popular).map(
                      (it) => (
                        <button
                          key={it.symbol}
                          type="button"
                          onClick={() => {
                            setSelected(it.symbol === "^JKSE" ? IHSG_ITEM : it);
                            setQuery(pickLabel(it));
                            setOpenSuggest(false);
                            setChartReset((x) => x + 1);
                          }}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-neutral-900 active:bg-neutral-800 transition"
                        >
                          <StockLogo
                            display={it.display}
                            symbol={it.symbol}
                            name={it.name}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-neutral-100">
                                {pickLabel(it)}
                              </span>
                              <span className="text-xs text-neutral-500">
                                {it.exch}
                              </span>
                            </div>
                            <div className="truncate text-xs text-neutral-400">
                              {it.name}
                            </div>
                          </div>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelected(IHSG_ITEM);
                setQuery("IHSG");
                setOpenSuggest(false);
                setChartReset((x) => x + 1);
              }}
              className="h-12 w-12 border border-neutral-800 bg-neutral-950/60 text-sm text-neutral-200 hover:bg-neutral-800 active:scale-[0.98] transition"
              title="Reset ke IHSG"
            >
              ↺
            </button>
          </div>

          <div className="mt-2 text-xs text-neutral-500">
            {selected.display} — {selected.name} • update:{" "}
            {updateAt
              ? formatJakarta(updateAt)
              : quoteLoading || chartLoading
              ? "Loading..."
              : "-"}
          </div>

          {quoteError && (
            <div className="mt-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              Quote error: {String((quoteError as any)?.message ?? quoteError)}
            </div>
          )}
        </div>

        {/* CHART FULL WIDTH */}
        <div className="mt-5">
          <StockChartTV
            tvSymbol={tvSymbol}
            theme="dark"
            interval="D"
            resetKey={chartReset}
          />
        </div>

        {/* STATS BELOW CHART (biar chart gak kecil) */}
        <div className="mt-4">
          <StockKeyStats
            selected={selected}
            candles={candles}
            quote={quoteData}
            loading={quoteLoading || chartLoading}
            updateAt={updateAt}
            beatClass={beatClass}
          />
        </div>
      </section>

      {/* PNL */}
      <div className="mt-6">
        <PnLCalculator
          currentPrice={livePrice ?? undefined}
          symbol={selected.symbol}
        />
      </div>

      {/* NEWS */}
      <section className="mt-6 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 shadow-sm backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-neutral-50">News</h2>
            <div className="mt-1 text-xs text-neutral-500">
              {selected.display} • urut terbaru
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setNewsPage((p) => Math.max(1, p - 1))}
              disabled={newsPage <= 1 || newsLoading}
              className="rounded-lg border border-neutral-800 bg-neutral-950/50 px-3 py-2 text-neutral-200 disabled:opacity-40 hover:bg-neutral-800 transition"
            >
              Prev
            </button>
            <span className="text-neutral-400">
              {newsPage}/{knownTotalPages}
            </span>
            <button
              type="button"
              onClick={() =>
                setNewsPage((p) => Math.min(knownTotalPages, p + 1))
              }
              disabled={newsPage >= knownTotalPages || newsLoading}
              className="rounded-lg border border-neutral-800 bg-neutral-950/50 px-3 py-2 text-neutral-200 disabled:opacity-40 hover:bg-neutral-800 transition"
            >
              Next
            </button>
          </div>
        </div>

        {newsLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl border border-neutral-800 bg-neutral-950/40 p-4"
              >
                <div className="shimmer h-4 w-3/4" />
                <div className="shimmer mt-2 h-3 w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-3">
            {(newsData?.news ?? []).map((n) => {
              const displaySource =
                (n.source || "").trim() || n.domain || "News";
              const href = n.finalUrl || n.url;

              return (
                <a
                  key={href + n.title}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/40 p-4
                             transition hover:bg-neutral-900 hover:-translate-y-px hover:shadow-[0_10px_30px_rgba(0,0,0,.35)]
                             active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-neutral-100">
                        {n.title}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-neutral-500">
                        <span>{displaySource}</span>
                        <span>•</span>
                        <span>
                          {n.publishedAt ? formatJakarta(n.publishedAt) : "-"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <div className="grid h-10 w-10 place-items-center rounded-xl border border-neutral-800 bg-neutral-950/60 transition group-hover:bg-neutral-900">
                      <span className="text-neutral-200 transition group-hover:translate-x-px">
                        ↗
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}

            {(newsData?.news?.length ?? 0) === 0 && (
              <div className="text-sm text-neutral-500">
                Belum ada news kebaca.
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
