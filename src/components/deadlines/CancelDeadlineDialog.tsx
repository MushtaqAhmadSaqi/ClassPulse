"use client";

import React, { useId, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { Deadline } from "@/types";
import { useClassPulse } from "@/context/ClassPulseContext";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

export function CancelDeadlineDialog({
  open,
  onClose,
  deadline,
  onCancelled,
}: {
  open: boolean;
  onClose: () => void;
  deadline: Deadline;
  onCancelled?: () => void;
}) {
  const { activeClass, classes, cancelDeadline } = useClassPulse();
  const cohortName = classes.find((c) => c.id === deadline.classId)?.name ?? activeClass.name;
  const keepButtonRef = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const [pending, setPending] = useState(false);

  const handleConfirm = async () => {
    if (pending) return;
    setPending(true);
    const result = await cancelDeadline(deadline.id);
    setPending(false);
    if (result === false) return;
    onClose();
    onCancelled?.();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="responsive"
      maxWidthClass="md:max-w-[420px]"
      hideHeader
      labelledBy={headingId}
      initialFocusRef={keepButtonRef}
    >
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-status-cancelled-bg border border-status-cancelled-border text-status-cancelled-text flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id={headingId} className="text-title-lg text-on-surface [overflow-wrap:anywhere]">
              Cancel {deadline.title}?
            </h2>
            <p className="text-body-sm text-on-surface-muted">
              All queued 48h/24h/2h reminders will be withdrawn and{" "}
              {cohortName} will be notified that no submission is needed.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button variant="danger" loading={pending} onClick={handleConfirm} className="w-full">
            Yes, cancel deadline
          </Button>
          <Button
            ref={keepButtonRef}
            variant="secondary"
            onClick={onClose}
            className="w-full"
          >
            Keep deadline
          </Button>
        </div>
      </div>
    </Modal>
  );
}
