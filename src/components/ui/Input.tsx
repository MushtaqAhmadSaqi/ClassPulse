"use client";

import React, { useId, useState } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

interface BaseFieldProps {
  label: string;
  hint?: string;
  error?: string;
  invalid?: boolean;
  containerClassName?: string;
}

export interface InputProps
  extends BaseFieldProps,
  React.InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean;
  labelAction?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      label,
      labelAction,
      hint,
      error,
      invalid = false,
      mono = false,
      type = "text",
      containerClassName = "",
      className = "",
      id,
      "aria-describedby": ariaDescribedByProp,
      ...rest
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === "password";
    const resolvedType = isPassword && showPassword ? "text" : type;
    const isInvalid = Boolean(error) || invalid;
    const describedBy =
      ariaDescribedByProp ??
      (error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined);

    return (
      <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
        {labelAction ? (
          <div className="flex items-center justify-between gap-2">
            {label && (
              <label htmlFor={inputId} className="text-label-md text-on-surface">
                {label}
              </label>
            )}
            {labelAction}
          </div>
        ) : (
          label && (
            <label htmlFor={inputId} className="text-label-md text-on-surface">
              {label}
            </label>
          )
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            aria-invalid={isInvalid}
            aria-describedby={describedBy}
            className={`w-full min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border transition-colors focus:outline-none focus:ring-2 focus:ring-focus/20 ${isInvalid
              ? "border-status-cancelled-text focus:border-status-cancelled-text"
              : "border-outline-control hover:border-on-surface-muted focus:border-primary"
              } ${mono ? "font-mono text-mono-code tracking-wider uppercase" : "text-body-md"} ${isPassword ? "pr-11" : ""
              } ${className}`}
            {...rest}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-0 top-1/2 -translate-y-1/2 w-[44px] h-[44px] inline-flex items-center justify-center rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
        </div>
        {hint && !error && (
          <span id={`${inputId}-hint`} className="text-body-sm text-on-surface-muted">
            {hint}
          </span>
        )}
        {error && (
          <span
            id={`${inputId}-error`}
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

export interface TextareaProps
  extends BaseFieldProps,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  charCount?: number;
  maxChars?: number;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      label,
      hint,
      error,
      invalid = false,
      charCount,
      maxChars,
      containerClassName = "",
      className = "",
      id,
      "aria-describedby": ariaDescribedByProp,
      ...rest
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const isInvalid = Boolean(error) || invalid;
    const describedBy =
      ariaDescribedByProp ??
      (error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined);

    return (
      <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="text-label-md text-on-surface">
            {label}
          </label>
          {typeof charCount === "number" && typeof maxChars === "number" && (
            <span
              className={`text-label-md tabular-nums ${charCount > maxChars
                ? "text-status-cancelled-text font-semibold"
                : "text-on-surface-muted"
                }`}
            >
              {charCount}/{maxChars}
            </span>
          )}
        </div>
        <textarea
          ref={ref}
          id={inputId}
          aria-invalid={isInvalid}
          aria-describedby={describedBy}
          className={`w-full px-3 py-2.5 rounded-sm bg-surface text-on-surface border text-body-md transition-colors focus:outline-none focus:ring-2 focus:ring-focus/20 ${isInvalid
            ? "border-status-cancelled-text focus:border-status-cancelled-text"
            : "border-outline-control hover:border-on-surface-muted focus:border-primary"
            } ${className}`}
          {...rest}
        />
        {hint && !error && (
          <span id={`${inputId}-hint`} className="text-body-sm text-on-surface-muted">
            {hint}
          </span>
        )}
        {error && (
          <span
            id={`${inputId}-error`}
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
