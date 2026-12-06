"use client";

import React, { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface BaseFieldProps {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export interface InputProps
  extends BaseFieldProps,
    React.InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      label,
      hint,
      error,
      mono = false,
      type = "text",
      containerClassName = "",
      className = "",
      id,
      ...rest
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === "password";
    const resolvedType = isPassword && showPassword ? "text" : type;

    return (
      <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
        <label htmlFor={inputId} className="text-label-md text-on-surface">
          {label}
        </label>
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
            }
            className={`w-full min-h-[44px] px-3 py-2 rounded-md bg-surface text-on-surface border transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 ${
              error
                ? "border-status-cancelled-text focus:border-status-cancelled-text"
                : "border-outline focus:border-primary"
            } ${mono ? "font-mono text-mono-code tracking-wider uppercase" : "text-body-md"} ${
              isPassword ? "pr-11" : ""
            } ${className}`}
            {...rest}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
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
            className="text-body-sm text-status-cancelled-text"
          >
            {error}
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
      charCount,
      maxChars,
      containerClassName = "",
      className = "",
      id,
      ...rest
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
      <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="text-label-md text-on-surface">
            {label}
          </label>
          {typeof charCount === "number" && typeof maxChars === "number" && (
            <span
              className={`text-label-md tabular-nums ${
                charCount > maxChars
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
          aria-invalid={Boolean(error)}
          className={`w-full px-3 py-2.5 rounded-md bg-surface text-on-surface border text-body-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 ${
            error
              ? "border-status-cancelled-text focus:border-status-cancelled-text"
              : "border-outline focus:border-primary"
          } ${className}`}
          {...rest}
        />
        {hint && !error && (
          <span className="text-body-sm text-on-surface-muted">{hint}</span>
        )}
        {error && (
          <span role="alert" className="text-body-sm text-status-cancelled-text">
            {error}
          </span>
        )}
      </div>
    );
  }
);
