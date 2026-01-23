import { NextResponse } from "next/server";
import dns from "node:dns";
import { Agent, setGlobalDispatcher } from "undici";

export const runtime = "nodejs";

/**
 * 1) Fix DNS/IPv6 issues
 * 2) Fix UND_ERR_HEADERS_OVERFLOW (Yahoo set-cookie headers can be huge)
 */
declare global {
  // eslint-disable-next-line no-var
  var __undiciTuned: boolean | undefined;

  // eslint-disable-next-line no-var
  var __yqQuoteCache: Map<string, { at: number; data: QuoteOut }> | undefined;

  // eslint-disable-next-line no-var
  var __yahooSession: { at: number; cookie: string; crumb: string } | undefined;

  // eslint-disable-next-line no-var
  var __yqFundCache:
    | Map<string, { at: number; data: Partial<QuoteOut> }>
    | undefined;
}

if (!globalThis.__undiciTuned) {
  globalThis.__undiciTuned = true;
  try {
    // Node 18/20
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (dns as any).setDefaultResultOrder?.("ipv4first");
  } catch {}

  // Increase maxHeaderSize so Yahoo huge set-cookie won't crash fetch
  setGlobalDispatcher(
    new Agent({
      // 256KB header limit
      maxHeaderSize: 256 * 1024,
      connect: { timeout: 10_000 },
      headersTimeout: 20_000,
      bodyTimeout: 20_000,
    })
  );
}

type QuoteOut = {
  symbol: string;

  currency: string | null;
  exchangeTimezoneName: string | null;
  marketState: string | null;
  marketTime: number | null; // ms

  price: number | null;
  prevClose: number | null;
  open: number | null;

  bid: number | null;
  bidSize: number | null;
  ask: number | null;
  askSize: number | null;

  dayLow: number | null;
  dayHigh: number | null;

  fiftyTwoWeekLow: number | null;
  fiftyTwoWeekHigh: number | null;

  volume: number | null;
  avgVolume: number | null;

  marketCap: number | null;
  floatShares: number | null;

  beta: number | null;
  trailingPE: number | null;
  epsTTM: number | null;

  earningsDateStart: number | null; // ms
  earningsDateEnd: number | null; // ms
  dividendRate: number | null;
  dividendYield: number | null; // fraction
  exDividendDate: number | null; // ms
  targetMeanPrice: number | null;

  _debug?: any;
};

type Candle = {
  time: number; // seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

function isNum(v: any): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function num(v: any): number | null {
  return isNum(v) ? v : null;
}
function toMsFromSec(sec: any): number | null {
  const n = num(sec);
  return n == null ? null : Math.round(n * 1000);
}
function pick<T>(...vals: Array<T | null | undefined>): T | null {
  for (const v of vals) if (v !== null && v !== undefined) return v;
  return null;
}
function raw(v: any): number | null {
  if (!v) return null;
  if (isNum(v)) return v;
  if (isNum(v?.raw)) return v.raw;
  return null;
}
function get(obj: any, path: string): any {
  return path.split(".").reduce((acc, k) => (acc ? acc[k] : undefined), obj);
}

const QUOTE_TTL_MS = 4000;
// fundamentals gak perlu sering
const FUND_TTL_MS = 6 * 60 * 60 * 1000;
// session cookie+crumb juga cukup lama
const SESSION_TTL_MS = 6 * 60 * 60 * 1000;

const HOSTS = [
  "https://query1.finance.yahoo.com",
  "https://query2.finance.yahoo.com",
];

function splitSetCookieHeader(v: string) {
  // Try to split combined Set-Cookie into separate cookies.
  // Split on comma only if it looks like new cookie "NAME=..."
  return v
    .split(/,(?=[^;,=\s]+=[^;,]+)/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

function cookiesFromResponseHeaders(headers: Headers): string {
  // Node/undici often provides headers.getSetCookie()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyHeaders = headers as any;
  let setCookies: string[] = [];

  const getSetCookieFn = anyHeaders.getSetCookie;
  if (typeof getSetCookieFn === "function") {
    try {
      const arr = getSetCookieFn.call(headers);
      if (Array.isArray(arr)) setCookies = arr;
    } catch {}
  }

  if (!setCookies.length) {
    const sc = headers.get("set-cookie");
    if (sc) setCookies = splitSetCookieHeader(sc);
  }

  // Keep only "NAME=VALUE"
  const pairs = setCookies.map((c) => c.split(";")[0]?.trim()).filter(Boolean);

  // Deduplicate by name
  const map = new Map<string, string>();
  for (const p of pairs) {
    const eq = p.indexOf("=");
    if (eq > 0) {
      map.set(p.slice(0, eq), p);
    }
  }
  return Array.from(map.values()).join("; ");
}

async function safeFetchJson(
  url: string,
  extraHeaders?: Record<string, string>,
  timeoutMs = 12000
) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0",
        accept: "application/json,text/plain,*/*",
        "accept-language": "en-US,en;q=0.9,id;q=0.8",
        referer: "https://finance.yahoo.com/",
        ...(extraHeaders ?? {}),
      },
      cache: "no-store",
      signal: ctrl.signal,
    });

    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    return {
      ok: res.ok,
      status: res.status,
      json,
      text,
      headers: res.headers,
      error: null as string | null,
    };
  } catch (e: any) {
    return {
      ok: false,
      status: 0,
      json: null,
      text: "",
      headers: new Headers(),
      error: String(e?.message ?? e),
    };
  } finally {
    clearTimeout(t);
  }
}

