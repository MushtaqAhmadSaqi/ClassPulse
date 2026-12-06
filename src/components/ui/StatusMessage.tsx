import React from "react";

export function StatusMessage({
  icon,
  title,
  description,
  action,
  tone = "neutral",
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  tone?: "neutral" | "success" | "danger" | "warning";
}) {
  const iconTone = {
    neutral: "bg-surface-container border-outline text-on-surface-muted",
    success: "bg-status-done-bg border-status-done-border text-status-done-text",
    danger: "bg-status-cancelled-bg border-status-cancelled-border text-status-cancelled-text",
    warning: "bg-urgency-soon-bg border-urgency-soon-border text-urgency-soon-text",
  }[tone];

  return (
    <div className="bg-surface border border-outline rounded-md p-6 text-center flex flex-col items-center gap-3">
      <div
        className={`cp-status-icon w-12 h-12 rounded-lg border flex items-center justify-center ${iconTone}`}
      >
        {icon}
      </div>
      <div className="flex flex-col gap-1 max-w-sm">
        <h2 className="text-title-md text-on-surface">{title}</h2>
        <p className="text-body-sm text-on-surface-muted">{description}</p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
