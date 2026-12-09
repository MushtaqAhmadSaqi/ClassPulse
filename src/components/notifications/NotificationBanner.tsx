"use client";

import React, { useState } from "react";
import { BellRing, Smartphone, X } from "lucide-react";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { IosInstallPrompt } from "@/components/notifications/IosInstallPrompt";
import { Button } from "@/components/ui/Button";

export function NotificationBanner() {
  const {
    pushStatus,
    requestBrowserPushPermission,
    installState,
    dismissIosGuide,
  } = usePushNotifications();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [iosSheetOpen, setIosSheetOpen] = useState(false);

  if (pushStatus === "enabled" || bannerDismissed) {
    return (
      <IosInstallPrompt
        open={iosSheetOpen}
        onClose={() => setIosSheetOpen(false)}
      />
    );
  }

  // Show iOS Safari Home Screen installation banner if applicable and not dismissed
  if (installState.isIosSafari && !installState.isDismissed) {
    return (
      <>
        <div className="cp-panel bg-primary-container/60 border-primary/25 p-3.5 sm:p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-md bg-surface border border-primary/20 text-primary flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-label-lg text-on-primary-container">
                Install ClassPulse for iOS reminders
              </p>
              <p className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
                Add to your Home Screen to enable 48h, 24h, and 2h alerts.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            <Button onClick={() => setIosSheetOpen(true)}>
              How to install
            </Button>
            <button
              type="button"
              onClick={dismissIosGuide}
              aria-label="Dismiss iOS install prompt"
              className="w-[44px] h-[44px] inline-flex items-center justify-center rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <IosInstallPrompt
          open={iosSheetOpen}
          onClose={() => setIosSheetOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="cp-panel p-3.5 sm:p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
          <BellRing className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-label-lg text-on-surface">
            {pushStatus === "blocked"
              ? "Notifications are blocked in your browser"
              : "Turn on deadline push alerts"}
          </p>
          <p className="text-body-sm text-on-surface-muted">
            {pushStatus === "blocked"
              ? "Allow notifications in site settings, or enable email digest fallback."
              : "Get notified 48h, 24h, and 2h before every deadline."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        {pushStatus !== "blocked" && (
          <Button onClick={requestBrowserPushPermission}>
            Enable reminders
          </Button>
        )}
        <button
          type="button"
          onClick={() => setBannerDismissed(true)}
          aria-label="Dismiss notification prompt"
          className="w-[44px] h-[44px] inline-flex items-center justify-center rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
