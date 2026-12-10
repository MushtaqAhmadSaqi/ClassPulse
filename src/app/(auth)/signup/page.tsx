import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { QueryAuthForm } from "@/components/auth/QueryForms";

export default function SignupPage() {
  return <Suspense fallback={<AuthForm initialMode="signup" />}><QueryAuthForm mode="signup" /></Suspense>;
}