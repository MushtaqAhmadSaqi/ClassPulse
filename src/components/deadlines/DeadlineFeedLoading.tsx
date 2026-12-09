import React from "react";

export function DeadlineFeedLoading() {
  return (
    <div role="status" className="cp-content cp-page cp-stack">
      <span className="sr-only">Loading deadlines</span>
      <div className="flex flex-col gap-1.5">
        <div className="h-4 w-56 rounded-sm bg-surface-container cp-skeleton-pulse" />
        <div className="h-9 w-36 rounded-sm bg-surface-container cp-skeleton-pulse" />
      </div>

      <div className="cp-panel grid grid-cols-3 divide-x divide-outline">
        {[1, 2, 3].map((i) => <div key={i} className="h-20 cp-skeleton-pulse" />)}
      </div>

      <div className="cp-panel cp-focus-card h-36 cp-skeleton-pulse" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="h-[52px] w-full sm:w-80 rounded-md bg-surface-container" />
        <div className="h-[44px] w-full sm:w-64 rounded-sm bg-surface-container" />
      </div>

      <div className="flex flex-col gap-2.5">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-28 w-full rounded-md bg-surface border border-outline"
          />
        ))}
      </div>
    </div>
  );
}
