"use client";

import React, { useRef, useState } from "react";
import { Archive, RotateCcw, Trash2 } from "lucide-react";
import type { Deadline } from "@/types";
import { useClassPulse } from "@/context/ClassPulseContext";
import { useAssignments } from "@/hooks/useAssignments";
import { formatDueDatePKT } from "@/lib/dates";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function ClassActions() {
  const { activeClass, toggleArchiveClass, purgeDeadline } = useClassPulse();
  const { cancelledOnly } = useAssignments();
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [deadlineToPurge, setDeadlineToPurge] = useState<Deadline | null>(null);
  const [purgePending, setPurgePending] = useState(false);
  const [archivePending, setArchivePending] = useState(false);
  const cancelArchiveRef = useRef<HTMLButtonElement>(null);
  const cancelPurgeRef = useRef<HTMLButtonElement>(null);

  const isArchived = activeClass.status === "archived";

  return (
    <div className="flex flex-col gap-4">
      {/* Cancelled Deadlines Purge Queue (Admin-only) */}
      <section className="cp-panel p-5 flex flex-col gap-3">
        <div>
          <h2 className="text-title-md text-on-surface">
            Cancelled deadlines ({cancelledOnly.length})
          </h2>
          <p className="text-body-sm text-on-surface-muted">
            Soft-cancelled records stay hidden from the main feed while preserving
            old notification links. Admins may permanently purge records below.
          </p>
        </div>

        {cancelledOnly.length === 0 ? (
          <p className="text-body-sm text-on-surface-muted italic">
            No cancelled deadlines in {activeClass.name}.
          </p>
        ) : (
          <div className="divide-y divide-outline border border-outline rounded-sm">
            {cancelledOnly.map((dl) => (
              <div
                key={dl.id}
                className="p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-label-lg text-on-surface truncate">
                    {dl.title}
                  </p>
                  <p className="text-body-sm text-on-surface-muted tabular-nums">
                    {dl.course} · Was due {formatDueDatePKT(dl.dueAt)}
                  </p>
                </div>
                <Button
                  variant="danger"
                  onClick={() => setDeadlineToPurge(dl)}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Purge</span>
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Archive / Restore Cohort Card */}
      <section className="cp-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-title-md text-on-surface">
            {isArchived ? "Restore class" : "Archive class"}
          </h2>
          <p className="text-body-sm text-on-surface-muted">
            {isArchived
              ? "Re-enable enrollment and deadline publishing for this semester."
              : "Switch the semester feed to read-only mode and stop scheduled reminders."}
          </p>
        </div>

        <Button
          variant={isArchived ? "secondary" : "danger"}
          onClick={() => setConfirmArchiveOpen(true)}
        >
          {isArchived ? (
            <>
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Restore class</span>
            </>
          ) : (
            <>
              <Archive className="w-4 h-4" aria-hidden="true" />
              <span>Archive class</span>
            </>
          )}
        </Button>
      </section>

      <Modal
        open={Boolean(deadlineToPurge)}
        onClose={() => { if (!purgePending) setDeadlineToPurge(null); }}
        variant="modal"
        maxWidthClass="max-w-sm"
        title="Permanently purge deadline?"
        initialFocusRef={cancelPurgeRef}
      >
        <div className="p-5 flex flex-col gap-4">
          <p className="text-body-sm text-on-surface-muted">
            Permanently remove <strong>{deadlineToPurge?.title}</strong>? Old
            notification links pointing to this record will become unavailable.
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              loading={purgePending}
              onClick={async () => {
                if (purgePending || !deadlineToPurge) return;
                setPurgePending(true);
                try {
                  if (await purgeDeadline(deadlineToPurge.id) === false) return;
                  setDeadlineToPurge(null);
                } finally {
                  setPurgePending(false);
                }
              }}
            >
              Yes, purge permanently
            </Button>
            <Button
              ref={cancelPurgeRef}
              variant="secondary"
              disabled={purgePending}
              onClick={() => setDeadlineToPurge(null)}
            >
              Keep record
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmArchiveOpen}
        onClose={() => { if (!archivePending) setConfirmArchiveOpen(false); }}
        variant="modal"
        maxWidthClass="max-w-sm"
        title={isArchived ? `Restore ${activeClass.name}?` : `Archive ${activeClass.name}?`}
        initialFocusRef={cancelArchiveRef}
      >
        <div className="p-5 flex flex-col gap-4">
          <p className="text-body-sm text-on-surface-muted">
            {isArchived
              ? "Members will be able to publish and toggle deadlines again."
              : "Students keep read-only historical access, invite codes stop working, and all pending reminders are cancelled."}
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant={isArchived ? "primary" : "danger"}
              loading={archivePending}
              onClick={async () => {
                if (archivePending) return;
                setArchivePending(true);
                try {
                  if (await toggleArchiveClass(activeClass.id) === false) return;
                  setConfirmArchiveOpen(false);
                } finally {
                  setArchivePending(false);
                }
              }}
            >
              {isArchived ? "Confirm restore" : "Archive class"}
            </Button>
            <Button
              ref={cancelArchiveRef}
              variant="secondary"
              disabled={archivePending}
              onClick={() => setConfirmArchiveOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
