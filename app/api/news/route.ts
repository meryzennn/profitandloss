import { NextResponse } from "next/server";

export const runtime = "nodejs";

// ✅ penting: paksa route handler selalu dinamis (ga jadi static/cached)
export const dynamic = "force-dynamic";
export const revalidate = 0;

type NewsItem = {
  title: string;
  source: string;
  url: string;
  finalUrl: string;
  publishedAt: number | null;
  domain: string | null;
  favicon: string | null;
};

function decodeHtml(s: string) {
  return s
    .replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function pickTag(block: string, tag: string) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = block.match(re);
  return m ? decodeHtml(m[1].trim()) : "";
}

function domainFromUrl(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function faviconFromUrl(u: string) {
  try {
    const origin = new URL(u).origin;
    return `${origin}/favicon.ico`;
  } catch {
    return null;
  }
}

const BAD_HOST_PARTS = [
  "news.google.com",
  "google.com",
  "googleusercontent.com",
  "gstatic.com",
  "googletagmanager.com",
  "google-analytics.com",
  "doubleclick.net",
  "pagead2.googlesyndication.com",
  "adservice.google.com",
  "youtube.com",
  "w3.org",
  "schema.org",
];

const BAD_PATH_PARTS = [
  "/gtag/js",
  "/analytics.js",
  "/collect",
  "/pagead/",
  "/tag/js",
];

const BAD_EXT = [
  ".js",
  ".css",
  ".map",
  ".json",
  ".xml",
  ".rss",
  ".ico",
  ".svg",
];

function isBadUrl(u: string) {
  try {
    const x = new URL(u);
    const host = x.hostname.replace(/^www\./, "").toLowerCase();
    const path = (x.pathname || "").toLowerCase();

    if (!/^https?:$/.test(x.protocol)) return true;
    if (BAD_HOST_PARTS.some((p) => host.includes(p))) return true;
    if (BAD_PATH_PARTS.some((p) => path.includes(p))) return true;
    if (BAD_EXT.some((e) => path.endsWith(e))) return true;
    if (/\.(png|jpe?g|webp|gif)(\?|#|$)/i.test(u)) return true;

    return false;
  } catch {
    return true;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  ms = 8000
) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const res = await fetch(url, {
      ...init,
      signal: ac.signal,
      headers: {
        "user-agent": "Mozilla/5.0",
        "accept-language": "id-ID,id;q=0.9,en;q=0.7",
        accept:
          "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.7",
        ...(init.headers || {}),
      },
      cache: "no-store",
      redirect: "follow",
    });
    return res;
  } finally {
    clearTimeout(t);
  }
}

function extractPublisherCandidates(html: string) {
  const urls = new Set<string>();

  for (const m of html.matchAll(/data-n-au="([^"]+)"/gi)) {
    const u = decodeHtml(m[1]);
    if (u.startsWith("http")) urls.add(u);
  }

  for (const m of html.matchAll(
    /https:\/\/www\.google\.com\/url\?url=([^"&]+)/gi
  )) {
    try {
      urls.add(decodeURIComponent(m[1]));
    } catch {}
  }

  for (const m of html.matchAll(/[?&]url=([^"&]+)/gi)) {
    try {
      const cand = decodeURIComponent(m[1]);
      if (cand.startsWith("http")) urls.add(cand);
    } catch {}
  }

  for (const m of html.matchAll(/<a[^>]+href="(https?:\/\/[^"]+)"/gi)) {
    const u = decodeHtml(m[1]);
    urls.add(u);
  }

  return Array.from(urls)
    .filter((u) => u.startsWith("http") && !isBadUrl(u))
    .slice(0, 80);
}

function pickBestCandidate(urls: string[]) {
  let best = "";
  let bestScore = -999;

  for (const u of urls) {
    let score = 0;
    try {
      const x = new URL(u);
      const host = x.hostname.replace(/^www\./, "");
      if (host.endsWith(".co.id")) score += 12;
      else if (host.endsWith(".id")) score += 10;

      score += Math.min(10, Math.floor((x.pathname?.length || 0) / 12));
      if (u.includes("utm_")) score -= 2;
      if (u.includes("amp")) score -= 1;
    } catch {}

    if (score > bestScore) {
      bestScore = score;
      best = u;
    }
  }
  return best || "";
}

async function resolveFinalUrlFromGoogleNews(googleUrl: string) {
  try {
    const r = await fetchWithTimeout(googleUrl, { method: "GET" }, 8000);
    const html = await r.text();

    const cands = extractPublisherCandidates(html);
    const best = pickBestCandidate(cands);

    return best || googleUrl;
  } catch {
    return googleUrl;
  }
}

async function resolveFinalUrlSmart(url: string) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("news.google.com")) {
      return await resolveFinalUrlFromGoogleNews(url);
    }
    return url;
  } catch {
    return url;
  }
}

const metaCache = new Map<
  string,
  { finalUrl: string; domain: string | null; favicon: string | null }
>();

async function withLimit<T>(
  items: T[],
  limit: number,
  fn: (x: T) => Promise<void>
) {
  let i = 0;
  const workers = new Array(Math.min(limit, items.length))
    .fill(0)
    .map(async () => {
      while (i < items.length) {
        const idx = i++;
        await fn(items[idx]);
      }
    });
  await Promise.all(workers);
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  // ⚠️ kalau UI lu gak ngirim q, dia bakal pake default ini (mungkin hasilnya emang tua)
  const rawQ = (searchParams.get("q") || "IHSG").trim();

  // ✅ opsional: batasi ke berita fresh
  // (Google News search operator; biasanya works di RSS juga)
  const q = searchParams.get("fresh") === "0" ? rawQ : `${rawQ} when:7d`;

  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = Math.min(
    20,
    Math.max(1, Number(searchParams.get("pageSize") || "10"))
  );

  // ✅ cache-bust kecil biar gak ketabrak proxy cache upstream
  const bust = Date.now();

  const rssUrl =
    `https://news.google.com/rss/search?q=${encodeURIComponent(q)}` +
    `&hl=id&gl=ID&ceid=ID:id&_=${bust}`;

  const rssRes = await fetchWithTimeout(rssUrl, { method: "GET" }, 8000);
  if (!rssRes.ok) {
    const res = NextResponse.json({
      query: q,
      page,
      pageSize,
      total: 0,
      news: [],
    });
    res.headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
    res.headers.set("CDN-Cache-Control", "no-store");
    res.headers.set("Vercel-CDN-Cache-Control", "no-store");
    return res;
  }

  const xml = await rssRes.text();

  const blocks: string[] = [];
  const re = /<item>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) blocks.push(m[1]);

  const parsed: NewsItem[] = blocks.map((block) => {
    const title = pickTag(block, "title");
    const link = pickTag(block, "link");
    const pubDate = pickTag(block, "pubDate");
    const source = pickTag(block, "source") || "News";
    const publishedAt = pubDate ? Date.parse(pubDate) : null;

    return {
      title,
      source,
      url: link,
      finalUrl: link,
      publishedAt: Number.isFinite(publishedAt as any)
        ? (publishedAt as number)
        : null,
      domain: null,
      favicon: null,
    };
  });

  parsed.sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));

  const total = parsed.length;
  const start = (page - 1) * pageSize;
  const pageItems = parsed.slice(start, start + pageSize);

  await withLimit(pageItems, 4, async (it) => {
    const cached = metaCache.get(it.url);
    if (cached) {
      it.finalUrl = cached.finalUrl;
      it.domain = cached.domain;
      it.favicon = cached.favicon;
      return;
    }

    const finalUrl = await resolveFinalUrlSmart(it.url);
    const domain = domainFromUrl(finalUrl);
    const favicon = faviconFromUrl(finalUrl);

    it.finalUrl = finalUrl;
    it.domain = domain;
    it.favicon = favicon;

    metaCache.set(it.url, { finalUrl, domain, favicon });
  });

  const res = NextResponse.json({
    query: q,
    page,
    pageSize,
    total,
    news: pageItems,
  });

  // ✅ anti cache end-to-end
  res.headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
  res.headers.set("CDN-Cache-Control", "no-store");
  res.headers.set("Vercel-CDN-Cache-Control", "no-store");

  return res;
}
