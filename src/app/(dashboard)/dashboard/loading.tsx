import React from "react";

export default function DashboardLoading() {
  return (
    <div className="w-full max-w-3xl mx-auto px-4 lg:px-8 pt-6 flex flex-col gap-4">
      <div className="h-8 w-44 rounded-md bg-surface-container animate-pulse" />
      <div className="h-14 w-full rounded-lg bg-surface border border-outline animate-pulse" />
      <div className="h-11 w-full rounded-md bg-surface-container animate-pulse" />
      <div className="flex flex-col gap-2.5">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 w-full rounded-lg bg-surface border border-outline animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
