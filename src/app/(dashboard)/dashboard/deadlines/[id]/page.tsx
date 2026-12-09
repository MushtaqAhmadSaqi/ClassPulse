"use client";

import React, { use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DeadlineDetail } from "@/components/deadlines/DeadlineDetail";

export default function StandaloneDeadlinePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <div className="w-full max-w-[720px] mx-auto px-[var(--cp-gutter)] py-[var(--cp-section-gap)] flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 -ml-2.5 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>Deadlines</span>
        </Link>
      </div>

      <DeadlineDetail deadlineId={id} />
    </div>
  );
}
