import React from "react";
import type { AssessmentCategory, PushStatus, UserRole } from "@/types";
import { formatCategoryLabel } from "@/lib/dates";

export function CategoryBadge({ category }: { category: AssessmentCategory }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-surface-container text-on-surface-muted border border-outline text-label-md">
      {formatCategoryLabel(category)}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const styles: Record<UserRole, string> = {
    admin: "bg-primary-container text-primary border-primary/25",
    cr: "bg-urgency-upcoming-bg text-urgency-upcoming-text border-urgency-upcoming-border",
    gr: "bg-urgency-upcoming-bg text-urgency-upcoming-text border-urgency-upcoming-border",
    student: "bg-surface-container text-on-surface-muted border-outline",
  };
  const label = role === "student" ? "Student" : role === "admin" ? "Admin" : role.toUpperCase();

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-label-md shrink-0 ${styles[role]}`}
    >
      {label}
    </span>
  );
}

export function PushStatusBadge({ status }: { status: PushStatus }) {
  const map: Record<PushStatus, { label: string; className: string }> = {
    enabled: {
      label: "Enabled",
      className: "bg-status-done-bg text-status-done-text border-status-done-border",
    },
    "not-enabled": {
      label: "Not enabled",
      className: "bg-urgency-soon-bg text-urgency-soon-text border-urgency-soon-border",
    },
    blocked: {
      label: "Blocked",
      className:
        "bg-status-cancelled-bg text-status-cancelled-text border-status-cancelled-border",
    },
    unsupported: {
      label: "Unsupported",
      className: "bg-urgency-later-bg text-urgency-later-text border-urgency-later-border",
    },
  };

  const entry = map[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-label-md shrink-0 ${entry.className}`}
    >
      {entry.label}
    </span>
  );
}

export function StatusPill({
  variant,
  children,
}: {
  variant: "done" | "cancelled" | "archived" | "active";
  children: React.ReactNode;
}) {
  const styles = {
    done: "bg-status-done-bg text-status-done-text border-status-done-border",
    cancelled:
      "bg-status-cancelled-bg text-status-cancelled-text border-status-cancelled-border",
    archived: "bg-urgency-later-bg text-urgency-later-text border-urgency-later-border",
    active: "bg-primary-container text-primary border-primary/25",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-label-md ${styles[variant]}`}
    >
      {children}
    </span>
  );
}
