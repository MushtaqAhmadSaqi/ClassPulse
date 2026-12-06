"use client";

import React from "react";
import Link from "next/link";
import { CalendarClock, Clock3, ExternalLink, Pencil } from "lucide-react";
import type { Deadline } from "@/types";
import { formatDueDatePKT } from "@/lib/dates";
import { CategoryBadge } from "@/components/ui/Badge";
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
}: {
  deadline: Deadline;
  nowMs: number;
  isDone: boolean;
  readOnly?: boolean;
  canEdit?: boolean;
  featured?: boolean;
  onToggleDone?: (id: string) => void;
  onEdit?: (deadline: Deadline) => void;
}) {
  const isCancelled = deadline.lifecycle === "cancelled";

  return (
    <article
      className={`min-w-0 bg-surface flex items-start justify-between gap-2.5 transition-colors duration-[var(--cp-duration-state)] ${
        featured
          ? "rounded-lg border border-outline border-l-[3px] border-l-accent p-4 sm:p-5"
          : "rounded-md border border-outline p-3.5 hover:border-outline-control sm:p-4"
      }`}
    >
      <Link
        href={`/dashboard/deadlines/${deadline.id}`}
        className="flex min-w-0 flex-1 flex-col gap-2 rounded-sm text-left"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {featured ? (
            <h2 className="inline-flex items-center gap-1.5 text-label-lg text-primary">
              <CalendarClock className="size-4" aria-hidden="true" />
              Next deadline
            </h2>
          ) : (
            <CategoryBadge category={deadline.category} />
          )}
          <CountdownBadge
            dueAt={deadline.dueAt}
            nowMs={nowMs}
            isDone={isDone}
            lifecycle={deadline.lifecycle}
          />
        </div>

        <h3
          className={`${
            featured ? "text-spotlight-title" : "text-title-lg"
          } line-clamp-2 [overflow-wrap:anywhere] ${
            isDone || isCancelled
              ? "line-through text-on-surface-muted"
              : "text-on-surface"
          }`}
        >
          {deadline.title}
        </h3>

        <time
          dateTime={deadline.dueAt}
          className={`inline-flex items-start gap-1.5 tabular-nums ${featured ? "text-[1rem] leading-6 font-semibold" : "text-label-lg"} ${
            isDone || isCancelled ? "text-on-surface-muted" : "text-on-surface"
          }`}
        >
          <Clock3 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          {formatDueDatePKT(deadline.dueAt)}
        </time>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
            {deadline.course}
          </span>
          {featured && <CategoryBadge category={deadline.category} />}
          {deadline.portalUrl && !isCancelled && (
            <span className="inline-flex items-center gap-1 text-label-sm text-on-surface-muted">
              <ExternalLink className="size-3" aria-hidden="true" />
              Portal
            </span>
          )}
        </div>

      </Link>

      {!readOnly && !isCancelled && (
        <div className="shrink-0 flex items-center gap-1.5 pt-0.5">
          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(deadline)}
              aria-label={`Edit ${deadline.title}`}
              title="Edit deadline"
              className="hidden sm:inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm border border-outline-control bg-surface text-on-surface-muted hover:border-primary hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {onToggleDone && (
            <CompletionToggle
              isDone={isDone}
              title={deadline.title}
              onToggle={() => onToggleDone(deadline.id)}
            />
          )}
        </div>
      )}
    </article>
  );
}
