import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, CalendarClock, CircleCheck, ClipboardList, WifiOff } from "lucide-react";
import { Brand } from "@/components/ui/Brand";

const features = [
  { icon: CalendarClock, title: "See what’s due next", description: "Scan assignments, quizzes, labs, and exams in one chronological feed." },
  { icon: Bell, title: "Get deadline reminders", description: "Opt in to reminders and see when your class representative changes a deadline." },
  { icon: WifiOff, title: "Keep deadlines handy", description: "Read your last saved feed offline and keep your completion status private." },
];

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ code?: string; invite?: string }>;
}) {
  const params = await searchParams;
  const inviteCode = params.code ?? params.invite;
  if (inviteCode) redirect(`/join?code=${encodeURIComponent(inviteCode)}`);
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  return (
    <div className="min-h-dvh">
      <a href="#main-content" className="cp-skip-link">Skip to content</a>
      <header className="border-b border-outline bg-surface">
        <div className="mx-auto flex min-h-[72px] max-w-[var(--cp-public-width)] items-center justify-between gap-3 px-[var(--cp-gutter)] py-2">
          <Brand />
          <nav aria-label="Account" className="flex items-center gap-2">
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-sm px-3 text-label-lg text-primary hover:bg-primary-container">Sign in</Link>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[var(--cp-public-width)] px-[var(--cp-gutter)] pb-12 pt-10 sm:pt-16 lg:pt-20">
        <div className="grid items-center gap-8 md:grid-cols-[1fr_0.93fr] lg:gap-14">
          <section className="flex min-w-0 flex-col items-start gap-5">
            <h1 className="cp-hero-title">Your class deadlines, together.</h1>
            <p className="max-w-[37ch] text-lg leading-relaxed text-on-surface-muted">Find what’s due, see what changed, and track your work privately. One shared feed for your whole class.</p>
            <div className="flex flex-wrap gap-2.5">
              <Link href={demo ? "/join?code=BSCS5A2027" : "/join"} className="cp-button-press inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-label-lg text-on-primary hover:bg-primary-hover">
                {demo ? "Try a class invite" : "Join your class"}<ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/dashboard" className="cp-button-press inline-flex min-h-11 items-center rounded-sm border border-outline-control bg-surface px-4 text-label-lg hover:bg-surface-container">Open class feed</Link>
            </div>
          </section>

          <figure className="cp-welcome-tile cp-welcome-reveal min-w-0 rounded-xl p-4 sm:p-6">
            <figcaption className="mb-4 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-label-lg text-on-primary-container"><ClipboardList size={20} aria-hidden="true" /> Class feed</span>
              <span className="rounded-full border border-outline-strong bg-surface px-2.5 py-1 text-label-sm text-on-surface-muted">Example</span>
            </figcaption>
            <div className="cp-panel border-l-[3px] border-l-primary p-4 sm:p-5">
              <p className="text-label-md text-primary">Next deadline</p>
              <p className="mt-2 text-spotlight-title">Quiz 2: Graph Traversal</p>
              <p className="mt-1 text-body-sm text-on-surface-muted">CS-301 Algorithms</p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5 text-label-md">
                <span className="inline-flex items-center gap-1.5"><CalendarClock size={16} aria-hidden="true" /> Wednesday · 3:30 PM PKT</span>
                <span className="rounded-full bg-urgency-critical-bg px-2.5 py-1 text-urgency-critical-text">Due today</span>
              </div>
            </div>
            <div className="cp-panel mt-3 flex items-center justify-between gap-3 p-4 sm:px-5">
              <div className="min-w-0">
                <p className="text-deadline-title">Lab 5: SQL Joins</p>
                <p className="mt-1 text-body-sm text-on-surface-muted">CS-304 Database Systems</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-status-done-bg px-2.5 py-1 text-label-sm text-status-done-text"><CircleCheck size={16} aria-hidden="true" /> Done</span>
            </div>
          </figure>
        </div>

        <section aria-label="ClassPulse features" className="mt-9 grid gap-3 sm:grid-cols-3 lg:mt-14">
          {features.map(({ icon: Icon, title, description }) => (
            <div key={title} className="cp-panel flex gap-3 p-4 sm:flex-col lg:p-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-container text-primary"><Icon size={20} aria-hidden="true" /></span>
              <div>
                <h2 className="text-title-md">{title}</h2>
                <p className="mt-1 text-body-sm text-on-surface-muted">{description}</p>
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
