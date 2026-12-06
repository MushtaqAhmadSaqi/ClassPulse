"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useClassPulse } from "@/context/ClassPulseContext";
import type { AssessmentCategory, DashboardTab, Deadline } from "@/types";
import { getUrgencyBand } from "@/lib/dates";

export type SortMode = "due-asc" | "course-asc" | "newest";

export function useAssignments() {
  const {
    activeClass,
    activeClassDeadlines,
    completedIds,
    toggleDeadlineDone,
    createDeadline,
    updateDeadline,
    cancelDeadline,
    purgeDeadline,
  } = useClassPulse();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const courses = useMemo(() => {
    const set = new Set<string>();
    for (const d of activeClassDeadlines) {
      if (d.lifecycle === "active") set.add(d.course);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeClassDeadlines]);

  const activeOnly = useMemo(
    () => activeClassDeadlines.filter((d) => d.lifecycle === "active"),
    [activeClassDeadlines]
  );

  const cancelledOnly = useMemo(
    () => activeClassDeadlines.filter((d) => d.lifecycle === "cancelled"),
    [activeClassDeadlines]
  );

  const completedIdSet = useMemo(() => new Set(completedIds), [completedIds]);
  const counts = useMemo(() => {
    let upcoming = 0;
    let past = 0;
    let completed = 0;
    let dueWithin24h = 0;

    for (const d of activeOnly) {
      const isDone = completedIdSet.has(d.id);
      const band = getUrgencyBand(d.dueAt, nowMs);
      if (isDone) {
        completed += 1;
      } else if (band === "past") {
        past += 1;
      } else {
        upcoming += 1;
        if (band === "critical" || band === "soon") {
          dueWithin24h += 1;
        }
      }
    }
    return {
      upcoming,
      past,
      completed,
      dueWithin24h,
      totalActive: activeOnly.length,
    };
  }, [activeOnly, completedIdSet, nowMs]);

  const filterDeadlines = useCallback((opts: {
    tab: DashboardTab;
    course: string;
    category: "ALL" | AssessmentCategory;
    query: string;
    sort: SortMode;
  }): Deadline[] => {
    const q = opts.query.trim().toLowerCase();
    const list = activeOnly.filter((d) => {
      const isDone = completedIdSet.has(d.id);
      const isPast = getUrgencyBand(d.dueAt, nowMs) === "past";

      if (opts.tab === "completed" && !isDone) return false;
      if (opts.tab === "upcoming" && (isDone || isPast)) return false;
      if (opts.tab === "past" && (isDone || !isPast)) return false;

      if (opts.course !== "ALL" && d.course !== opts.course) return false;
      if (opts.category !== "ALL" && d.category !== opts.category) return false;

      if (q) {
        const hay = `${d.title} ${d.course} ${d.instructions}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (opts.sort === "course-asc") {
        return (
          a.course.localeCompare(b.course) ||
          new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
        );
      }
      if (opts.sort === "newest") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (opts.tab === "past") {
        return new Date(b.dueAt).getTime() - new Date(a.dueAt).getTime();
      }
      return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    });
  }, [activeOnly, completedIdSet, nowMs]);

  return {
    activeClass,
    nowMs,
    courses,
    activeOnly,
    cancelledOnly,
    completedIds,
    counts,
    filterDeadlines,
    toggleDeadlineDone,
    createDeadline,
    updateDeadline,
    cancelDeadline,
    purgeDeadline,
  };
}
