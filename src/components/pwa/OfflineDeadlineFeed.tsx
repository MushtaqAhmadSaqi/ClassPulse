"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Clock3, RefreshCw, WifiOff } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { getOfflineSnapshotExpiry, readOfflineSnapshot } from "@/lib/pwa/offlineStore";
import type { OfflineSnapshot } from "@/types";
import { formatDueDatePKT, formatShortDateTimePKT } from "@/lib/dates";
import { CategoryBadge, CategoryIcon } from "@/components/ui/Badge";
import { Brand } from "@/components/ui/Brand";
import { CountdownBadge } from "@/components/deadlines/CountdownBadge";
import { Button } from "@/components/ui/Button";

export function OfflineDeadlineFeed() {
  const { hydrated, signedIn, currentUser, activeClass, activeMembers } = useClassPulse();
  const snapshotKey = hydrated && signedIn && activeMembers.some((member) => member.userId === currentUser.id)
    ? `${currentUser.id}:${activeClass.id}` : null;
  const [result, setResult] = useState<{ key: string; snapshot: OfflineSnapshot | null; expired: boolean } | null>(null);
  const [previewMode, setPreviewMode] = useState<"auto" | "cached" | "first-use">(
    "auto"
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const showDemoControls = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  useEffect(() => {
    if (!snapshotKey) return;
    let mounted = true;
    let expiryTimer: number | undefined;
    readOfflineSnapshot(currentUser.id, activeClass.id)
      .then((value) => {
        if (!mounted) return;
        setResult({ key: snapshotKey, ...value });
        if (value.snapshot) {
          expiryTimer = window.setTimeout(() => {
            setResult({ key: snapshotKey, snapshot: null, expired: true });
          }, Math.max(0, getOfflineSnapshotExpiry(value.snapshot) - Date.now()));
        }
      });
    return () => {
      mounted = false;
      window.clearTimeout(expiryTimer);
    };
  }, [snapshotKey, currentUser.id, activeClass.id]);

  const current = result?.key === snapshotKey && previewMode !== "first-use" ? result : null;
  const snapshot = current?.snapshot;
  const loading = !hydrated || (snapshotKey !== null && result?.key !== snapshotKey);
  const showCached = Boolean(snapshot);

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas pb-12">
      {/* Top Bar (demo preview toggles gated behind NEXT_PUBLIC_DEMO_MODE) */}
      <header className="sticky top-0 z-20 cp-glass-header border-b border-outline px-4 py-2">
        <div className="mx-auto max-w-2xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <Brand href="/dashboard" compact />
            {showDemoControls ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-label-md text-on-surface-muted mr-1">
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
                      aria-pressed={active}
                      onClick={() => setPreviewMode(item.id)}
                      className={`min-h-[44px] px-3 rounded-sm text-label-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                        active
                          ? "cp-selected"
                          : "bg-surface text-on-surface-muted border-outline-control hover:text-on-surface"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-label-md text-on-surface-muted">
                Offline snapshot
              </span>
            )}
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center min-h-[44px] px-2.5 -mr-2 rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Back to live app
          </Link>
        </div>
      </header>

      {/* Amber Offline Banner */}
      <div
        role="status"
        className="bg-warning-banner-bg text-warning-banner-text border-b-2 border-warning-border px-4 py-3"
      >
        <div className="mx-auto max-w-2xl flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-label-md">
            {loading ? "Offline · Checking this device" : showCached && snapshot
              ? `Offline · Saved ${formatShortDateTimePKT(snapshot.syncedAt)}`
              : current?.expired ? "Offline · Snapshot expired" : "Offline · No available snapshot"}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="mx-auto max-w-2xl w-full p-6 text-center text-body-sm text-on-surface-muted">
          Checking offline cache...
        </div>
      ) : showCached && snapshot ? (
        <main className="flex-1 mx-auto max-w-2xl w-full px-4 pt-5 flex flex-col gap-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="cp-page-title [overflow-wrap:anywhere]">
                {snapshot.className} · {snapshot.semester}
              </h1>
              <p className="text-body-sm text-on-surface-muted">
                Read-only cached snapshot
              </p>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-sm border border-outline-control bg-surface text-label-md text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reconnect</span>
            </Link>
          </header>

          <div className="flex flex-col gap-2.5">
            {snapshot.deadlines.length === 0 && (
              <p className="text-body-sm text-on-surface-muted">There were no deadlines when this snapshot was saved.</p>
            )}
            {snapshot.deadlines.map((d) => {
              const isDone = snapshot.completedIds.includes(d.id);
              return (
                <article
                  key={d.id}
                  className="cp-panel p-4 flex items-start gap-3"
                >
                  <span
                    className={`hidden sm:grid size-10 shrink-0 place-items-center rounded-md ${
                      isDone
                        ? "bg-status-done-bg text-status-done-text"
                        : "bg-primary-container text-primary"
                    }`}
                  >
                    <CategoryIcon category={d.category} className="size-[19px]" />
                  </span>
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                    <h2
                      className={`text-deadline-title [overflow-wrap:anywhere] ${
                        isDone
                          ? "line-through text-on-surface-muted"
                          : "text-on-surface"
                      }`}
                    >
                      {d.title}
                    </h2>
                    <time
                      dateTime={d.dueAt}
                      className={`inline-flex items-start gap-1.5 tabular-nums text-body-sm ${
                        isDone ? "text-on-surface-muted" : "font-medium text-on-surface"
                      }`}
                    >
                      <Clock3 className="mt-0.5 size-4 shrink-0 text-on-surface-muted" aria-hidden="true" />
                      {formatDueDatePKT(d.dueAt)}
                    </time>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body-sm text-on-surface-muted truncate max-w-full">
                        {d.course}
                      </span>
                      <CategoryBadge category={d.category} />
                      <CountdownBadge
                        dueAt={d.dueAt}
                        nowMs={nowMs}
                        isDone={isDone}
                        lifecycle={d.lifecycle}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      ) : (
        <main className="flex-1 mx-auto max-w-2xl w-full px-4 py-16 flex flex-col items-center justify-center text-center gap-4">
          <div className="grid size-14 place-items-center rounded-lg border border-outline bg-primary-container text-primary">
            <WifiOff className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <h1 className="text-headline-lg text-on-surface">You are offline</h1>
            <p className="text-body-sm text-on-surface-muted">
              {current?.expired
                ? "Reconnect to refresh your class deadlines."
                : "Open your class feed while connected to make it available offline."}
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
