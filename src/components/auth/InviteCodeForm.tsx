"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Link2 } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import { normalizeInviteCode } from "@/lib/validation/classes";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

export function InviteCodeForm({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const {
    hydrated,
    currentUser,
    activeClass,
    activeMembers,
    classes,
    joinByInviteCode,
  } = useClassPulse();
  const [code, setCode] = useState(() => normalizeInviteCode(initialCode));
  const [error, setError] = useState<string>("");

  const prefilledClass =
    hydrated && initialCode
      ? classes.find(
          (c) =>
            c.status === "active" &&
            normalizeInviteCode(c.inviteCode) === normalizeInviteCode(initialCode)
        )
      : null;

  const hasActiveEnrollment =
    hydrated &&
    activeClass.status === "active" &&
    activeMembers.some((member) => member.userId === currentUser.id);

  const [busy, setBusy] = useState(false);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const res = await joinByInviteCode(code);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError("");
    router.push("/dashboard");
  };

  return (
    <div className="w-full max-w-[480px] mx-auto px-4 py-10">
      <div className="bg-surface border border-outline rounded-lg p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="mb-1 grid size-12 place-items-center rounded-lg bg-accent-container text-accent">
            <Link2 className="size-6" aria-hidden="true" />
          </div>
          <h1 className="cp-page-title">Join your class</h1>
          <p className="text-body-sm text-on-surface-muted">
            Enter the invite code shared by your class representative.
          </p>
        </div>

        {prefilledClass && (
          <div className="p-3 rounded-md bg-primary-container border border-primary/25 flex items-center gap-2.5">
            <Link2 className="w-[18px] h-[18px] text-primary shrink-0" aria-hidden="true" />
            <p className="text-body-sm text-on-primary-container">
              Prefilled from your invite link for{" "}
              <strong>
                {prefilledClass.name} · {prefilledClass.semester}
              </strong>
              .
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Invite code"
            mono
            autoComplete="off"
            placeholder="BSCS5A2027"
            value={code}
            onChange={(e) => {
              setCode(normalizeInviteCode(e.target.value));
              setError("");
            }}
            hint="8–12 character code (e.g., BSCS5A2027)"
            error={error}
            required
          />

          <Button type="submit" loading={busy} className="w-full">
            Join class
          </Button>

          {(error || hasActiveEnrollment) && (
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {hasActiveEnrollment
                ? `Return to ${activeClass.name} deadlines`
                : "Return to deadlines"}
            </Link>
          )}
        </form>

        <div className="pt-3 border-t border-outline flex items-center justify-between gap-2">
          <span className="text-body-sm text-on-surface-muted truncate">
            {hydrated ? `Signed in as ${currentUser.name}` : "Checking account…"}
          </span>
          <Link
            href="/login"
            className="inline-flex items-center min-h-[44px] px-2 -mr-2 rounded-sm text-label-md text-primary hover:underline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Switch account
          </Link>
        </div>
      </div>
    </div>
  );
}
