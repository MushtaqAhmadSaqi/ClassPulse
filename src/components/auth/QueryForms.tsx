"use client";

import { useSearchParams } from "next/navigation";
import { AuthForm, type AuthMode } from "@/components/auth/AuthForm";
import { InviteCodeForm } from "@/components/auth/InviteCodeForm";
import { sanitizeRedirectPath } from "@/lib/redirectPath";

export function QueryAuthForm({ mode }: { mode: AuthMode }) {
  const params = useSearchParams();
  const nextPath = sanitizeRedirectPath(params.get("next"));
  const error = params.get("error");
  const initialError = mode === "login" && error === "oauth_failed"
    ? "Sign-in could not be completed. Please try again with your email and password."
    : mode === "verify" && error === "expired_or_invalid"
      ? "That verification link is invalid or has expired. Sign in or request a new verification email."
      : undefined;

  return <AuthForm key={`${mode}:${nextPath}:${error}`} initialMode={mode} nextPath={nextPath} initialError={initialError} />;
}

export function QueryInviteCodeForm() {
  const params = useSearchParams();
  const code = params.get("code") ?? params.get("invite") ?? "";
  return <InviteCodeForm key={code} initialCode={code} />;
}
