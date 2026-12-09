"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Ban,
  Bell,
  BellRing,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  WifiOff,
} from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { useUserRole } from "@/hooks/useUserRole";
import { DEMO_USERS } from "@/lib/seedData";
import { formatShortDateTimePKT } from "@/lib/dates";
import { RoleBadge, StatusPill } from "@/components/ui/Badge";
import { Brand } from "@/components/ui/Brand";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { DeadlineFeedLoading } from "@/components/deadlines/DeadlineFeedLoading";
import type { NotificationActivityItem } from "@/types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function NotificationKindIcon({ kind }: { kind: NotificationActivityItem["kind"] }) {
  switch (kind) {
    case "cancelled":
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-status-cancelled-bg text-status-cancelled-text border border-status-cancelled-border">
          <Ban className="size-4" aria-hidden="true" />
        </span>
      );
    case "rescheduled":
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-urgency-soon-bg text-urgency-soon-text border border-urgency-soon-border">
          <RefreshCw className="size-4" aria-hidden="true" />
        </span>
      );
    case "reminder":
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary-container text-primary border border-primary/20">
          <BellRing className="size-4" aria-hidden="true" />
        </span>
      );
    default:
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-surface-container text-on-surface-muted border border-outline">
          <CalendarClock className="size-4" aria-hidden="true" />
        </span>
      );
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    signedIn,
    currentUser,
    activeClass,
    classes,
    switchCohort,
    switchPersona,
    notifications,
    unreadCount,
    markAllAlertsRead,
    markAlertRead,
    isOffline,
    lastSyncedAt,
    signOut,
  } = useClassPulse();
  const { role, canViewRoster, canManageAdmin, isArchived } = useUserRole();
  const [bellOpen, setBellOpen] = useState(false);
  const alertsId = useId();
  const popoverRef = useRef<HTMLDivElement>(null);
  const bellTriggerRef = useRef<HTMLButtonElement | null>(null);
  const showDemoRoleSwitcher = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const needsSignIn = hydrated && !signedIn;

  useEffect(() => {
    if (!needsSignIn) return;
    const destination = pathname + window.location.search;
    router.replace(`/login?next=${encodeURIComponent(destination)}`);
  }, [needsSignIn, pathname, router]);

  const closeBellPopover = () => {
    setBellOpen(false);
    const trigger = bellTriggerRef.current;
    if (trigger && trigger.isConnected) {
      window.requestAnimationFrame(() => trigger.focus());
    }
  };

  useEffect(() => {
    if (!bellOpen) return;
    const focusTimer = window.requestAnimationFrame(() => {
      popoverRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeBellPopover();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [bellOpen]);

  const bellAriaLabel =
    unreadCount > 0
      ? `Notifications (${unreadCount} unread)`
      : "Notifications";

  const isDeadlinesActive =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/deadlines");
  const isSettingsActive = pathname === "/settings";
  const isRosterActive = pathname === "/settings/roster";
  const isAdminActive = pathname === "/admin";

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push("/login");
    } catch {
      /* Provider displays the error. */
    }
  };

  const roleTag =
    role === "student" ? null : role === "admin" ? "Admin" : role.toUpperCase();

  if (needsSignIn) {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <div role="status" className="cp-panel p-6 text-center text-body-md text-on-surface-muted">
          Opening sign in…
        </div>
      </main>
    );
  }
  if (!hydrated) {
    return (
      <main>
        {isDeadlinesActive ? (
          <DeadlineFeedLoading />
        ) : (
          <div className="cp-content cp-page">
            <div role="status" className="cp-panel p-6 text-body-md text-on-surface-muted">
              Loading your class…
            </div>
          </div>
        )}
      </main>
    );
  }

  const initials = currentUser.avatarInitials || getInitials(currentUser.name);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface-canvas text-on-surface">
      <a
        href="#main-content"
        className="cp-skip-link"
        onClick={(event) => {
          const main = document.getElementById("main-content");
          if (!main) return;
          event.preventDefault();
          main.focus();
        }}
      >
        Skip to content
      </a>

      {/* Desktop Fixed Left Sidebar (240px) */}
      <aside className="hidden lg:flex w-[var(--cp-sidebar-width)] shrink-0 bg-surface border-r border-outline h-dvh sticky top-0 flex-col justify-between gap-4 p-4">
        <div className="flex flex-col gap-5 overflow-y-auto">
          {/* Brand Wordmark */}
          <Brand href="/dashboard" />

          {/* Active Class Switcher Box */}
          <div className="rounded-lg border border-outline bg-surface-subtle p-3 flex flex-col gap-1 transition-colors hover:border-outline-strong">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-label-md text-on-surface-muted">Active class</span>
              {isArchived && <StatusPill variant="archived">Archived</StatusPill>}
            </div>
            {classes.length > 0 ? (
              <>
                <div className="relative">
                  <select
                    aria-label="Switch active class"
                    value={activeClass.id}
                    onChange={(e) => switchCohort(e.target.value)}
                    className="w-full min-h-[44px] appearance-none bg-transparent pr-6 text-title-md text-on-surface rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus cursor-pointer"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.status === "archived" ? "(Archived)" : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="w-4 h-4 text-on-surface-muted pointer-events-none absolute right-0 top-1/2 -translate-y-1/2"
                  />
                </div>
                <p className="text-body-sm text-on-surface-muted truncate">
                  {activeClass.semester}
                </p>
              </>
            ) : (
              <div className="flex flex-col gap-1 pt-1">
                <p className="text-title-md text-on-surface">No class joined</p>
                <Link
                  href="/join"
                  className="inline-flex min-h-[44px] items-center text-label-md text-primary hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  Join a class
                </Link>
              </div>
            )}
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            <Link
              href="/dashboard"
              aria-current={isDeadlinesActive ? "page" : undefined}
              className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                isDeadlinesActive
                  ? "bg-primary-container text-primary border-primary/20 font-semibold"
                  : "border-transparent text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <CalendarClock className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Deadlines</span>
            </Link>

            <Link
              href="/settings"
              aria-current={isSettingsActive ? "page" : undefined}
              className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                isSettingsActive
                  ? "bg-primary-container text-primary border-primary/20 font-semibold"
                  : "border-transparent text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Settings</span>
            </Link>

            {canViewRoster && (
              <Link
                href="/settings/roster"
                aria-current={isRosterActive ? "page" : undefined}
                className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                  isRosterActive
                    ? "bg-primary-container text-primary border-primary/20 font-semibold"
                    : "border-transparent text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
                }`}
              >
                <Users className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Roster</span>
              </Link>
            )}

            {canManageAdmin && (
              <Link
                href="/admin"
                aria-current={isAdminActive ? "page" : undefined}
                className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                  isAdminActive
                    ? "bg-primary-container text-primary border-primary/20 font-semibold"
                    : "border-transparent text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
                }`}
              >
                <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          {/* Interactive Role Preview Switcher (demo mode only) */}
          {showDemoRoleSwitcher && (
            <div className="px-2.5 py-2.5 rounded-md bg-surface-subtle border border-outline flex flex-col gap-1.5">
              <span className="text-label-md text-on-surface-muted">
                Preview role
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "user-zainab", label: "Student" },
                  { id: "user-ayesha", label: "CR" },
                  { id: "user-bilal", label: "GR" },
                  { id: "user-hamza", label: "Admin" },
                ].map((persona) => {
                  const active = currentUser.id === persona.id;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => switchPersona(persona.id)}
                      className={`min-h-[44px] px-2 rounded-sm text-label-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                        active
                          ? "cp-selected"
                          : "bg-surface text-on-surface-muted border-outline-control hover:text-on-surface"
                      }`}
                    >
                      {persona.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Account Footer */}
        <div className="px-1.5 pt-4 border-t border-outline flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-primary/20 bg-primary-container font-heading text-label-md font-bold text-primary"
            >
              {initials}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-label-lg text-on-surface truncate">
                {currentUser.name}
              </span>
              <span className="text-body-sm text-on-surface-muted capitalize">
                {role === "cr" || role === "gr" ? role.toUpperCase() : role}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Offline Amber Warning Banner */}
        {isOffline && (
          <div
            role="status"
            className="bg-warning-banner-bg text-warning-banner-text border-b-2 border-warning-border px-4 py-1 flex flex-wrap items-center justify-between gap-x-3"
          >
            <div className="flex items-center gap-2 min-w-0">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-label-md">
                Offline · Last synced {formatShortDateTimePKT(lastSyncedAt)}
              </span>
            </div>
            <Link
              href="/offline"
              className="inline-flex min-h-[44px] items-center text-label-md underline font-semibold shrink-0"
            >
              Offline view
            </Link>
          </div>
        )}

        {/* Mobile Sticky Top Header (< lg) */}
        <header className="lg:hidden cp-mobile-header-sticky cp-glass-header z-30 border-b border-outline px-4 pb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Brand href="/dashboard" compact />
            <div className="min-w-0 flex-1">
              <span className="sr-only">
                ClassPulse{roleTag ? ` · ${roleTag}` : ""}{isArchived ? " · Archived" : ""}
              </span>
              {classes.length > 0 ? (
                <div className="relative min-w-0">
                  <select
                    aria-label="Switch active class"
                    value={activeClass.id}
                    onChange={(e) => switchCohort(e.target.value)}
                    className="w-full min-h-[44px] appearance-none rounded-sm border border-outline bg-surface-subtle/90 pl-2.5 pr-7 text-label-lg text-on-surface truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}{c.status === "archived" ? " (Archived)" : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 text-on-surface-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                  />
                </div>
              ) : (
                <Link
                  href="/join"
                  className="inline-flex min-h-[44px] items-center text-label-lg text-primary hover:underline truncate rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  Join a class
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact Mobile Persona Selector (demo mode only) */}
            {showDemoRoleSwitcher && (
              <div className="relative">
                <select
                  aria-label="Preview role"
                  value={currentUser.id}
                  onChange={(e) => switchPersona(e.target.value)}
                  className="min-h-[44px] max-w-[92px] appearance-none pl-2.5 pr-6 py-1 rounded-sm bg-surface border border-outline-control text-label-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {Object.values(DEMO_USERS).map((u) => {
                    const label =
                      u.id === "user-zainab"
                        ? "Student"
                        : u.id === "user-ayesha"
                        ? "CR"
                        : u.id === "user-bilal"
                        ? "GR"
                        : "Admin";
                    return (
                      <option key={u.id} value={u.id}>
                        {label}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="size-3.5 text-on-surface-muted pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2"
                />
              </div>
            )}

            <ThemeToggle className="hidden sm:inline-flex lg:hidden" />

            <button
              type="button"
              onClick={(e) => {
                bellTriggerRef.current = e.currentTarget;
                setBellOpen((prev) => !prev);
              }}
              aria-label={bellAriaLabel}
              aria-expanded={bellOpen}
              aria-haspopup="dialog"
              aria-controls={bellOpen ? alertsId : undefined}
              className="relative inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm border border-outline bg-surface text-on-surface-muted hover:bg-surface-container hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-urgency-critical-text text-surface text-[11px] font-bold leading-none inline-flex items-center justify-center tabular-nums shadow-[var(--cp-shadow-sm)]"
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Desktop Sticky Top Utility Bar */}
        <div className="hidden lg:flex sticky top-0 z-20 cp-glass-header border-b border-outline py-2">
          <div className="cp-content flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {classes.length > 0 ? (
                <>
                  <span className="text-label-lg text-on-surface truncate">
                    {activeClass.name}
                  </span>
                  <span className="text-body-sm text-on-surface-muted truncate">
                    {activeClass.semester}
                  </span>
                  {isArchived && <StatusPill variant="archived">Archived</StatusPill>}
                </>
              ) : (
                <span className="text-body-sm text-on-surface-muted">
                  No class joined
                </span>
              )}
            </div>

            <div className="relative flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <RoleBadge role={role} />
              <button
                type="button"
                onClick={(e) => {
                  bellTriggerRef.current = e.currentTarget;
                  setBellOpen((prev) => !prev);
                }}
                aria-label={bellAriaLabel}
                aria-expanded={bellOpen}
                aria-haspopup="dialog"
                aria-controls={bellOpen ? alertsId : undefined}
                className="relative inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm bg-surface border border-outline-control text-on-surface-muted hover:text-on-surface hover:bg-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Bell className="w-5 h-5" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-urgency-critical-text text-surface text-[11px] font-bold leading-none inline-flex items-center justify-center tabular-nums shadow-[var(--cp-shadow-sm)]"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Notification Activity Popover */}
        {bellOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={closeBellPopover}
              className="fixed inset-0 z-40"
            />
            <div
              id={alertsId}
              ref={popoverRef}
              role="dialog"
              aria-label="Recent alerts"
              tabIndex={-1}
              onBlur={(event) => {
                if (
                  event.relatedTarget &&
                  !event.currentTarget.contains(event.relatedTarget) &&
                  event.relatedTarget !== bellTriggerRef.current
                ) {
                  setBellOpen(false);
                }
              }}
              className="fixed right-4 top-[max(4rem,calc(3.5rem+env(safe-area-inset-top)))] lg:right-8 z-40 w-[min(372px,calc(100vw-2rem))] max-h-[calc(100dvh-5rem)] flex flex-col bg-surface border border-outline rounded-lg shadow-[var(--cp-shadow-overlay)] overflow-hidden cp-animate-modal focus:outline-none"
            >
              <div className="cp-acrylic px-4 py-3 border-b border-outline flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-title-md text-on-surface">Recent alerts</h2>
                  <p className="text-body-sm text-on-surface-muted truncate">
                    {activeClass.name} · {unreadCount} unread
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      popoverRef.current?.focus();
                      markAllAlertsRead();
                    }}
                    className="inline-flex items-center gap-1 min-h-[44px] px-2.5 rounded-sm text-label-md text-primary hover:bg-primary-container/60 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <CheckCheck className="w-4 h-4" aria-hidden="true" />
                    Mark read
                  </button>
                )}
              </div>
              <div className="max-h-[340px] overflow-y-auto divide-y divide-outline bg-surface">
                {notifications.length === 0 ? (
                  <p className="p-6 text-body-sm text-on-surface-muted text-center">
                    No recent alerts for {activeClass.name}.
                  </p>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3.5 flex items-start gap-3 transition-colors ${
                        item.read ? "bg-surface" : "bg-primary-container/30"
                      }`}
                    >
                      <NotificationKindIcon kind={item.kind} />
                      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                        <div className="flex items-start justify-between gap-2">
                          {item.deadlineId ? (
                            <Link
                              href={`/dashboard/deadlines/${item.deadlineId}`}
                              onClick={() => {
                                markAlertRead(item.id);
                                bellTriggerRef.current?.focus({ preventScroll: true });
                                setBellOpen(false);
                              }}
                              className="flex min-h-[44px] min-w-0 items-center [overflow-wrap:anywhere] text-label-lg text-on-surface hover:text-primary rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                            >
                              {item.title}
                            </Link>
                          ) : (
                            <span className="text-label-lg text-on-surface [overflow-wrap:anywhere]">
                              {item.title}
                            </span>
                          )}
                          {!item.read && (
                            <span className="mt-1 shrink-0 rounded-full border border-primary/25 bg-primary-container px-2 py-0.5 text-label-sm text-primary">
                              Unread
                            </span>
                          )}
                        </div>
                        <p className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
                          {item.body}
                        </p>
                        <span className="mt-0.5 text-label-sm text-on-surface-muted tabular-nums">
                          {formatShortDateTimePKT(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="bg-surface-subtle px-3 py-1.5 border-t border-outline flex items-center justify-between">
                <Link
                  href="/settings"
                  onClick={() => setBellOpen(false)}
                  className="inline-flex items-center min-h-[44px] px-2 rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  Notification settings
                </Link>
                <button
                  type="button"
                  onClick={closeBellPopover}
                  className="inline-flex items-center min-h-[44px] px-2.5 rounded-sm text-label-md text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        )}

        {/* Page Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-12 focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation (< lg) */}
      <nav
        aria-label="Mobile primary navigation"
        className={`lg:hidden cp-glass-nav fixed bottom-[calc(8px+env(safe-area-inset-bottom))] left-3 right-3 z-30 mx-auto max-w-md rounded-xl border p-1.5 grid gap-1 ${
          canManageAdmin || canViewRoster ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        <Link
          href="/dashboard"
          aria-current={isDeadlinesActive ? "page" : undefined}
          className="flex flex-col items-center justify-center min-h-[44px] py-1 rounded-lg text-on-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <CalendarClock className="w-5 h-5" aria-hidden="true" />
          <span className="text-label-md">Deadlines</span>
        </Link>

        <Link
          href="/settings"
          aria-current={isSettingsActive ? "page" : undefined}
          className="flex flex-col items-center justify-center min-h-[44px] py-1 rounded-lg text-on-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Settings className="w-5 h-5" aria-hidden="true" />
          <span className="text-label-md">Settings</span>
        </Link>

        {(canManageAdmin || canViewRoster) && (
          <Link
            href={canManageAdmin ? "/admin" : "/settings/roster"}
            aria-current={(canManageAdmin ? isAdminActive : isRosterActive) ? "page" : undefined}
            className="flex flex-col items-center justify-center min-h-[44px] py-1 rounded-lg text-on-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {canManageAdmin ? (
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Users className="w-5 h-5" aria-hidden="true" />
            )}
            <span className="text-label-md">
              {canManageAdmin ? "Admin" : "Roster"}
            </span>
          </Link>
        )}
      </nav>
    </div>
  );
}
