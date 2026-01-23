"use client";

import React, { useMemo } from "react";
import { formatNumber } from "@/app/lib/number";

type Candle = {
  time: number; // seconds
  open: number;
  high: number;
  low: number;
  close: number;
};

type StockItem = {
  symbol: string;
  name: string;
  exch: string;
  display: string;
};

export type QuoteResponse = {
  symbol: string;

  currency: string | null;
  exchangeTimezoneName: string | null;
  marketState: string | null;
  marketTime: number | null; // ms

  price: number | null;
  prevClose: number | null;
  open: number | null;

  bid: number | null;
  bidSize: number | null;
  ask: number | null;
  askSize: number | null;

  dayLow: number | null;
  dayHigh: number | null;

  fiftyTwoWeekLow: number | null;
  fiftyTwoWeekHigh: number | null;

  volume: number | null;
  avgVolume: number | null;
  marketCap: number | null;
  floatShares: number | null;

  beta: number | null;
  trailingPE: number | null;
  epsTTM: number | null;

  earningsDateStart: number | null;
  earningsDateEnd: number | null;
  dividendRate: number | null;
  dividendYield: number | null;
  exDividendDate: number | null;
  targetMeanPrice: number | null;
};

type Props = {
  selected: StockItem;
  candles: Candle[];
  quote?: QuoteResponse;
  loading?: boolean;
  updateAt: number | null; // ms
  beatClass?: string;
};

const dtJakarta = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
const dJakarta = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeZone: "Asia/Jakarta",
});
const compact = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 2,
});

function formatJakarta(ms: number | null) {
  if (!ms) return "--";
  return dtJakarta.format(new Date(ms));
}
function formatDate(ms: number | null) {
  if (!ms) return "--";
  return dJakarta.format(new Date(ms));
}
function ymdJakarta(ms: number) {
  return new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function fmtNum(n: number | null, digits = 2) {
  if (n == null) return "--";
  return formatNumber(n, digits);
}
function fmtInt(n: number | null) {
  if (n == null) return "--";
  return formatNumber(n, 0);
}
function fmtCompact(n: number | null) {
  if (n == null || n === 0) return "--";
  return compact.format(n);
}
function fmtYield(y: number | null) {
  if (y == null) return "--";
  return `${formatNumber(y * 100, 2)}%`;
}
function naIfIndex(isIndex: boolean, v: React.ReactNode) {
  return isIndex ? <span className="text-neutral-500">N/A</span> : v;
}

function StatRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="text-[12px] text-neutral-400">{label}</div>
      <div className="text-[12px] font-medium text-neutral-100 text-right">
        {value}
      </div>
    </div>
  );
}

