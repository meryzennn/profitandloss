"use client";

import React, { useMemo, useState } from "react";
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
  // ✅ instant render: pake cached dulu kalau ada
  const [seed] = useState<Item[] | null>(() => getCached());

  const { data } = useSWR<{ asOf: number; items: Item[] }>(
    "/api/yahoo/ticker",
    fetcher,
    {
      refreshInterval: 8000,
      dedupingInterval: 3000,
      revalidateOnFocus: true,
      keepPreviousData: true,
      fallbackData: seed ? { asOf: Date.now(), items: seed } : undefined,
      onSuccess: (d) => {
        // simpan kalau ada angka beneran (biar pas refresh langsung berwarna)
        const ok = (d?.items ?? []).some(
          (x) => typeof x.price === "number" && typeof x.changePct === "number"
        );
        if (ok) saveCached(d.items);
      },
    }
  );

  const items = (data?.items?.length ? data.items : []) as Item[];

  // ✅ loading kalau belum punya data valid sama sekali
  const loading =
    !items.length ||
    !items.some(
      (x) => typeof x.price === "number" && typeof x.changePct === "number"
    );

  // kalau loading dan gak ada cached → bikin skeleton list
  const renderItems: Item[] = useMemo(() => {
    if (!loading) return items.slice(0, 14);
    // skeleton placeholders (display doang biar gak kosong)
    return [
      { symbol: "^JKSE", display: "IHSG", price: null, changePct: null },
      { symbol: "BBCA.JK", display: "BBCA", price: null, changePct: null },
      { symbol: "BBRI.JK", display: "BBRI", price: null, changePct: null },
      { symbol: "BMRI.JK", display: "BMRI", price: null, changePct: null },
      { symbol: "TLKM.JK", display: "TLKM", price: null, changePct: null },
    ];
  }, [items, loading]);

  const track = useMemo(() => {
    const base = renderItems.slice(0, 14);
    return [...base, ...base];
  }, [renderItems]);

  return (
    <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen overflow-hidden border-y border-neutral-800 bg-neutral-950/60">
      {/* ✅ CSS embedded biar konsisten local/vercel */}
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
            <Pill
              key={`${it.symbol}_${idx}`}
              it={it}
              loading={loading && !seed}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
