"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";

const COOKIE_NAME = "zendash_cookie_consent";

function getCookie(name: string) {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(
    new RegExp(
      "(^| )" + name.replace(/[-[\]/{}()*+?.\\^$|]/g, "\\$&") + "=([^;]+)"
    )
  );
  return m ? decodeURIComponent(m[2]) : "";
}

function setCookie(name: string, value: string, days = 180) {
  if (typeof document === "undefined") return;
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(
    value
  )}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
}

export default function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const v = getCookie(COOKIE_NAME);
    if (!v) setOpen(true);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-60 p-3 sm:p-4">
      <div className="mx-auto max-w-[1100px] rounded-2xl border border-neutral-800 bg-neutral-950/90 p-4 shadow-[0_12px_40px_rgba(0,0,0,.45)] backdrop-blur">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-neutral-300">
            <span className="font-semibold text-neutral-100">
              We use cookies
            </span>{" "}
            untuk nyimpen preferensi (contoh: consent) dan bantu pengalaman
            penggunaan. Lihat detail di{" "}
            <Link
              href="/privacy"
              className="text-sky-300 hover:underline underline-offset-4"
            >
              Privacy
            </Link>
            .
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCookie(COOKIE_NAME, "rejected");
                setOpen(false);
              }}
              className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-2 text-sm text-neutral-200 hover:bg-neutral-800 transition"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => {
                setCookie(COOKIE_NAME, "accepted");
                setOpen(false);
              }}
              className="rounded-xl border border-sky-500/30 bg-sky-500/15 px-4 py-2 text-sm font-semibold text-sky-100 hover:bg-sky-500/20 transition"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
