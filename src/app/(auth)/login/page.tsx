import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { QueryAuthForm } from "@/components/auth/QueryForms";

export default function LoginPage() {
  return <Suspense fallback={<AuthForm initialMode="login" />}><QueryAuthForm mode="login" /></Suspense>;
}