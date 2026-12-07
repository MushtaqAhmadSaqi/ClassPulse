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
    <div className="cp-page-enter w-full max-w-2xl mx-auto px-4 lg:px-8 pt-4 lg:pt-2 pb-10 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-md text-on-surface hover:bg-surface-container text-label-lg"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>Deadlines</span>
        </Link>
      </div>

      <DeadlineDetail deadlineId={id} />
    </div>
  );
}
