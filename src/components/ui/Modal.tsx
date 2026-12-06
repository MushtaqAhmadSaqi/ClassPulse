"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /** "responsive" renders as bottom sheet on < md and centered dialog on >= md */
  variant?: "responsive" | "modal" | "sheet";
  maxWidthClass?: string;
  hideHeader?: boolean;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  variant = "responsive",
  maxWidthClass = "max-w-lg",
  hideHeader = false,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isSheetOnly = variant === "sheet";
  const isModalOnly = variant === "modal";

  const containerAlignment = isSheetOnly
    ? "items-end justify-center p-0"
    : isModalOnly
    ? "items-center justify-center p-4"
    : "items-end md:items-center justify-center p-0 md:p-4";

  const surfaceShape = isSheetOnly
    ? "w-full max-w-[440px] rounded-t-xl rounded-b-none cp-animate-sheet"
    : isModalOnly
    ? `w-full ${maxWidthClass} rounded-xl cp-animate-modal`
    : `w-full ${maxWidthClass} rounded-t-xl md:rounded-xl cp-animate-sheet md:cp-animate-modal`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ?? "Dialog"}
      className={`fixed inset-0 z-50 flex ${containerAlignment}`}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-on-surface/40 backdrop-blur-[1px] cp-animate-fade"
      />

      <div
        className={`relative z-10 bg-surface border border-outline shadow-[var(--cp-shadow-overlay)] max-h-[90vh] flex flex-col overflow-hidden ${surfaceShape}`}
      >
        {/* Drag handle on mobile sheets */}
        {!isModalOnly && (
          <div className="flex md:hidden justify-center pt-2.5 pb-1 shrink-0">
            <span className="w-10 h-1 rounded-full bg-outline-strong" aria-hidden="true" />
          </div>
        )}

        {!hideHeader && (
          <div className="px-5 py-3.5 border-b border-outline flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="text-title-lg text-on-surface truncate">{title}</h2>
              )}
              {subtitle && (
                <p className="text-body-sm text-on-surface-muted truncate">
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-[44px] h-[44px] -mr-2 inline-flex items-center justify-center rounded-md text-on-surface-muted hover:text-on-surface hover:bg-surface-container shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="overflow-y-auto overscroll-contain flex-1">{children}</div>
      </div>
    </div>
  );
}
