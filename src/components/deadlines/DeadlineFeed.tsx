"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Archive, CalendarClock, CheckCircle2, ChevronDown, Clock3, FilterX, Plus, WifiOff } from "lucide-react";
import type { AssessmentCategory, DashboardTab, Deadline } from "@/types";
import { useAssignments, type SortMode } from "@/hooks/useAssignments";
import { useUserRole } from "@/hooks/useUserRole";
import { formatRelativeGroupHeader, getRelativeGroup } from "@/lib/dates";
import { FilterTabs } from "@/components/deadlines/FilterTabs";
import { DeadlineCard } from "@/components/deadlines/DeadlineCard";
import { DeadlineFeedLoading } from "@/components/deadlines/DeadlineFeedLoading";
import { AddDeadlineModal } from "@/components/deadlines/AddDeadlineModal";
import { NotificationBanner } from "@/components/notifications/NotificationBanner";
import { RoleBadge } from "@/components/ui/Badge";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { Button } from "@/components/ui/Button";
import { useClassPulse } from "@/context/ClassPulseContext";

const groupOrder = ["Today", "Tomorrow", "This week", "Later"] as const;

const emptyViews = {
  upcoming: {
    title: "All caught up",
    description: "There are no upcoming deadlines for this class.",
  },
  past: {
    title: "No past deadlines pending",
    description: "Past deadlines you still need to track will appear here.",
  },
  completed: {
    title: "No completed deadlines yet",
    description: "Use the check button on a deadline to track your progress privately.",
  },
};

export function DeadlineFeed() {
  const { hydrated, isOffline, currentUser, activeMembers, activeClass } = useClassPulse();
  if (hydrated && isOffline) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <StatusMessage
          icon={<WifiOff className="size-6" aria-hidden="true" />}
          tone="warning"
          title="You are offline"
          description="Reconnect to update your deadlines, or open the saved read-only feed."
          action={
            <Link
              href="/offline"
              className="inline-flex min-h-[44px] items-center rounded-sm bg-primary px-4 text-label-lg text-on-primary hover:bg-primary-hover"
            >
              Open saved deadlines
            </Link>
          }
        />
      </div>
    );
  }
  if (hydrated && !activeMembers.some((member) => member.userId === currentUser.id)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <StatusMessage
          icon={<CalendarClock className="size-6" aria-hidden="true" />}
          title="Join a class to see deadlines"
          description="Use the invite code shared by your class representative."
          action={<Link href="/join" className="inline-flex min-h-[44px] items-center rounded-sm bg-primary px-4 text-label-lg text-on-primary">Join class</Link>}
        />
      </div>
    );
  }
  return hydrated ? <LoadedDeadlineFeed key={activeClass.id} /> : <DeadlineFeedLoading />;
}

