import { NextResponse } from "next/server";

export const runtime = "nodejs";

type NewsItem = {
  title: string;
  source: string;
  url: string; // rss item url (google news)
  finalUrl: string; // artikel asli
  publishedAt: number | null;
  thumbnail: string | null; // og:image
  favicon: string | null;
  domain: string | null;
};

function decodeHtml(s: string) {
  return s
    .replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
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
    return `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(
      origin
    )}&sz=64`;
  } catch {
    return null;
  }
}

// 🔥 hard deny (biar gak nyasar ke JS/ads/asset google)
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

    if (BAD_HOST_PARTS.some((p) => host.includes(p))) return true;
    if (BAD_PATH_PARTS.some((p) => path.includes(p))) return true;
    if (BAD_EXT.some((e) => path.endsWith(e))) return true;

    // block image direct juga (kadang ke-capture dari html google)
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

// validasi: harus HTML (artikel), bukan JS/asset
async function validateArticleUrl(u: string) {
  if (!u || isBadUrl(u)) return false;

  try {
    const r = await fetchWithTimeout(u, { method: "GET" }, 7000);
    const ct = (r.headers.get("content-type") || "").toLowerCase();
    if (!r.ok) return false;

    // harus HTML
    if (!ct.includes("text/html")) return false;

    // jangan balik lagi ke google host
    const final = r.url || u;
    if (isBadUrl(final)) return false;

    return true;
  } catch {
    return false;
  }
}

function extractOutboundCandidates(html: string) {
  const urls = new Set<string>();

  // data-n-au="https://site.com/...."
  for (const m of html.matchAll(/data-n-au="([^"]+)"/gi)) {
    const u = decodeHtml(m[1]);
    if (u.startsWith("http")) urls.add(u);
  }

  // canonical
  for (const m of html.matchAll(/rel="canonical"[^>]*href="([^"]+)"/gi)) {
    const u = decodeHtml(m[1]);
    if (u.startsWith("http")) urls.add(u);
  }

  // google redirect url=REAL
  for (const m of html.matchAll(
    /https:\/\/www\.google\.com\/url\?url=([^"&]+)/gi
  )) {
    urls.add(decodeURIComponent(m[1]));
  }
  for (const m of html.matchAll(/[?&]url=([^"&]+)/gi)) {
    const cand = decodeURIComponent(m[1]);
    if (cand.startsWith("http")) urls.add(cand);
  }

  // href https
  for (const m of html.matchAll(/href="(https?:\/\/[^"]+)"/gi)) {
    const u = decodeHtml(m[1]);
    urls.add(u);
  }

  // raw https
  for (const m of html.matchAll(/https?:\/\/[^\s"'<>]+/g)) {
    urls.add(m[0]);
  }

  // filter trash
  return Array.from(urls).filter((u) => u.startsWith("http") && !isBadUrl(u));
}

async function resolveFinalUrlFromGoogleNews(googleUrl: string) {
  try {
    const r = await fetchWithTimeout(googleUrl, { method: "GET" }, 8000);
    const html = await r.text();

    const candidates = extractOutboundCandidates(html);

    // urutin: domain .id dulu + path panjang (lebih kemungkinan artikel)
    const scored = candidates
      .map((u) => {
        let score = 0;
        try {
          const x = new URL(u);
          const host = x.hostname.replace(/^www\./, "");
          if (host.endsWith(".co.id")) score += 12;
          else if (host.endsWith(".id")) score += 10;
          score += Math.min(10, Math.floor((x.pathname?.length || 0) / 10));
          if (u.includes("utm_")) score -= 2;
        } catch {}
        return { u, score };
      })
      .sort((a, b) => b.score - a.score)
      .map((x) => x.u);

    // cari yang benar-benar HTML artikel
    for (const u of scored) {
      if (await validateArticleUrl(u)) return u;
    }

    // fallback terakhir: url hasil redirect
    const final = r.url || googleUrl;
    if (!isBadUrl(final) && (await validateArticleUrl(final))) return final;

    return googleUrl;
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

    // normal link
    const ok = await validateArticleUrl(url);
    if (ok) return url;
    return url;
  } catch {
    return url;
  }
}

function extractOgImage(html: string) {
  const patterns = [
    /property=["']og:image["'][^>]*content=["']([^"']+)["']/i,
    /content=["']([^"']+)["'][^>]*property=["']og:image["']/i,
    /name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i,
    /content=["']([^"']+)["'][^>]*name=["']twitter:image["']/i,
    /property=["']og:image:secure_url["'][^>]*content=["']([^"']+)["']/i,
  ];
  for (const p of patterns) {
    const m = html.match(p);
    if (m?.[1]) return m[1];
  }
  return null;
}

function normalizeImageUrl(img: string, baseUrl: string) {
  try {
    if (img.startsWith("//")) return "https:" + img;
    if (img.startsWith("/")) {
      const u = new URL(baseUrl);
      return u.origin + img;
    }
    new URL(img);
    return img;
  } catch {
    return null;
  }
}

async function fetchOgImage(finalUrl: string) {
  try {
    const r = await fetchWithTimeout(finalUrl, { method: "GET" }, 8000);
    const ct = (r.headers.get("content-type") || "").toLowerCase();
    if (!r.ok || !ct.includes("text/html")) return null;

    const html = await r.text();
    const og = extractOgImage(html);
    if (!og) return null;
    const normalized = normalizeImageUrl(og, finalUrl);
    // jangan googleusercontent
    if (!normalized || isBadUrl(normalized)) return null;
    return normalized;
  } catch {
    return null;
  }
}

const metaCache = new Map<
  string,
  {
    finalUrl: string;
    thumbnail: string | null;
    domain: string | null;
    favicon: string | null;
  }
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
  const q = (searchParams.get("q") || "saham indonesia bursa idx").trim();

  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = Math.min(
    20,
    Math.max(1, Number(searchParams.get("pageSize") || "10"))
  );

  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
    q
  )}&hl=id&gl=ID&ceid=ID:id`;
  const rssRes = await fetchWithTimeout(rssUrl, { method: "GET" }, 8000);
  if (!rssRes.ok)
    return NextResponse.json({ query: q, page, pageSize, total: 0, news: [] });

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
      thumbnail: null,
      domain: domainFromUrl(link),
      favicon: faviconFromUrl(link),
    };
  });

  parsed.sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));

  const total = parsed.length;
  const start = (page - 1) * pageSize;
  const pageItems = parsed.slice(start, start + pageSize);

  await withLimit(pageItems, 3, async (it) => {
    const cached = metaCache.get(it.url);
    if (cached) {
      it.finalUrl = cached.finalUrl;
      it.thumbnail = cached.thumbnail;
      it.domain = cached.domain;
      it.favicon = cached.favicon;
      return;
    }

    const finalUrl = await resolveFinalUrlSmart(it.url);
    const domain = domainFromUrl(finalUrl);
    const favicon = faviconFromUrl(finalUrl);
    const thumbnail = await fetchOgImage(finalUrl);

    it.finalUrl = finalUrl;
    it.domain = domain;
    it.favicon = favicon;
    it.thumbnail = thumbnail;

    metaCache.set(it.url, { finalUrl, thumbnail, domain, favicon });
  });

  return NextResponse.json({
    query: q,
    page,
    pageSize,
    total,
    news: pageItems,
  });
}
