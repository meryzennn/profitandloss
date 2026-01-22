import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

const ALLOWED_INTERVALS = new Set([
  "1m",
  "5m",
  "15m",
  "30m",
  "60m",
  "1d",
  "1wk",
  "1mo",
]);
const ALLOWED_RANGES = new Set(["1d", "5d", "1mo", "3mo", "6mo", "1y", "5y"]);

function normalizePair(range: string, interval: string) {
  const safeInterval = ALLOWED_INTERVALS.has(interval) ? interval : "1d";
  let safeRange = ALLOWED_RANGES.has(range) ? range : "6mo";

  const intraday = ["1m", "5m", "15m", "30m", "60m"].includes(safeInterval);
  if (intraday) {
    // intraday jangan panjang2
    if (
      safeRange === "6mo" ||
      safeRange === "1y" ||
      safeRange === "5y" ||
      safeRange === "3mo"
    )
      safeRange = "5d";
    if (safeInterval === "1m" && safeRange === "1mo") safeRange = "5d";
  } else {
    // daily/weekly/monthly: range minimal 1mo
    if (safeRange === "1d" || safeRange === "5d") safeRange = "1mo";
  }

  return { range: safeRange, interval: safeInterval };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const rangeRaw = (searchParams.get("range") ?? "6mo").trim();
  const intervalRaw = (searchParams.get("interval") ?? "1d").trim();

  if (!symbol)
    return NextResponse.json({ error: "symbol required" }, { status: 400 });

  const { range, interval } = normalizePair(rangeRaw, intervalRaw);

  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}`
  );
  url.searchParams.set("range", range);
  url.searchParams.set("interval", interval);

  const res = await fetch(url.toString(), {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok)
    return NextResponse.json(
      { error: "Failed to fetch chart" },
      { status: 502 }
    );

  const json = await res.json();
  const result = json?.chart?.result?.[0];

  const ts: number[] = result?.timestamp ?? [];
  const q = result?.indicators?.quote?.[0] ?? {};
  const o: (number | null)[] = q?.open ?? [];
  const h: (number | null)[] = q?.high ?? [];
  const l: (number | null)[] = q?.low ?? [];
  const c: (number | null)[] = q?.close ?? [];

  const candles: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const time = ts[i];
    const open = o[i];
    const high = h[i];
    const low = l[i];
    const close = c[i];
    if (
      ![open, high, low, close].every(
        (v) => typeof v === "number" && Number.isFinite(v)
      )
    )
      continue;
    candles.push({
      time,
      open: open as number,
      high: high as number,
      low: low as number,
      close: close as number,
    });
  }

  const lastClose = candles.length ? candles[candles.length - 1].close : null;

  return NextResponse.json({ symbol, range, interval, lastClose, candles });
}
