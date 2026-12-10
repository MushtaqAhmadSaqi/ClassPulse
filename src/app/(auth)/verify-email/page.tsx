import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { QueryAuthForm } from "@/components/auth/QueryForms";

export default function VerifyEmailPage() {
  return <Suspense fallback={<AuthForm initialMode="verify" />}><QueryAuthForm mode="verify" /></Suspense>;
}