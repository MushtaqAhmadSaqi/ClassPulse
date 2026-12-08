import React from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { sanitizeRedirectPath } from "@/lib/server/session";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next);
  const initialError =
    params.error === "oauth_failed"
      ? "Sign-in could not be completed. Please try again with your email and password."
      : undefined;

  return <AuthForm initialMode="login" nextPath={nextPath} initialError={initialError} />;
}
