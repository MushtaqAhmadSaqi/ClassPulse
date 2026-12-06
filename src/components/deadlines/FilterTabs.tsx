"use client";

import React, { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import type { AssessmentCategory, DashboardTab } from "@/types";
import type { SortMode } from "@/hooks/useAssignments";
import { ASSESSMENT_CATEGORIES } from "@/lib/validation/assignments";
import { formatCategoryLabel } from "@/lib/dates";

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

  const tabs: { id: DashboardTab; label: string; count: number }[] = [
    { id: "upcoming", label: "Upcoming", count: counts.upcoming },
    { id: "past", label: "Past", count: counts.past },
    { id: "completed", label: "Completed", count: counts.completed },
  ];

  return (
    <div className="flex flex-col gap-3">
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
                className={`min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-sm text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-[var(--cp-duration-state)] ${
                  selected
                    ? "bg-surface text-primary border border-outline font-semibold"
                    : "text-on-surface-muted hover:text-on-surface border border-transparent"
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-label-sm tabular-nums ${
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

        {/* Search input */}
        <div className="relative flex-1 sm:max-w-[240px]">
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
            className="w-full min-h-[44px] pl-9 pr-8 py-2 rounded-md bg-surface text-on-surface border border-outline text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-sm text-on-surface-muted hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Course, Category & Sort Selects */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <select
          aria-label="Course filter"
          value={selectedCourse}
          onChange={(e) => onCourseChange(e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 rounded-md bg-surface text-on-surface border border-outline text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="ALL">All courses</option>
          {courses.map((course) => (
            <option key={course} value={course}>
              {course}
            </option>
          ))}
        </select>

        <select
          aria-label="Type filter"
          value={selectedCategory}
          onChange={(e) =>
            onCategoryChange(e.target.value as "ALL" | AssessmentCategory)
          }
          className="w-full min-h-[44px] px-3 py-2 rounded-md bg-surface text-on-surface border border-outline text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="ALL">All types</option>
          {ASSESSMENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {formatCategoryLabel(cat)}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort deadlines"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as SortMode)}
          className="col-span-2 sm:col-span-1 w-full min-h-[44px] px-3 py-2 rounded-md bg-surface text-on-surface border border-outline text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
        >
          <option value="due-asc">Sort: Due soonest</option>
          <option value="course-asc">Sort: By course</option>
          <option value="newest">Sort: Recently posted</option>
        </select>
      </div>

      {/* Quick Category Pills + Clear Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => onCategoryChange("ALL")}
          className={`shrink-0 px-3 py-1 rounded-full text-label-md border transition-colors ${
            selectedCategory === "ALL"
              ? "bg-primary text-on-primary border-primary"
              : "bg-surface text-on-surface-muted border-outline hover:text-on-surface"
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
              onClick={() => onCategoryChange(active ? "ALL" : cat)}
              className={`shrink-0 px-3 py-1 rounded-full text-label-md border transition-colors ${
                active
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface text-on-surface-muted border-outline hover:text-on-surface"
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
            className="shrink-0 ml-auto px-2.5 py-1 rounded-full text-label-md text-primary hover:bg-primary-container transition-colors"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
