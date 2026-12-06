"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  LogOut,
  Settings,
  ShieldCheck,
  Users,
  WifiOff,
  ChevronDown,
} from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { useUserRole } from "@/hooks/useUserRole";
import { DEMO_USERS } from "@/lib/seedData";
import { formatShortDateTimePKT } from "@/lib/dates";
import { RoleBadge, StatusPill } from "@/components/ui/Badge";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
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
  const popoverRef = useRef<HTMLDivElement>(null);
  const bellTriggerRef = useRef<HTMLButtonElement | null>(null);
  const showDemoRoleSwitcher = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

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
    await signOut();
    router.push("/login");
  };

  const roleTag =
    role === "student" ? null : role === "admin" ? "Admin" : role.toUpperCase();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface-canvas text-on-surface">
      {/* Desktop Fixed Left Sidebar (240px) */}
      <aside className="hidden lg:flex w-[240px] shrink-0 bg-surface border-r border-outline min-h-screen sticky top-0 max-h-screen flex-col justify-between p-4">
        <div className="flex flex-col gap-5 overflow-y-auto">
          {/* Brand Wordmark */}
          <Link href="/dashboard" className="flex items-center gap-2.5 px-2 pt-1">
            <img
              src="/branding/classpulse-logo.svg"
              alt=""
              className="w-6 h-6 rounded-sm"
            />
            <span className="text-title-lg text-on-surface tracking-tight">
              ClassPulse
            </span>
          </Link>

          {/* Active Class Switcher Box */}
          <div className="px-2.5 py-2.5 rounded-md bg-surface-container border border-outline flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-label-md text-on-surface-muted">Active class</span>
              {isArchived && <StatusPill variant="archived">Archived</StatusPill>}
            </div>
            <div className="relative">
              <select
                aria-label="Switch active class"
                value={activeClass.id}
                onChange={(e) => switchCohort(e.target.value)}
                className="w-full appearance-none bg-transparent pr-6 text-title-md text-on-surface rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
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
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            <Link
              href="/dashboard"
              aria-current={isDeadlinesActive ? "page" : undefined}
              className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isDeadlinesActive
                  ? "bg-primary-container text-primary"
                  : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <CalendarClock className="w-5 h-5 shrink-0" />
              <span>Deadlines</span>
            </Link>

            <Link
              href="/settings"
              aria-current={isSettingsActive ? "page" : undefined}
              className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isSettingsActive
                  ? "bg-primary-container text-primary"
                  : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <Settings className="w-5 h-5 shrink-0" />
              <span>Settings</span>
            </Link>

            {canViewRoster && (
              <Link
                href="/settings/roster"
                aria-current={isRosterActive ? "page" : undefined}
                className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isRosterActive
                    ? "bg-primary-container text-primary"
                    : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
                }`}
              >
                <Users className="w-5 h-5 shrink-0" />
                <span>Roster</span>
              </Link>
            )}

            {canManageAdmin && (
              <Link
                href="/admin"
                aria-current={isAdminActive ? "page" : undefined}
                className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-sm text-label-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isAdminActive
                    ? "bg-primary-container text-primary"
                    : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container"
                }`}
              >
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          {/* Interactive Role Preview Switcher (demo mode only) */}
          {showDemoRoleSwitcher && (
            <div className="px-2.5 py-2.5 rounded-md bg-surface-canvas border border-outline flex flex-col gap-1.5">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-muted">
                Preview role
              </span>
              <div className="grid grid-cols-2 gap-1">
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
                      onClick={() => switchPersona(persona.id)}
                      className={`min-h-[44px] px-2 rounded-sm text-label-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? "bg-primary text-on-primary border-primary"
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
        <div className="px-2 pt-4 border-t border-outline flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="text-label-lg text-on-surface truncate">
              {currentUser.name}
            </span>
            <div className="flex items-center gap-1.5">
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
            className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <LogOut className="w-[18px] h-[18px]" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Offline Amber Warning Banner */}
        {isOffline && (
          <div
            role="status"
            className="bg-warning-banner-bg text-warning-banner-text border-b border-urgency-soon-border px-4 py-2 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span className="text-label-md truncate">
                Offline · Last synced {formatShortDateTimePKT(lastSyncedAt)}
              </span>
            </div>
            <Link
              href="/offline"
              className="text-label-md underline font-semibold shrink-0"
            >
              Offline view
            </Link>
          </div>
        )}

        {/* Mobile Sticky Top Header (< lg) */}
        <header className="lg:hidden cp-mobile-header-sticky cp-glass-header z-30 border-b px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full bg-primary shrink-0"
                aria-hidden="true"
              />
              <span className="text-label-md text-primary truncate">
                ClassPulse{roleTag ? ` · ${roleTag}` : ""}
              </span>
              {isArchived && <StatusPill variant="archived">Archived</StatusPill>}
            </div>
            <div className="flex items-center gap-1 min-w-0">
              <select
                aria-label="Switch active class"
                value={activeClass.id}
                onChange={(e) => switchCohort(e.target.value)}
                className="w-full min-h-[36px] bg-transparent text-title-lg text-on-surface truncate rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.semester}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {/* Compact Mobile Persona Selector (demo mode only) */}
            {showDemoRoleSwitcher && (
              <select
                aria-label="Preview role"
                value={currentUser.id}
                onChange={(e) => switchPersona(e.target.value)}
                className="min-h-[44px] max-w-[88px] px-2 py-1 rounded-sm bg-surface border border-outline-control text-label-md text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
            )}

            {canViewRoster && (
              <Link
                href={canManageAdmin ? "/admin" : "/settings/roster"}
                aria-label={canManageAdmin ? "Class admin" : "Class roster"}
                className="inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm text-on-surface-muted hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Users className="w-5 h-5" />
              </Link>
            )}

            <button
              type="button"
              onClick={(e) => {
                bellTriggerRef.current = e.currentTarget;
                setBellOpen((prev) => !prev);
              }}
              aria-label={bellAriaLabel}
              aria-expanded={bellOpen}
              className="relative inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm text-on-surface-muted hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-urgency-critical-text"
                />
              )}
            </button>
          </div>
        </header>

        {/* Desktop Top Utility Bar Bell Trigger */}
        <div className="hidden lg:flex items-center justify-end px-8 pt-4 pb-0 max-w-3xl w-full mx-auto">
          <div className="relative flex items-center gap-2">
            <RoleBadge role={role} />
            <button
              type="button"
              onClick={(e) => {
                bellTriggerRef.current = e.currentTarget;
                setBellOpen((prev) => !prev);
              }}
              aria-label={bellAriaLabel}
              aria-expanded={bellOpen}
              className="relative inline-flex items-center justify-center w-[44px] h-[44px] rounded-sm bg-surface border border-outline-control text-on-surface-muted hover:text-on-surface hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-urgency-critical-text"
                />
              )}
            </button>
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
              ref={popoverRef}
              role="dialog"
              aria-label="Recent alerts"
              tabIndex={-1}
              className="fixed right-4 top-16 lg:right-8 lg:top-16 z-50 w-[min(360px,calc(100vw-2rem))] bg-surface border border-outline rounded-lg shadow-[var(--cp-shadow-overlay)] overflow-hidden cp-animate-modal focus:outline-none"
            >
              <div className="cp-acrylic px-4 py-3 border-b border-outline flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-title-md text-on-surface">Recent alerts</h2>
                  <p className="text-body-sm text-on-surface-muted">
                    {activeClass.name} · {unreadCount} unread
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAlertsRead}
                    className="inline-flex items-center gap-1 min-h-[44px] px-2.5 rounded-sm text-label-md text-primary hover:bg-primary-container/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <CheckCheck className="w-4 h-4" />
                    Mark read
                  </button>
                )}
              </div>
              <div className="max-h-[340px] overflow-y-auto divide-y divide-outline bg-surface">
                {notifications.length === 0 ? (
                  <p className="p-4 text-body-sm text-on-surface-muted text-center">
                    No recent alerts for {activeClass.name}.
                  </p>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3.5 flex flex-col gap-1 transition-colors ${
                        item.read ? "bg-surface" : "bg-primary-container/35"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {item.deadlineId ? (
                          <Link
                            href={`/dashboard/deadlines/${item.deadlineId}`}
                            onClick={() => {
                              markAlertRead(item.id);
                              setBellOpen(false);
                            }}
                            className="text-label-lg text-on-surface hover:text-primary rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {item.title}
                          </Link>
                        ) : (
                          <span className="text-label-lg text-on-surface">
                            {item.title}
                          </span>
                        )}
                        {!item.read && (
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5"
                          />
                        )}
                      </div>
                      <p className="text-body-sm text-on-surface-muted">{item.body}</p>
                      <span className="text-label-sm text-on-surface-muted tabular-nums">
                        {formatShortDateTimePKT(item.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="cp-acrylic px-3 py-1.5 border-t border-outline flex items-center justify-between">
                <Link
                  href="/settings"
                  onClick={() => setBellOpen(false)}
                  className="inline-flex items-center min-h-[44px] px-2 rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Notification settings
                </Link>
                <button
                  type="button"
                  onClick={closeBellPopover}
                  className="inline-flex items-center min-h-[44px] px-2.5 rounded-sm text-label-md text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        )}

        {/* Page Content */}
        <main className="flex-1 w-full pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-12">
          {children}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation (< lg) */}
      <nav
        aria-label="Mobile primary navigation"
        className={`lg:hidden cp-glass-nav fixed bottom-0 left-0 right-0 z-30 border-t px-3 pt-1.5 pb-[calc(8px+env(safe-area-inset-bottom,0px))] grid gap-1 ${
          canManageAdmin || canViewRoster ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        <Link
          href="/dashboard"
          aria-current={isDeadlinesActive ? "page" : undefined}
          className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            isDeadlinesActive
              ? "text-primary bg-primary-container/60"
              : "text-on-surface-muted"
          }`}
        >
          <CalendarClock className="w-5 h-5" />
          <span className="text-label-md">Deadlines</span>
        </Link>

        <Link
          href="/settings"
          aria-current={isSettingsActive ? "page" : undefined}
          className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            isSettingsActive
              ? "text-primary bg-primary-container/60"
              : "text-on-surface-muted"
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className="text-label-md">Settings</span>
        </Link>

        {(canManageAdmin || canViewRoster) && (
          <Link
            href={canManageAdmin ? "/admin" : "/settings/roster"}
            aria-current={isAdminActive || isRosterActive ? "page" : undefined}
            className={`flex flex-col items-center justify-center min-h-[44px] py-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              isAdminActive || isRosterActive
                ? "text-primary bg-primary-container/60"
                : "text-on-surface-muted"
            }`}
          >
            {canManageAdmin ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <Users className="w-5 h-5" />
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
