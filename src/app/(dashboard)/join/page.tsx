import { Suspense } from "react";
import { InviteCodeForm } from "@/components/auth/InviteCodeForm";
import { QueryInviteCodeForm } from "@/components/auth/QueryForms";

export default function JoinClassPage() {
  return <Suspense fallback={<InviteCodeForm />}><QueryInviteCodeForm /></Suspense>;
}