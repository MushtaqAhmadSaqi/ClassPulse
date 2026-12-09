"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { useClassPulse } from "@/context/ClassPulseContext";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/validation/auth";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Brand } from "@/components/ui/Brand";
import { getSupabaseBrowserClient } from "@/lib/supabaseBrowser";

export type AuthMode =
  | "login"
  | "signup"
  | "forgot"
  | "verify"
  | "reset";

function maskEmail(raw: string): string {
  const trimmed = raw.trim();
  const at = trimmed.indexOf("@");
  if (at <= 0 || at === trimmed.length - 1) return "your email";
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export function AuthForm({
  initialMode,
  nextPath = "/dashboard",
  initialError,
}: {
  initialMode: AuthMode;
  nextPath?: string;
  initialError?: string;
}) {
  const router = useRouter();
  const { signInWithEmail, signUpAccount, switchPersona, pushToast } =
    useClassPulse();

  const showDemoControls = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(() =>
    showDemoControls ? "zainab.tariq@nu.edu.pk" : ""
  );
  const [password, setPassword] = useState(() =>
    showDemoControls ? "••••••••••" : ""
  );
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>(
    initialError ? { form: initialError } : {}
  );
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"email" | "google" | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const previousMode = useRef(mode);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = busyAction !== null;

  useEffect(() => {
    if (mode !== previousMode.current) headingRef.current?.focus();
    previousMode.current = mode;
  }, [mode]);

  const switchMode = (next: AuthMode) => {
    if (busy) return;
    setMode(next);
    setErrors({});
    setInfoMessage(null);
  };

  const finishSignIn = (path: string) => window.location.assign(path);
  const authError = (error: unknown) => {
    const raw =
      error instanceof Error
        ? error.message
        : "Unable to connect. Please try again.";
    const message = /unsupported provider|provider is not enabled/i.test(raw)
      ? "Google sign-in is not enabled yet. Please sign in with your email and password."
      : /email not confirmed/i.test(raw)
      ? "Your account is waiting for Class Admin approval. Try signing in again once your class admin has approved it."
      : /failed to fetch|load failed|networkerror/i.test(raw)
      ? "Network error — unable to reach ClassPulse. Please check your internet connection and try again."
      : raw;
    setErrors({ form: message });
  };

  const focusFirstInvalid = () => {
    window.requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
    });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) {
        const k = String(i.path[0] ?? "form");
        if (!next[k]) next[k] = i.message;
      }
      setErrors(next);
      focusFirstInvalid();
      return;
    }
    setBusyAction("email");
    setErrors({});
    try {
      if (showDemoControls) { signInWithEmail(parsed.data.email); router.push(nextPath); return; }
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: parsed.data.email.trim().toLowerCase(),
          password: parsed.data.password,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Unable to sign in. Please try again."
        );
      }
      finishSignIn(nextPath);
    } catch (error) { authError(error); } finally { setBusyAction(null); }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = signupSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) {
        const k = String(i.path[0] ?? "form");
        if (!next[k]) next[k] = i.message;
      }
      setErrors(next);
      focusFirstInvalid();
      return;
    }
    setBusyAction("email");
    setErrors({});
    try {
      if (showDemoControls) signUpAccount(parsed.data.name, parsed.data.email);
      else {
        const nextUrl = new URL(nextPath, "http://local");
        const inviteCode =
          nextUrl.searchParams.get("code") || nextUrl.searchParams.get("invite") || "";
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: parsed.data.name,
            email: parsed.data.email.toLowerCase(),
            password: parsed.data.password,
            ...(inviteCode ? { inviteCode } : {}),
          }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            typeof result.error === "string"
              ? result.error
              : "Unable to create account. Please try again."
          );
        }
      }
      setVerificationSent(true);
      setMode("verify");
    } catch (error) { authError(error); } finally { setBusyAction(null); }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setErrors({ email: parsed.error.issues[0]?.message ?? "Invalid email" });
      focusFirstInvalid();
      return;
    }
    setBusyAction("email");
    setErrors({});
    try {
      if (!showDemoControls) {
        const response = await fetch("/api/auth/forgot-password", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: parsed.data.email.trim().toLowerCase() }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            typeof result.error === "string"
              ? result.error
              : "Unable to send recovery email. Please try again."
          );
        }
      }
      setInfoMessage(
        `If an account exists for ${parsed.data.email}, we sent a password recovery link.`
      );
    } catch (error) { authError(error); } finally { setBusyAction(null); }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues) {
        const k = String(i.path[0] ?? "form");
        if (!next[k]) next[k] = i.message;
      }
      setErrors(next);
      focusFirstInvalid();
      return;
    }
    setBusyAction("email");
    setErrors({});
    try {
      if (!showDemoControls) {
        const response = await fetch("/api/auth/reset-password", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            typeof result.error === "string"
              ? result.error
              : "Unable to update password. Please try again."
          );
        }
      }
      pushToast({
        title: "Password updated",
        description: "You can now continue to your class feed.",
        variant: "success",
      });
      finishSignIn("/dashboard");
    } catch (error) { authError(error); } finally { setBusyAction(null); }
  };

  return (
    <div className="w-full max-w-[420px] mx-auto flex flex-col gap-5">
      {/* Wordmark */}
      <Brand />
      {errors.form && (
        <div
          role="alert"
          className="p-3.5 rounded-md bg-status-cancelled-bg border border-status-cancelled-border text-body-sm text-status-cancelled-text flex items-start gap-2.5"
        >
          <AlertCircle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errors.form}</span>
        </div>
      )}

      {/* Mode Switcher Pills (demo mode only) */}
      {showDemoControls && (
        <div
          role="group"
          aria-label="Auth screen state"
          className="flex flex-wrap items-center justify-center gap-1.5"
        >
          {(
            [
              { id: "login", label: "Sign in" },
              { id: "signup", label: "Create account" },
              { id: "forgot", label: "Reset password" },
              { id: "verify", label: "Pending approval" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={mode === tab.id}
              onClick={() => switchMode(tab.id)}
              className={`min-h-[44px] px-3.5 rounded-sm text-label-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${mode === tab.id
                ? "cp-selected"
                : "bg-surface text-on-surface-muted border-outline-control hover:text-on-surface"
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {mode === "login" && (
        <section className="cp-panel flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex flex-col gap-1">
            <h1 ref={headingRef} tabIndex={-1} className="text-headline-lg text-on-surface focus:outline-none">
              Sign in to ClassPulse
            </h1>
            <p className="text-body-sm text-on-surface-muted">
              Check your class deadlines in one place.
            </p>
          </div>

          <Button
            variant="secondary"
            loading={busyAction === "google"}
            disabled={busy}
            onClick={async () => {
              if (showDemoControls) { switchPersona("user-zainab"); router.push(nextPath); return; }
              setBusyAction("google");
              try {
                const { data, error } = await getSupabaseBrowserClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}` } });
                if (error) throw error;
                if (data.url) window.location.assign(data.url);
              } catch (error) { authError(error); } finally { setBusyAction(null); }
            }}
            className="w-full"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </Button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-outline" />
            <span className="text-label-md text-on-surface-muted">or</span>
            <div className="h-px flex-1 bg-outline" />
          </div>

          <form ref={formRef} onSubmit={handleLogin} noValidate className="flex flex-col gap-3">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@university.edu.pk"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((p) => ({ ...p, email: "" }));
              }}
              error={errors.email}
              required
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              labelAction={
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="min-h-[44px] px-1.5 -my-2 inline-flex items-center rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Forgot password?
                </button>
              }
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((p) => ({ ...p, password: "" }));
              }}
              error={errors.password}
              required
            />

            <Button type="submit" loading={busyAction === "email"} disabled={busy} className="w-full mt-1">
              Sign in
            </Button>
          </form>

          <p className="text-center text-body-sm text-on-surface-muted">
            New to ClassPulse?{" "}
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className="min-h-[44px] px-1.5 inline-flex items-center rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Create account
            </button>
          </p>
        </section>
      )}

      {mode === "signup" && (
        <section className="cp-panel flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex flex-col gap-1">
            <h1 ref={headingRef} tabIndex={-1} className="text-headline-lg text-on-surface focus:outline-none">
              Create your account
            </h1>
            <p className="text-body-sm text-on-surface-muted">
              Join your cohort with your university email.
            </p>
          </div>

          <form ref={formRef} onSubmit={handleSignup} noValidate className="flex flex-col gap-3">
            <Input
              label="Full name"
              autoComplete="name"
              placeholder="e.g., Zainab Tariq"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((p) => ({ ...p, name: "" }));
              }}
              error={errors.name}
              required
            />
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@university.edu.pk"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((p) => ({ ...p, email: "" }));
              }}
              error={errors.email}
              required
            />
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              hint="Use at least 8 characters."
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((p) => ({ ...p, password: "" }));
              }}
              error={errors.password}
              required
            />
            <Button type="submit" loading={busyAction === "email"} disabled={busy} className="w-full mt-1">
              Create account
            </Button>
          </form>

          <p className="text-center text-body-sm text-on-surface-muted">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="min-h-[44px] px-1.5 inline-flex items-center rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Sign in
            </button>
          </p>
        </section>
      )}

      {mode === "forgot" && (
        <section className="cp-panel flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex flex-col gap-1">
            <h1 ref={headingRef} tabIndex={-1} className="text-headline-lg text-on-surface focus:outline-none">Reset password</h1>
            <p className="text-body-sm text-on-surface-muted">
              Enter your email to receive a password reset link.
            </p>
          </div>

          {infoMessage && (
            <div
              role="status"
              className="p-3 rounded-md bg-status-done-bg border border-status-done-border text-body-sm text-status-done-text flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form ref={formRef} onSubmit={handleForgot} noValidate className="flex flex-col gap-3">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@university.edu.pk"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors({});
              }}
              error={errors.email}
              required
            />
            <Button type="submit" loading={busyAction === "email"} disabled={busy} className="w-full">
              Send reset link
            </Button>
          </form>

          <div className="flex items-center justify-between text-label-md">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="min-h-[44px] px-1.5 -ml-1.5 inline-flex items-center rounded-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Back to sign in
            </button>
            {showDemoControls && <button
              type="button"
              onClick={() => switchMode("reset")}
              className="min-h-[44px] px-1.5 -mr-1.5 inline-flex items-center rounded-sm text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Enter new password →
            </button>}
          </div>
        </section>
      )}

      {mode === "verify" && (
        <section className="cp-panel flex flex-col items-center gap-4 p-5 text-center sm:p-7">
          <div className="grid size-12 place-items-center rounded-lg border border-outline bg-primary-container text-primary">
            <Clock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 ref={headingRef} tabIndex={-1} className="text-headline-lg text-on-surface focus:outline-none">
              {verificationSent
                ? "Account created — waiting for approval"
                : "Waiting for admin approval"}
            </h1>
            <p className="text-body-sm text-on-surface-muted">
              {verificationSent ? (
                <>
                  Your account (<strong>{maskEmail(email)}</strong>) has been
                  created. You will be added to your class shortly — please wait
                  while your Class Admin verifies your account, then sign in.
                </>
              ) : (
                <>
                  New accounts are verified by your Class Admin before class
                  access is enabled. Please wait until you are approved, then
                  sign in.
                </>
              )}
            </p>
          </div>
          <div className="flex flex-col gap-2 w-full">
            <Button onClick={() => switchMode("login")}>
              Go to sign in
            </Button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className="min-h-[44px] px-3 rounded-sm text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Use a different email
            </button>
          </div>
        </section>
      )}

      {mode === "reset" && (
        <section className="cp-panel flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex flex-col gap-1">
            <h1 ref={headingRef} tabIndex={-1} className="text-headline-lg text-on-surface focus:outline-none">
              Set new password
            </h1>
            <p className="text-body-sm text-on-surface-muted">
              Choose a new password for {maskEmail(email)}.
            </p>
          </div>
          <form ref={formRef} onSubmit={handleReset} noValidate className="flex flex-col gap-3">
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              hint="Use at least 8 characters."
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((p) => ({ ...p, password: "" }));
              }}
              error={errors.password}
              required
            />
            <Input
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setErrors((p) => ({ ...p, confirmPassword: "" }));
              }}
              error={errors.confirmPassword}
              required
            />
            <Button type="submit" loading={busyAction === "email"} disabled={busy} className="w-full">
              Save new password
            </Button>
          </form>
          <div className="flex items-center justify-between text-label-md">
            <button
              type="button"
              onClick={() => switchMode("forgot")}
              className="min-h-[44px] px-1.5 -ml-1.5 inline-flex items-center rounded-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Request new link
            </button>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="min-h-[44px] px-1.5 -mr-1.5 inline-flex items-center rounded-sm text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Back to sign in
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
