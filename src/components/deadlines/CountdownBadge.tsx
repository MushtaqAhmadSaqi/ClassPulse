import React from "react";
import {
  formatCountdown,
  getUrgencyBadgeClasses,
  getUrgencyBand,
} from "@/lib/dates";
import type { DeadlineLifecycle } from "@/types";

export function CountdownBadge({
  dueAt,
  nowMs,
  isDone,
  lifecycle = "active",
}: {
  dueAt: string;
  nowMs: number;
  isDone?: boolean;
  lifecycle?: DeadlineLifecycle;
}) {
  if (lifecycle === "cancelled") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-status-cancelled-border bg-status-cancelled-bg text-status-cancelled-text text-label-sm">
        Cancelled
      </span>
    );
  }

  if (isDone) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-status-done-border bg-status-done-bg text-status-done-text text-label-sm">
        Completed
      </span>
    );
  }

  const band = getUrgencyBand(dueAt, nowMs);
  const label = formatCountdown(dueAt, nowMs);
  const classes = getUrgencyBadgeClasses(band);

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-label-sm tabular-nums ${classes}`}
    >
      {label}
    </span>
  );
}
