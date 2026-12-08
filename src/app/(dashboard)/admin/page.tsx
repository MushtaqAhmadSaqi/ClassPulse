"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, ShieldAlert } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/Badge";
import { StatusMessage } from "@/components/ui/StatusMessage";
import { InvitePanel } from "@/components/classes/InvitePanel";
import { PendingApprovalsPanel } from "@/components/classes/PendingApprovalsPanel";
import { RosterTable } from "@/components/classes/RosterTable";
import { ClassActions } from "@/components/classes/ClassActions";
import { ClassForm } from "@/components/classes/ClassForm";

export default function AdminPage() {
  const { activeClass } = useClassPulse();
  const { canManageAdmin, isArchived } = useUserRole();
  const [createOpen, setCreateOpen] = useState(false);
  const showDemoControls = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  if (!canManageAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <StatusMessage
          icon={<ShieldAlert className="w-6 h-6" aria-hidden="true" />}
          tone="warning"
          title="Class Admin access required"
          description={
            showDemoControls
              ? "Switch to the Admin preview role in the sidebar or mobile header to manage invite rotation, member roles, archiving, and cancelled record purging."
              : "Only Class Admins can manage invite rotation, member roles, archiving, and cancelled record purging."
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
    <div className="w-full max-w-3xl mx-auto px-4 lg:px-8 pt-4 lg:pt-2 pb-10 flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="cp-page-title">
              Class administration
            </h1>
            <StatusPill variant={isArchived ? "archived" : "active"}>
              {isArchived ? "Archived" : "Active"}
            </StatusPill>
          </div>
          <p className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
            {activeClass.name} · {activeClass.department} ·{" "}
            {activeClass.semester}
          </p>
        </div>

        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Create class</span>
        </Button>
      </header>

      <InvitePanel showRotate />
      <PendingApprovalsPanel />
      <RosterTable isAdminView />
      <ClassActions />

      <ClassForm open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
