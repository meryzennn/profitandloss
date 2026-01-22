import { NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

export const runtime = "nodejs";

type NewsItem = {
  title: string;
  source: string;
  url: string;
  publishedAt: number | null;
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "saham indonesia bursa idx").trim();

  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
    q
  )}&hl=id&gl=ID&ceid=ID:id`;

  try {
    const res = await fetch(rssUrl, { cache: "no-store" });
    if (!res.ok) return NextResponse.json({ query: q, news: [] });

    const xml = await res.text();
    const parser = new XMLParser({ ignoreAttributes: false });
    const parsed = parser.parse(xml);

    const items = parsed?.rss?.channel?.item;
    const arr = Array.isArray(items) ? items : items ? [items] : [];

    const news: NewsItem[] = arr
      .map((it: any) => ({
        title: String(it?.title ?? "").trim(),
        source: String(
          it?.source?.["#text"] ?? it?.source ?? "Google News"
        ).trim(),
        url: String(it?.link ?? "").trim(),
        publishedAt: it?.pubDate ? Date.parse(it.pubDate) : null,
      }))
      .filter((x: NewsItem) => x.title && x.url)
      .slice(0, 30);

    return NextResponse.json({ query: q, news });
  } catch {
    return NextResponse.json({ query: q, news: [] });
  }
}
