"use client";

import React, { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ExternalLink,
  PlusSquare,
  Share,
} from "lucide-react";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

export function IosInstallPrompt({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { requestBrowserPushPermission, dismissIosGuide } = usePushNotifications();
  const [step, setStep] = useState<"guide" | "installed">("guide");

  const handleClose = () => {
    setStep("guide");
    onClose();
  };

  const handleEnableReminders = async () => {
    await requestBrowserPushPermission();
    handleClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      variant="sheet"
      hideHeader={step === "installed"}
      headerClassName="cp-acrylic"
      title={step === "guide" ? "Add ClassPulse to Home Screen" : undefined}
      subtitle={
        step === "guide"
          ? "Required by iOS Safari to receive deadline push reminders."
          : undefined
      }
    >
      {step === "guide" ? (
        <div className="p-5 flex flex-col gap-4">
          <ol className="flex flex-col gap-3">
            <li className="p-3 rounded-lg bg-surface-canvas border border-outline flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Share className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="text-label-lg text-on-surface">
                  1. Tap Share in Safari
                </span>
                <span className="text-body-sm text-on-surface-muted">
                  Find the share icon at the bottom of your browser.
                </span>
              </div>
            </li>

            <li className="p-3 rounded-lg bg-surface-canvas border border-outline flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <PlusSquare className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="text-label-lg text-on-surface">
                  2. Tap Add to Home Screen
                </span>
                <span className="text-body-sm text-on-surface-muted">
                  Scroll down the share sheet and tap Add.
                </span>
              </div>
            </li>

            <li className="p-3 rounded-lg bg-surface-canvas border border-outline flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <ExternalLink className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="text-label-lg text-on-surface">
                  3. Open from Home Screen
                </span>
                <span className="text-body-sm text-on-surface-muted">
                  Launch the ClassPulse icon to turn on reminders.
                </span>
              </div>
            </li>
          </ol>

          <div className="flex flex-col gap-2">
            <Button onClick={() => setStep("installed")} className="w-full">
              I&apos;ve added it to my Home Screen
            </Button>
            <button
              type="button"
              onClick={() => {
                dismissIosGuide();
                handleClose();
              }}
              className="min-h-[44px] px-4 rounded-sm text-label-md text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Remind me in 7 days
            </button>
          </div>
        </div>
      ) : (
        <div className="p-6 text-center flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-status-done-bg border border-status-done-border text-status-done-text flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-xs">
            <h2 className="text-headline-md text-on-surface">
              ClassPulse is installed
            </h2>
            <p className="text-body-sm text-on-surface-muted">
              Get reminders 48 hours, 24 hours, and 2 hours before a deadline.
            </p>
          </div>
          <Button onClick={handleEnableReminders} className="w-full">
            <BellRing className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Enable reminders</span>
          </Button>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-4 rounded-sm text-label-md text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Skip for now
          </button>
        </div>
      )}
    </Modal>
  );
}
