"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  FilterX,
  Plus,
  Sparkles,
} from "lucide-react";
import type { AssessmentCategory, DashboardTab, Deadline } from "@/types";
import { useAssignments, type SortMode } from "@/hooks/useAssignments";
import { useUserRole } from "@/hooks/useUserRole";
import { formatRelativeGroupHeader, getRelativeGroup } from "@/lib/dates";
import { FilterTabs } from "@/components/deadlines/FilterTabs";
import { DeadlineCard } from "@/components/deadlines/DeadlineCard";
import { AddDeadlineModal } from "@/components/deadlines/AddDeadlineModal";
import { NotificationBanner } from "@/components/notifications/NotificationBanner";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { Button } from "@/components/ui/Button";

export function DeadlineFeed() {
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
  const [query, setQuery] = useState<string>("");
  const [sort, setSort] = useState<SortMode>("due-asc");

  const [formOpen, setFormOpen] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState<Deadline | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);

  const filtered = useMemo(
    () => filterDeadlines({ tab, course, category, query, sort }),
    [filterDeadlines, tab, course, category, query, sort]
  );

  const clearFilters = () => {
    setCourse("ALL");
    setCategory("ALL");
    setQuery("");
  };

  const openCreate = () => {
    setEditingDeadline(null);
    setFormOpen(true);
  };

  const openEdit = (deadline: Deadline) => {
    setEditingDeadline(deadline);
    setFormOpen(true);
  };

  const nextDeadline = useMemo(() => {
    if (tab !== "upcoming" || sort !== "due-asc" || isArchived || filtered.length === 0) {
      return null;
    }
    return filtered[0];
  }, [tab, sort, isArchived, filtered]);

  const remainingFiltered = useMemo(
    () => (nextDeadline ? filtered.slice(1) : filtered),
    [nextDeadline, filtered]
  );

  const groupedUpcoming = useMemo(() => {
    if (tab !== "upcoming" || sort !== "due-asc") return null;
    const order: Array<"Today" | "Tomorrow" | "This week" | "Later"> = [
      "Today",
      "Tomorrow",
      "This week",
      "Later",
    ];
    return order
      .map((label) => ({
        label,
        items: remainingFiltered.filter((d) => getRelativeGroup(d.dueAt, nowMs) === label),
      }))
      .filter((group) => group.items.length > 0);
  }, [tab, sort, remainingFiltered, nowMs]);

  const completionPercent =
    counts.totalActive > 0
      ? Math.round((counts.completed / counts.totalActive) * 100)
      : 0;

  return (
    <div className="w-full max-w-3xl mx-auto px-4 md:px-6 lg:px-8 pt-3 lg:pt-2 pb-8 flex flex-col gap-3.5">
      {/* Desktop & Mobile Summary Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-headline-lg text-on-surface">Deadlines</h1>
            {isArchived && (
              <span className="px-2.5 py-0.5 rounded-full bg-urgency-later-bg text-urgency-later-text border border-urgency-later-border text-label-md">
                Archived
              </span>
            )}
          </div>
          <p className="text-body-sm text-on-surface-muted truncate">
            {activeClass.name} · {activeClass.semester} · Times shown in PKT
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isArchived && (
            <Link
              href="/join"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Join a class
            </Link>
          )}
          {canPublish && (
            <Button onClick={openCreate} className="hidden sm:inline-flex">
              <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>Add deadline</span>
            </Button>
          )}
        </div>
      </header>

      {/* Archived Read-only Banner */}
      {isArchived && (
        <div
          role="status"
          className="bg-surface border border-outline rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 text-on-surface-muted">
            <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
            <p className="text-body-sm">
              This class is archived and read-only. Historical deadlines stay accessible.
            </p>
          </div>
          <Link
            href="/join"
            className="inline-flex items-center min-h-[44px] text-label-md text-primary hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Join active class
          </Link>
        </div>
      )}

      {/* Tabs & Filters */}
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

      {/* Next Deadline Spotlight + Desktop >=1280px 2-Tile Bento Summary */}
      {nextDeadline && (
        <section
          aria-label="Next deadline"
          className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch"
        >
          <div className="xl:col-span-8 flex flex-col [&>article]:flex-1">
            <DeadlineCard
              deadline={nextDeadline}
              nowMs={nowMs}
              isDone={completedIds.includes(nextDeadline.id)}
              readOnly={isArchived}
              canEdit={canPublish}
              featured
              onToggleDone={(id) => toggleDeadlineDone(id)}
              onEdit={openEdit}
            />
          </div>

          <aside
            aria-label="Urgency summary"
            className="hidden xl:flex xl:col-span-4 bg-surface border border-outline rounded-md p-4 flex-col justify-between gap-2.5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-label-sm uppercase tracking-wider text-on-surface-muted">
                  Due ≤ 24h
                </span>
                <span
                  className={`text-headline-md tabular-nums ${
                    counts.dueWithin24h > 0
                      ? "text-urgency-critical-text"
                      : "text-on-surface"
                  }`}
                >
                  {counts.dueWithin24h}
                </span>
              </div>
              <div className="flex flex-col text-right">
                <span className="text-label-sm uppercase tracking-wider text-on-surface-muted">
                  Upcoming
                </span>
                <span className="text-title-lg text-on-surface tabular-nums">
                  {counts.upcoming}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-label-md">
                <span className="text-on-surface-muted">Done privately</span>
                <span className="text-status-done-text tabular-nums">
                  {counts.completed}/{counts.totalActive}
                </span>
              </div>
              <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full bg-status-done-text rounded-full transition-all duration-300"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>
          </aside>
        </section>
      )}

      {/* Compact Student Progress Summary (Completed tab) */}
      {!isArchived && tab === "completed" && (
        <section
          aria-label="Progress summary"
          className="bg-surface border border-outline rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex flex-col">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-muted">
                Upcoming
              </span>
              <span className="text-title-lg text-on-surface tabular-nums">
                {counts.upcoming}
              </span>
            </div>
            <div className="h-7 w-px bg-outline" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-muted">
                Due ≤ 24h
              </span>
              <span
                className={`text-title-lg tabular-nums ${
                  counts.dueWithin24h > 0
                    ? "text-urgency-critical-text"
                    : "text-on-surface"
                }`}
              >
                {counts.dueWithin24h}
              </span>
            </div>
            <div className="h-7 w-px bg-outline" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-muted">
                Completed
              </span>
              <span className="text-title-lg text-status-done-text tabular-nums">
                {counts.completed}/{counts.totalActive}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 min-w-[140px] flex-1 sm:flex-initial sm:w-44">
            <div className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full bg-status-done-text rounded-full transition-all duration-300"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
            <span className="text-label-md text-on-surface-muted tabular-nums">
              {completionPercent}%
            </span>
          </div>
        </section>
      )}

      {/* Soft Opt-in Notification / iOS Banner (placed below primary Next deadline spotlight) */}
      {!isArchived && <NotificationBanner />}

      {/* Feed List */}
      {filtered.length === 0 ? (
        query || course !== "ALL" || category !== "ALL" ? (
          <StatusMessage
            icon={<FilterX className="w-6 h-6" aria-hidden="true" />}
            title="No matching deadlines"
            description="Try clearing your search or course and type filters."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <StatusMessage
            icon={
              tab === "completed" ? (
                <Sparkles className="w-6 h-6" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              )
            }
            tone={tab === "upcoming" ? "success" : "neutral"}
            title={
              tab === "upcoming"
                ? "All caught up"
                : tab === "past"
                ? "No past deadlines pending"
                : "No completed deadlines yet"
            }
            description={
              tab === "upcoming"
                ? `No upcoming deadlines are due for ${activeClass.name} right now.`
                : tab === "past"
                ? "Every previous deadline has already been marked done."
                : "Tap the check button on any deadline card to track your personal progress."
            }
            action={
              canPublish && tab === "upcoming" ? (
                <Button onClick={openCreate}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add deadline
                </Button>
              ) : undefined
            }
          />
        )
      ) : groupedUpcoming ? (
        groupedUpcoming.length > 0 && (
          <div className="flex flex-col gap-5">
            {groupedUpcoming.map((group) => (
              <section key={group.label} className="flex flex-col gap-2">
                <h2 className="text-label-md text-on-surface-muted uppercase tracking-wider px-0.5">
                  {formatRelativeGroupHeader(group.label, nowMs)}
                </h2>
                <div className="flex flex-col gap-2.5">
                  {group.items.map((deadline) => (
                    <DeadlineCard
                      key={deadline.id}
                      deadline={deadline}
                      nowMs={nowMs}
                      isDone={completedIds.includes(deadline.id)}
                      readOnly={isArchived}
                      canEdit={canPublish}
                      onToggleDone={(id) => toggleDeadlineDone(id)}
                      onEdit={openEdit}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2.5">
          {remainingFiltered.map((deadline) => (
            <DeadlineCard
              key={deadline.id}
              deadline={deadline}
              nowMs={nowMs}
              isDone={completedIds.includes(deadline.id)}
              readOnly={isArchived}
              canEdit={canPublish}
              onToggleDone={(id) => toggleDeadlineDone(id)}
              onEdit={openEdit}
            />
          ))}
        </div>
      )}

      {/* Collapsible Cancelled Deadlines Archive (so old links / retractions are visible) */}
      {cancelledOnly.length > 0 && (
        <section className="pt-2 border-t border-outline flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => setShowCancelled((prev) => !prev)}
            className="self-start inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-sm text-label-md text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>
              {showCancelled ? "Hide" : "Show"} cancelled deadlines (
              {cancelledOnly.length})
            </span>
          </button>
          {showCancelled && (
            <div className="flex flex-col gap-2.5">
              {cancelledOnly.map((deadline) => (
                <DeadlineCard
                  key={deadline.id}
                  deadline={deadline}
                  nowMs={nowMs}
                  isDone={false}
                  readOnly
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Mobile Floating Action Button for CR / GR / Admin */}
      {canPublish && (
        <button
          type="button"
          onClick={openCreate}
          className="sm:hidden fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] right-4 z-20 inline-flex items-center gap-2 min-h-[48px] px-4 py-3 rounded-full bg-primary text-on-primary shadow-[var(--cp-shadow-overlay)] hover:bg-primary-hover text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Add deadline</span>
        </button>
      )}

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
