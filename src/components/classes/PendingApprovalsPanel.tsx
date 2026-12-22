"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, UserX } from "lucide-react";
import type { UserRole } from "@/types";
import { useClassPulse } from "@/context/ClassPulseContext";
import { formatShortDateTimePKT } from "@/lib/dates";
import { ASSIGNABLE_ROLE_OPTIONS, formatRoleLabel } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";

export interface PendingAccount {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  requestedCode?: string;
}

export function PendingApprovalsPanel() {
  const { activeClass, pushToast, refreshSession } = useClassPulse();
  const [pending, setPending] = useState<PendingAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [roleByUser, setRoleByUser] = useState<Record<string, UserRole>>({});
  const [declineCandidate, setDeclineCandidate] = useState<PendingAccount | null>(null);
  const keepRequestRef = useRef<HTMLButtonElement>(null);
  const refreshButton = useRef<HTMLButtonElement>(null);

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const isArchived = activeClass.status === "archived";

  const loadPending = useCallback(async () => {
    if (!activeClass.id || isDemo) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/classes/${activeClass.id}/pending`, {
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Could not load pending accounts."
        );
      }
      setPending(Array.isArray(result.pending) ? result.pending : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load pending accounts."
      );
    } finally {
      setLoading(false);
    }
  }, [activeClass.id, isDemo]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadPending(), 0);
    return () => window.clearTimeout(timer);
  }, [loadPending]);

  const handleApprove = async (item: PendingAccount) => {
    if (busyUserId || isArchived) return;
    const role = roleByUser[item.id] ?? "student";
    setBusyUserId(item.id);
    try {
      const response = await fetch(`/api/classes/${activeClass.id}/pending`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: item.id, role }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Could not approve account."
        );
      }
      setPending((prev) => prev.filter((p) => p.id !== item.id));
      await refreshSession();
      pushToast({
        title: `Approved ${item.name}`,
        description: `Added to ${activeClass.name} as ${formatRoleLabel(role)}.`,
        variant: "success",
      });
    } catch (err) {
      pushToast({
        title: "Approval failed",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDecline = async (item: PendingAccount) => {
    if (busyUserId || isArchived) return;
    setBusyUserId(item.id);
    try {
      const response = await fetch(`/api/classes/${activeClass.id}/pending`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: item.id }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Could not decline account."
        );
      }
      setPending((prev) => prev.filter((p) => p.id !== item.id));
      setDeclineCandidate(null);
      window.requestAnimationFrame(() => refreshButton.current?.focus());
      pushToast({
        title: `Declined ${item.name}`,
        description: "The pending signup was removed.",
      });
    } catch (err) {
      pushToast({
        title: "Could not decline account",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <section className="cp-panel">
      <div className="px-5 py-4 border-b border-outline flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-title-md text-on-surface">
            Pending account approvals ({pending.length})
          </h2>
          <p className="text-body-sm text-on-surface-muted">
            Verify newly registered students and add them directly to{" "}
            {activeClass.name}.
          </p>
        </div>

        <Button
          ref={refreshButton}
          variant="secondary"
          onClick={() => void loadPending()}
          disabled={loading || Boolean(busyUserId) || !activeClass.id || isDemo}
        >
          <RefreshCw
            className={`w-4 h-4 ${loading ? "motion-safe:animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="p-5 text-body-sm text-status-cancelled-text"
        >
          {error}
        </p>
      ) : loading && pending.length === 0 ? (
        <div role="status" className="p-5 flex flex-col gap-3">
          <span className="sr-only">Checking pending accounts…</span>
          {[1, 2].map((i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-3 py-1">
              <div className="flex flex-col gap-1.5">
                <div className="h-4 w-36 rounded-sm bg-surface-container cp-skeleton-pulse" />
                <div className="h-3.5 w-52 rounded-sm bg-surface-container cp-skeleton-pulse" />
              </div>
              <div className="h-[44px] w-44 rounded-sm bg-surface-container cp-skeleton-pulse" />
            </div>
          ))}
        </div>
      ) : pending.length === 0 ? (
        <div className="p-5 flex items-center gap-2 text-body-sm text-on-surface-muted">
          <CheckCircle2 className="size-4 shrink-0 text-status-done-text" aria-hidden="true" />
          <span>No accounts waiting for approval right now.</span>
        </div>
      ) : (
        <div className="divide-y divide-outline">
          {pending.map((item) => {
            const selectedRole = roleByUser[item.id] ?? "student";
            const busy = busyUserId === item.id;
            return (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="w-full min-w-0 md:w-auto md:flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-label-lg text-on-surface [overflow-wrap:anywhere]">
                      {item.name}
                    </p>
                    {item.requestedCode && (
                      <span className="px-2 py-0.5 rounded-sm bg-primary-container text-primary font-mono text-label-sm">
                        Code: {item.requestedCode}
                      </span>
                    )}
                  </div>
                  <p className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
                    {item.email} · Requested {formatShortDateTimePKT(item.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    aria-label={`Assign role for ${item.name}`}
                    value={selectedRole}
                    disabled={isArchived || Boolean(busyUserId)}
                    onChange={(e) =>
                      setRoleByUser((prev) => ({
                        ...prev,
                        [item.id]: e.target.value as UserRole,
                      }))
                    }
                    containerClassName="w-28"
                  >
                    {ASSIGNABLE_ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>

                  <Button
                    onClick={() => void handleApprove(item)}
                    disabled={isArchived || Boolean(busyUserId)}
                    loading={busy}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Approve &amp; add</span>
                  </Button>

                  <Button
                    variant="secondary"
                    onClick={() => setDeclineCandidate(item)}
                    disabled={isArchived || Boolean(busyUserId)}
                  >
                    <UserX className="w-4 h-4" aria-hidden="true" />
                    <span>Decline</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Modal
        open={declineCandidate !== null}
        onClose={() => { if (!busyUserId) setDeclineCandidate(null); }}
        title="Decline account request?"
        initialFocusRef={keepRequestRef}
        footer={(
          <div className="flex flex-wrap justify-end gap-2">
            <Button ref={keepRequestRef} variant="secondary" disabled={Boolean(busyUserId)} onClick={() => setDeclineCandidate(null)}>Keep request</Button>
            <Button variant="danger" loading={Boolean(busyUserId)} onClick={() => { if (declineCandidate) void handleDecline(declineCandidate); }}>Decline request</Button>
          </div>
        )}
      >
        <p className="p-5 text-body-md text-on-surface-muted">This removes the pending signup for <strong className="text-on-surface [overflow-wrap:anywhere]">{declineCandidate?.name}</strong>.</p>
      </Modal>
    </section>
  );
}