export default function StockKeyStats({
  selected,
  candles,
  quote,
  loading,
  updateAt,
  beatClass = "",
}: Props) {
  const isIndex = selected.symbol.startsWith("^");

  const marketState = quote?.marketState ?? null;

  const { marketLabel, marketDot } = useMemo(() => {
    if (marketState === "REGULAR") {
      return { marketLabel: "Market buka", marketDot: "bg-emerald-400" };
    }
    if (marketState === "CLOSED") {
      return { marketLabel: "Market tutup", marketDot: "bg-neutral-500" };
    }
    if (!marketState) {
      return { marketLabel: "Unknown", marketDot: "bg-neutral-500" };
    }
    return { marketLabel: `Market: ${marketState}`, marketDot: "bg-amber-400" };
  }, [marketState]);

  const unit = isIndex ? "Pts" : quote?.currency ?? "";

  const last = candles.length ? candles[candles.length - 1] : null;
  const prev = candles.length >= 2 ? candles[candles.length - 2] : null;

  // Previous Close "ngikutin chart" (kalau market REGULAR dan ada candle hari ini, prev = candle sebelumnya)
  const prevCloseFromChart = useMemo(() => {
    if (!last) return null;
    if (marketState === "REGULAR" && prev) return prev.close;
    return last.close;
  }, [marketState, last, prev]);

  const previousClose = quote?.prevClose ?? prevCloseFromChart;
  const open = quote?.open ?? last?.open ?? null;

  const bid = quote?.bid ?? null;
  const bidSize = quote?.bidSize ?? null;
  const ask = quote?.ask ?? null;
  const askSize = quote?.askSize ?? null;

  const dayLow = quote?.dayLow ?? last?.low ?? null;
  const dayHigh = quote?.dayHigh ?? last?.high ?? null;

  const wLow = quote?.fiftyTwoWeekLow ?? null;
  const wHigh = quote?.fiftyTwoWeekHigh ?? null;

  const volume = quote?.volume ?? null;
  const avgVol = quote?.avgVolume ?? null;
  const marketCap = quote?.marketCap ?? null;

  const dividendYield = quote?.dividendYield ?? null;
  const pe = quote?.trailingPE ?? null;
  const eps = quote?.epsTTM ?? null;
  const floatShares = quote?.floatShares ?? null;
  const beta = quote?.beta ?? null;

  const earningsStart = quote?.earningsDateStart ?? null;
  const earningsEnd = quote?.earningsDateEnd ?? null;

  const earningsBadge = useMemo(() => {
    if (isIndex) return <span className="text-neutral-500">N/A</span>;

    const ms = earningsStart ?? earningsEnd;
    if (!ms) return <span>--</span>;

    const today = ymdJakarta(Date.now());
    const that = ymdJakarta(ms);

    if (that === today) {
      return (
        <span className="inline-flex items-center rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
          Today
        </span>
      );
    }

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tmr = ymdJakarta(tomorrow.getTime());
    if (that === tmr) {
      return (
        <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
          Tomorrow
        </span>
      );
    }

    return <span>{formatDate(ms)}</span>;
  }, [isIndex, earningsStart, earningsEnd]);

  // Change vs previousClose (buat box kanan)
  const change = useMemo(() => {
    const p = quote?.price;
    if (p == null || previousClose == null) return null;
    return p - previousClose;
  }, [quote?.price, previousClose]);

  const changePct = useMemo(() => {
    if (change == null || previousClose == null || previousClose === 0)
      return null;
    return (change / previousClose) * 100;
  }, [change, previousClose]);

  const isUp = (change ?? 0) >= 0;
  const changeColor = isUp ? "text-emerald-300" : "text-rose-300";
  const changeBg = isUp ? "bg-emerald-500/10" : "bg-rose-500/10";

  const forwardDiv = useMemo(() => {
    if (isIndex) return <span className="text-neutral-500">N/A</span>;

    const rate = quote?.dividendRate ?? null;
    const y = quote?.dividendYield ?? null;
    if (rate == null && y == null) return "--";
    const rateStr = rate != null ? fmtNum(rate, 2) : "--";
    const yStr = y != null ? ` (${fmtYield(y)})` : "";
    return (
      <span>
        {rateStr}
        {yStr}
      </span>
    );
  }, [isIndex, quote?.dividendRate, quote?.dividendYield]);

  const earningsRange = useMemo(() => {
    if (isIndex) return "N/A";
    if (!earningsStart && !earningsEnd) return "--";
    if (earningsStart && earningsEnd) {
      const a = formatDate(earningsStart);
      const b = formatDate(earningsEnd);
      return a === b ? a : `${a} – ${b}`;
    }
    return formatDate(earningsStart ?? earningsEnd);
  }, [isIndex, earningsStart, earningsEnd]);

  return (
    <aside className="w-full rounded-2xl border border-neutral-800 bg-neutral-950/40 p-4 shadow-sm backdrop-blur">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-neutral-400">Previous Close</div>
          <div className="mt-1 text-xl font-semibold text-neutral-100">
            {previousClose != null
              ? fmtNum(previousClose, 2)
              : loading
              ? "Loading..."
              : "--"}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500 truncate">
            {selected.display} • {selected.name}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          {/* ✅ ini “kuning-kuning” tadi, sekarang pasti ada text */}
          <div className="flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-950/60 px-3 py-2">
            <span className={`h-2 w-2 rounded-full ${marketDot}`} />
            <span className="text-xs text-neutral-200">{marketLabel}</span>
          </div>

          {change != null && changePct != null ? (
            change === 0 ? (
              <div
                className={`px-3 py-2 bg-neutral-500/10 rounded-xl ${beatClass}`}
              >
                <div className="text-sm font-semibold text-neutral-200">0</div>
                <div className="text-xs text-neutral-300">0%</div>
              </div>
            ) : (
              <div className={`px-3 py-2 ${changeBg} ${beatClass} rounded-xl`}>
                <div className={`text-sm font-semibold ${changeColor}`}>
                  {isUp ? "▲" : "▼"} {fmtNum(change, 2)}
                </div>
                <div className={`text-xs ${changeColor}`}>
                  {fmtNum(changePct, 2)}%
                </div>
              </div>
            )
          ) : (
            <div className="text-xs text-neutral-500">
              {loading ? "…" : "No Δ"}
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 text-[11px] text-neutral-500 flex items-center justify-between gap-2">
        <span className="text-neutral-500">{unit ? ` ${unit}` : ""}</span>

        <span className="text-neutral-500">{unit}</span>
      </div>

      <div className="my-4 h-px bg-neutral-800" />

      {/* Key stats */}
      <div className="text-xs font-semibold text-neutral-200">Key stats</div>
      <div className="mt-2 divide-y divide-neutral-800">
        <StatRow label="Next earnings report" value={earningsBadge} />
        <StatRow
          label="Volume"
          value={<span title={fmtInt(volume)}>{fmtCompact(volume)}</span>}
        />
        <StatRow
          label="Average Volume (30D)"
          value={<span title={fmtInt(avgVol)}>{fmtCompact(avgVol)}</span>}
        />
        <StatRow
          label="Market capitalization"
          value={naIfIndex(
            isIndex,
            <span title={fmtInt(marketCap)}>{fmtCompact(marketCap)}</span>
          )}
        />
        <StatRow
          label="Dividend yield (indicated)"
          value={naIfIndex(isIndex, fmtYield(dividendYield))}
        />
        <StatRow
          label="Price to earnings Ratio (TTM)"
          value={naIfIndex(isIndex, fmtNum(pe, 2))}
        />
        <StatRow
          label="Basic EPS (TTM)"
          value={naIfIndex(isIndex, fmtNum(eps, 2))}
        />
        <StatRow
          label="Shares float"
          value={naIfIndex(
            isIndex,
            <span title={fmtInt(floatShares)}>{fmtCompact(floatShares)}</span>
          )}
        />
        <StatRow
          label="Beta (5Y Monthly)"
          value={naIfIndex(isIndex, fmtNum(beta, 2))}
        />
      </div>

      <div className="my-4 h-px bg-neutral-800" />

      {/* Details */}
      <details>
        <summary className="cursor-pointer select-none text-xs font-semibold text-neutral-200">
          Quote details
        </summary>

        <div className="mt-2 divide-y divide-neutral-800">
          <StatRow label="Previous Close" value={fmtNum(previousClose, 2)} />
          <StatRow label="Open" value={fmtNum(open, 2)} />

          <StatRow
            label="Bid"
            value={
              <>
                {fmtNum(bid, 2)} x {bidSize != null ? fmtInt(bidSize) : "--"}
              </>
            }
          />
          <StatRow
            label="Ask"
            value={
              <>
                {fmtNum(ask, 2)} x {askSize != null ? fmtInt(askSize) : "--"}
              </>
            }
          />

          <StatRow
            label="Day's Range"
            value={
              dayLow != null && dayHigh != null
                ? `${fmtNum(dayLow, 2)} - ${fmtNum(dayHigh, 2)}`
                : "--"
            }
          />
          <StatRow
            label="52 Week Range"
            value={
              wLow != null && wHigh != null
                ? `${fmtNum(wLow, 2)} - ${fmtNum(wHigh, 2)}`
                : "--"
            }
          />

          <StatRow
            label="Volume"
            value={<span title={fmtInt(volume)}>{fmtCompact(volume)}</span>}
          />
          <StatRow
            label="Avg. Volume"
            value={<span title={fmtInt(avgVol)}>{fmtCompact(avgVol)}</span>}
          />

          <StatRow
            label="Market Cap (intraday)"
            value={naIfIndex(
              isIndex,
              <span title={fmtInt(marketCap)}>{fmtCompact(marketCap)}</span>
            )}
          />
          <StatRow
            label="Beta (5Y Monthly)"
            value={naIfIndex(isIndex, fmtNum(beta, 2))}
          />
          <StatRow
            label="PE Ratio (TTM)"
            value={naIfIndex(isIndex, fmtNum(pe, 2))}
          />
          <StatRow
            label="EPS (TTM)"
            value={naIfIndex(isIndex, fmtNum(eps, 2))}
          />

          <StatRow label="Earnings Date (est.)" value={earningsRange} />
          <StatRow label="Forward Dividend & Yield" value={forwardDiv} />
          <StatRow
            label="Ex-Dividend Date"
            value={naIfIndex(
              isIndex,
              formatDate(quote?.exDividendDate ?? null)
            )}
          />
          <StatRow
            label="1y Target Est"
            value={naIfIndex(
              isIndex,
              fmtNum(quote?.targetMeanPrice ?? null, 2)
            )}
          />
        </div>
      </details>
    </aside>
  );
}
