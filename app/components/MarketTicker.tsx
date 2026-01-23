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
  const pct = it.changePct ?? 0;
  const up = pct >= 0;
  const color = up ? "text-emerald-300" : "text-rose-300";
  const bg = up ? "bg-emerald-500/10" : "bg-rose-500/10";
  return (
    <div
      className={`flex items-center gap-2 rounded-full border border-neutral-800 ${bg} px-3 py-1 text-xs`}
    >
      <span className="font-semibold text-neutral-100">{it.display}</span>
      <span className="text-neutral-300">
        {it.price != null
          ? formatNumber(it.price, it.display === "IHSG" ? 2 : 0)
          : "--"}
      </span>
      <span className={`font-semibold ${color}`}>
        {pct === 0 ? "•" : up ? "▲" : "▼"} {formatNumber(Math.abs(pct), 2)}%
      </span>
    </div>
  );
}

export default function MarketTicker() {
  const { data } = useSWR<{ asOf: number; items: Item[] }>(
    "/api/yahoo/ticker",
    fetcher,
    {
      refreshInterval: 5000,
      dedupingInterval: 2000,
      revalidateOnFocus: true,
    }
  );

  const items = data?.items ?? [];

  // duplicate for seamless marquee
  const track = useMemo(() => {
    const base = items.slice(0, 14);
    const doubled = [...base, ...base];
    return doubled;
  }, [items]);

  return (
    <div className="relative left-1/2 right-1/2 -mx-[50vw] w-screen overflow-hidden border-y border-neutral-800 bg-neutral-950/60">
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
