import { NextResponse } from "next/server";

export const runtime = "nodejs";

type YahooSearchQuote = {
  symbol?: string;
  shortname?: string;
  longname?: string;
  exchDisp?: string;
  exchange?: string;
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const ihsg = { symbol: "^JKSE", name: "IHSG (IDX Composite)", exch: "IDX" };

  if (!q) return NextResponse.json({ quotes: [ihsg] });

  const url = new URL("https://query2.finance.yahoo.com/v1/finance/search");
  url.searchParams.set("q", q);
  url.searchParams.set("quotesCount", "20");
  url.searchParams.set("newsCount", "0");

  const res = await fetch(url.toString(), {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) return NextResponse.json({ quotes: [ihsg] });

  const json = await res.json();
  const quotes: YahooSearchQuote[] = json?.quotes ?? [];

  const idxOnly = quotes
    .map((it) => ({
      symbol: String(it.symbol ?? ""),
      name: String(it.longname ?? it.shortname ?? it.symbol ?? ""),
      exch: String(it.exchDisp ?? it.exchange ?? ""),
    }))
    .filter(
      (x) => x.symbol && (x.symbol.endsWith(".JK") || x.symbol === "^JKSE")
    )
    .slice(0, 12);

  const qq = q.toLowerCase();
  const wantsIhsg =
    qq.includes("ihsg") || qq.includes("jkse") || qq.includes("idx");
  const out = wantsIhsg
    ? [ihsg, ...idxOnly.filter((x) => x.symbol !== "^JKSE")]
    : idxOnly;

  return NextResponse.json({ quotes: out.length ? out : [ihsg] });
}