async function safeFetchText(
  url: string,
  extraHeaders?: Record<string, string>,
  timeoutMs = 12000
) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0",
        accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9,id;q=0.8",
        referer: "https://finance.yahoo.com/",
        ...(extraHeaders ?? {}),
      },
      cache: "no-store",
      signal: ctrl.signal,
    });

    const text = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      text,
      headers: res.headers,
      error: null as string | null,
    };
  } catch (e: any) {
    return {
      ok: false,
      status: 0,
      text: "",
      headers: new Headers(),
      error: String(e?.message ?? e),
    };
  } finally {
    clearTimeout(t);
  }
}

function parseCandlesFromChart(result: any): Candle[] {
  const ts: number[] = result?.timestamp ?? [];
  const q = result?.indicators?.quote?.[0] ?? {};
  const o: (number | null)[] = q?.open ?? [];
  const h: (number | null)[] = q?.high ?? [];
  const l: (number | null)[] = q?.low ?? [];
  const c: (number | null)[] = q?.close ?? [];
  const v: (number | null)[] = q?.volume ?? [];

  const candles: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const open = o[i],
      high = h[i],
      low = l[i],
      close = c[i];
    if (
      ![open, high, low, close].every(
        (x) => typeof x === "number" && Number.isFinite(x)
      )
    )
      continue;

    const vol =
      typeof v[i] === "number" && Number.isFinite(v[i] as number)
        ? (v[i] as number)
        : undefined;

    candles.push({
      time: ts[i],
      open: open as number,
      high: high as number,
      low: low as number,
      close: close as number,
      volume: vol,
    });
  }
  return candles;
}

function computeAvgVolume(candles: Candle[], n = 30): number | null {
  const vols = candles
    .slice(-n)
    .map((c) => c.volume)
    .filter(
      (x): x is number => typeof x === "number" && Number.isFinite(x) && x > 0
    );
  if (!vols.length) return null;
  return vols.reduce((a, b) => a + b, 0) / vols.length;
}

function compute52w(candles: Candle[]) {
  if (!candles.length)
    return { low: null as number | null, high: null as number | null };
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const c of candles) {
    lo = Math.min(lo, c.low);
    hi = Math.max(hi, c.high);
  }
  return {
    low: Number.isFinite(lo) ? lo : null,
    high: Number.isFinite(hi) ? hi : null,
  };
}

function marketStateFromJakartaNow(): "REGULAR" | "CLOSED" {
  const now = new Date();
  const wib = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" })
  );
  const day = wib.getDay();
  if (day === 0 || day === 6) return "CLOSED";
  const minutes = wib.getHours() * 60 + wib.getMinutes();
  return minutes >= 9 * 60 && minutes < 16 * 60 ? "REGULAR" : "CLOSED";
}

async function getYahooSession(debug: boolean) {
  const now = Date.now();
  const cached = globalThis.__yahooSession;
  if (
    cached &&
    now - cached.at < SESSION_TTL_MS &&
    cached.cookie &&
    cached.crumb
  ) {
    return { ...cached, debugInfo: debug ? { cacheHit: true } : undefined };
  }

  // Step 1: get cookies from finance.yahoo.com (HTML)
  // Use a small/known page to avoid weird redirects
  const landingUrl = "https://finance.yahoo.com/quote/AAPL?p=AAPL";
  const landing = await safeFetchText(landingUrl, undefined, 12000);
  const cookie = cookiesFromResponseHeaders(landing.headers);

  // Step 2: get crumb using cookie
  // (crumb is plain text)
  const crumbUrl = "https://query1.finance.yahoo.com/v1/test/getcrumb";
  const crumbRes = await safeFetchText(
    crumbUrl,
    cookie ? { cookie } : undefined,
    12000
  );
  const crumb = (crumbRes.text ?? "").trim();

  if (landing.ok && cookie && crumbRes.ok && crumb) {
    globalThis.__yahooSession = { at: now, cookie, crumb };
  }

  const debugInfo = debug
    ? {
        cacheHit: false,
        landing: {
          ok: landing.ok,
          status: landing.status,
          err: landing.error,
          cookieLen: cookie.length,
        },
        crumb: {
          ok: crumbRes.ok,
          status: crumbRes.status,
          err: crumbRes.error,
          crumbLen: crumb.length,
        },
      }
    : undefined;

  return { at: now, cookie, crumb, debugInfo };
}

