"use client";

import React, { useMemo } from "react";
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

function Pill({ it }: { it: Item }) {
  const pct = it.changePct;

  const up = (pct ?? 0) >= 0;
  const color =
    pct == null
      ? "text-neutral-300"
      : up
      ? "text-emerald-300"
      : "text-rose-300";
  const bg =
    pct == null
      ? "bg-neutral-900/40"
      : up
      ? "bg-emerald-500/10"
      : "bg-rose-500/10";

  const arrow = pct == null ? "•" : pct === 0 ? "•" : up ? "▲" : "▼";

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
        {arrow} {pct == null ? "--" : `${formatNumber(Math.abs(pct), 2)}%`}
      </span>
    </div>
  );
}

export default function MarketTicker() {
  const { data } = useSWR<{ asOf: number; items: Item[] }>(
    "/api/yahoo/ticker",
    fetcher,
    {
      refreshInterval: 8000, // jangan terlalu agresif biar gak kena limit
      dedupingInterval: 3000,
      revalidateOnFocus: true,
      keepPreviousData: true,
    }
  );

  // ✅ fallback biar nggak blank
  const items = (
    data?.items?.length
      ? data.items
      : [
          { symbol: "^JKSE", display: "IHSG", price: null, changePct: null },
          { symbol: "BBCA.JK", display: "BBCA", price: null, changePct: null },
          { symbol: "BBRI.JK", display: "BBRI", price: null, changePct: null },
          { symbol: "BMRI.JK", display: "BMRI", price: null, changePct: null },
        ]
  ) as Item[];

  // duplicate for seamless marquee
  const track = useMemo(() => {
    const base = items.slice(0, 14);
    return [...base, ...base];
  }, [items]);

  return (
    <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen overflow-hidden border-y border-neutral-800 bg-neutral-950/60">
      {/* ✅ CSS embedded: pasti jalan di Vercel */}
      <style>{`
        .marquee { overflow: hidden; width: 100%; }
        .marquee__track {
          display: flex;
          flex-wrap: nowrap;
          white-space: nowrap;
          align-items: center;
          gap: 10px;
          width: max-content;
          animation: zendash-marquee 26s linear infinite;
          will-change: transform;
          padding-left: 12px;
          padding-right: 12px;
        }
        @keyframes zendash-marquee {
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
            <Pill key={`${it.symbol}_${idx}`} it={it} />
          ))}
        </div>
      </div>
    </div>
  );
}
