"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted ? resolvedTheme === "dark" : false;

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={[
        "inline-flex items-center justify-center gap-2",
        "h-10 w-10 sm:h-10 sm:w-auto sm:px-3",
        "rounded-full border border-neutral-200 bg-white text-neutral-800",
        "hover:bg-neutral-50 active:scale-[0.98] transition",
        "dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800",
      ].join(" ")}
      aria-label="Toggle theme"
      title="Toggle theme"
    >
      <span className="text-base">
        {mounted ? (isDark ? "🌙" : "☀️") : "🌓"}
      </span>
      <span className="hidden sm:inline text-sm font-medium">
        {mounted ? (isDark ? "Dark" : "Light") : "Theme"}
      </span>
    </button>
  );
}
