import React from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { sanitizeRedirectPath } from "@/lib/server/session";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next);

  return <AuthForm initialMode="signup" nextPath={nextPath} />;
}
