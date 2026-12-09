"use client";

import React, { useRef, useState } from "react";
import { Check, Copy, Link2, RefreshCw } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function InvitePanel({ showRotate = false }: { showRotate?: boolean }) {
  const { activeClass, rotateInviteCode, pushToast } = useClassPulse();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false);
  const [pendingRotate, setPendingRotate] = useState(false);
  const cancelRotateRef = useRef<HTMLButtonElement>(null);

  const isArchived = activeClass.status === "archived";

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeClass.inviteCode);
      setCopiedCode(true);
      pushToast({ title: `Copied ${activeClass.inviteCode}` });
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      pushToast({ title: "Copy unavailable", variant: "error" });
    }
  };

  const copyLink = async () => {
    try {
      const link = `${window.location.origin}/join?code=${encodeURIComponent(
        activeClass.inviteCode
      )}`;
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      pushToast({ title: "Invite link copied" });
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      pushToast({ title: "Copy unavailable", variant: "error" });
    }
  };

  return (
    <section className="cp-panel flex flex-wrap items-center justify-between gap-4 p-5">
      <div className="flex flex-col gap-1 min-w-0">
        <h2 className="text-title-md text-on-surface">Class invite code</h2>
        <p className="text-body-sm text-on-surface-muted">
          {isArchived
            ? "Enrollment is closed because this class is archived."
            : `Share this code or invite link with students in ${activeClass.name}.`}
        </p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="px-3.5 py-1.5 rounded-sm bg-surface-subtle border border-outline-control font-mono text-mono-code tracking-wider text-on-surface">
            {activeClass.inviteCode}
          </span>
          {(copiedCode || copiedLink) && (
            <span className="text-label-md text-status-done-text">Copied!</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          onClick={copyCode}
          disabled={isArchived}
        >
          {copiedCode ? (
            <Check className="w-4 h-4 text-status-done-text" aria-hidden="true" />
          ) : (
            <Copy className="w-4 h-4" aria-hidden="true" />
          )}
          <span>Copy code</span>
        </Button>

        <Button
          variant="secondary"
          onClick={copyLink}
          disabled={isArchived}
        >
          <Link2 className="w-4 h-4" aria-hidden="true" />
          <span>Copy link</span>
        </Button>

        {showRotate && (
          <Button
            variant="danger"
            onClick={() => setConfirmRotateOpen(true)}
            disabled={isArchived}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Rotate</span>
          </Button>
        )}
      </div>

      <Modal
        open={confirmRotateOpen}
        onClose={() => { if (!pendingRotate) setConfirmRotateOpen(false); }}
        variant="modal"
        maxWidthClass="max-w-sm"
        title="Rotate invite code?"
        initialFocusRef={cancelRotateRef}
      >
        <div className="p-5 flex flex-col gap-4">
          <p className="text-body-sm text-on-surface-muted">
            Generating a new invite code for{" "}
            <strong>{activeClass.name}</strong> will immediately invalidate{" "}
            <span className="font-mono">{activeClass.inviteCode}</span> and any
            previously shared invite links.
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              loading={pendingRotate}
              onClick={async () => {
                if (pendingRotate) return;
                setPendingRotate(true);
                try {
                  await rotateInviteCode(activeClass.id);
                  setConfirmRotateOpen(false);
                } catch (error) {
                  pushToast({
                    title: "Could not rotate invite code",
                    description: error instanceof Error ? error.message : "Please try again.",
                    variant: "error",
                  });
                } finally {
                  setPendingRotate(false);
                }
              }}
            >
              Rotate invite code
            </Button>
            <Button
              ref={cancelRotateRef}
              variant="secondary"
              disabled={pendingRotate}
              onClick={() => setConfirmRotateOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
