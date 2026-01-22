import { NextResponse } from "next/server";
import { IDX_WATCHLIST } from "@/app/lib/idxSymbols";

export const runtime = "nodejs";

type Item = {
  symbol: string;
  label: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
};

type Payload = {
  updatedAt: number;
  ihsg: Item | null;
  gainers: Item[];
  losers: Item[];
  stale?: boolean;
  error?: string;
};

let LAST_GOOD: Payload | null = null;

function isNum(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

function lastTwoFinite(arr: Array<number | null | undefined>) {
  const finite = arr.filter((x): x is number => isNum(x));
  if (finite.length < 2) return null;
  const last = finite[finite.length - 1];
  const prev = finite[finite.length - 2];
  return { prev, last };
}

async function fetchLastCloseAndPrev(symbol: string) {
  // range kecil biar cepet
  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}`
  );
  url.searchParams.set("range", "5d");
  url.searchParams.set("interval", "1d");

  const res = await fetch(url.toString(), {
    headers: {
      "user-agent": "Mozilla/5.0",
      accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return {
      symbol,
      prev: null as number | null,
      last: null as number | null,
      error: `chart ${res.status}`,
    };
  }

  const json = await res.json();
  const r0 = json?.chart?.result?.[0];
  const closes: Array<number | null | undefined> =
    r0?.indicators?.quote?.[0]?.close ?? [];

  const two = lastTwoFinite(closes);
  if (!two) {
    return {
      symbol,
      prev: null as number | null,
      last: null as number | null,
      error: "no-close",
    };
  }
  return {
    symbol,
    prev: two.prev,
    last: two.last,
    error: null as string | null,
  };
}

// simple concurrency pool
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (t: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let idx = 0;

  const workers = Array.from({ length: Math.max(1, limit) }, async () => {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur]);
    }
  });

  await Promise.all(workers);
  return results;
}

export async function GET() {
  try {
    // jangan kebanyakan biar gak berat
    const symbols = ["^JKSE", ...IDX_WATCHLIST.slice(0, 25)];

    // fetch paralel tapi dibatasin
    const rows = await mapLimit(symbols, 6, fetchLastCloseAndPrev);

    const mapped: Item[] = rows.map((r) => {
      const label = r.symbol === "^JKSE" ? "IHSG" : r.symbol.replace(".JK", "");
      if (!isNum(r.last) || !isNum(r.prev) || r.prev === 0) {
        return {
          symbol: r.symbol,
          label,
          price: isNum(r.last) ? r.last : null,
          change: null,
          changePct: null,
        };
      }
      const change = r.last - r.prev;
      const changePct = (change / r.prev) * 100;
      return { symbol: r.symbol, label, price: r.last, change, changePct };
    });

    const ihsg = mapped.find((x) => x.symbol === "^JKSE") ?? null;

    const stocks = mapped
      .filter((x) => x.symbol.endsWith(".JK"))
      .filter((x) => x.changePct != null);

    const gainers = [...stocks]
      .filter((x) => (x.changePct ?? -9999) > 0)
      .sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0))
      .slice(0, 8);

    const losers = [...stocks]
      .filter((x) => (x.changePct ?? 9999) < 0)
      .sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0))
      .slice(0, 8);

    const payload: Payload = { updatedAt: Date.now(), ihsg, gainers, losers };

    const allEmpty =
      !payload.ihsg ||
      ((payload.gainers?.length ?? 0) === 0 &&
        (payload.losers?.length ?? 0) === 0);

    if (!allEmpty) LAST_GOOD = payload;

    // kalau kosong semua, fallback last good biar ticker gak “IHSG: - …”
    if (allEmpty && LAST_GOOD) {
      return NextResponse.json({
        ...LAST_GOOD,
        stale: true,
        error: "Yahoo chart empty",
      });
    }

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control":
          "public, max-age=10, s-maxage=30, stale-while-revalidate=120",
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    if (LAST_GOOD)
      return NextResponse.json({ ...LAST_GOOD, stale: true, error: msg });
    return NextResponse.json({
      updatedAt: Date.now(),
      ihsg: null,
      gainers: [],
      losers: [],
      error: msg,
    } satisfies Payload);
  }
}
