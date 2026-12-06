import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BellRing,
  CalendarCheck2,
  CheckCircle2,
  ShieldCheck,
  WifiOff,
} from "lucide-react";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; invite?: string }>;
}) {
  const params = await searchParams;
  const inviteCode = params.code ?? params.invite;
  if (inviteCode) {
    redirect(`/join?code=${encodeURIComponent(inviteCode)}`);
  }

  return (
    <div className="min-h-screen bg-surface-canvas text-on-surface flex flex-col">
      {/* Minimal Top Bar */}
      <header className="bg-surface border-b border-outline">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 min-h-[44px] px-1 -ml-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <img
              src="/branding/classpulse-logo.svg"
              alt=""
              className="w-7 h-7 rounded-sm"
            />
            <span className="text-title-lg text-on-surface">ClassPulse</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/join"
              className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-sm border border-outline-control bg-surface hover:bg-surface-container text-label-lg text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Join class
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      {/* Hero & Live Preview */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-10">
        <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 flex flex-col gap-4">
            <span className="self-start px-3 py-1 rounded-full bg-primary-container text-primary text-label-md border border-primary/20">
              University Cohort Deadlines PWA
            </span>

            <h1 className="text-[28px] sm:text-[34px] leading-[1.2] tracking-[-0.6px] font-bold text-on-surface">
              Every class deadline in one calm, dependable feed.
            </h1>

            <p className="text-body-md text-on-surface-muted max-w-lg leading-relaxed">
              Class representatives publish assignments, quizzes, labs,
              projects, and exams once. Students get one chronological feed with
              live urgency badges, private progress tracking, and 48h / 24h / 2h
              opt-in reminders.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                <span>Open BSCS-5A Feed</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                href="/join?code=BSCS5A2027"
                className="inline-flex items-center justify-center min-h-[46px] px-4 py-2.5 rounded-sm border border-outline-control bg-surface text-on-surface hover:bg-surface-container text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Try invite code <span className="ml-1.5 font-mono text-primary">BSCS5A2027</span>
              </Link>
            </div>
          </div>

          {/* Interactive-style Preview Card Stack (aligned with Phase 1 DeadlineCard) */}
          <div className="md:col-span-5 flex flex-col gap-2.5">
            <div className="bg-surface border border-primary/35 ring-1 ring-primary/10 rounded-md p-4 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-primary-container text-primary border border-primary/25 text-label-sm">
                    Next up
                  </span>
                  <span className="text-label-md text-on-surface-muted truncate">
                    CS-301 Algorithms
                  </span>
                  <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-label-md text-on-surface-muted">
                    Quiz
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-urgency-critical-bg text-urgency-critical-text border border-urgency-critical-border text-label-md tabular-nums">
                    Due in 1h 35m
                  </span>
                </div>
                <p className="text-spotlight-title text-on-surface">
                  Quiz 2: Graph Traversal
                </p>
                <p className="text-label-lg text-on-surface tabular-nums">
                  Wed, 10 Mar at 3:30 PM PKT
                </p>
              </div>
              <span className="w-[44px] h-[44px] rounded-sm border border-outline-control bg-surface flex items-center justify-center text-on-surface-muted shrink-0">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </span>
            </div>

            <div className="bg-surface border border-outline rounded-md p-4 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-label-md text-on-surface-muted truncate">
                    CS-304 Database Systems
                  </span>
                  <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-label-md text-on-surface-muted">
                    Lab
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-urgency-soon-bg text-urgency-soon-text border border-urgency-soon-border text-label-md tabular-nums">
                    Due in 19h
                  </span>
                </div>
                <p className="text-title-lg text-on-surface">
                  Lab 5: SQL Joins
                </p>
                <p className="text-label-lg text-on-surface tabular-nums">
                  Thu, 11 Mar at 11:59 PM PKT
                </p>
              </div>
              <span className="w-[44px] h-[44px] rounded-sm border border-status-done-border bg-status-done-bg flex items-center justify-center text-status-done-text shrink-0">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-surface border border-outline rounded-md p-5 flex flex-col gap-2">
            <CalendarCheck2 className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-title-md text-on-surface">
              Clear urgency at a glance
            </h2>
            <p className="text-body-sm text-on-surface-muted">
              Rose (&lt;2h), Amber (2–24h), Blue (24–48h), and Slate (48h+)
              badges always paired with explicit text labels.
            </p>
          </div>

          <div className="bg-surface border border-outline rounded-md p-5 flex flex-col gap-2">
            <BellRing className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-title-md text-on-surface">
              Opt-in Web Push &amp; digest
            </h2>
            <p className="text-body-sm text-on-surface-muted">
              48h, 24h, and 2h reminders plus instant reschedule or cancellation
              alerts—with iOS Home Screen guidance.
            </p>
          </div>

          <div className="bg-surface border border-outline rounded-md p-5 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              <WifiOff className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-title-md text-on-surface">
              Cohort-isolated &amp; offline-ready
            </h2>
            <p className="text-body-sm text-on-surface-muted">
              Separate Student, CR/GR, and Admin controls with IndexedDB offline
              snapshots so you never miss a due date without signal.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
