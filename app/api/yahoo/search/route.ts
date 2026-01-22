import { NextResponse } from "next/server";

export const runtime = "nodejs";

type YahooSearchQuote = {
  symbol?: string;
  shortname?: string;
  longname?: string;
  quoteType?: string;
  exchange?: string;
  exchDisp?: string;
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json({ quotes: [] });

  const url = new URL("https://query2.finance.yahoo.com/v1/finance/search");
  url.searchParams.set("q", q);
  url.searchParams.set("quotesCount", "12");
  url.searchParams.set("newsCount", "0");

  const res = await fetch(url.toString(), {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Failed to fetch search results" },
      { status: 502 }
    );
  }

  const data = (await res.json()) as { quotes?: YahooSearchQuote[] };
  const raw = data.quotes ?? [];

  const filtered = raw
    .filter(
      (x) =>
        x.quoteType === "EQUITY" &&
        (x.symbol?.endsWith(".JK") || x.exchange === "JKT")
    )
    .map((x) => ({
      symbol: x.symbol ?? "",
      name: x.longname ?? x.shortname ?? x.symbol ?? "",
      exch: x.exchDisp ?? x.exchange ?? "",
    }))
    .filter((x) => x.symbol);

  return NextResponse.json({ quotes: filtered });
}
