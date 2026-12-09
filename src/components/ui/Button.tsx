"use client";

import React from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "md" | "sm" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-pressed border border-transparent shadow-[var(--cp-shadow-sm)]",
  secondary:
    "bg-surface text-on-surface border border-outline-control hover:bg-surface-container shadow-[var(--cp-shadow-sm)]",
  danger:
    "bg-status-cancelled-bg text-status-cancelled-text border border-status-cancelled-border hover:bg-status-cancelled-hover",
  ghost:
    "bg-transparent text-on-surface-muted border border-transparent hover:bg-surface-container hover:text-on-surface",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: "min-h-[44px] px-4 py-2 text-label-lg",
  sm: "min-h-[44px] px-3 py-1.5 text-label-md",
  icon: "w-[44px] h-[44px] p-0",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      className = "",
      type = "button",
      children,
      ...rest
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={`cp-button-press inline-flex items-center justify-center gap-2 rounded-sm font-semibold transition-colors duration-[var(--cp-duration-state)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-55 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"
          />
        )}
        {children}
      </button>
    );
  }
);
