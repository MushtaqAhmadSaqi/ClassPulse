"use client";

import React, { useState } from "react";
import { AppearanceSettings } from "@/components/ui/AppearanceSettings";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Users,
  WifiOff,
} from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useUserRole } from "@/hooks/useUserRole";
import type { PushStatus } from "@/types";
import { PushStatusBadge, RoleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { InvitePanel } from "@/components/classes/InvitePanel";
import { IosInstallPrompt } from "@/components/notifications/IosInstallPrompt";

export function NotificationSettings() {
  const router = useRouter();
  const {
    currentUser,
    activeClass,
    isOffline,
    simulatedOffline,
    toggleSimulatedOffline,
    clearLocalOfflineCache,
    resetDemoData,
    signOut,
  } = useClassPulse();
  const {
    pushStatus,
    setPushStatus,
    requestBrowserPushPermission,
    disableBrowserPush,
    sendTestNotification,
    preferences,
    updatePreferences,
  } = usePushNotifications();
  const { role, canViewRoster, canManageAdmin } = useUserRole();

  const [testBannerVisible, setTestBannerVisible] = useState(false);
  const [iosSheetOpen, setIosSheetOpen] = useState(false);
  const showDemoControls = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  const handleSendTest = async () => {
    const sent = await sendTestNotification();
    setTestBannerVisible(sent !== false);
  };

  const handleSignOut = async () => {
    try { await signOut(); router.push("/login"); } catch { /* Provider displays the error. */ }
  };

  const statusCopy: Record<PushStatus, string> = {
    "not-enabled": "Push notifications are currently off on this device.",
    enabled: "Push reminders are active on this device.",
    blocked:
      "Permission denied in browser settings. Enable notifications in your site settings to restore push.",
    unsupported: "This browser does not support Web Push notifications.",
  };

  return (
    <div className="w-full max-w-[800px] mx-auto px-4 md:px-6 lg:px-8 pt-4 lg:pt-2 pb-10 flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="cp-page-title mb-1.5">Settings</h1>
          <p className="text-body-sm text-on-surface-muted">
            Notifications, class invite sharing, and offline device controls
          </p>
        </div>
        <RoleBadge role={role} />
      </header>

      {/* Push Notification Status & Optional Demo State Switcher */}
      <section className="bg-surface border border-outline rounded-md p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="text-title-md text-on-surface">Push notifications</h2>
            <p className="text-body-sm text-on-surface-muted">
              {statusCopy[pushStatus]}
            </p>
          </div>
          <PushStatusBadge status={pushStatus} />
        </div>

        {/* Device State Preview Pills (demo mode only) */}
        {showDemoControls && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-label-md text-on-surface-muted mr-1">
              Device state:
            </span>
            {(
              [
                { id: "not-enabled", label: "Not enabled" },
                { id: "enabled", label: "Enabled" },
                { id: "blocked", label: "Blocked" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={pushStatus === item.id}
                onClick={() => {
                  setPushStatus(item.id);
                  if (item.id !== "enabled") setTestBannerVisible(false);
                }}
                className={`min-h-[44px] px-3.5 rounded-sm text-label-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  pushStatus === item.id
                    ? "cp-selected"
                    : "bg-surface text-on-surface-muted border-outline-control hover:text-on-surface"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {pushStatus === "not-enabled" && (
          <Button onClick={requestBrowserPushPermission} className="w-full">
            <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Enable reminders on this device</span>
          </Button>
        )}

        {pushStatus === "enabled" && (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button variant="secondary" onClick={handleSendTest}>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Send test notification</span>
              </Button>
              <Button
                variant="ghost"
                onClick={async () => {
                  await disableBrowserPush();
                  setTestBannerVisible(false);
                }}
                className="border border-outline-control"
              >
                Turn off on this device
              </Button>
            </div>

            {testBannerVisible && (
              <div
                role="status"
                className="p-3 rounded-md bg-status-done-bg border border-status-done-border flex items-center gap-2.5"
              >
                <CheckCircle2
                  className="w-[18px] h-[18px] text-status-done-text shrink-0"
                  aria-hidden="true"
                />
                <p className="text-body-sm text-status-done-text">
                  Test notification dispatched! Check your alert tray.
                </p>
              </div>
            )}
          </div>
        )}

        {pushStatus === "blocked" && (
          <div className="p-3 rounded-md bg-warning-banner-bg border-2 border-warning-border text-body-sm text-warning-banner-text">
            Open your browser&apos;s site permissions (lock icon in the address
            bar), set Notifications to <strong>Allow</strong>, then reload.
          </div>
        )}

        {/* Reminder Tier Cadence */}
        <div className="pt-3 border-t border-outline flex flex-col gap-2">
          <span className="text-label-md text-on-surface">
            Automated reminder tiers
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { key: "remind48h" as const, label: "48 hours before" },
              { key: "remind24h" as const, label: "24 hours before" },
              { key: "remind2h" as const, label: "2 hours before" },
            ].map((tier) => (
              <label
                key={tier.key}
                className="min-h-[44px] px-3 py-2.5 rounded-sm bg-surface-canvas border border-outline-control flex items-center gap-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={preferences[tier.key]}
                  onChange={(e) =>
                    updatePreferences({ [tier.key]: e.target.checked })
                  }
                  className="w-5 h-5 rounded accent-primary"
                />
                <span className="text-label-md text-on-surface">
                  {tier.label}
                </span>
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Email Digest Fallback */}
      <label className="bg-surface border border-outline rounded-md p-5 flex items-center justify-between gap-4 cursor-pointer min-h-[44px]">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-sm bg-primary-container text-primary flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-title-md text-on-surface">
              Email digest fallback
            </span>
            <span className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
              Send daily summary to {currentUser.email}
            </span>
          </div>
        </div>
        <input
          type="checkbox"
          aria-label="Enable email digest fallback"
          checked={preferences.emailDigestEnabled}
          onChange={(e) =>
            updatePreferences({ emailDigestEnabled: e.target.checked })
          }
          className="w-5 h-5 rounded accent-primary shrink-0"
        />
      </label>

      {/* iOS Home Screen Install Guide Launcher */}
      <AppearanceSettings />

      <section className="bg-surface border border-outline rounded-md p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-sm bg-surface-container border border-outline text-on-surface flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-title-md text-on-surface">
              iPhone &amp; iPad installation guide
            </h2>
            <p className="text-body-sm text-on-surface-muted">
              Step-by-step instructions to install ClassPulse on iOS Safari.
            </p>
          </div>
        </div>
        <Button variant="secondary" onClick={() => setIosSheetOpen(true)}>
          Open iOS guide
        </Button>
      </section>

      {/* CR / GR / Admin Invite Sharing */}
      {canViewRoster && <InvitePanel showRotate={canManageAdmin} />}

      {/* Quick Links to Roster / Admin */}
      {(canViewRoster || canManageAdmin) && (
        <section className="bg-surface border border-outline rounded-md p-5 flex flex-col gap-3">
          <h2 className="text-title-md text-on-surface">Cohort management</h2>
          <div className="flex flex-wrap gap-2">
            {canViewRoster && (
              <Link
                href="/settings/roster"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-sm border border-outline-control bg-surface hover:bg-surface-container text-label-lg text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Users className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>View class roster</span>
              </Link>
            )}
            {canManageAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-primary-hover text-label-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Open class admin</span>
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Offline & Device Controls */}
      <section className="bg-surface border border-outline rounded-md p-5 flex flex-col gap-3">
        <div>
          <h2 className="text-title-md text-on-surface">
            Offline &amp; device snapshot
          </h2>
          <p className="text-body-sm text-on-surface-muted">
            {activeClass.id
              ? `Your latest ${activeClass.name} feed is cached in IndexedDB for offline viewing.`
              : "Join a class to cache your deadline feed for offline viewing."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {showDemoControls && (
            <Button
              variant={simulatedOffline ? "primary" : "secondary"}
              onClick={toggleSimulatedOffline}
            >
              <WifiOff className="w-4 h-4" aria-hidden="true" />
              <span>
                {simulatedOffline ? "Exit simulated offline" : "Simulate offline"}
              </span>
            </Button>
          )}
          <Link
            href="/offline"
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-sm border border-outline-control bg-surface hover:bg-surface-container text-label-lg text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Open offline view
          </Link>
          <Button variant="ghost" onClick={clearLocalOfflineCache}>
            Clear offline cache
          </Button>
          {showDemoControls && (
            <Button variant="ghost" onClick={resetDemoData}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset demo data</span>
            </Button>
          )}
        </div>
        {isOffline && (
          <p className="text-body-sm text-urgency-soon-text">
            Offline banner is currently active across the app.
          </p>
        )}
      </section>

      {/* Account & Sign Out */}
      <section className="bg-surface border border-outline rounded-md p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-label-lg text-on-surface">{currentUser.name}</p>
          <p className="text-body-sm text-on-surface-muted">{currentUser.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/join"
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-sm border border-outline-control bg-surface hover:bg-surface-container text-label-lg text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Join class
          </Link>
          <Button variant="danger" onClick={handleSignOut}>
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        </div>
      </section>

      <IosInstallPrompt
        open={iosSheetOpen}
        onClose={() => setIosSheetOpen(false)}
      />
    </div>
  );
}
