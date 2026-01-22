import { NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

export const runtime = "nodejs";

type NormalNews = {
  title: string;
  source: string;
  url: string;
  publishedAt: number | null; // ms
};

function normalizeUrl(u: string) {
  try {
    const url = new URL(u);
    url.hash = "";
    return url.toString();
  } catch {
    return u;
  }
}

function uniq(arr: string[]) {
  return Array.from(new Set(arr.filter(Boolean)));
}

function scoreItem(item: NormalNews, needles: string[]) {
  const t = (item.title || "").toLowerCase();
  const u = (item.url || "").toLowerCase();

  let score = 0;
  for (const n of needles) {
    const k = n.toLowerCase();
    if (!k) continue;
    if (t.includes(k)) score += 5;
    if (u.includes(k)) score += 2;
  }

  // bonus kalau sumber indo (biar naik ke atas)
  const s = (item.source || "").toLowerCase();
  if (
    s.includes("cnbc") ||
    s.includes("kompas") ||
    s.includes("kontan") ||
    s.includes("tirto") ||
    s.includes("idx") ||
    s.includes("investor")
  ) {
    score += 2;
  }

  return score;
}

async function fetchYahooNews(query: string): Promise<NormalNews[]> {
  const url = new URL("https://query2.finance.yahoo.com/v1/finance/search");
  url.searchParams.set("q", query);
  url.searchParams.set("quotesCount", "0");
  url.searchParams.set("newsCount", "20");

  const res = await fetch(url.toString(), {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) return [];

  const json = (await res.json()) as {
    news?: {
      title?: string;
      publisher?: string;
      link?: string;
      providerPublishTime?: number;
    }[];
  };

  return (json.news ?? [])
    .map((n) => ({
      title: n.title ?? "",
      source: n.publisher ?? "Yahoo",
      url: n.link ?? "",
      publishedAt: n.providerPublishTime ? n.providerPublishTime * 1000 : null,
    }))
    .filter((x) => x.title && x.url);
}

async function fetchGoogleNewsRSS(query: string): Promise<NormalNews[]> {
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", query);
  url.searchParams.set("hl", "id");
  url.searchParams.set("gl", "ID");
  url.searchParams.set("ceid", "ID:id");

  const res = await fetch(url.toString(), {
    headers: {
      "user-agent": "Mozilla/5.0",
      accept: "application/rss+xml,text/xml",
    },
    cache: "no-store",
  });
  if (!res.ok) return [];

  const xml = await res.text();
  const parser = new XMLParser({ ignoreAttributes: false });
  const parsed = parser.parse(xml);

  const items = parsed?.rss?.channel?.item;
  const arr = Array.isArray(items) ? items : items ? [items] : [];

  return arr
    .map((it: any) => ({
      title: it?.title ?? "",
      source: it?.source?.["#text"] ?? it?.source ?? "Google News",
      url: it?.link ?? "",
      publishedAt: it?.pubDate ? new Date(it.pubDate).getTime() : null,
    }))
    .filter((x: NormalNews) => x.title && x.url);
}

// fallback selalu ada isi
async function fetchGoogleBusinessTopic(): Promise<NormalNews[]> {
  const url = new URL(
    "https://news.google.com/rss/headlines/section/topic/BUSINESS"
  );
  url.searchParams.set("hl", "id");
  url.searchParams.set("gl", "ID");
  url.searchParams.set("ceid", "ID:id");

  const res = await fetch(url.toString(), {
    headers: {
      "user-agent": "Mozilla/5.0",
      accept: "application/rss+xml,text/xml",
    },
    cache: "no-store",
  });
  if (!res.ok) return [];

  const xml = await res.text();
  const parser = new XMLParser({ ignoreAttributes: false });
  const parsed = parser.parse(xml);

  const items = parsed?.rss?.channel?.item;
  const arr = Array.isArray(items) ? items : items ? [items] : [];

  return arr
    .map((it: any) => ({
      title: it?.title ?? "",
      source: it?.source?.["#text"] ?? it?.source ?? "Google Business",
      url: it?.link ?? "",
      publishedAt: it?.pubDate ? new Date(it.pubDate).getTime() : null,
    }))
    .filter((x: NormalNews) => x.title && x.url);
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim(); // e.g. BBCA.JK
  const name = (searchParams.get("name") ?? "").trim(); // e.g. PT Bank ...
  const q = (searchParams.get("q") ?? "").trim(); // optional

  const baseTicker = symbol ? symbol.replace(".JK", "") : "";
  const isSelected = Boolean(symbol || name);

  // ✅ query utama: kalau selected -> pakai ticker dulu (paling nyantol)
  const primary = isSelected
    ? baseTicker || q || name
    : q || "saham indonesia bursa idx";

  // bikin beberapa variasi query biar makin ketemu
  const queries = isSelected
    ? uniq([
        baseTicker,
        `${baseTicker} saham`,
        `${baseTicker} IDX`,
        name,
        `${name} saham`,
        q,
      ])
    : uniq([
        primary,
        "saham indonesia",
        "IDX saham",
        "bursa efek indonesia saham",
      ]);

  // fetch beberapa query, tapi jangan kebanyakan
  const yahoo: NormalNews[] = [];
  const google: NormalNews[] = [];

  for (const qq of queries.slice(0, 4)) {
    if (yahoo.length < 20) yahoo.push(...(await fetchYahooNews(qq)));
    if (google.length < 20) google.push(...(await fetchGoogleNewsRSS(qq)));
    if (yahoo.length >= 20 && google.length >= 20) break;
  }

  // fallback
  const topic = await fetchGoogleBusinessTopic();

  const all = [...yahoo, ...google, ...topic];

  // dedup
  const dedup = new Map<string, NormalNews>();
  for (const item of all) {
    const key = normalizeUrl(item.url);
    if (!dedup.has(key)) dedup.set(key, { ...item, url: key });
  }

  const merged = Array.from(dedup.values());

  // ✅ scoring biar news sesuai saham naik ke atas
  const needles = uniq([
    baseTicker,
    `${baseTicker}.jk`,
    ...(name ? name.split(/\s+/).slice(0, 6) : []),
  ]);

  const scored = merged
    .map((it) => ({
      it,
      score: isSelected ? scoreItem(it, needles) : 0,
      time: it.publishedAt ?? 0,
    }))
    .sort((a, b) => {
      // selected: score dulu, baru waktu
      if (isSelected) {
        if (b.score !== a.score) return b.score - a.score;
      }
      return b.time - a.time;
    })
    .map((x) => x.it);

  return NextResponse.json({
    query: primary,
    needles,
    news: scored.slice(0, 25),
  });
}
