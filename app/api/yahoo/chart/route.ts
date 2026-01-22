import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Candle = {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const range = (searchParams.get("range") ?? "6mo").trim();
  const interval = (searchParams.get("interval") ?? "1d").trim();

  if (!symbol)
    return NextResponse.json({ error: "symbol is required" }, { status: 400 });

  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}`
  );
  url.searchParams.set("range", range);
  url.searchParams.set("interval", interval);
  url.searchParams.set("includePrePost", "false");
  url.searchParams.set("events", "div|split");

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
  if (!result) {
    const err = json?.chart?.error?.description ?? "No chart result";
    return NextResponse.json({ error: err }, { status: 502 });
  }

  const ts: number[] = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0] ?? {};
  const opens: (number | null)[] = quote.open ?? [];
  const highs: (number | null)[] = quote.high ?? [];
  const lows: (number | null)[] = quote.low ?? [];
  const closes: (number | null)[] = quote.close ?? [];
  const vols: (number | null)[] = quote.volume ?? [];

  const candles: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const o = opens[i],
      h = highs[i],
      l = lows[i],
      c = closes[i];
    const v = vols[i];
    if (
      typeof ts[i] !== "number" ||
      o == null ||
      h == null ||
      l == null ||
      c == null
    )
      continue;
    candles.push({
      time: ts[i],
      open: o,
      high: h,
      low: l,
      close: c,
      volume: typeof v === "number" ? v : 0,
    });
  }

  const lastClose = candles.length ? candles[candles.length - 1].close : null;

  return NextResponse.json({ symbol, range, interval, lastClose, candles });
}
