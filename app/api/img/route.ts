import { NextResponse } from "next/server";

export const runtime = "nodejs";

function isHttpUrl(u: string) {
  try {
    const x = new URL(u);
    return x.protocol === "http:" || x.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url") || "";

  if (!url || !isHttpUrl(url)) {
    return new NextResponse("Bad url", { status: 400 });
  }

  const r = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0",
      accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      referer: url,
    },
    cache: "no-store",
  });

  if (!r.ok || !r.body) {
    return new NextResponse("Fetch failed", { status: 502 });
  }

  const ct = r.headers.get("content-type") || "image/jpeg";
  const res = new NextResponse(r.body, {
    headers: {
      "content-type": ct,
      "cache-control": "public, max-age=3600",
    },
  });

  return res;
}
