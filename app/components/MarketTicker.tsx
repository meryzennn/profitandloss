"use client";

import React, { useMemo } from "react";
import useSWR from "swr";
import { formatNumber } from "../../lib/number";

type Item = {
  symbol: string;
  name: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
};

type Summary = {
  updatedAt: number;
  ihsg: Item | null;
  gainers: Item[];
  losers: Item[];
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
};

function fmtSigned(n: number, digits = 2) {
  const s = n >= 0 ? "+" : "";
  return s + formatNumber(n, digits);
}

function symLabel(sym: string) {
  if (sym === "^JKSE") return "IHSG";
  return sym.replace(".JK", "");
}

function Token({
  text,
  tone,
}: {
  text: string;
  tone?: "up" | "down" | "muted";
}) {
  const cls =
    tone === "up"
      ? "text-emerald-400"
      : tone === "down"
      ? "text-rose-400"
      : "text-neutral-300";
  return <span className={cls}>{text}</span>;
}

export default function MarketTicker() {
  const { data } = useSWR<Summary>("/api/market/summary", fetcher, {
    refreshInterval: 30000,
    dedupingInterval: 10000,
  });

  const tokens = useMemo(() => {
    if (!data) return [];

    const t: { text: string; tone?: "up" | "down" | "muted" }[] = [];

    const ihsg = data.ihsg
      ? {
          sym: "IHSG",
          price: data.ihsg.price,
          ch: data.ihsg.change,
          pct: data.ihsg.changePct,
        }
      : null;

    if (ihsg?.price != null && ihsg.ch != null && ihsg.pct != null) {
      const up = ihsg.pct >= 0;
      t.push({
        text: `IHSG ${formatNumber(ihsg.price, 2)} ${
          up ? "▲" : "▼"
        } ${fmtSigned(ihsg.ch, 2)} (${fmtSigned(ihsg.pct, 2)}%)`,
        tone: up ? "up" : "down",
      });
    } else {
      t.push({ text: "IHSG -", tone: "muted" });
    }

    t.push({ text: " • ", tone: "muted" });
    t.push({ text: "TOP GAINERS: ", tone: "muted" });

    for (const g of data.gainers ?? []) {
      const pct = g.changePct;
      const ch = g.change;
      const price = g.price;
      const sym = symLabel(g.symbol);
      if (pct == null || ch == null || price == null) continue;
      const up = pct >= 0;
      t.push({
        text: `${sym} ${formatNumber(price, 0)} ${up ? "▲" : "▼"} ${fmtSigned(
          ch,
          0
        )} (${fmtSigned(pct, 2)}%)`,
        tone: up ? "up" : "down",
      });
      t.push({ text: "  |  ", tone: "muted" });
    }

    t.push({ text: "TOP LOSERS: ", tone: "muted" });
    for (const l of data.losers ?? []) {
      const pct = l.changePct;
      const ch = l.change;
      const price = l.price;
      const sym = symLabel(l.symbol);
      if (pct == null || ch == null || price == null) continue;
      const up = pct >= 0;
      t.push({
        text: `${sym} ${formatNumber(price, 0)} ${up ? "▲" : "▼"} ${fmtSigned(
          ch,
          0
        )} (${fmtSigned(pct, 2)}%)`,
        tone: up ? "up" : "down",
      });
      t.push({ text: "  |  ", tone: "muted" });
    }

    return t;
  }, [data]);

  if (!tokens.length) return null;

  // duplicate biar seamless loop
  const doubled = [...tokens, ...tokens];

  return (
    <div className="ticker rounded-2xl border border-neutral-200 bg-white/70 px-3 py-2 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/60">
      <div className="ticker__fade">
        <div className="ticker__track text-xs sm:text-sm font-medium whitespace-nowrap">
          {doubled.map((x, i) => (
            <Token key={i} text={x.text} tone={x.tone} />
          ))}
        </div>
      </div>
    </div>
  );
}
