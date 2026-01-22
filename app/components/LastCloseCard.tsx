"use client";

import React, { useEffect, useMemo, useState } from "react";
import { formatIDR, formatNumber } from "@/app/lib/number";

type Props = {
  symbol?: string;
  name?: string;
  tfLabel: string; // "1D" etc
  lastClose: number | null;
  prevClose: number | null;
  loading?: boolean;
  isIntraday?: boolean;
  onBackToNow?: () => void;
  onResetDefault?: () => void;
};

function formatSigned(n: number, digits = 0) {
  const s = n >= 0 ? "+" : "";
  return s + formatNumber(n, digits);
}

export default function LastCloseCard({
  symbol,
  name,
  tfLabel,
  lastClose,
  prevClose,
  loading,
  isIntraday,
  onBackToNow,
  onResetDefault,
}: Props) {
  const isIndex = symbol === "^JKSE";
  const label = isIntraday ? "Harga Terakhir" : "Penutupan Terakhir";

  const change =
    lastClose != null && prevClose != null ? lastClose - prevClose : null;

  const changePct =
    lastClose != null &&
    prevClose != null &&
    prevClose !== 0 &&
    Number.isFinite(prevClose)
      ? (change! / prevClose) * 100
      : null;

  const isUp = (change ?? 0) >= 0;
  const changeColor = isUp ? "text-emerald-400" : "text-rose-400";
  const changeBg = isUp ? "bg-emerald-500/10" : "bg-rose-500/10";

  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (lastClose == null) return;
    setFlash(isUp ? "up" : "down");
    const t = window.setTimeout(() => setFlash(null), 950);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, tfLabel, lastClose]);

  const priceText = useMemo(() => {
    if (lastClose == null) return loading ? "Loading..." : "-";
    return isIndex ? formatNumber(lastClose, 2) : formatIDR(lastClose);
  }, [lastClose, loading, isIndex]);

  const deltaText = useMemo(() => {
    if (change == null || changePct == null) return null;
    const dDigits = isIndex ? 2 : 0;
    return {
      delta: `${isUp ? "▲" : "▼"} ${formatSigned(change, dDigits)}`,
      pct: `${formatSigned(changePct, 2)}%`,
    };
  }, [change, changePct, isIndex, isUp]);

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white/70 p-4 shadow-sm backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            {label}
          </div>

          <div className="mt-1 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            {priceText}
          </div>

          <div className="mt-1 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
            {symbol === "^JKSE" ? "IHSG" : symbol?.replace(".JK", "") ?? "-"}
            {name ? ` • ${name}` : ""} • {tfLabel}
          </div>
        </div>

        {deltaText ? (
          <div
            className={[
              "rounded-xl px-3 py-2 transition",
              changeBg,
              flash === "up" ? "price-beat-up" : "",
              flash === "down" ? "price-beat-down" : "",
            ].join(" ")}
          >
            <div className={`text-sm font-semibold ${changeColor}`}>
              {deltaText.delta}
            </div>
            <div className={`text-xs ${changeColor}`}>{deltaText.pct}</div>
          </div>
        ) : (
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            {symbol ? (loading ? "…" : "No Δ") : "—"}
          </div>
        )}
      </div>

      {(onBackToNow || onResetDefault) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {onBackToNow && (
            <button
              type="button"
              onClick={onBackToNow}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs hover:bg-neutral-50 active:scale-[0.98] transition dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              Back to now
            </button>
          )}
          {onResetDefault && (
            <button
              type="button"
              onClick={onResetDefault}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs hover:bg-neutral-50 active:scale-[0.98] transition dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              Reset default
            </button>
          )}
        </div>
      )}
    </div>
  );
}
