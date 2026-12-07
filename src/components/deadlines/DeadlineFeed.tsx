"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Archive, CalendarClock, CheckCircle2, ChevronDown, FilterX, Plus } from "lucide-react";
import type { AssessmentCategory, DashboardTab, Deadline } from "@/types";
import { useAssignments, type SortMode } from "@/hooks/useAssignments";
import { useUserRole } from "@/hooks/useUserRole";
import { formatRelativeGroupHeader, getRelativeGroup } from "@/lib/dates";
import { FilterTabs } from "@/components/deadlines/FilterTabs";
import { DeadlineCard } from "@/components/deadlines/DeadlineCard";
import { DeadlineFeedLoading } from "@/components/deadlines/DeadlineFeedLoading";
import { AddDeadlineModal } from "@/components/deadlines/AddDeadlineModal";
import { NotificationBanner } from "@/components/notifications/NotificationBanner";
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
  const { hydrated, isOffline, currentUser, activeMembers } = useClassPulse();
  if (hydrated && isOffline) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <p className="mb-4 text-body-md">Reconnect to update your deadlines, or open the saved read-only feed.</p>
        <Link href="/offline" className="inline-flex min-h-[44px] items-center rounded-sm bg-primary px-4 text-label-lg text-on-primary">Open saved deadlines</Link>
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
  return hydrated ? <LoadedDeadlineFeed /> : <DeadlineFeedLoading />;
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
  const { canPublish, isArchived } = useUserRole();

  const [tab, setTab] = useState<DashboardTab>("upcoming");
  const [course, setCourse] = useState<string>("ALL");
  const [category, setCategory] = useState<"ALL" | AssessmentCategory>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("due-asc");
  const [formOpen, setFormOpen] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState<Deadline | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);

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
    setFormOpen(true);
  };

  const openEdit = (deadline: Deadline) => {
    setEditingDeadline(deadline);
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
    />
  );

  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-4 px-4 pt-5 pb-8 sm:gap-5 md:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p className="mb-1.5 text-body-sm text-on-surface-muted break-words">
            {activeClass.name} <span aria-hidden="true">·</span> {activeClass.semester}
          </p>
          <h1 className="cp-page-title">Deadlines</h1>
        </div>
        {canPublish && (
          <Button onClick={openCreate}>
            <Plus className="size-[18px]" aria-hidden="true" />
            Add deadline
          </Button>
        )}
      </header>

      {isArchived && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 rounded-md border border-outline-control bg-surface px-4 py-2">
          <div className="flex items-start gap-2.5 py-1">
            <Archive className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="text-body-sm">
              <strong>Archived class.</strong> Historical deadlines are read-only.
            </p>
          </div>
          <Link href="/join" className="inline-flex min-h-[44px] items-center rounded-sm text-label-md text-primary underline">
            Join an active class
          </Link>
        </div>
      )}

      {nextDeadline && (
        <section aria-label="Next deadline" className="grid gap-3 xl:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
          {renderDeadline(nextDeadline, true)}
          <aside className="hidden rounded-lg border border-outline bg-surface p-5 xl:flex xl:flex-col xl:justify-between">
            <div className="flex items-center gap-2 text-on-primary-container">
              <CalendarClock className="size-[18px] text-primary" aria-hidden="true" />
              <h2 className="text-label-lg">Due in the next 24 hours</h2>
            </div>
            <p className="text-[2rem] leading-none font-semibold text-on-surface tabular-nums">
              {counts.dueWithin24h}
            </p>
            <p className="text-body-sm text-on-primary-container">
              {counts.upcoming} upcoming in {activeClass.name}
            </p>
          </aside>
        </section>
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
            <ChevronDown className={`size-4 ${showCancelled ? "rotate-180" : ""}`} aria-hidden="true" />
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
        }}
        editingDeadline={editingDeadline}
      />
    </div>
  );
}
