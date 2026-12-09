import React from "react";
import { AlertCircle, Ban, CheckCircle2, Clock3 } from "lucide-react";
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
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-status-cancelled-border bg-status-cancelled-bg text-status-cancelled-text text-label-sm">
        <Ban className="size-3 shrink-0" aria-hidden="true" />
        <span>Cancelled</span>
      </span>
    );
  }

  if (isDone) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-status-done-border bg-status-done-bg text-status-done-text text-label-sm">
        <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
        <span>Completed</span>
      </span>
    );
  }

  const band = getUrgencyBand(dueAt, nowMs);
  const label = formatCountdown(dueAt, nowMs);
  const classes = getUrgencyBadgeClasses(band);

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-label-sm tabular-nums ${classes}`}
    >
      {band === "critical" && <AlertCircle className="size-3 shrink-0" aria-hidden="true" />}
      {band === "soon" && <Clock3 className="size-3 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
