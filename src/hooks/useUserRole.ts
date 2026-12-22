"use client";

import { useClassPulse } from "@/context/ClassPulseContext";
import { getPermissions } from "@/lib/permissions";

export function useUserRole() {
  const { currentRole, activeClass, isOffline } = useClassPulse();

  return getPermissions({
    role: currentRole,
    classStatus: activeClass.status,
    isOffline,
  });
}
