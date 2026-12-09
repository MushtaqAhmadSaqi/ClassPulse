import React from "react";
import { CalendarClock, CircleCheck, Users } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[var(--cp-public-width)] items-center gap-8 px-[var(--cp-gutter)] py-8 md:grid-cols-[0.9fr_1fr] lg:gap-14">
      <div className="cp-stack min-w-0">{children}</div>
      <aside aria-label="About ClassPulse" className="cp-panel cp-focus-card hidden min-w-0 gap-5 p-8 md:grid lg:p-12">
        <span className="grid size-12 place-items-center rounded-md bg-primary text-on-primary"><CalendarClock size={24} aria-hidden="true" /></span>
        <h2 className="cp-page-title max-w-[16ch]">Keep up with your class.</h2>
        <ul className="grid gap-4 text-body-md text-on-surface-muted">
          <li className="flex items-start gap-3"><Users size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /> Join your cohort with a class invite.</li>
          <li className="flex items-start gap-3"><CalendarClock size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /> See deadlines and updates in one place.</li>
          <li className="flex items-start gap-3"><CircleCheck size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /> Mark work done privately.</li>
        </ul>
      </aside>
    </main>
  );
}
