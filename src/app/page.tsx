import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  CircleCheck,
  ClipboardList,
  Clock3,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Brand } from "@/components/ui/Brand";
import { CategoryIcon } from "@/components/ui/Badge";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const features = [
  {
    icon: CalendarClock,
    title: "See what’s due next",
    description:
      "Scan assignments, quizzes, labs, and exams in one chronological feed.",
    tone: "bg-primary-container text-primary",
  },
  {
    icon: Bell,
    title: "Get deadline reminders",
    description:
      "Opt in to 48h, 24h, and 2h alerts and see when your CR updates a due date.",
    tone: "bg-accent-container text-accent",
  },
  {
    icon: WifiOff,
    title: "Keep deadlines handy",
    description:
      "Read your last saved feed offline and keep your completion status private.",
    tone: "bg-status-done-bg text-status-done-text",
  },
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; invite?: string }>;
}) {
  const params = await searchParams;
  const inviteCode = params.code ?? params.invite;
  if (inviteCode) redirect(`/join?code=${encodeURIComponent(inviteCode)}`);
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  return (
    <div className="min-h-dvh cp-hero-backdrop">
      <a href="#main-content" className="cp-skip-link">
        Skip to content
      </a>
      <header className="sticky top-0 z-20 border-b border-outline cp-glass-header">
        <div className="mx-auto flex min-h-[72px] max-w-[var(--cp-public-width)] items-center justify-between gap-3 px-[var(--cp-gutter)] py-2">
          <Brand />
          <nav aria-label="Account" className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-sm border border-outline-control bg-surface px-4 text-label-lg text-on-surface shadow-[var(--cp-shadow-sm)] transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[var(--cp-public-width)] px-[var(--cp-gutter)] pb-14 pt-10 sm:pt-14 lg:pt-20"
      >
        <div className="grid items-center gap-8 md:grid-cols-[1fr_0.93fr] lg:gap-14">
          <section className="flex min-w-0 flex-col items-start gap-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-outline-strong bg-surface px-3 py-1 text-label-sm text-primary shadow-[var(--cp-shadow-sm)]">
              <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
              Shared academic schedule
            </span>
            <h1 className="cp-hero-title">Your class deadlines, together.</h1>
            <p className="max-w-[38ch] text-lg leading-relaxed text-on-surface-muted">
              Find what’s due, see what changed, and track your work privately.
              One shared feed for your whole class.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href={demo ? "/join?code=BSCS5A2027" : "/join"}
                className="cp-button-press inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-5 text-label-lg text-on-primary shadow-[var(--cp-shadow-sm)] transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                {demo ? "Try a class invite" : "Join your class"}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link
                href="/dashboard"
                className="cp-button-press inline-flex min-h-11 items-center rounded-sm border border-outline-control bg-surface px-5 text-label-lg text-on-surface shadow-[var(--cp-shadow-sm)] transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                Open class feed
              </Link>
            </div>
          </section>

          <figure className="cp-welcome-tile cp-welcome-reveal min-w-0 rounded-xl p-4 sm:p-6">
            <figcaption className="mb-4 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-label-lg text-on-primary-container">
                <ClipboardList size={20} aria-hidden="true" /> Class feed
              </span>
              <span className="rounded-full border border-outline-strong bg-surface px-2.5 py-0.5 text-label-sm text-on-surface-muted">
                BSCS-5A · Example
              </span>
            </figcaption>
            <div className="cp-panel cp-focus-card border-l-[3px] border-l-primary p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-label-md text-primary">Next deadline</p>
                <span className="inline-flex items-center gap-1 rounded-full border border-urgency-critical-border bg-urgency-critical-bg px-2.5 py-0.5 text-label-sm text-urgency-critical-text">
                  Due in 1h 35m
                </span>
              </div>
              <p className="mt-2 text-spotlight-title text-on-surface">
                Quiz 2: Graph Traversal
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-body-sm text-on-surface-muted">
                <span>CS-301 Algorithms</span>
                <span className="inline-flex items-center gap-1 rounded-sm border border-outline bg-surface-container px-2 py-0.5 text-label-sm text-on-surface-muted">
                  <CategoryIcon category="quiz" className="size-3" />
                  Quiz
                </span>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-label-md text-on-surface tabular-nums">
                <Clock3 size={16} className="text-primary shrink-0" aria-hidden="true" />
                <span>Wed, 10 Mar at 3:30 PM PKT</span>
              </div>
            </div>
            <div className="cp-panel mt-3 flex items-center justify-between gap-3 p-4 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary-container text-primary">
                  <CategoryIcon category="lab" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-deadline-title text-on-surface-muted line-through">
                    Lab 5: SQL Joins
                  </p>
                  <p className="mt-0.5 text-body-sm text-on-surface-muted">
                    CS-304 Database Systems
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-status-done-border bg-status-done-bg px-2.5 py-1 text-label-sm text-status-done-text">
                <CircleCheck size={15} aria-hidden="true" /> Done
              </span>
            </div>
          </figure>
        </div>

        <section
          aria-label="ClassPulse features"
          className="mt-10 grid gap-3.5 sm:grid-cols-3 lg:mt-16"
        >
          {features.map(({ icon: Icon, title, description, tone }) => (
            <div
              key={title}
              className="cp-panel cp-card-interactive flex gap-3.5 p-4 hover:border-outline-strong hover:shadow-[var(--cp-shadow-card-hover)] sm:flex-col lg:p-5"
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-md ${tone}`}
              >
                <Icon size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-title-md text-on-surface">{title}</h2>
                <p className="mt-1 text-body-sm text-on-surface-muted">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
