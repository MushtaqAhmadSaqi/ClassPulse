"use client";

import React from "react";
import Link from "next/link";
import { CalendarClock, Clock3, ExternalLink, Pencil } from "lucide-react";
import type { Deadline } from "@/types";
import { formatDueDatePKT, getUrgencyBand } from "@/lib/dates";
import { CategoryBadge, CategoryIcon } from "@/components/ui/Badge";
import { CountdownBadge } from "@/components/deadlines/CountdownBadge";
import { CompletionToggle } from "@/components/deadlines/CompletionToggle";

export function DeadlineCard({
  deadline,
  nowMs,
  isDone,
  readOnly = false,
  canEdit = false,
  featured = false,
  onToggleDone,
  onEdit,
  onReschedule,
}: {
  deadline: Deadline;
  nowMs: number;
  isDone: boolean;
  readOnly?: boolean;
  canEdit?: boolean;
  featured?: boolean;
  onToggleDone?: (id: string) => void;
  onEdit?: (deadline: Deadline) => void;
  onReschedule?: (deadline: Deadline) => void;
}) {
  const isCancelled = deadline.lifecycle === "cancelled";
  const Title = featured ? "h2" : "h3";
  const band = getUrgencyBand(deadline.dueAt, nowMs);
  const showManagerActions =
    !readOnly && !isCancelled && canEdit && Boolean(onEdit || onReschedule);

  const leftAccent = featured
    ? "border-l-[3px] border-l-primary"
    : !isCancelled && !isDone && band === "critical"
    ? "border-l-[3px] border-l-urgency-critical-text"
    : !isCancelled && !isDone && band === "soon"
    ? "border-l-[3px] border-l-urgency-soon-text"
    : "";

  return (
    <article
      className={`cp-panel cp-card-interactive flex min-w-0 flex-col gap-3 ${leftAccent} ${
        featured
          ? "cp-focus-card p-4 hover:shadow-[var(--cp-shadow-card-hover)] sm:p-5"
          : "p-3.5 hover:border-outline-strong hover:shadow-[var(--cp-shadow-card-hover)] focus-within:border-primary/60 sm:p-4"
      }`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <span
          className={`hidden size-10 shrink-0 place-items-center rounded-md sm:grid ${
            isCancelled
              ? "bg-status-cancelled-bg text-status-cancelled-text"
              : isDone
              ? "bg-status-done-bg text-status-done-text"
              : "bg-primary-container text-primary"
          }`}
        >
          <CategoryIcon category={deadline.category} className="size-[19px]" />
        </span>
        <Link
          href={`/dashboard/deadlines/${deadline.id}`}
          className="group flex min-w-0 flex-1 flex-col gap-1.5 rounded-sm text-left"
        >
          {featured && <span className="text-label-md text-primary">Next deadline</span>}
          <Title
            className={`${
              featured ? "text-spotlight-title" : "text-deadline-title"
            } [overflow-wrap:anywhere] ${
              isDone || isCancelled
                ? "line-through text-on-surface-muted"
                : "text-on-surface group-hover:underline"
            }`}
          >
            {deadline.title}
          </Title>

          <time
            dateTime={deadline.dueAt}
            className={`inline-flex items-start gap-1.5 tabular-nums ${
              featured
                ? "text-body-md font-medium text-on-surface"
                : isDone || isCancelled
                ? "text-body-sm text-on-surface-muted"
                : "text-body-sm font-medium text-on-surface"
            }`}
          >
            <Clock3 className="mt-0.5 size-4 shrink-0 text-on-surface-muted" aria-hidden="true" />
            {formatDueDatePKT(deadline.dueAt)}
          </time>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-0.5">
            <span className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
              {deadline.course}
            </span>
            <CategoryBadge category={deadline.category} />
            <CountdownBadge
              dueAt={deadline.dueAt}
              nowMs={nowMs}
              isDone={isDone}
              lifecycle={deadline.lifecycle}
            />
            {deadline.schedulingRevision > 1 && !isCancelled && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-label-sm text-on-surface-muted">
                Updated
              </span>
            )}
            {deadline.portalUrl && !isCancelled && (
              <span className="inline-flex items-center gap-1 text-label-sm text-on-surface-muted">
                <ExternalLink className="size-3" aria-hidden="true" />
                Portal
              </span>
            )}
          </div>
        </Link>

        {!readOnly && !isCancelled && onToggleDone && (
          <div className="shrink-0 pt-0.5">
            <CompletionToggle
              isDone={isDone}
              title={deadline.title}
              onToggle={() => onToggleDone(deadline.id)}
            />
          </div>
        )}
      </div>

      {showManagerActions && (
        <div className="flex flex-wrap items-center gap-2 border-t border-outline pt-2.5 sm:pl-[52px]">
          {onReschedule && (
            <button
              type="button"
              onClick={() => onReschedule(deadline)}
              aria-label={`Reschedule ${deadline.title}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-outline-control bg-surface px-3 text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <CalendarClock className="size-4" aria-hidden="true" />
              <span>Reschedule</span>
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(deadline)}
              aria-label={`Edit ${deadline.title}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-outline-control bg-surface px-3 text-label-md text-on-surface-muted hover:border-primary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Pencil className="size-4" aria-hidden="true" />
              <span>Edit</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
}
