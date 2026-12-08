"use client";

import React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusMessage } from "@/components/ui/StatusMessage";

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-[480px] mx-auto px-4 py-12">
      <StatusMessage
        icon={<AlertCircle className="w-6 h-6" aria-hidden="true" />}
        tone="danger"
        title="Could not load this view"
        description="Something interrupted loading your class deadlines. Try again."
        action={<Button onClick={reset}>Retry</Button>}
      />
    </div>
  );
}
