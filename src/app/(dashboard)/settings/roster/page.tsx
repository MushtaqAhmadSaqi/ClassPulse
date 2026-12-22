"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldAlert, ShieldCheck } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { useUserRole } from "@/hooks/useUserRole";
import { InvitePanel } from "@/components/classes/InvitePanel";
import { RosterTable } from "@/components/classes/RosterTable";
import { StatusMessage } from "@/components/ui/StatusMessage";

export default function RosterPage() {
  const { activeClass } = useClassPulse();
  const { canViewRoster, canManageAdmin } = useUserRole();

  const showDemoControls = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  if (!canViewRoster) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <StatusMessage
          icon={<ShieldAlert className="w-6 h-6" aria-hidden="true" />}
          tone="warning"
          title="Class managers only"
          description={
            showDemoControls
              ? "Switch to Teacher, CR, GR, or Admin in the preview role switcher to view the cohort roster and invite code."
              : "Only Teachers, CRs, GRs, and Class Admins can view the cohort roster and invite code."
          }
          action={
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Return to deadlines
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="cp-content cp-page cp-stack">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 rounded-sm text-label-md text-on-surface-muted hover:text-on-surface self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Settings</span>
          </Link>
          <h1 className="cp-page-title">Class roster</h1>
          <p className="text-body-sm text-on-surface-muted">
            {activeClass.name} · {activeClass.department} ·{" "}
            {activeClass.semester}
          </p>
        </div>

        {canManageAdmin && (
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Manage in Admin</span>
          </Link>
        )}
      </header>

      <InvitePanel showRotate={false} />
      <RosterTable isAdminView={false} />
    </div>
  );
}
