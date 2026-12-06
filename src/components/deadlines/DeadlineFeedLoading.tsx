import React from "react";

export function DeadlineFeedLoading() {
  return (
    <div role="status" className="mx-auto flex w-full max-w-[60rem] flex-col gap-4 px-4 pt-5 pb-8 sm:gap-5 md:px-6 lg:px-8">
      <span className="sr-only">Loading deadlines</span>
      <div className="flex flex-col gap-1.5">
        <div className="h-4 w-56 rounded-sm bg-surface-container animate-pulse motion-reduce:animate-none" />
        <div className="h-9 w-36 rounded-sm bg-surface-container animate-pulse motion-reduce:animate-none" />
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
        <div className="h-36 rounded-lg bg-surface border border-outline animate-pulse motion-reduce:animate-none" />
        <div className="hidden h-36 rounded-lg bg-primary-container animate-pulse motion-reduce:animate-none xl:block" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="h-[52px] w-full sm:w-80 rounded-md bg-surface-container animate-pulse motion-reduce:animate-none" />
        <div className="h-[44px] w-full sm:w-64 rounded-sm bg-surface-container animate-pulse motion-reduce:animate-none" />
      </div>

      <div className="flex flex-col gap-2.5">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-28 w-full rounded-md bg-surface border border-outline animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}
