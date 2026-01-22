import { NextResponse } from "next/server";

export const runtime = "nodejs";

type ClearbitCompany = { name?: string; domain?: string; logo?: string };

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get("name") ?? "").trim();
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const base = symbol.replace(".JK", "").trim();

  const q = name || base;
  if (!q) return NextResponse.json({ domain: null, logoUrl: null });

  const url = new URL("https://autocomplete.clearbit.com/v1/companies/suggest");
  url.searchParams.set("query", q);

  const res = await fetch(url.toString(), {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) return NextResponse.json({ domain: null, logoUrl: null });

  const list = (await res.json()) as ClearbitCompany[];
  if (!Array.isArray(list) || list.length === 0)
    return NextResponse.json({ domain: null, logoUrl: null });

  const baseLower = base.toLowerCase();
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);

  const best = list
    .map((c) => {
      const d = (c.domain ?? "").toLowerCase();
      const n = (c.name ?? "").toLowerCase();
      let score = 0;

      if (d.endsWith(".co.id")) score += 5;
      else if (d.endsWith(".id")) score += 3;

      if (baseLower && (n.includes(baseLower) || d.includes(baseLower)))
        score += 4;
      for (const t of tokens) if (n.includes(t)) score += 1;

      return { c, score };
    })
    .sort((a, b) => b.score - a.score)[0]?.c;

  const domain = best?.domain ?? null;
  const logoUrl =
    best?.logo ?? (domain ? `https://logo.clearbit.com/${domain}` : null);

  return NextResponse.json({ domain, logoUrl });
}
