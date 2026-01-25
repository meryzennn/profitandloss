"use client";

import React, { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { formatNumber } from "@/app/lib/number";

type Item = {
  symbol: string;
  display: string;
  price: number | null;
  changePct: number | null;
};

const fetcher = async (url: string) => {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
};

const STORAGE_KEY = "ZenPnL:ticker:lastGood";

function getCached(): Item[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.length) return null;
    return parsed as Item[];
  } catch {
    return null;
  }
}

function saveCached(items: Item[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

function Pill({ it, loading }: { it: Item; loading: boolean }) {
  if (loading) {
    return (
      <div
        className="flex items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900/40 px-3 py-1 text-xs"
        style={{ flex: "0 0 auto" }}
      >
        <span className="h-3 w-10 animate-pulse rounded bg-neutral-800/70" />
        <span className="h-3 w-14 animate-pulse rounded bg-neutral-800/70" />
        <span className="h-3 w-12 animate-pulse rounded bg-neutral-800/70" />
      </div>
    );
  }

  const pct = it.changePct ?? 0;
  const up = pct >= 0;
  const color = up ? "text-emerald-300" : "text-rose-300";
  const bg = up ? "bg-emerald-500/10" : "bg-rose-500/10";

  return (
    <div
      className={`flex items-center gap-2 rounded-full border border-neutral-800 ${bg} px-3 py-1 text-xs`}
      style={{ flex: "0 0 auto" }}
    >
      <span className="font-semibold text-neutral-100">{it.display}</span>
      <span className="text-neutral-300 tabular-nums">
        {it.price != null
          ? formatNumber(it.price, it.display === "IHSG" ? 2 : 0)
          : "--"}
      </span>
      <span className={`font-semibold tabular-nums ${color}`}>
        {pct === 0 ? "•" : up ? "▲" : "▼"} {formatNumber(Math.abs(pct), 2)}%
      </span>
    </div>
  );
}

export default function MarketTicker() {
  // ✅ hydration-safe: initial seed selalu null (SSR & first client render sama)
  const [seed, setSeed] = useState<Item[] | null>(null);

  useEffect(() => {
    setSeed(getCached());
  }, []);

  // bikin fallbackData stabil (hindari Date.now() di sini)
  const fallbackData = useMemo(() => {
    return seed ? { asOf: 0, items: seed } : undefined;
  }, [seed]);

  const { data } = useSWR<{ asOf: number; items: Item[] }>(
    "/api/yahoo/ticker",
    fetcher,
    {
      refreshInterval: 8000,
      dedupingInterval: 3000,
      revalidateOnFocus: true,
      keepPreviousData: true,
      fallbackData,
      onSuccess: (d) => {
        const ok = (d?.items ?? []).some(
          (x) => typeof x.price === "number" && typeof x.changePct === "number"
        );
        if (ok) saveCached(d.items);
      },
    }
  );

  const items = (data?.items?.length ? data.items : []) as Item[];

  const hasValid =
    items.length > 0 &&
    items.some(
      (x) => typeof x.price === "number" && typeof x.changePct === "number"
    );

  // ✅ skeleton hanya kalau beneran belum ada seed (biar “instant cached” setelah mount)
  const showSkeleton = !seed && !hasValid;

  const renderItems: Item[] = useMemo(() => {
    if (!showSkeleton) return items.slice(0, 14);
    return [
      { symbol: "^JKSE", display: "IHSG", price: null, changePct: null },
      { symbol: "BBCA.JK", display: "BBCA", price: null, changePct: null },
      { symbol: "BBRI.JK", display: "BBRI", price: null, changePct: null },
      { symbol: "BMRI.JK", display: "BMRI", price: null, changePct: null },
      { symbol: "TLKM.JK", display: "TLKM", price: null, changePct: null },
    ];
  }, [items, showSkeleton]);

  const track = useMemo(() => {
    const base = renderItems.slice(0, 14);
    return [...base, ...base];
  }, [renderItems]);

  return (
    <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen overflow-hidden border-y border-neutral-800 bg-neutral-950/60">
      <style>{`
        .marquee { overflow: hidden; width: 100%; }
        .marquee__track {
          display: flex;
          flex-wrap: nowrap;
          white-space: nowrap;
          align-items: center;
          gap: 10px;
          width: max-content;
          animation: ZenPnL-marquee 26s linear infinite;
          will-change: transform;
          padding-left: 12px;
          padding-right: 12px;
        }
        @keyframes ZenPnL-marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .marquee__track { animation: none !important; }
        }
      `}</style>

      <div className="marquee py-2">
        <div className="marquee__track">
          {track.map((it, idx) => (
            <Pill key={`${it.symbol}_${idx}`} it={it} loading={showSkeleton} />
          ))}
        </div>
      </div>
    </div>
  );
}
