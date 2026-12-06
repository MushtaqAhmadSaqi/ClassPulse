import React from "react";
import { InviteCodeForm } from "@/components/auth/InviteCodeForm";

export default async function JoinClassPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; invite?: string }>;
}) {
  const params = await searchParams;
  const code = params.code ?? params.invite ?? "";

  return <InviteCodeForm key={code} initialCode={code} />;
}
