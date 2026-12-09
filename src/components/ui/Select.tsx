"use client";

import React, { useId } from "react";
import { AlertCircle, ChevronDown } from "lucide-react";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  invalid?: boolean;
  selected?: boolean;
  containerClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      label,
      hideLabel = false,
      hint,
      error,
      invalid = false,
      selected = false,
      containerClassName = "",
      className = "",
      id,
      "aria-describedby": ariaDescribedByProp,
      children,
      ...rest
    },
    ref
  ) {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const isInvalid = Boolean(error) || invalid;
    const describedBy =
      ariaDescribedByProp ??
      (error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined);

    return (
      <div className={`flex min-w-0 flex-col gap-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={selectId}
            className={hideLabel ? "sr-only" : "text-label-md text-on-surface"}
          >
            {label}
          </label>
        )}
        <div className="relative min-w-0">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedBy}
            className={`w-full min-h-[44px] appearance-none pl-3 pr-9 py-2 rounded-sm bg-surface text-on-surface border text-body-md transition-colors focus:outline-none focus:ring-2 focus:ring-focus/20 disabled:opacity-55 disabled:pointer-events-none ${
              isInvalid
                ? "border-status-cancelled-text focus:border-status-cancelled-text"
                : selected
                ? "cp-selected"
                : "border-outline-control hover:border-on-surface-muted focus:border-primary"
            } ${className}`}
            {...rest}
          >
            {children}
          </select>
          <ChevronDown
            className="size-4 text-on-surface-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
        {hint && !error && (
          <span id={`${selectId}-hint`} className="text-body-sm text-on-surface-muted">
            {hint}
          </span>
        )}
        {error && (
          <span
            id={`${selectId}-error`}
            role="alert"
            className="inline-flex items-start gap-1.5 text-body-sm text-status-cancelled-text"
          >
            <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </span>
        )}
      </div>
    );
  }
);
