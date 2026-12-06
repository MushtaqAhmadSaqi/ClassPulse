"use client";

import React from "react";
import { Check, CheckCircle2 } from "lucide-react";

export function CompletionToggle({
  isDone,
  title,
  onToggle,
  variant = "icon",
  disabled = false,
}: {
  isDone: boolean;
  title: string;
  onToggle: () => void;
  variant?: "icon" | "button";
  disabled?: boolean;
}) {
  if (variant === "button") {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        aria-pressed={isDone}
        aria-label={isDone ? `Done · Undo for ${title}` : `Mark done: ${title}`}
        className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-sm border text-label-lg transition-colors duration-[var(--cp-duration-state)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 ${
          isDone
            ? "bg-status-done-bg text-status-done-text border-status-done-border"
            : "bg-surface text-on-surface border-outline-control hover:bg-surface-container"
        }`}
      >
        {isDone ? (
          <CheckCircle2 className="w-[18px] h-[18px]" aria-hidden="true" />
        ) : (
          <Check className="w-[18px] h-[18px]" aria-hidden="true" />
        )}
        <span>{isDone ? "Done · Undo" : "Mark done"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      aria-pressed={isDone}
      aria-label={isDone ? `Undo done for ${title}` : `Mark ${title} done`}
      title={isDone ? "Completed (click to undo)" : "Mark done (private to you)"}
      className={`inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm border transition-colors duration-[var(--cp-duration-state)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 ${
        isDone
          ? "border-status-done-border bg-status-done-bg text-status-done-text"
          : "border-outline-control bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
      }`}
    >
      {isDone ? (
        <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
      ) : (
        <Check className="w-5 h-5" aria-hidden="true" />
      )}
    </button>
  );
}
