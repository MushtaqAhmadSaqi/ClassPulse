"use client";

import React, { useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { AssessmentCategory, DashboardTab } from "@/types";
import type { SortMode } from "@/hooks/useAssignments";
import { ASSESSMENT_CATEGORIES } from "@/lib/validation/assignments";
import { formatCategoryLabel } from "@/lib/dates";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

export function FilterTabs({
  activeTab,
  onTabChange,
  counts,
  courses,
  selectedCourse,
  onCourseChange,
  selectedCategory,
  onCategoryChange,
  query,
  onQueryChange,
  sort,
  onSortChange,
  onClearFilters,
}: {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  counts: { upcoming: number; past: number; completed: number };
  courses: string[];
  selectedCourse: string;
  onCourseChange: (course: string) => void;
  selectedCategory: "ALL" | AssessmentCategory;
  onCategoryChange: (cat: "ALL" | AssessmentCategory) => void;
  query: string;
  onQueryChange: (val: string) => void;
  sort: SortMode;
  onSortChange: (sort: SortMode) => void;
  onClearFilters: () => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Press "/" to quickly focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const hasActiveFilter =
    selectedCourse !== "ALL" || selectedCategory !== "ALL" || query.trim() !== "";
  const activeSheetFilterCount =
    (selectedCourse !== "ALL" ? 1 : 0) + (sort !== "due-asc" ? 1 : 0);

  const tabs: { id: DashboardTab; label: string; count: number }[] = [
    { id: "upcoming", label: "Upcoming", count: counts.upcoming },
    { id: "past", label: "Past", count: counts.past },
    { id: "completed", label: "Completed", count: counts.completed },
  ];

  return (
    <div className="flex flex-col gap-2.5">
      {/* Segmented Status Tabs + Desktop Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Deadline status"
          className="grid grid-cols-3 gap-1 p-1 rounded-md bg-surface-container border border-outline w-full sm:w-auto"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => onTabChange(tab.id)}
                className={`min-h-[44px] px-2.5 sm:px-3.5 py-1.5 rounded-sm text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-[var(--cp-duration-state)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selected
                    ? "bg-surface text-primary border border-outline font-semibold"
                    : "text-on-surface-muted hover:text-on-surface border border-transparent"
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-label-sm tabular-nums ${
                    selected
                      ? "bg-primary-container text-primary"
                      : "bg-surface text-on-surface-muted"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search input + Mobile Filters Sheet Trigger */}
        <div className="flex items-center gap-2 sm:flex-1 sm:max-w-[260px]">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-on-surface-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search deadlines..."
              aria-label="Search deadlines"
              className="w-full min-h-[44px] pl-9 pr-11 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange("")}
                aria-label="Clear search"
                className="absolute right-0 top-1/2 -translate-y-1/2 w-[44px] h-[44px] inline-flex items-center justify-center rounded-sm text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            aria-label={
              activeSheetFilterCount > 0
                ? `Filters (${activeSheetFilterCount} active)`
                : "Filters and sort"
            }
            className={`sm:hidden shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-sm border text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              activeSheetFilterCount > 0
                ? "bg-primary-container text-primary border-primary/35 font-semibold"
                : "bg-surface text-on-surface border-outline-control hover:bg-surface-container"
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Filters</span>
            {activeSheetFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary text-on-primary text-label-sm tabular-nums">
                {activeSheetFilterCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Desktop / Tablet Course & Sort Selects (no duplicate type select) */}
      <div className="hidden sm:grid sm:grid-cols-2 gap-2">
        <select
          aria-label="Course filter"
          value={selectedCourse}
          onChange={(e) => onCourseChange(e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="ALL">All courses</option>
          {courses.map((course) => (
            <option key={course} value={course}>
              {course}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort deadlines"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as SortMode)}
          className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="due-asc">Sort: Due soonest</option>
          <option value="course-asc">Sort: By course</option>
          <option value="newest">Sort: Recently posted</option>
        </select>
      </div>

      {/* Scrollable Category Pills + Clear Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => onCategoryChange("ALL")}
          aria-pressed={selectedCategory === "ALL"}
          className={`shrink-0 inline-flex items-center min-h-[44px] px-3.5 rounded-full text-label-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            selectedCategory === "ALL"
              ? "bg-primary text-on-primary border-primary"
              : "bg-surface text-on-surface-muted border-outline-control hover:text-on-surface"
          }`}
        >
          All
        </button>
        {ASSESSMENT_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => onCategoryChange(active ? "ALL" : cat)}
              className={`shrink-0 inline-flex items-center min-h-[44px] px-3.5 rounded-full text-label-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface text-on-surface-muted border-outline-control hover:text-on-surface"
              }`}
            >
              {formatCategoryLabel(cat)}
            </button>
          );
        })}
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onClearFilters}
            className="shrink-0 ml-auto inline-flex items-center min-h-[44px] px-3.5 rounded-full text-label-md text-primary hover:bg-primary-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Mobile Acrylic Filter & Sort Sheet */}
      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        variant="sheet"
        title="Filter & sort"
        subtitle="Refine by course or feed order"
        headerClassName="cp-acrylic"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              onClick={() => {
                onClearFilters();
                onSortChange("due-asc");
              }}
            >
              Reset
            </Button>
            <Button onClick={() => setFiltersOpen(false)}>Apply</Button>
          </div>
        }
      >
        <div className="p-5 flex flex-col gap-4 bg-surface">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="mobile-course-filter" className="text-label-md text-on-surface">
              Course
            </label>
            <select
              id="mobile-course-filter"
              value={selectedCourse}
              onChange={(e) => onCourseChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            >
              <option value="ALL">All courses</option>
              {courses.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="mobile-sort-filter" className="text-label-md text-on-surface">
              Sort order
            </label>
            <select
              id="mobile-sort-filter"
              value={sort}
              onChange={(e) => onSortChange(e.target.value as SortMode)}
              className="w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-md focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            >
              <option value="due-asc">Due soonest</option>
              <option value="course-asc">By course</option>
              <option value="newest">Recently posted</option>
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
