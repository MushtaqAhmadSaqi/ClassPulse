"use client";

import React from "react";
import Link from "next/link";
import { ClipboardList, Clock3, ExternalLink, Pencil } from "lucide-react";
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
  const Title = featured ? "h2" : "h3";

  return (
    <article
      className={`cp-panel flex min-w-0 items-start justify-between gap-2.5 transition-colors duration-[var(--cp-duration-state)] ${
        featured
          ? "cp-focus-card border-l-[3px] border-l-primary p-4 sm:p-5"
          : "p-3.5 hover:border-outline-control sm:p-4"
      }`}
    >
      <span className="hidden size-10 shrink-0 place-items-center rounded-md bg-primary-container text-primary sm:grid">
        <ClipboardList size={19} aria-hidden="true" />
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
          className={`inline-flex items-start gap-1.5 tabular-nums ${featured ? "text-body-md text-on-surface" : "text-body-sm text-on-surface-muted"}`}
        >
          <Clock3 className="mt-0.5 size-4 shrink-0 text-on-surface-muted" aria-hidden="true" />
          {formatDueDatePKT(deadline.dueAt)}
        </time>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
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
