import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Item = {
  symbol: string;
  display: string;
  price: number | null;
  changePct: number | null;
};

const SYMBOLS = [
  "^JKSE",
  "BBCA.JK",
  "BBRI.JK",
  "BMRI.JK",
  "TLKM.JK",
  "ASII.JK",
  "MDKA.JK",
  "ADRO.JK",
  "ANTM.JK",
  "INDF.JK",
  "ICBP.JK",
  "UNVR.JK",
  "GOTO.JK",
  "BRPT.JK",
  "PGAS.JK",
  "PTBA.JK",
  "EXCL.JK",
  "BUMI.JK",
];

function displayOf(sym: string) {
  if (sym === "^JKSE") return "IHSG";
  return sym.replace(".JK", "");
}

let cache: { at: number; items: Item[] } | null = null;
const CACHE_MS = 5000;

async function fetchChartQuick(symbol: string) {
  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}`
  );
  url.searchParams.set("range", "1d");
  url.searchParams.set("interval", "1m");

  const res = await fetch(url.toString(), {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      accept: "application/json",
      "accept-language": "id-ID,id;q=0.9,en;q=0.7",
      referer: "https://finance.yahoo.com/",
    },
    cache: "no-store",
  });

  if (!res.ok) throw new Error(`chart ${symbol} ${res.status}`);

  const json = await res.json();
  const r = json?.chart?.result?.[0];
  const meta = r?.meta ?? {};

  const price =
    typeof meta?.regularMarketPrice === "number"
      ? meta.regularMarketPrice
      : null;

  const prevClose =
    typeof meta?.previousClose === "number"
      ? meta.previousClose
      : typeof meta?.chartPreviousClose === "number"
      ? meta.chartPreviousClose
      : null;

  const changePct =
    price != null && prevClose != null && prevClose !== 0
      ? ((price - prevClose) / prevClose) * 100
      : null;

  return { price, changePct };
}

async function withLimit<T, R>(
  items: T[],
  limit: number,
  fn: (x: T) => Promise<R>
) {
  const out: R[] = [];
  let i = 0;
  const workers = new Array(Math.min(limit, items.length))
    .fill(0)
    .map(async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    });
  await Promise.all(workers);
  return out;
}

export async function GET() {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_MS) {
    return NextResponse.json({
      asOf: cache.at,
      items: cache.items,
      cached: true,
    });
  }

  const results = await withLimit(SYMBOLS, 5, async (sym) => {
    try {
      const d = await fetchChartQuick(sym);
      return {
        symbol: sym,
        display: displayOf(sym),
        price: d.price,
        changePct: d.changePct,
      } satisfies Item;
    } catch {
      return {
        symbol: sym,
        display: displayOf(sym),
        price: null,
        changePct: null,
      } satisfies Item;
    }
  });

  // sort by abs changePct biar rame (null = paling bawah)
  results.sort((a, b) => {
    const A = a.changePct == null ? -1 : Math.abs(a.changePct);
    const B = b.changePct == null ? -1 : Math.abs(b.changePct);
    return B - A;
  });

  cache = { at: now, items: results };
  return NextResponse.json({ asOf: now, items: results, cached: false });
}
