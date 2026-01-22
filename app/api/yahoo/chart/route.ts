import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const range = (searchParams.get("range") ?? "6mo").trim();
  const interval = (searchParams.get("interval") ?? "1d").trim();

  if (!symbol)
    return NextResponse.json({ error: "symbol required" }, { status: 400 });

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
  const o: number[] = q?.open ?? [];
  const h: number[] = q?.high ?? [];
  const l: number[] = q?.low ?? [];
  const c: number[] = q?.close ?? [];

  const candles: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const time = ts[i];
    const open = o[i];
    const high = h[i];
    const low = l[i];
    const close = c[i];
    if (
      [open, high, low, close].some(
        (v) => typeof v !== "number" || !Number.isFinite(v)
      )
    )
      continue;
    candles.push({ time, open, high, low, close });
  }

  const lastClose = candles.length ? candles[candles.length - 1].close : null;

  return NextResponse.json({ symbol, range, interval, lastClose, candles });
}
