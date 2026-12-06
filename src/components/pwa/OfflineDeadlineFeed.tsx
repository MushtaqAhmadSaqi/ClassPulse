"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { readOfflineSnapshot } from "@/lib/pwa/offlineStore";
import type { OfflineSnapshot } from "@/types";
import { formatDueDatePKT, formatShortDateTimePKT } from "@/lib/dates";
import { CategoryBadge } from "@/components/ui/Badge";
import { CountdownBadge } from "@/components/deadlines/CountdownBadge";
import { Button } from "@/components/ui/Button";

export function OfflineDeadlineFeed() {
  const { currentUser, activeClass } = useClassPulse();
  const [snapshot, setSnapshot] = useState<OfflineSnapshot | null>(null);
  const [previewMode, setPreviewMode] = useState<"auto" | "cached" | "first-use">(
    "auto"
  );
  const [loading, setLoading] = useState(true);
  const [nowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    let mounted = true;
    readOfflineSnapshot(currentUser.id, activeClass.id)
      .then((snap) => {
        if (mounted) setSnapshot(snap);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [currentUser.id, activeClass.id]);

  const showCached =
    previewMode === "cached" ||
    (previewMode === "auto" && Boolean(snapshot && snapshot.deadlines.length > 0));

  return (
    <div className="min-h-screen flex flex-col max-w-2xl mx-auto bg-surface-canvas pb-12">
      {/* State Switcher for testing both cached & first-use offline views */}
      <div className="bg-surface border-b border-outline px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-label-sm uppercase tracking-wider text-on-surface-muted mr-1">
            Preview:
          </span>
          {(
            [
              { id: "cached", label: "Cached feed" },
              { id: "first-use", label: "First-use offline" },
            ] as const
          ).map((item) => {
            const active =
              (item.id === "cached" && showCached) ||
              (item.id === "first-use" && !showCached);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreviewMode(item.id)}
                className={`px-2.5 py-1 rounded-full text-label-md border ${
                  active
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface-container text-on-surface-muted border-outline"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <Link href="/dashboard" className="text-label-md text-primary hover:underline">
          Back to live app
        </Link>
      </div>

      {/* Amber Offline Banner */}
      <div
        role="status"
        className="bg-warning-banner-bg text-warning-banner-text border-b border-urgency-soon-border px-4 py-2.5 flex items-center gap-2"
      >
        <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="text-label-md">
          {showCached && snapshot
            ? `Offline · Last synced ${formatShortDateTimePKT(snapshot.syncedAt)}`
            : "Offline · No cached data yet"}
        </span>
      </div>

      {loading ? (
        <div className="p-6 text-center text-body-sm text-on-surface-muted">
          Checking offline cache...
        </div>
      ) : showCached && snapshot ? (
        <main className="flex-1 px-4 pt-5 flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-headline-md text-on-surface">
                {snapshot.className} · {snapshot.semester}
              </h1>
              <p className="text-body-sm text-on-surface-muted">
                Read-only cached snapshot
              </p>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-md border border-outline bg-surface text-label-md text-on-surface hover:bg-surface-container"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reconnect</span>
            </Link>
          </header>

          <div className="flex flex-col gap-2.5">
            {snapshot.deadlines.map((d) => {
              const isDone = snapshot.completedIds.includes(d.id);
              return (
                <article
                  key={d.id}
                  className="bg-surface border border-outline rounded-lg p-4 flex flex-col gap-1.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CategoryBadge category={d.category} />
                    <CountdownBadge
                      dueAt={d.dueAt}
                      nowMs={nowMs}
                      isDone={isDone}
                      lifecycle={d.lifecycle}
                    />
                  </div>
                  <h2
                    className={`text-title-lg ${
                      isDone
                        ? "line-through text-on-surface-muted"
                        : "text-on-surface"
                    }`}
                  >
                    {d.title}
                  </h2>
                  <p className="text-body-sm text-on-surface-muted">{d.course}</p>
                  <p className="text-body-sm text-on-surface tabular-nums">
                    {formatDueDatePKT(d.dueAt)}
                  </p>
                </article>
              );
            })}
          </div>
        </main>
      ) : (
        <main className="flex-1 px-4 py-16 flex flex-col items-center justify-center text-center gap-4">
          <div className="w-14 h-14 rounded-full bg-surface border border-outline flex items-center justify-center text-on-surface-muted">
            <WifiOff className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <h1 className="text-headline-md text-on-surface">You are offline</h1>
            <p className="text-body-sm text-on-surface-muted">
              Connect to the internet once to load your {activeClass.name}{" "}
              deadlines for offline viewing.
            </p>
          </div>
          <Button onClick={() => window.location.reload()}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </main>
      )}
    </div>
  );
}
