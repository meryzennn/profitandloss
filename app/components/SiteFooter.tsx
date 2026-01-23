"use client";

import Link from "next/link";
import React from "react";

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: "github" | "discord" | "mail" | "globe";
  className?: string;
}) {
  if (name === "github") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={className}
        fill="currentColor"
      >
        <path d="M12 .5C5.73.5.75 5.58.75 12c0 5.12 3.29 9.45 7.86 10.98.58.11.79-.26.79-.57v-2.04c-3.2.71-3.88-1.4-3.88-1.4-.52-1.37-1.28-1.74-1.28-1.74-1.05-.74.08-.72.08-.72 1.16.08 1.78 1.22 1.78 1.22 1.03 1.83 2.7 1.3 3.36.99.1-.77.4-1.3.72-1.6-2.55-.3-5.23-1.33-5.23-5.9 0-1.3.45-2.37 1.18-3.2-.12-.3-.52-1.52.11-3.16 0 0 .97-.32 3.18 1.22a10.7 10.7 0 0 1 2.9-.4c.98 0 1.97.14 2.9.4 2.2-1.54 3.18-1.22 3.18-1.22.63 1.64.23 2.86.11 3.16.73.83 1.18 1.9 1.18 3.2 0 4.58-2.69 5.6-5.26 5.9.41.37.77 1.1.77 2.22v3.29c0 .31.21.69.8.57A11.28 11.28 0 0 0 23.25 12C23.25 5.58 18.27.5 12 .5Z" />
      </svg>
    );
  }

  if (name === "discord") {
    return (
      <svg
        role="img"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={className}
        fill="currentColor"
      >
        <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
      </svg>
    );
  }

  if (name === "mail") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={className}
        fill="currentColor"
      >
        <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm7.93 9h-3.17c-.2-2.1-.86-4.03-1.9-5.5A8.02 8.02 0 0 1 19.93 11zM12 4.07c1.37 1.67 2.27 4.1 2.5 6.93H9.5c.23-2.83 1.13-5.26 2.5-6.93zM4.07 13h3.17c.2 2.1.86 4.03 1.9 5.5A8.02 8.02 0 0 1 4.07 13zM7.24 11H4.07A8.02 8.02 0 0 1 9.14 5.5c-1.04 1.47-1.7 3.4-1.9 5.5zM12 19.93c-1.37-1.67-2.27-4.1-2.5-6.93h5c-.23 2.83-1.13 5.26-2.5 6.93zM14.86 18.5c1.04-1.47 1.7-3.4 1.9-5.5h3.17a8.02 8.02 0 0 1-5.07 5.5z" />
    </svg>
  );
}

function SocialButton({
  href,
  title,
  variant = "neutral",
  children,
}: {
  href: string;
  title: string;
  variant?: "neutral" | "discord" | "mail" | "web";
  children: React.ReactNode;
}) {
  const base =
    "inline-flex items-center justify-center p-2.5 rounded-full border border-neutral-800 bg-neutral-900/60 text-neutral-200 shadow-sm transition hover:scale-110 active:scale-95";

  const variants: Record<string, string> = {
    neutral: "hover:bg-neutral-800/80",
    discord: "hover:bg-[#5865F2] hover:text-white",
    mail: "hover:bg-rose-600 hover:text-white",
    web: "hover:bg-sky-600 hover:text-white",
  };

  return (
    <a
      href={href}
      target={href.startsWith("mailto:") ? undefined : "_blank"}
      rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
      className={`${base} ${variants[variant] ?? variants.neutral}`}
      title={title}
      aria-label={title}
    >
      {children}
    </a>
  );
}

export default function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-neutral-800 bg-neutral-950/40">
      <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 py-14">
        <div className="flex flex-col gap-10 md:flex-row md:items-center md:justify-between">
          <div className="space-y-4 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}

              <div className="flex flex-col leading-tight">
                <span className="text-lg font-semibold tracking-tight text-neutral-100">
                  ZenDash
                </span>
              </div>
            </div>

            <p className="mx-auto max-w-md text-sm text-neutral-400 leading-relaxed md:mx-0">
              Tools simpel untuk lihat chart, hitung PnL, dan baca berita.{" "}
              <span className="italic text-neutral-500">
                Bukan financial advice.
              </span>
            </p>

            <div className="flex items-center justify-center md:justify-start gap-4 text-sm">
              <Link
                href="/privacy"
                className="text-neutral-400 hover:text-neutral-100 underline underline-offset-4 transition-colors"
              >
                Privacy
              </Link>
              <span className="text-neutral-600">•</span>
              <Link
                href="/terms"
                className="text-neutral-400 hover:text-neutral-100 underline underline-offset-4 transition-colors"
              >
                Terms
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-center md:items-end gap-4">
            <div className="flex flex-wrap justify-center md:justify-end gap-3">
              <SocialButton
                href="https://github.com/meryzennn"
                title="GitHub"
                variant="neutral"
              >
                <Icon name="github" />
              </SocialButton>

              <SocialButton
                href="https://discord.gg/QwjgsHNVYu"
                title="Discord"
                variant="discord"
              >
                <Icon name="discord" />
              </SocialButton>

              <SocialButton
                href="mailto:me.ryzennn@gmail.com"
                title="Email"
                variant="mail"
              >
                <Icon name="mail" />
              </SocialButton>

              <SocialButton
                href="https://0x5zen.vercel.app/"
                title="0x5zen"
                variant="web"
              >
                <Icon name="globe" />
              </SocialButton>
            </div>

            <p className="text-xs text-neutral-500 flex items-center gap-1">
              © 2026 ZenDash • Built with Next.js by{" "}
              <a
                href="https://0x5zen.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 hover:underline"
              >
                0x5zen
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
