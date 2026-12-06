"use client";

import { useClassPulse } from "@/context/ClassPulseContext";

export function useUserRole() {
  const { currentRole, activeClass } = useClassPulse();
  const isArchived = activeClass.status === "archived";

  const isAdmin = currentRole === "admin";
  const isRepresentative = currentRole === "cr" || currentRole === "gr";
  const canPublish = (isAdmin || isRepresentative) && !isArchived;
  const canViewRoster = isAdmin || isRepresentative;
  const canManageAdmin = isAdmin;

  return {
    role: currentRole,
    isAdmin,
    isRepresentative,
    canPublish,
    canViewRoster,
    canManageAdmin,
    isArchived,
  };
}
