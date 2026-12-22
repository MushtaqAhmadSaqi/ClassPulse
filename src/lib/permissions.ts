import type { ClassLifecycle, DeadlineLifecycle, UserRole } from "@/types";

export const USER_ROLES = [
  "student",
  "teacher",
  "cr",
  "gr",
  "admin",
] as const satisfies readonly UserRole[];

export const MANAGER_ROLES = [
  "teacher",
  "cr",
  "gr",
  "admin",
] as const satisfies readonly UserRole[];

export const ADMIN_ROLES = ["admin"] as const satisfies readonly UserRole[];

export type AccessLevel = "manager" | "student";

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  student: "Student",
  teacher: "Teacher",
  cr: "CR",
  gr: "GR",
  admin: "Admin",
};

/** Ordered options for Admin role-assignment <Select> menus */
export const ASSIGNABLE_ROLE_OPTIONS: ReadonlyArray<{
  value: UserRole;
  label: string;
}> = [
  { value: "student", label: ROLE_LABELS.student },
  { value: "teacher", label: ROLE_LABELS.teacher },
  { value: "cr", label: ROLE_LABELS.cr },
  { value: "gr", label: ROLE_LABELS.gr },
  { value: "admin", label: ROLE_LABELS.admin },
];

export function formatRoleLabel(role: UserRole | null | undefined): string {
  if (!role) return ROLE_LABELS.student;
  return ROLE_LABELS[role] ?? ROLE_LABELS.student;
}

export function isManagerRole(
  role: UserRole | null | undefined
): role is "teacher" | "cr" | "gr" | "admin" {
  return Boolean(role && (MANAGER_ROLES as readonly string[]).includes(role));
}

export function isAdminRole(role: UserRole | null | undefined): role is "admin" {
  return role === "admin";
}

export function getAccessLevel(role: UserRole | null | undefined): AccessLevel {
  return isManagerRole(role) ? "manager" : "student";
}

export interface PermissionContext {
  classStatus?: ClassLifecycle;
  isOffline?: boolean;
  deadlineLifecycle?: DeadlineLifecycle;
}

/** Create, edit, reschedule, or soft-cancel deadlines in an active online class */
export function canManageDeadlines(
  role: UserRole | null | undefined,
  ctx: PermissionContext = {}
): boolean {
  const active = (ctx.classStatus ?? "active") === "active";
  const online = !ctx.isOffline;
  const deadlineEditable = (ctx.deadlineLifecycle ?? "active") === "active";
  return isManagerRole(role) && active && online && deadlineEditable;
}

/** View read-only cohort roster and active invite code panel */
export function canViewClassRoster(role: UserRole | null | undefined): boolean {
  return isManagerRole(role);
}

/** Access /admin governance view and perform non-archived-gated admin actions (restore, purge, create class) */
export function canAdministerClass(role: UserRole | null | undefined): boolean {
  return isAdminRole(role);
}

/** Perform active-class admin mutations: approve members, assign roles, remove members, rotate invites */
export function canMutateActiveClassAdmin(
  role: UserRole | null | undefined,
  ctx: Pick<PermissionContext, "classStatus" | "isOffline"> = {}
): boolean {
  return (
    isAdminRole(role) &&
    (ctx.classStatus ?? "active") === "active" &&
    !ctx.isOffline
  );
}

/** Permanently delete a soft-cancelled deadline record */
export function canPurgeCancelledDeadline(
  role: UserRole | null | undefined,
  deadlineLifecycle: DeadlineLifecycle,
  ctx: Pick<PermissionContext, "isOffline"> = {}
): boolean {
  return isAdminRole(role) && deadlineLifecycle === "cancelled" && !ctx.isOffline;
}

/** Toggle personal private completion on an active deadline in an active class */
export function canTrackPersonalCompletion(
  role: UserRole | null | undefined,
  ctx: PermissionContext = {}
): boolean {
  return (
    Boolean(role) &&
    (ctx.classStatus ?? "active") === "active" &&
    (ctx.deadlineLifecycle ?? "active") === "active" &&
    !ctx.isOffline
  );
}

export interface EvaluatedPermissions {
  role: UserRole;
  roleLabel: string;
  accessLevel: AccessLevel;
  isManager: boolean;
  isAdmin: boolean;
  isStudent: boolean;
  isRepresentative: boolean;
  isTeacher: boolean;
  isArchived: boolean;
  isOffline: boolean;
  canPublish: boolean;
  canManageDeadlines: boolean;
  canViewRoster: boolean;
  canManageAdmin: boolean;
  canMutateAdmin: boolean;
  canToggleCompletion: boolean;
}

export function getPermissions(params: {
  role: UserRole | null | undefined;
  classStatus?: ClassLifecycle;
  isOffline?: boolean;
}): EvaluatedPermissions {
  const resolvedRole: UserRole = params.role ?? "student";
  const isArchived = (params.classStatus ?? "active") !== "active";
  const isOffline = Boolean(params.isOffline);
  const isManager = isManagerRole(resolvedRole);
  const isAdmin = isAdminRole(resolvedRole);
  const manageDeadlines = canManageDeadlines(resolvedRole, {
    classStatus: params.classStatus,
    isOffline,
  });

  return {
    role: resolvedRole,
    roleLabel: formatRoleLabel(resolvedRole),
    accessLevel: getAccessLevel(resolvedRole),
    isManager,
    isAdmin,
    isStudent: !isManager,
    isRepresentative: resolvedRole === "cr" || resolvedRole === "gr",
    isTeacher: resolvedRole === "teacher",
    isArchived,
    isOffline,
    canPublish: manageDeadlines,
    canManageDeadlines: manageDeadlines,
    canViewRoster: canViewClassRoster(resolvedRole),
    canManageAdmin: isAdmin,
    canMutateAdmin: canMutateActiveClassAdmin(resolvedRole, {
      classStatus: params.classStatus,
      isOffline,
    }),
    canToggleCompletion: canTrackPersonalCompletion(resolvedRole, {
      classStatus: params.classStatus,
      isOffline,
    }),
  };
}
