import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Item = {
  symbol: string; // "BBCA.JK"
  display: string; // "BBCA"
  price: number | null;
  changePct: number | null;
};

declare global {
  // eslint-disable-next-line no-var
  var __yahooSession: { at: number; cookie: string; crumb: string } | undefined;
}

const SESSION_TTL = 6 * 60 * 60 * 1000;

function splitSetCookieHeader(v: string) {
  return v
    .split(/,(?=[^;,=\s]+=[^;,]+)/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

function cookiesFromHeaders(headers: Headers) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyHeaders = headers as any;
  let setCookies: string[] = [];

  if (typeof anyHeaders.getSetCookie === "function") {
    try {
      const arr = anyHeaders.getSetCookie();
      if (Array.isArray(arr)) setCookies = arr;
    } catch {}
  }

  if (!setCookies.length) {
    const sc = headers.get("set-cookie");
    if (sc) setCookies = splitSetCookieHeader(sc);
  }

  const pairs = setCookies.map((c) => c.split(";")[0]?.trim()).filter(Boolean);
  const map = new Map<string, string>();
  for (const p of pairs) {
    const eq = p.indexOf("=");
    if (eq > 0) map.set(p.slice(0, eq), p);
  }
  return Array.from(map.values()).join("; ");
}

async function fetchText(url: string, headers?: Record<string, string>) {
  const res = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0",
      "accept-language": "en-US,en;q=0.9,id;q=0.8",
      referer: "https://finance.yahoo.com/",
      ...(headers ?? {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, text, headers: res.headers };
}

async function fetchJson(url: string, headers?: Record<string, string>) {
  const res = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0",
      accept: "application/json",
      "accept-language": "en-US,en;q=0.9,id;q=0.8",
      referer: "https://finance.yahoo.com/",
      ...(headers ?? {}),
    },
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

async function getSession() {
  const now = Date.now();
  const cached = globalThis.__yahooSession;
  if (cached && now - cached.at < SESSION_TTL) return cached;

  // landing to get cookie
  const landing = await fetchText(
    "https://finance.yahoo.com/quote/AAPL?p=AAPL"
  );
  const cookie = cookiesFromHeaders(landing.headers);

  // crumb
  const crumbRes = await fetchText(
    "https://query1.finance.yahoo.com/v1/test/getcrumb",
    cookie ? { cookie } : undefined
  );
  const crumb = (crumbRes.text ?? "").trim();

  if (cookie && crumb) {
    globalThis.__yahooSession = { at: now, cookie, crumb };
    return globalThis.__yahooSession;
  }

  return { at: now, cookie: "", crumb: "" };
}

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
];

function displayOf(sym: string) {
  if (sym === "^JKSE") return "IHSG";
  return sym.replace(".JK", "");
}

export async function GET() {
  const sess = await getSession();

  // kalau session gagal, fallback minimal
  if (!sess.cookie || !sess.crumb) {
    return NextResponse.json({ asOf: Date.now(), items: [] });
  }

  const url = new URL("https://query1.finance.yahoo.com/v7/finance/quote");
  url.searchParams.set("symbols", SYMBOLS.join(","));
  url.searchParams.set("crumb", sess.crumb);

  const r = await fetchJson(url.toString(), { cookie: sess.cookie });
  const arr = r.json?.quoteResponse?.result ?? [];

  const items: Item[] = arr.map((x: any) => ({
    symbol: x?.symbol ?? "",
    display: displayOf(x?.symbol ?? ""),
    price:
      typeof x?.regularMarketPrice === "number" ? x.regularMarketPrice : null,
    changePct:
      typeof x?.regularMarketChangePercent === "number"
        ? x.regularMarketChangePercent
        : null,
  }));

  // buang kosong
  const cleaned = items.filter((x) => x.display);

  // sort by abs changePct (biar rame)
  cleaned.sort(
    (a, b) => Math.abs(b.changePct ?? 0) - Math.abs(a.changePct ?? 0)
  );

  return NextResponse.json({ asOf: Date.now(), items: cleaned });
}
