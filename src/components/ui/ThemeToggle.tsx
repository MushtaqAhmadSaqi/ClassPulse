"use client";

import React, { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import {
  parseAppearance,
  readAppearance,
  saveAppearance,
  subscribeToAppearance,
} from "@/lib/pwa/appearance";

function subscribeSystemDark(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSystemDarkSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const rawPreference = useSyncExternalStore(
    subscribeToAppearance,
    readAppearance,
    () => ""
  );
  const systemDark = useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    () => false
  );

  const preference = parseAppearance(rawPreference);
  const isDark =
    preference.theme === "dark" ||
    (preference.theme === "system" && systemDark);

  const label = isDark ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={() =>
        saveAppearance({
          ...preference,
          theme: isDark ? "light" : "dark",
        })
      }
      aria-label={label}
      title={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-sm border border-outline-control bg-surface text-on-surface-muted transition-colors duration-[var(--cp-duration-state)] hover:bg-surface-container hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${className}`}
    >
      {isDark ? (
        <Sun className="size-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="size-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
