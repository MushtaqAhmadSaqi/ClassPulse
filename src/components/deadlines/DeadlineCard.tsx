"use client";

import React from "react";
import Link from "next/link";
import { ExternalLink, Pencil } from "lucide-react";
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
      className={`bg-surface rounded-md p-3.5 sm:p-4 flex items-start justify-between gap-3 transition-colors duration-[var(--cp-duration-state)] ${
        featured
          ? "border border-primary/35 ring-1 ring-primary/10"
          : "border border-outline hover:border-outline-strong"
      }`}
    >
      <Link
        href={`/dashboard/deadlines/${deadline.id}`}
        className="flex-1 min-w-0 text-left flex flex-col gap-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {featured && !isDone && !isCancelled && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary-container text-primary border border-primary/25 text-label-sm">
              Next up
            </span>
          )}
          <span className="text-label-md text-on-surface-muted truncate max-w-full">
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
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-surface-canvas text-on-surface-muted border border-outline text-label-sm">
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              Portal
            </span>
          )}
        </div>

        <h3
          className={`${
            featured ? "text-spotlight-title" : "text-title-lg"
          } line-clamp-2 break-words ${
            isDone || isCancelled
              ? "line-through text-on-surface-muted"
              : "text-on-surface"
          }`}
        >
          {deadline.title}
        </h3>

        <p
          className={`text-label-lg tabular-nums ${
            isDone || isCancelled ? "text-on-surface-muted" : "text-on-surface"
          }`}
        >
          {formatDueDatePKT(deadline.dueAt)}
        </p>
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
