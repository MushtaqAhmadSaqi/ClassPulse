import React from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const initialError =
    params.error === "expired_or_invalid"
      ? "That verification link is invalid or has expired. Sign in or request a new verification email."
      : undefined;

  return <AuthForm initialMode="verify" initialError={initialError} />;
}
