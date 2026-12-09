import Link from "next/link";
import { Compass } from "lucide-react";
import { Brand } from "@/components/ui/Brand";

export default function NotFoundPage() {
  return (
    <main className="min-h-dvh bg-surface-canvas flex flex-col items-center justify-center p-4 gap-6">
      <Brand />
      <div className="cp-panel max-w-[460px] w-full p-6 sm:p-7 text-center flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-surface-container border border-outline flex items-center justify-center text-on-surface-muted">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-headline-md text-on-surface">Page unavailable</h1>
        <p className="text-body-sm text-on-surface-muted">
          This page is unavailable or you do not have access to it.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg mt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Return to deadlines
        </Link>
      </div>
    </main>
  );
}
