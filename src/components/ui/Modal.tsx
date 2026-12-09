"use client";

import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

const openModalStack: string[] = [];
let savedBodyOverflow = "";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled") &&
      !el.closest("[inert], [aria-hidden='true']") &&
      el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility === "visible"
  );
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  labelledBy?: string;
  subtitle?: string;
  /** "responsive" renders as bottom sheet on < md and centered dialog on >= md */
  variant?: "responsive" | "modal" | "sheet";
  maxWidthClass?: string;
  hideHeader?: boolean;
  headerClassName?: string;
  footer?: React.ReactNode;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  labelledBy,
  subtitle,
  variant = "responsive",
  maxWidthClass = "max-w-lg",
  hideHeader = false,
  headerClassName = "",
  footer,
  initialFocusRef,
  children,
}: ModalProps) {
  const modalId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    openModalStack.push(modalId);
    if (openModalStack.length === 1) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }

    const viewport = window.visualViewport;
    const syncViewport = () => {
      if (!viewport) return;
      const keyboardResized = viewport.scale === 1 && viewport.height < window.innerHeight;
      dialogRef.current?.style.setProperty(
        "--cp-dialog-height", keyboardResized ? `${viewport.height}px` : "100dvh"
      );
      dialogRef.current?.style.setProperty(
        "--cp-dialog-top", keyboardResized ? `${viewport.offsetTop}px` : "0px"
      );
    };
    syncViewport();
    viewport?.addEventListener("resize", syncViewport);
    viewport?.addEventListener("scroll", syncViewport);

    const focusTimer = window.requestAnimationFrame(() => {
      if (openModalStack.at(-1) !== modalId) return;
      const panel = panelRef.current;
      if (!panel) return;
      const preferred = initialFocusRef?.current;
      if (preferred && panel.contains(preferred)) {
        preferred.focus();
        return;
      }
      const focusables = getFocusableElements(panel);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (openModalStack[openModalStack.length - 1] !== modalId) return;

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === "Tab") {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || active === panel || !panel.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !panel.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", onKeyDown, true);
      viewport?.removeEventListener("resize", syncViewport);
      viewport?.removeEventListener("scroll", syncViewport);
      const wasTop = openModalStack.at(-1) === modalId;
      const idx = openModalStack.lastIndexOf(modalId);
      if (idx !== -1) openModalStack.splice(idx, 1);
      if (openModalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
      if (wasTop && previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open, modalId, initialFocusRef]);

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
    : `w-full ${maxWidthClass} rounded-t-xl md:rounded-xl cp-animate-sheet cp-dialog-responsive`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy ?? (title && !hideHeader ? `${modalId}-title` : undefined)}
      aria-label={labelledBy || (title && !hideHeader) ? undefined : title ?? "Dialog"}
      aria-describedby={subtitle && !hideHeader ? `${modalId}-subtitle` : undefined}
      className={`cp-dialog fixed inset-x-0 z-[60] flex ${containerAlignment}`}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 cp-scrim-blur cp-animate-fade"
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className={`relative z-[60] bg-surface border border-outline shadow-[var(--cp-shadow-overlay)] max-h-full flex flex-col overflow-hidden focus:outline-none ${surfaceShape}`}
      >
        {!isModalOnly && (
          <div
            aria-hidden="true"
            className={`mx-auto mt-2.5 mb-0.5 h-1 w-10 rounded-full bg-outline-strong shrink-0 ${
              isSheetOnly ? "" : "md:hidden"
            }`}
          />
        )}
        {!hideHeader && (
          <div className={`shrink-0 ${headerClassName}`}>
            <div className="px-5 py-3.5 border-b border-outline flex items-center justify-between gap-3">
              <div className="min-w-0">
                {title && (
                  <h2 id={`${modalId}-title`} className="text-title-lg text-on-surface break-words">{title}</h2>
                )}
                {subtitle && (
                  <p id={`${modalId}-subtitle`} className="text-body-sm text-on-surface-muted break-words">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-[44px] h-[44px] -mr-2 inline-flex items-center justify-center rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        <div className={`min-h-0 overflow-y-auto overscroll-contain scroll-py-3 flex-1 bg-surface ${!footer && !isModalOnly ? "pb-[env(safe-area-inset-bottom)]" : ""}`}>
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-outline bg-surface px-5 py-3.5 pb-[calc(14px+env(safe-area-inset-bottom,0px))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