function LoadedDeadlineFeed() {
  const {
    activeClass,
    nowMs,
    courses,
    cancelledOnly,
    completedIds,
    counts,
    filterDeadlines,
    toggleDeadlineDone,
  } = useAssignments();
  const { role, canPublish, isArchived } = useUserRole();

  const [tab, setTab] = useState<DashboardTab>("upcoming");
  const [course, setCourse] = useState<string>("ALL");
  const [category, setCategory] = useState<"ALL" | AssessmentCategory>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("due-asc");
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"full" | "reschedule">("full");
  const [editingDeadline, setEditingDeadline] = useState<Deadline | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);

  useEffect(() => {
    if (!canPublish) return;
    const handleNewShortcut = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === "n" &&
        !event.defaultPrevented &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        event.target instanceof HTMLElement &&
        !event.target.closest("input, textarea, select, [contenteditable], [role='dialog']") &&
        !document.querySelector("[aria-modal='true']")
      ) {
        event.preventDefault();
        setEditingDeadline(null);
        setFormMode("full");
        setFormOpen(true);
      }
    };
    window.addEventListener("keydown", handleNewShortcut);
    return () => window.removeEventListener("keydown", handleNewShortcut);
  }, [canPublish]);

  const filtered = useMemo(
    () => filterDeadlines({ tab, course, category, query, sort }),
    [filterDeadlines, tab, course, category, query, sort]
  );
  const showGroups = tab === "upcoming" && sort === "due-asc";
  const nextDeadline = showGroups && !isArchived ? filtered[0] : undefined;
  const remaining = nextDeadline ? filtered.slice(1) : filtered;
  const groups = new Map<(typeof groupOrder)[number], Deadline[]>();
  if (showGroups) {
    for (const deadline of remaining) {
      const label = getRelativeGroup(deadline.dueAt, nowMs);
      const group = groups.get(label);
      if (group) group.push(deadline);
      else groups.set(label, [deadline]);
    }
  }

  const filteredResults = course !== "ALL" || category !== "ALL" || Boolean(query.trim());
  const completed = useMemo(() => new Set(completedIds), [completedIds]);
  const completionPercent = counts.totalActive
    ? Math.round((counts.completed / counts.totalActive) * 100)
    : 0;

  const clearFilters = () => {
    setCourse("ALL");
    setCategory("ALL");
    setQuery("");
    setSort("due-asc");
  };

  const openCreate = () => {
    setEditingDeadline(null);
    setFormMode("full");
    setFormOpen(true);
  };

  const openEdit = (deadline: Deadline) => {
    setEditingDeadline(deadline);
    setFormMode("full");
    setFormOpen(true);
  };

  const openReschedule = (deadline: Deadline) => {
    setEditingDeadline(deadline);
    setFormMode("reschedule");
    setFormOpen(true);
  };

  const renderDeadline = (deadline: Deadline, featured = false) => (
    <DeadlineCard
      key={deadline.id}
      deadline={deadline}
      nowMs={nowMs}
      isDone={completed.has(deadline.id)}
      readOnly={isArchived}
      canEdit={canPublish}
      featured={featured}
      onToggleDone={toggleDeadlineDone}
      onEdit={openEdit}
      onReschedule={openReschedule}
    />
  );

  return (
    <div className="cp-content cp-page cp-stack">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p className="text-label-md text-primary [overflow-wrap:anywhere]">
              {activeClass.name} <span aria-hidden="true">·</span> {activeClass.semester}
            </p>
            <span className="lg:hidden">
              <RoleBadge role={role} />
            </span>
          </div>
          <h1 className="cp-page-title">Deadlines</h1>
          <p className="mt-2 text-body-md text-on-surface-muted">Your class schedule and private progress.</p>
        </div>
        {canPublish && (
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <Plus className="size-[18px]" aria-hidden="true" />
            Add deadline
          </Button>
        )}
      </header>

      {!isArchived && (
        <dl aria-label="Class deadline summary" className="cp-panel grid grid-cols-3 divide-x divide-outline overflow-hidden">
          <div className="flex min-w-0 flex-col gap-1.5 p-3 sm:px-5 sm:py-4">
            <dt className="flex items-center gap-1.5 text-label-md text-on-surface-muted">
              <CalendarClock className="hidden size-4 shrink-0 text-primary sm:inline" aria-hidden="true" />
              <span className="truncate">Upcoming</span>
            </dt>
            <dd className="font-heading text-2xl font-bold leading-none tabular-nums text-on-surface sm:text-3xl">
              {counts.upcoming}
            </dd>
          </div>
          <div
            className={`flex min-w-0 flex-col gap-1.5 p-3 sm:px-5 sm:py-4 ${
              counts.dueWithin24h > 0 ? "bg-urgency-soon-bg/45" : ""
            }`}
          >
            <dt className="flex items-center gap-1.5 text-label-md text-on-surface-muted">
              <Clock3
                className={`hidden size-4 shrink-0 sm:inline ${
                  counts.dueWithin24h > 0 ? "text-urgency-soon-text" : "text-on-surface-muted"
                }`}
                aria-hidden="true"
              />
              <span className="truncate">Due in 24 hours</span>
            </dt>
            <dd
              className={`font-heading text-2xl font-bold leading-none tabular-nums sm:text-3xl ${
                counts.dueWithin24h > 0 ? "text-urgency-soon-text" : "text-on-surface"
              }`}
            >
              {counts.dueWithin24h}
            </dd>
          </div>
          <div
            className={`flex min-w-0 flex-col gap-1.5 p-3 sm:px-5 sm:py-4 ${
              counts.completed > 0 ? "bg-status-done-bg/45" : ""
            }`}
          >
            <dt className="flex items-center gap-1.5 text-label-md text-on-surface-muted">
              <CheckCircle2
                className={`hidden size-4 shrink-0 sm:inline ${
                  counts.completed > 0 ? "text-status-done-text" : "text-on-surface-muted"
                }`}
                aria-hidden="true"
              />
              <span className="truncate">Completed</span>
            </dt>
            <dd
              className={`font-heading text-2xl font-bold leading-none tabular-nums sm:text-3xl ${
                counts.completed > 0 ? "text-status-done-text" : "text-on-surface"
              }`}
            >
              {counts.completed}
            </dd>
          </div>
        </dl>
      )}

      {isArchived && (
        <div role="status" className="cp-panel border-l-[3px] border-l-warning-border flex flex-wrap items-center justify-between gap-x-4 px-4 py-2.5">
          <div className="flex items-start gap-2.5 py-1">
            <Archive className="mt-0.5 size-4 shrink-0 text-on-surface-muted" aria-hidden="true" />
            <p className="text-body-sm">
              <strong>Archived class.</strong> Historical deadlines are read-only.
            </p>
          </div>
          <Link href="/join" className="inline-flex min-h-[44px] items-center rounded-sm text-label-md text-primary underline">
            Join an active class
          </Link>
        </div>
      )}

      <FilterTabs
        activeTab={tab}
        onTabChange={setTab}
        counts={counts}
        courses={courses}
        selectedCourse={course}
        onCourseChange={setCourse}
        selectedCategory={category}
        onCategoryChange={setCategory}
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        onSortChange={setSort}
        onClearFilters={clearFilters}
      />

      <div
        id="deadline-results"
        role="tabpanel"
        aria-labelledby={`deadlines-tab-${tab}`}
        tabIndex={0}
        className="flex flex-col gap-4 rounded-md"
      >
        {nextDeadline && renderDeadline(nextDeadline, true)}

        {filteredResults && (
          <p role="status" className="text-body-sm text-on-surface-muted">
            {filtered.length} matching {filtered.length === 1 ? "deadline" : "deadlines"}
          </p>
        )}
        {!isArchived && tab === "completed" && counts.totalActive > 0 && (
          <section aria-label="Personal progress" className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-md border border-outline bg-surface p-4">
            <div>
              <h2 className="text-title-md">Personal progress</h2>
              <p className="text-body-sm text-on-surface-muted">
                {counts.completed} of {counts.totalActive} deadlines marked done
              </p>
            </div>
            <div className="flex w-full items-center gap-2.5 sm:w-48">
              <progress aria-label="Deadlines marked done" value={counts.completed} max={counts.totalActive} className="cp-progress h-2 w-full" />
              <span className="text-label-md text-on-surface-muted tabular-nums">{completionPercent}%</span>
            </div>
          </section>
        )}

        {filtered.length === 0 ? (
          filteredResults ? (
            <StatusMessage
              icon={<FilterX className="size-6" aria-hidden="true" />}
              title="No matching deadlines"
              description="Clear the filters or try a different search."
              action={<Button variant="secondary" onClick={() => {
                clearFilters();
                document.getElementById(`deadlines-tab-${tab}`)?.focus();
              }}>Clear filters</Button>}
            />
          ) : tab === "upcoming" && canPublish ? (
            <StatusMessage
              icon={<CalendarClock className="size-6" aria-hidden="true" />}
              title="All caught up"
              description={`There are no upcoming deadlines for ${activeClass.name}. Publish the next assignment, quiz, lab, or exam.`}
              action={
                <Button onClick={openCreate}>
                  <Plus className="size-[18px]" aria-hidden="true" />
                  Publish first deadline
                </Button>
              }
            />
          ) : (
            <StatusMessage
              icon={<CheckCircle2 className="size-6" aria-hidden="true" />}
              tone={tab === "upcoming" ? "success" : "neutral"}
              {...emptyViews[tab]}
            />
          )
        ) : showGroups ? (
          groupOrder.map((label) => {
            const deadlines = groups.get(label);
            if (!deadlines) return null;
            return (
              <section key={label} className="flex flex-col gap-2.5">
                <h2 className="px-0.5 text-label-lg text-on-surface-muted">
                  {formatRelativeGroupHeader(label, nowMs)}
                </h2>
                {deadlines.map((deadline) => renderDeadline(deadline))}
              </section>
            );
          })
        ) : (
          <div className="flex flex-col gap-2.5">
            {remaining.map((deadline) => renderDeadline(deadline))}
          </div>
        )}

        {nextDeadline && remaining.length === 0 && (
          <p className="px-0.5 text-body-sm text-on-surface-muted">No other upcoming deadlines in this view.</p>
        )}
      </div>

      {cancelledOnly.length > 0 && (
        <section className="flex flex-col gap-2.5 border-t border-outline pt-2">
          <button
            type="button"
            aria-expanded={showCancelled}
            aria-controls="cancelled-deadlines"
            onClick={() => setShowCancelled((current) => !current)}
            className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-sm px-2 text-label-md text-on-surface-muted hover:text-on-surface"
          >
            <ChevronDown className={`size-4 transition-transform duration-[var(--cp-duration-state)] ${showCancelled ? "rotate-180" : ""}`} aria-hidden="true" />
            Cancelled deadlines ({cancelledOnly.length})
          </button>
          <div id="cancelled-deadlines" hidden={!showCancelled}>
            {showCancelled && (
              <div className="flex flex-col gap-2.5">
                {cancelledOnly.map((deadline) => (
                  <DeadlineCard key={deadline.id} deadline={deadline} nowMs={nowMs} isDone={false} readOnly />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {!isArchived && <NotificationBanner />}

      <AddDeadlineModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingDeadline(null);
          setFormMode("full");
        }}
        editingDeadline={editingDeadline}
        defaultCourse={course !== "ALL" ? course : undefined}
        initialMode={formMode}
      />
    </div>
  );
}
