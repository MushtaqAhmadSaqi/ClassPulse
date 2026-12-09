import React from "react";

export function DeadlineFeedLoading() {
  return (
    <div role="status" className="cp-content cp-page cp-stack">
      <span className="sr-only">Loading deadlines</span>
      <div className="flex flex-col gap-2">
        <div className="h-4 w-52 rounded-sm bg-surface-container cp-skeleton-pulse" />
        <div className="h-9 w-40 rounded-sm bg-surface-container cp-skeleton-pulse" />
        <div className="h-4 w-64 rounded-sm bg-surface-container cp-skeleton-pulse" />
      </div>

      <div className="cp-panel grid grid-cols-3 divide-x divide-outline">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-2.5 p-3 sm:px-5 sm:py-4">
            <div className="h-3.5 w-16 rounded-sm bg-surface-container cp-skeleton-pulse" />
            <div className="h-7 w-10 rounded-sm bg-surface-container cp-skeleton-pulse" />
          </div>
        ))}
      </div>

      <div className="cp-panel p-3 flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="h-[52px] w-full sm:w-80 rounded-md bg-surface-container cp-skeleton-pulse" />
          <div className="h-[44px] w-full sm:w-64 rounded-sm bg-surface-container cp-skeleton-pulse" />
        </div>
        <div className="hidden sm:grid grid-cols-[1.25fr_1fr_1fr] gap-2">
          <div className="h-[44px] rounded-sm bg-surface-container cp-skeleton-pulse" />
          <div className="h-[44px] rounded-sm bg-surface-container cp-skeleton-pulse" />
          <div className="h-[44px] rounded-sm bg-surface-container cp-skeleton-pulse" />
        </div>
      </div>

      <div className="cp-panel cp-focus-card border-l-[3px] border-l-primary p-4 sm:p-5 flex items-start justify-between gap-3">
        <div className="hidden sm:block size-10 rounded-md bg-surface-container cp-skeleton-pulse shrink-0" />
        <div className="flex-1 flex flex-col gap-2.5">
          <div className="h-3.5 w-24 rounded-sm bg-surface-container cp-skeleton-pulse" />
          <div className="h-6 w-3/4 rounded-sm bg-surface-container cp-skeleton-pulse" />
          <div className="h-4 w-48 rounded-sm bg-surface-container cp-skeleton-pulse" />
          <div className="flex gap-2">
            <div className="h-5 w-28 rounded-full bg-surface-container cp-skeleton-pulse" />
            <div className="h-5 w-20 rounded-full bg-surface-container cp-skeleton-pulse" />
          </div>
        </div>
        <div className="size-11 rounded-sm bg-surface-container cp-skeleton-pulse shrink-0" />
      </div>

      <div className="flex flex-col gap-2.5">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="cp-panel p-4 flex items-start justify-between gap-3"
          >
            <div className="hidden sm:block size-10 rounded-md bg-surface-container cp-skeleton-pulse shrink-0" />
            <div className="flex-1 flex flex-col gap-2">
              <div className="h-5 w-2/3 rounded-sm bg-surface-container cp-skeleton-pulse" />
              <div className="h-4 w-44 rounded-sm bg-surface-container cp-skeleton-pulse" />
              <div className="flex gap-2">
                <div className="h-5 w-24 rounded-full bg-surface-container cp-skeleton-pulse" />
                <div className="h-5 w-16 rounded-full bg-surface-container cp-skeleton-pulse" />
              </div>
            </div>
            <div className="size-11 rounded-sm bg-surface-container cp-skeleton-pulse shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
