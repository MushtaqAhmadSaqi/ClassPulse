import React from "react";
import { AppShell } from "@/components/layout/ClassHeader";

export default function DashboardGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
