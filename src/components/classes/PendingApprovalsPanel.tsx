"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, UserX } from "lucide-react";
import type { UserRole } from "@/types";
import { useClassPulse } from "@/context/ClassPulseContext";
import { formatShortDateTimePKT } from "@/lib/dates";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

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
        description: `Added to ${activeClass.name} as ${role.toUpperCase()}.`,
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
        <p role="status" className="p-5 text-body-sm text-on-surface-muted">
          Checking pending accounts…
        </p>
      ) : pending.length === 0 ? (
        <p className="p-5 text-body-sm text-on-surface-muted italic">
          No accounts waiting for approval right now.
        </p>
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
                  <select
                    aria-label={`Assign role for ${item.name}`}
                    value={selectedRole}
                    disabled={isArchived || Boolean(busyUserId)}
                    onChange={(e) =>
                      setRoleByUser((prev) => ({
                        ...prev,
                        [item.id]: e.target.value as UserRole,
                      }))
                    }
                    className="min-h-[44px] px-3 py-1.5 rounded-sm bg-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  >
                    <option value="student">Student</option>
                    <option value="cr">CR</option>
                    <option value="gr">GR</option>
                    <option value="admin">Admin</option>
                  </select>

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
