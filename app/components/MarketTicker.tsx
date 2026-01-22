"use client";

import React, { useMemo } from "react";
import useSWR from "swr";
import { formatNumber } from "@/app/lib/number";

type TItem = {
  symbol: string;
  label: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
};

type Data = {
  updatedAt: number;
  ihsg: TItem | null;
  gainers: TItem[];
  losers: TItem[];
  stale?: boolean;
  error?: string;
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
};

function fmtSigned(n: number, d = 2) {
  const s = n >= 0 ? "+" : "";
  return s + formatNumber(n, d);
}

function chunk(it: TItem) {
  const up = (it.changePct ?? 0) >= 0;
  const arrow = up ? "▲" : "▼";
  const cls = up ? "text-emerald-400" : "text-rose-400";
  const priceTxt = it.price == null ? "-" : formatNumber(it.price, 2);
  const pctTxt = it.changePct == null ? "-" : `${fmtSigned(it.changePct, 2)}%`;
  return { text: `${it.label} ${priceTxt} ${arrow} ${pctTxt}`, cls };
}

export default function MarketTicker() {
  const { data } = useSWR<Data>("/api/market/idx-ticker", fetcher, {
    refreshInterval: 60000,
    dedupingInterval: 30000,
  });

  const isEmpty =
    !!data &&
    !data.ihsg &&
    (data.gainers?.length ?? 0) === 0 &&
    (data.losers?.length ?? 0) === 0;

  const parts = useMemo(() => {
    if (!data || isEmpty) return null;

    const t: { text: string; cls?: string }[] = [];

    if (data.ihsg) {
      t.push({ text: "IHSG: ", cls: "text-neutral-300" });
      t.push(chunk({ ...data.ihsg, label: "IHSG" }));
      t.push({ text: "  •  ", cls: "text-neutral-500" });
    } else {
      t.push({ text: "IHSG: -  •  ", cls: "text-neutral-500" });
    }

    t.push({ text: "TOP GAINERS: ", cls: "text-neutral-300" });
    for (const g of data.gainers ?? []) {
      t.push(chunk(g));
      t.push({ text: "  |  ", cls: "text-neutral-600" });
    }

    t.push({ text: "TOP LOSERS: ", cls: "text-neutral-300" });
    for (const l of data.losers ?? []) {
      t.push(chunk(l));
      t.push({ text: "  |  ", cls: "text-neutral-600" });
    }

    return [...t, ...t];
  }, [data, isEmpty]);

  return (
    <div className="w-full border-y border-neutral-200 bg-white/80 dark:border-neutral-800 dark:bg-neutral-950/60">
      <style jsx>{`
        @keyframes run {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
      `}</style>

      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r from-white/90 to-transparent dark:from-neutral-950/80" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-white/90 to-transparent dark:from-neutral-950/80" />

        {!data ? (
          <div className="px-4 py-2 text-xs text-neutral-600 dark:text-neutral-300">
            Loading ticker...
          </div>
        ) : isEmpty ? (
          <div className="px-4 py-2 text-xs text-neutral-600 dark:text-neutral-300">
            Ticker unavailable{data.error ? ` (${data.error})` : ""}
            {data.stale ? " • showing stale when available" : ""}.
          </div>
        ) : (
          <div
            className="flex w-[200%] items-center gap-1 whitespace-nowrap px-4 py-2 text-xs sm:text-sm"
            style={{ animation: "run 26s linear infinite" }}
          >
            {parts!.map((p, i) => (
              <span key={i} className={p.cls ?? "text-neutral-200"}>
                {p.text}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
