"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  CalendarClock,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Pencil,
  Trash2,
  WifiOff,
} from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { canManageDeadlines, formatRoleLabel } from "@/lib/permissions";
import {
  buildIcsCalendarFile,
  formatDueDatePKT,
  formatShortDateTimePKT,
} from "@/lib/dates";
import { CategoryBadge, CategoryIcon, RoleBadge } from "@/components/ui/Badge";
import { SafeMarkdown } from "@/components/ui/SafeMarkdown";
import { Button } from "@/components/ui/Button";
import { CountdownBadge } from "@/components/deadlines/CountdownBadge";
import { CompletionToggle } from "@/components/deadlines/CompletionToggle";
import { AddDeadlineModal } from "@/components/deadlines/AddDeadlineModal";
import { CancelDeadlineDialog } from "@/components/deadlines/CancelDeadlineDialog";

export function DeadlineDetail({
  deadlineId,
  isModal = false,
  onCloseModal,
}: {
  deadlineId: string;
  isModal?: boolean;
  onCloseModal?: () => void;
}) {
  const router = useRouter();
  const {
    hydrated,
    getDeadlineById,
    classes,
    allMembers,
    currentUser,
    signedIn,
    isOffline,
    completedIds,
    toggleDeadlineDone,
    pushToast,
  } = useClassPulse();

  const [editOpen, setEditOpen] = useState(false);
  const [editMode, setEditMode] = useState<"full" | "reschedule">("full");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionFeedback, setActionFeedback] = useState("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (!hydrated) {
    return <p role="status" className="p-5 text-body-sm text-on-surface-muted">Loading deadline…</p>;
  }

  const deadline = getDeadlineById(deadlineId);
  const cohort = classes.find((item) => item.id === deadline?.classId);
  const cohortMember = signedIn
    ? allMembers.find(
        (member) =>
          member.classId === cohort?.id &&
          member.userId === currentUser.id &&
          member.status === "active"
      )
    : undefined;

  if (!deadline || !cohort || !cohortMember) {
    return (
      <div className="p-6 text-center flex flex-col items-center gap-3">
        <h2 className="text-headline-md text-on-surface">Deadline unavailable</h2>
        <p className="text-body-sm text-on-surface-muted max-w-sm">
          This deadline is unavailable or you do not have access to it.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg"
        >
          Return to deadlines
        </Link>
      </div>
    );
  }

  const Heading = isModal ? "h2" : "h1";
  const isCancelled = deadline.lifecycle === "cancelled";
  const isDone = completedIds.includes(deadline.id);
  const isReadOnly = cohort.status === "archived" || isOffline;
  const canManage = canManageDeadlines(cohortMember.role, {
    classStatus: cohort.status,
    isOffline,
    deadlineLifecycle: deadline.lifecycle,
  });

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/dashboard/deadlines/${deadline.id}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setActionFeedback("");
      if (!isModal) pushToast({ title: "Deadline link copied" });
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      if (isModal) setActionFeedback("Could not copy the deadline link.");
      else pushToast({ title: "Could not copy link", variant: "error" });
    }
  };

  const handleDownloadIcs = () => {
    const ics = buildIcsCalendarFile(deadline, cohort.name);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${deadline.course.replace(/\s+/g, "-").toLowerCase()}-${deadline.id}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    if (isModal) setActionFeedback("Calendar file downloaded (.ics).");
    else pushToast({ title: "Calendar file downloaded (.ics)" });
  };

  return (
    <div className={isModal ? "flex min-w-0 flex-col gap-4 p-5 sm:p-6" : "flex min-w-0 flex-col gap-4"}>
      <p className="text-body-sm text-on-surface-muted">
        {cohort.name} · {cohort.semester}{cohort.status === "archived" ? " · Archived" : ""}
      </p>
      {/* Offline Read-Only Notice */}
      {isOffline && !isCancelled && (
        <div
          role="status"
          className="p-3 rounded-md bg-warning-banner-bg border-2 border-warning-border text-warning-banner-text flex items-center gap-2.5"
        >
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          <p className="text-body-sm">
            Offline read-only view. Reconnect to mark done or edit this deadline.
          </p>
        </div>
      )}

      {/* Cancelled Banner */}
      {isCancelled && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-status-cancelled-bg border-2 border-status-cancelled-text flex items-start gap-3"
        >
          <Ban
            className="w-5 h-5 text-status-cancelled-text shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5">
            <p className="text-label-lg text-status-cancelled-text">
              This deadline was cancelled
            </p>
            <p className="text-body-sm text-status-cancelled-text">
              {deadline.cancelledByName ?? deadline.authorName} (
              {formatRoleLabel(deadline.cancelledByRole ?? deadline.authorRole)})
              cancelled this deadline. No submission is needed.
            </p>
          </div>
        </div>
      )}

      {/* Main Content Card */}
      <div
        className={
          isModal
            ? "flex flex-col gap-4"
            : "cp-panel p-5 sm:p-6 flex flex-col gap-5"
        }
      >
        {/* Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={deadline.category} />
          <CountdownBadge
            dueAt={deadline.dueAt}
            nowMs={nowMs}
            isDone={isDone}
            lifecycle={deadline.lifecycle}
          />
          {deadline.schedulingRevision > 1 && !isCancelled && (
            <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-label-sm text-on-surface-muted">
              Updated
            </span>
          )}
        </div>

        {/* Title & Course */}
        <div className="flex items-start gap-3">
          <span
            className={`hidden sm:grid size-11 shrink-0 place-items-center rounded-md ${
              isCancelled
                ? "bg-status-cancelled-bg text-status-cancelled-text"
                : isDone
                ? "bg-status-done-bg text-status-done-text"
                : "bg-primary-container text-primary"
            }`}
          >
            <CategoryIcon category={deadline.category} className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <Heading
              className={`${isModal ? "text-headline-md" : "cp-page-title"} [overflow-wrap:anywhere] ${
                isCancelled || isDone
                  ? "line-through text-on-surface-muted"
                  : "text-on-surface"
              }`}
            >
              {deadline.title}
            </Heading>
            <p className="text-body-md text-on-surface-muted [overflow-wrap:anywhere]">{deadline.course}</p>
          </div>
        </div>

        {/* Timestamp Container */}
        <div className="rounded-md border border-outline bg-surface-subtle p-3.5 sm:p-4 flex items-center gap-3">
          <Clock
            className="w-5 h-5 text-primary shrink-0"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5">
            <span className="text-body-sm text-on-surface-muted">{isCancelled ? "Original due time" : "Due time"}</span>
            <time dateTime={deadline.dueAt} className="text-label-lg tabular-nums text-on-surface">
              {formatDueDatePKT(deadline.dueAt)}
            </time>
          </div>
        </div>

        {/* Instructions */}
        <div className="flex flex-col gap-1.5 [overflow-wrap:anywhere]">
          <h2 className="text-title-lg">
            Instructions
          </h2>
          <SafeMarkdown content={deadline.instructions} muted={isCancelled} />
        </div>

        {!isCancelled && (
          <div className="flex flex-wrap gap-2.5">
            {deadline.portalUrl && (
              <a
                href={deadline.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] grow items-center justify-center gap-2 rounded-sm bg-primary px-4 py-2.5 text-label-lg text-on-primary hover:bg-primary-hover sm:grow-0"
              >
                <ExternalLink className="size-[18px]" aria-hidden="true" />
                Open course portal
              </a>
            )}
            {!isReadOnly && (
              <CompletionToggle
                variant="button"
                isDone={isDone}
                title={deadline.title}
                onToggle={() => toggleDeadlineDone(deadline.id)}
              />
            )}
          </div>
        )}

        {/* Metadata */}
        <div className="pt-2 border-t border-outline flex flex-wrap items-center justify-between gap-2 text-body-sm text-on-surface-muted">
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Posted by {deadline.authorName}</span>
            <RoleBadge role={deadline.authorRole} />
          </span>
          <span className="tabular-nums">
            Updated {formatShortDateTimePKT(deadline.updatedAt)}
          </span>
        </div>

        {/* Quick Utility Actions (Calendar & Share Link) */}
        {!isCancelled && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadIcs}
            >
              <CalendarPlus className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>Add to calendar (.ics)</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyLink}
              aria-live="polite"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-status-done-text" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 text-on-surface-muted" aria-hidden="true" />
              )}
              <span>{copiedLink ? "Link copied" : "Copy link"}</span>
            </Button>
          </div>
        )}
        {isModal && (
          <div role="status" className={actionFeedback ? "text-body-sm text-on-surface-muted" : "sr-only"}>
            {actionFeedback}
          </div>
        )}
      </div>

      {/* Lifecycle actions */}
      {isCancelled ? (
        <Button
          onClick={() => {
            if (onCloseModal) onCloseModal();
            else router.push("/dashboard");
          }}
        >
          Return to deadlines
        </Button>
      ) : canManage && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-outline pt-4">
          <Button
            variant="secondary"
            onClick={() => {
              setEditMode("reschedule");
              setEditOpen(true);
            }}
          >
            <CalendarClock className="w-4 h-4" aria-hidden="true" />
            <span>Reschedule</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setEditMode("full");
              setEditOpen(true);
            }}
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
            <span>Edit</span>
          </Button>
          <Button variant="danger" onClick={() => setCancelOpen(true)}>
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Cancel deadline</span>
          </Button>
        </div>
      )}

      <AddDeadlineModal
        open={editOpen}
        onClose={() => {
          setEditOpen(false);
          setEditMode("full");
        }}
        editingDeadline={deadline}
        initialMode={editMode}
      />

      <CancelDeadlineDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        deadline={deadline}
        onCancelled={() => {
          setCancelOpen(false);
          if (onCloseModal) onCloseModal();
        }}
      />
    </div>
  );
}
