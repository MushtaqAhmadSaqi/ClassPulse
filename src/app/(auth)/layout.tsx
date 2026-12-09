import React from "react";
import { CalendarClock, CircleCheck, Users } from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh cp-hero-backdrop relative">
      <a href="#main-content" className="cp-skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-[var(--cp-public-width)] justify-end px-[var(--cp-gutter)] pt-4">
        <ThemeToggle />
      </div>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-[var(--cp-public-width)] items-center gap-8 px-[var(--cp-gutter)] pb-10 pt-4 md:min-h-[calc(100dvh-4.5rem)] md:grid-cols-[0.92fr_1fr] lg:gap-14"
      >
        <div className="cp-stack min-w-0">{children}</div>
        <aside
          aria-label="About ClassPulse"
          className="cp-panel cp-focus-card hidden min-w-0 gap-5 p-8 md:grid lg:p-11"
        >
          <span className="grid size-12 place-items-center rounded-md bg-primary text-on-primary shadow-[var(--cp-shadow-sm)]">
            <CalendarClock size={24} aria-hidden="true" />
          </span>
          <h2 className="cp-page-title max-w-[16ch]">
            Keep up with your class.
          </h2>
          <ul className="grid gap-3.5 text-body-md text-on-surface-muted">
            <li className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-sm bg-surface border border-outline text-primary">
                <Users size={16} aria-hidden="true" />
              </span>
              <span className="pt-0.5">Join your cohort with a class invite.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-sm bg-surface border border-outline text-primary">
                <CalendarClock size={16} aria-hidden="true" />
              </span>
              <span className="pt-0.5">See deadlines and updates in one place.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-sm bg-surface border border-outline text-status-done-text">
                <CircleCheck size={16} aria-hidden="true" />
              </span>
              <span className="pt-0.5">Mark work done privately.</span>
            </li>
          </ul>
        </aside>
      </main>
    </div>
  );
}