function mergeNonNull<T extends object>(target: T, patch: Partial<T>) {
  for (const [k, v] of Object.entries(patch)) {
    if (v !== null && v !== undefined) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (target as any)[k] = v;
    }
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = (searchParams.get("symbol") ?? "").trim();
    const debug = searchParams.get("debug") === "1";
    if (!symbol)
      return NextResponse.json({ error: "symbol required" }, { status: 400 });

    const quoteCache = (globalThis.__yqQuoteCache ??= new Map());
    const fundCache = (globalThis.__yqFundCache ??= new Map());
    const now = Date.now();

    const hit = quoteCache.get(symbol);
    if (hit && now - hit.at < QUOTE_TTL_MS) {
      return NextResponse.json(hit.data, {
        headers: { "cache-control": "no-store" },
      });
    }

    // ===== base from v8 chart (works for you) =====
    const chartUrl = new URL(
      `${HOSTS[0]}/v8/finance/chart/${encodeURIComponent(symbol)}`
    );
    chartUrl.searchParams.set("range", "5d");
    chartUrl.searchParams.set("interval", "1d");
    chartUrl.searchParams.set("includePrePost", "false");

    const chartRes = await safeFetchJson(chartUrl.toString(), undefined, 12000);
    const result = chartRes.json?.chart?.result?.[0];
    const meta = result?.meta;

    if (!chartRes.ok || !result || !meta) {
      return NextResponse.json(
        {
          error: "Failed to fetch chart",
          status: chartRes.status,
          fetchError: chartRes.error,
        },
        { status: 502 }
      );
    }

    const candles5d = parseCandlesFromChart(result);
    const last = candles5d.length ? candles5d[candles5d.length - 1] : null;
    const prev = candles5d.length >= 2 ? candles5d[candles5d.length - 2] : null;

    const chart1yUrl = new URL(
      `${HOSTS[0]}/v8/finance/chart/${encodeURIComponent(symbol)}`
    );
    chart1yUrl.searchParams.set("range", "1y");
    chart1yUrl.searchParams.set("interval", "1d");
    chart1yUrl.searchParams.set("includePrePost", "false");

    const chart1yRes = await safeFetchJson(
      chart1yUrl.toString(),
      undefined,
      12000
    );
    const r1y = chart1yRes.json?.chart?.result?.[0];
    const candles1y = r1y ? parseCandlesFromChart(r1y) : [];
    const avgVol30 = computeAvgVolume(
      candles1y.length ? candles1y : candles5d,
      30
    );
    const wk = compute52w(candles1y);

    const marketState =
      typeof meta?.marketState === "string"
        ? meta.marketState
        : marketStateFromJakartaNow();

    const out: QuoteOut = {
      symbol,
      currency: typeof meta?.currency === "string" ? meta.currency : null,
      exchangeTimezoneName:
        typeof meta?.exchangeTimezoneName === "string"
          ? meta.exchangeTimezoneName
          : "Asia/Jakarta",
      marketState,
      marketTime: toMsFromSec(meta?.regularMarketTime) ?? Date.now(),

      price: pick(num(meta?.regularMarketPrice), last?.close ?? null),
      // prefer meta.previousClose first (Yahoo-style)
      prevClose: pick(
        num(meta?.previousClose),
        num(meta?.chartPreviousClose),
        prev?.close ?? null
      ),
      open: pick(num(meta?.regularMarketOpen), last?.open ?? null),

      bid: null,
      bidSize: null,
      ask: null,
      askSize: null,

      dayLow: pick(num(meta?.regularMarketDayLow), last?.low ?? null),
      dayHigh: pick(num(meta?.regularMarketDayHigh), last?.high ?? null),

      fiftyTwoWeekLow: pick(num(meta?.fiftyTwoWeekLow), wk.low),
      fiftyTwoWeekHigh: pick(num(meta?.fiftyTwoWeekHigh), wk.high),

      volume: pick(num(meta?.regularMarketVolume), last?.volume ?? null),
      avgVolume: avgVol30,

      marketCap: null,
      floatShares: null,
      beta: null,
      trailingPE: null,
      epsTTM: null,
      earningsDateStart: null,
      earningsDateEnd: null,
      dividendRate: null,
      dividendYield: null,
      exDividendDate: null,
      targetMeanPrice: null,

      _debug: debug
        ? {
            chart: {
              ok: chartRes.ok,
              status: chartRes.status,
              err: chartRes.error,
            },
            chart1y: {
              ok: chart1yRes.ok,
              status: chart1yRes.status,
              err: chart1yRes.error,
            },
          }
        : undefined,
    };

    // Index: fundamentals memang ga ada
    const isEquity = symbol.endsWith(".JK") && !symbol.startsWith("^");
    if (!isEquity) {
      quoteCache.set(symbol, { at: now, data: out });
      return NextResponse.json(out, {
        headers: { "cache-control": "no-store" },
      });
    }

    // ===== fundamentals cache =====
    const fHit = fundCache.get(symbol);
    if (fHit && now - fHit.at < FUND_TTL_MS) {
      mergeNonNull(out, fHit.data);
      if (debug) out._debug.fundCache = { hit: true, ageMs: now - fHit.at };
      quoteCache.set(symbol, { at: now, data: out });
      return NextResponse.json(out, {
        headers: { "cache-control": "no-store" },
      });
    }
    if (debug) out._debug.fundCache = { hit: false };

    // ===== get session (cookie + crumb) =====
    const sess = await getYahooSession(debug);
    if (debug) out._debug.session = sess.debugInfo;

    const cookie = sess.cookie;
    const crumb = sess.crumb;

    if (!cookie || !crumb) {
      if (debug)
        out._debug.sessionFail = {
          cookieLen: cookie?.length ?? 0,
          crumbLen: crumb?.length ?? 0,
        };
      quoteCache.set(symbol, { at: now, data: out });
      return NextResponse.json(out, {
        headers: { "cache-control": "no-store" },
      });
    }

    // ===== v7 quote (with crumb+cookie) =====
    let v7Ok = false;
    for (const host of HOSTS) {
      const v7Url = new URL(`${host}/v7/finance/quote`);
      v7Url.searchParams.set("symbols", symbol);
      v7Url.searchParams.set("crumb", crumb);

      const v7 = await safeFetchJson(v7Url.toString(), { cookie }, 12000);
      const r = v7.json?.quoteResponse?.result?.[0];
      const len = Array.isArray(v7.json?.quoteResponse?.result)
        ? v7.json.quoteResponse.result.length
        : 0;

      if (debug) {
        (out._debug.v7 ??= []).push({
          host: new URL(v7Url.toString()).host,
          ok: v7.ok,
          status: v7.status,
          err: v7.error,
          resultLen: len,
        });
      }

      if (v7.ok && r) {
        v7Ok = true;

        out.marketTime = pick(
          toMsFromSec(
            r?.regularMarketTime ?? r?.postMarketTime ?? r?.preMarketTime
          ),
          out.marketTime
        );

        out.bid = pick(num(r?.bid), out.bid);
        out.bidSize = pick(num(r?.bidSize), out.bidSize);
        out.ask = pick(num(r?.ask), out.ask);
        out.askSize = pick(num(r?.askSize), out.askSize);

        out.avgVolume = pick(
          num(r?.averageDailyVolume3Month),
          num(r?.averageDailyVolume10Day),
          out.avgVolume
        );

        out.marketCap = pick(num(r?.marketCap), out.marketCap);
        out.floatShares = pick(
          num(r?.floatShares),
          num(r?.sharesOutstanding),
          out.floatShares
        );

        out.beta = pick(num(r?.beta), out.beta);
        out.trailingPE = pick(
          num(r?.trailingPE),
          num(r?.regularMarketPE),
          out.trailingPE
        );
        out.epsTTM = pick(num(r?.epsTrailingTwelveMonths), out.epsTTM);

        out.dividendRate = pick(num(r?.dividendRate), out.dividendRate);
        out.dividendYield = pick(num(r?.dividendYield), out.dividendYield);
        out.exDividendDate = pick(
          toMsFromSec(r?.exDividendDate),
          out.exDividendDate
        );

        out.targetMeanPrice = pick(
          num(r?.targetMeanPrice),
          num(r?.targetMedianPrice),
          out.targetMeanPrice
        );

        out.earningsDateStart = pick(
          toMsFromSec(r?.earningsTimestampStart),
          out.earningsDateStart
        );
        out.earningsDateEnd = pick(
          toMsFromSec(r?.earningsTimestampEnd),
          out.earningsDateEnd
        );

        break;
      }
    }

    // ===== v10 quoteSummary (with crumb+cookie) best-effort =====
    for (const host of HOSTS) {
      const modules = [
        "summaryDetail",
        "defaultKeyStatistics",
        "financialData",
        "calendarEvents",
      ].join(",");
      const v10Url = new URL(
        `${host}/v10/finance/quoteSummary/${encodeURIComponent(symbol)}`
      );
      v10Url.searchParams.set("modules", modules);
      v10Url.searchParams.set("crumb", crumb);

      const v10 = await safeFetchJson(v10Url.toString(), { cookie }, 12000);
      const r0 = v10.json?.quoteSummary?.result?.[0];

      if (debug) {
        (out._debug.v10 ??= []).push({
          host: new URL(v10Url.toString()).host,
          ok: v10.ok,
          status: v10.status,
          err: v10.error,
          hasResult: Boolean(r0),
        });
      }

      if (v10.ok && r0) {
        const summaryDetail = r0.summaryDetail;
        const keyStats = r0.defaultKeyStatistics;
        const financialData = r0.financialData;
        const calendarEvents = r0.calendarEvents;

        const earningsArr = get(calendarEvents, "earnings.earningsDate");
        const eStart = Array.isArray(earningsArr) ? raw(earningsArr[0]) : null;
        const eEnd = Array.isArray(earningsArr) ? raw(earningsArr[1]) : null;

        out.marketCap = pick(raw(summaryDetail?.marketCap), out.marketCap);
        out.floatShares = pick(raw(keyStats?.floatShares), out.floatShares);
        out.beta = pick(raw(keyStats?.beta), out.beta);
        out.trailingPE = pick(
          raw(summaryDetail?.trailingPE),
          raw(keyStats?.trailingPE),
          out.trailingPE
        );
        out.epsTTM = pick(raw(keyStats?.trailingEps), out.epsTTM);

        out.dividendRate = pick(
          raw(summaryDetail?.dividendRate),
          out.dividendRate
        );
        out.dividendYield = pick(
          raw(summaryDetail?.dividendYield),
          out.dividendYield
        );

        const exDivSec = raw(summaryDetail?.exDividendDate);
        out.exDividendDate = pick(
          exDivSec != null ? exDivSec * 1000 : null,
          out.exDividendDate
        );

        out.targetMeanPrice = pick(
          raw(financialData?.targetMeanPrice),
          out.targetMeanPrice
        );

        out.earningsDateStart = pick(
          eStart != null ? eStart * 1000 : null,
          out.earningsDateStart
        );
        out.earningsDateEnd = pick(
          eEnd != null ? eEnd * 1000 : null,
          out.earningsDateEnd
        );

        out.avgVolume = pick(
          raw(summaryDetail?.averageVolume),
          raw(summaryDetail?.averageVolume10days),
          out.avgVolume
        );

        out.bid = pick(raw(summaryDetail?.bid), out.bid);
        out.bidSize = pick(raw(summaryDetail?.bidSize), out.bidSize);
        out.ask = pick(raw(summaryDetail?.ask), out.ask);
        out.askSize = pick(raw(summaryDetail?.askSize), out.askSize);

        break;
      }
    }

    // cache fundamentals (even partial)
    const fundPatch: Partial<QuoteOut> = {
      marketCap: out.marketCap,
      floatShares: out.floatShares,
      beta: out.beta,
      trailingPE: out.trailingPE,
      epsTTM: out.epsTTM,
      dividendRate: out.dividendRate,
      dividendYield: out.dividendYield,
      exDividendDate: out.exDividendDate,
      targetMeanPrice: out.targetMeanPrice,
      earningsDateStart: out.earningsDateStart,
      earningsDateEnd: out.earningsDateEnd,
      bid: out.bid,
      bidSize: out.bidSize,
      ask: out.ask,
      askSize: out.askSize,
      avgVolume: out.avgVolume,
    };

    fundCache.set(symbol, { at: now, data: fundPatch });

    if (debug && !v7Ok)
      out._debug.note =
        "v7/v10 still blocked or returned empty even with crumb+cookie";

    quoteCache.set(symbol, { at: now, data: out });
    return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
  } catch (e: any) {
    return NextResponse.json(
      { error: "Internal error", message: String(e?.message ?? e) },
      { status: 500 }
    );
  }
}
