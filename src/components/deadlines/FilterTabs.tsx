"use client";

import React, { useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { AssessmentCategory, DashboardTab } from "@/types";
import type { SortMode } from "@/hooks/useAssignments";
import { ASSESSMENT_CATEGORIES } from "@/lib/validation/assignments";
import { formatCategoryLabel } from "@/lib/dates";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";

const tabs = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "completed", label: "Completed" },
] as const;

const SORT_LABELS: Record<SortMode, string> = {
  "due-asc": "By due date",
  "course-asc": "By course",
  newest: "Recently posted",
};

function FilterFields({
  courses,
  selectedCourse,
  onCourseChange,
  selectedCategory,
  onCategoryChange,
  sort,
  onSortChange,
  showLabels = false,
}: {
  courses: string[];
  selectedCourse: string;
  onCourseChange: (course: string) => void;
  selectedCategory: "ALL" | AssessmentCategory;
  onCategoryChange: (category: "ALL" | AssessmentCategory) => void;
  sort: SortMode;
  onSortChange: (sort: SortMode) => void;
  showLabels?: boolean;
}) {
  return (
    <>
      <Select
        label="Course"
        hideLabel={!showLabels}
        value={selectedCourse}
        selected={selectedCourse !== "ALL"}
        onChange={(event) => onCourseChange(event.target.value)}
      >
        <option value="ALL">All courses</option>
        {courses.map((course) => (
          <option key={course} value={course}>
            {course}
          </option>
        ))}
      </Select>
      <Select
        label="Assessment type"
        hideLabel={!showLabels}
        value={selectedCategory}
        selected={selectedCategory !== "ALL"}
        onChange={(event) =>
          onCategoryChange(event.target.value as "ALL" | AssessmentCategory)
        }
      >
        <option value="ALL">All assessment types</option>
        {ASSESSMENT_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {formatCategoryLabel(category)}
          </option>
        ))}
      </Select>
      <Select
        label="Sort deadlines"
        hideLabel={!showLabels}
        value={sort}
        selected={sort !== "due-asc"}
        onChange={(event) => onSortChange(event.target.value as SortMode)}
      >
        <option value="due-asc">By due date</option>
        <option value="course-asc">By course</option>
        <option value="newest">Recently posted</option>
      </Select>
    </>
  );
}

export function FilterTabs({
  activeTab,
  onTabChange,
  counts,
  query,
  onQueryChange,
  onClearFilters,
  ...fields
}: {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  counts: Record<DashboardTab, number>;
  query: string;
  onQueryChange: (value: string) => void;
  onClearFilters: () => void;
} & Omit<React.ComponentProps<typeof FilterFields>, "showLabels">) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilterCount =
    Number(fields.selectedCourse !== "ALL") +
    Number(fields.selectedCategory !== "ALL") +
    Number(fields.sort !== "due-asc");

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.key === "/" &&
        !event.defaultPrevented &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        event.target instanceof HTMLElement &&
        !event.target.closest("input, textarea, select, [contenteditable], [role='dialog']") &&
        !document.querySelector("[aria-modal='true']")
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  return (
    <div className="cp-panel p-2.5 sm:p-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-between">
        <div
          role="tablist"
          aria-label="Deadline status"
          className="grid min-w-0 grid-cols-3 gap-1 rounded-md bg-surface-container p-1 sm:flex-1 lg:flex-none lg:min-w-[345px]"
        >
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              id={`deadlines-tab-${tab.id}`}
              role="tab"
              type="button"
              aria-controls="deadline-results"
              aria-selected={activeTab === tab.id}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={(event) => {
                const target = ({
                  ArrowRight: (index + 1) % tabs.length,
                  ArrowLeft: (index + tabs.length - 1) % tabs.length,
                  Home: 0,
                  End: tabs.length - 1,
                } as Record<string, number>)[event.key];
                if (target === undefined) return;
                event.preventDefault();
                onTabChange(tabs[target].id);
                document.getElementById(`deadlines-tab-${tabs[target].id}`)?.focus();
              }}
              className={`min-h-[44px] rounded-sm border px-1 py-1.5 inline-flex flex-wrap items-center justify-center gap-x-1.5 text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                activeTab === tab.id
                  ? "cp-selected shadow-[var(--cp-shadow-sm)]"
                  : "border-transparent text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <span>{tab.label}</span>
              <span className="rounded-full bg-surface px-1.5 py-0.5 tabular-nums text-label-sm">
                {counts[tab.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:max-w-[290px] sm:flex-1">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-muted"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search deadlines"
              aria-label="Search deadlines"
              className={`cp-search w-full min-h-[44px] rounded-sm border border-outline-control bg-surface py-2 pl-9 text-body-md transition-colors hover:border-on-surface-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-focus/20 ${
                query ? "pr-11" : "pr-3 md:pr-9"
              }`}
            />
            {!query && (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-outline px-1.5 text-label-sm text-on-surface-muted md:block"
              >
                /
              </kbd>
            )}
            {query && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange("");
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-sm text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <Button
            variant="secondary"
            className={`shrink-0 sm:hidden ${activeFilterCount ? "cp-selected" : ""}`}
            onClick={() => setFiltersOpen(true)}
            aria-haspopup="dialog"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
          </Button>
        </div>
      </div>

      {/* Mobile Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:hidden">
          {fields.selectedCourse !== "ALL" && (
            <button
              type="button"
              onClick={() => fields.onCourseChange("ALL")}
              aria-label={`Remove course filter: ${fields.selectedCourse}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/30 bg-primary-container px-3 text-label-sm text-primary"
            >
              <span className="truncate max-w-[180px]">{fields.selectedCourse}</span>
              <X className="size-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
          {fields.selectedCategory !== "ALL" && (
            <button
              type="button"
              onClick={() => fields.onCategoryChange("ALL")}
              aria-label={`Remove type filter: ${formatCategoryLabel(fields.selectedCategory)}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/30 bg-primary-container px-3 text-label-sm text-primary"
            >
              <span>{formatCategoryLabel(fields.selectedCategory)}</span>
              <X className="size-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
          {fields.sort !== "due-asc" && (
            <button
              type="button"
              onClick={() => fields.onSortChange("due-asc")}
              aria-label={`Reset sort: ${SORT_LABELS[fields.sort]}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-primary/30 bg-primary-container px-3 text-label-sm text-primary"
            >
              <span>{SORT_LABELS[fields.sort]}</span>
              <X className="size-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <div className="mt-2.5 hidden grid-cols-[1.25fr_1fr_1fr_auto] items-center gap-2 sm:grid">
        <FilterFields {...fields} />
        {(activeFilterCount > 0 || query.trim()) && (
          <Button
            variant="ghost"
            onClick={() => {
              onClearFilters();
              searchRef.current?.focus();
            }}
          >
            Reset
          </Button>
        )}
      </div>

      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        variant="sheet"
        title="Filters and sort"
        headerClassName="cp-acrylic"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={onClearFilters}>
              Reset
            </Button>
            <Button onClick={() => setFiltersOpen(false)}>Done</Button>
          </div>
        }
      >
        <div className="grid gap-4 p-5">
          <FilterFields {...fields} showLabels />
        </div>
      </Modal>
    </div>
  );
}
