"use client";

import React from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import type { ToastMessage } from "@/types";

const VARIANT_STYLES: Record<
  NonNullable<ToastMessage["variant"]>,
  { accent: string; iconClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  default: {
    accent: "border-l-primary",
    iconClass: "text-primary",
    Icon: Info,
  },
  success: {
    accent: "border-l-status-done-text",
    iconClass: "text-status-done-text",
    Icon: CheckCircle2,
  },
  warning: {
    accent: "border-l-warning-border",
    iconClass: "text-warning-banner-text",
    Icon: AlertTriangle,
  },
  error: {
    accent: "border-l-status-cancelled-text",
    iconClass: "text-status-cancelled-text",
    Icon: AlertCircle,
  },
};

export function ToastRegion({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-[calc(80px+env(safe-area-inset-bottom,0px))] lg:bottom-6 right-4 lg:right-6 z-[90] flex flex-col gap-2.5 max-w-[360px] w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const variant = toast.variant ?? "default";
        const { accent, iconClass, Icon } = VARIANT_STYLES[variant];
        return (
          <div
            key={toast.id}
            role={variant === "error" ? "alert" : "status"}
            className={`pointer-events-auto cp-animate-sheet bg-surface text-on-surface rounded-md px-3.5 py-3 shadow-[var(--cp-shadow-overlay)] border border-outline border-l-4 ${accent} flex items-start justify-between gap-2.5`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5 pt-0.5">
              <Icon className={`size-4 shrink-0 mt-0.5 ${iconClass}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-label-lg text-on-surface [overflow-wrap:anywhere]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
                    {toast.description}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    onDismiss(toast.id);
                  }}
                  className="min-h-[44px] px-2.5 py-1.5 rounded-sm bg-primary-container hover:bg-surface-container text-primary text-label-md font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex size-11 items-center justify-center rounded-sm text-on-surface-muted hover:bg-surface-container hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
