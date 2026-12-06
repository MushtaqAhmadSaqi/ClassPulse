import React from "react";

export default function DashboardLoading() {
  return (
    <div className="w-full max-w-3xl mx-auto px-4 md:px-6 lg:px-8 pt-3 lg:pt-2 pb-8 flex flex-col gap-3.5">
      <div className="flex flex-col gap-1.5">
        <div className="h-7 w-36 rounded-sm bg-surface-container animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-56 rounded-sm bg-surface-container animate-pulse motion-reduce:animate-none" />
      </div>

      {/* Tabs + Search / Filter Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="h-[52px] w-full sm:w-80 rounded-md bg-surface-container animate-pulse motion-reduce:animate-none" />
        <div className="h-[44px] w-full sm:w-64 rounded-sm bg-surface-container animate-pulse motion-reduce:animate-none" />
      </div>

      {/* Category Pills Row */}
      <div className="flex items-center gap-1.5 overflow-hidden">
        {[64, 92, 68, 60, 76].map((w, idx) => (
          <div
            key={idx}
            style={{ width: w }}
            className="h-[44px] shrink-0 rounded-full bg-surface-container animate-pulse motion-reduce:animate-none"
          />
        ))}
      </div>

      {/* Next Deadline Spotlight + List Cards */}
      <div className="h-32 w-full rounded-md bg-surface border border-outline animate-pulse motion-reduce:animate-none" />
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
