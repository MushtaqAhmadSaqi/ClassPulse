"use client";

import React, { useEffect } from "react";
import { parseAppearance, readAppearance } from "@/lib/pwa/appearance";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const pref = parseAppearance(readAppearance());
    const dark =
      pref.theme === "dark" ||
      (pref.theme === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, []);

  return (
    <html lang="en">
      <body className="bg-surface-canvas text-on-surface font-sans antialiased">
        <main className="min-h-dvh flex items-center justify-center p-4">
          <div className="cp-panel max-w-[460px] w-full p-6 sm:p-7 text-center flex flex-col items-center gap-3">
            <h1 className="text-headline-md text-on-surface">
              Something went wrong
            </h1>
            <p className="text-body-sm text-on-surface-muted">
              ClassPulse encountered an unexpected error. Try reloading the page.
            </p>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg mt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
