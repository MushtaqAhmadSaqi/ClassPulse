import React from "react";
import {
  ClipboardCheck,
  FileText,
  FlaskConical,
  FolderKanban,
  GraduationCap,
} from "lucide-react";
import type { AssessmentCategory, PushStatus, UserRole } from "@/types";
import { formatCategoryLabel } from "@/lib/dates";
import { formatRoleLabel } from "@/lib/permissions";

const CATEGORY_ICONS: Record<
  AssessmentCategory,
  React.ComponentType<{ className?: string }>
> = {
  assignment: FileText,
  quiz: ClipboardCheck,
  lab: FlaskConical,
  project: FolderKanban,
  exam: GraduationCap,
};

export function CategoryIcon({
  category,
  className = "size-4",
}: {
  category: AssessmentCategory;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category] ?? FileText;
  return <Icon className={className} aria-hidden="true" />;
}

export function CategoryBadge({ category }: { category: AssessmentCategory }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-surface-container text-on-surface-muted border border-outline text-label-sm">
      <CategoryIcon category={category} className="size-3 shrink-0" />
      <span>{formatCategoryLabel(category)}</span>
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const styles: Record<UserRole, string> = {
    admin: "bg-primary-container text-on-primary-container border-primary/30",
    teacher: "bg-accent-container text-accent border-accent/30",
    cr: "bg-urgency-upcoming-bg text-urgency-upcoming-text border-urgency-upcoming-border",
    gr: "bg-urgency-upcoming-bg text-urgency-upcoming-text border-urgency-upcoming-border",
    student: "bg-surface-container text-on-surface-muted border-outline",
  };
  const label = formatRoleLabel(role);

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-label-md shrink-0 ${styles[role]}`}
    >
      {label}
    </span>
  );
}

export function PushStatusBadge({ status }: { status: PushStatus }) {
  const map: Record<PushStatus, { label: string; dot: string; className: string }> = {
    enabled: {
      label: "Enabled",
      dot: "bg-status-done-text",
      className: "bg-status-done-bg text-status-done-text border-status-done-border",
    },
    "not-enabled": {
      label: "Not enabled",
      dot: "bg-urgency-soon-text",
      className: "bg-urgency-soon-bg text-urgency-soon-text border-urgency-soon-border",
    },
    blocked: {
      label: "Blocked",
      dot: "bg-status-cancelled-text",
      className:
        "bg-status-cancelled-bg text-status-cancelled-text border-status-cancelled-border",
    },
    unsupported: {
      label: "Unsupported",
      dot: "bg-urgency-later-text",
      className: "bg-urgency-later-bg text-urgency-later-text border-urgency-later-border",
    },
  };

  const entry = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-label-md shrink-0 ${entry.className}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${entry.dot}`} />
      <span>{entry.label}</span>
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
    done: {
      pill: "bg-status-done-bg text-status-done-text border-status-done-border",
      dot: "bg-status-done-text",
    },
    cancelled: {
      pill: "bg-status-cancelled-bg text-status-cancelled-text border-status-cancelled-border",
      dot: "bg-status-cancelled-text",
    },
    archived: {
      pill: "bg-urgency-later-bg text-urgency-later-text border-urgency-later-border",
      dot: "bg-urgency-later-text",
    },
    active: {
      pill: "bg-primary-container text-primary border-primary/25",
      dot: "bg-primary",
    },
  }[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-label-md ${styles.pill}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${styles.dot}`} />
      <span>{children}</span>
    </span>
  );
}
