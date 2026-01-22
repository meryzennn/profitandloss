import { NextResponse } from "next/server";

export const runtime = "nodejs";

type QuoteItem = {
  symbol: string;
  shortName?: string;
  longName?: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
  regularMarketTime?: number;
  currency?: string;
};

const SYMBOLS: string[] = [
  "^JKSE", // IHSG
  "BBCA.JK",
  "BBRI.JK",
  "BMRI.JK",
  "BBNI.JK",
  "TLKM.JK",
  "ASII.JK",
  "UNVR.JK",
  "ICBP.JK",
  "INDF.JK",
  "GOTO.JK",
  "TPIA.JK",
  "BYAN.JK",
  "AMRT.JK",
  "MDKA.JK",
  "ANTM.JK",
  "PTBA.JK",
  "ADRO.JK",
  "PGAS.JK",
  "JSMR.JK",
  "KLBF.JK",
  "SMGR.JK",
  "CPIN.JK",
  "BRPT.JK",
  "EXCL.JK",
  "ISAT.JK",
  "MAPI.JK",
  "ERAA.JK",
  "BRIS.JK",
  "ARTO.JK",
];

function pickName(q: QuoteItem) {
  return q.shortName || q.longName || q.symbol;
}

function num(x: unknown) {
  return typeof x === "number" && Number.isFinite(x) ? x : null;
}

export async function GET() {
  const url = new URL("https://query1.finance.yahoo.com/v7/finance/quote");
  url.searchParams.set("symbols", SYMBOLS.join(","));

  const res = await fetch(url.toString(), {
    headers: {
      "user-agent": "Mozilla/5.0",
      accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Failed to fetch Yahoo quotes" },
      { status: 502 }
    );
  }

  const json = await res.json();
  const results: QuoteItem[] = json?.quoteResponse?.result ?? [];

  const mapped = results
    .map((q) => ({
      symbol: q.symbol,
      name: pickName(q),
      price: num(q.regularMarketPrice),
      change: num(q.regularMarketChange),
      changePct: num(q.regularMarketChangePercent),
      time: num(q.regularMarketTime),
      currency: q.currency ?? null,
    }))
    .filter((x) => x.symbol);

  const ihsg = mapped.find((x) => x.symbol === "^JKSE") ?? null;

  const stocks = mapped.filter((x) => x.symbol.endsWith(".JK"));

  const gainers = [...stocks]
    .filter((x) => (x.changePct ?? -9999) > 0)
    .sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0))
    .slice(0, 8);

  const losers = [...stocks]
    .filter((x) => (x.changePct ?? 9999) < 0)
    .sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0))
    .slice(0, 8);

  const out = {
    updatedAt: Date.now(),
    ihsg,
    gainers,
    losers,
  };

  return NextResponse.json(out, {
    headers: {
      "Cache-Control": "s-maxage=20, stale-while-revalidate=60",
    },
  });
}
