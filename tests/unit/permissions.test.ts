import { describe, expect, it } from "vitest";
import {
  ADMIN_ROLES,
  ASSIGNABLE_ROLE_OPTIONS,
  MANAGER_ROLES,
  ROLE_LABELS,
  USER_ROLES,
  canAdministerClass,
  canManageDeadlines,
  canMutateActiveClassAdmin,
  canPurgeCancelledDeadline,
  canTrackPersonalCompletion,
  canViewClassRoster,
  formatRoleLabel,
  getAccessLevel,
  getPermissions,
  isAdminRole,
  isManagerRole,
} from "@/lib/permissions";
import type { ClassLifecycle, DeadlineLifecycle, UserRole } from "@/types";

const ALL_ROLES: readonly UserRole[] = [
  "student",
  "teacher",
  "cr",
  "gr",
  "admin",
];
const NON_ADMIN_ROLES: readonly UserRole[] = [
  "student",
  "teacher",
  "cr",
  "gr",
];
const CLASS_STATUSES: readonly ClassLifecycle[] = ["active", "archived"];
const DEADLINE_LIFECYCLES: readonly DeadlineLifecycle[] = [
  "active",
  "cancelled",
];

describe("role constants and label helpers", () => {
  it("defines expected role groupings and labels", () => {
    expect(USER_ROLES).toEqual(["student", "teacher", "cr", "gr", "admin"]);
    expect(MANAGER_ROLES).toEqual(["teacher", "cr", "gr", "admin"]);
    expect(ADMIN_ROLES).toEqual(["admin"]);
    expect(ROLE_LABELS).toEqual({
      student: "Student",
      teacher: "Teacher",
      cr: "CR",
      gr: "GR",
      admin: "Admin",
    });
    expect(ASSIGNABLE_ROLE_OPTIONS).toEqual([
      { value: "student", label: "Student" },
      { value: "teacher", label: "Teacher" },
      { value: "cr", label: "CR" },
      { value: "gr", label: "GR" },
      { value: "admin", label: "Admin" },
    ]);
  });

  it("formats every role label and falls back to Student for nullish values", () => {
    expect(formatRoleLabel("student")).toBe("Student");
    expect(formatRoleLabel("teacher")).toBe("Teacher");
    expect(formatRoleLabel("cr")).toBe("CR");
    expect(formatRoleLabel("gr")).toBe("GR");
    expect(formatRoleLabel("admin")).toBe("Admin");
    expect(formatRoleLabel(null)).toBe("Student");
    expect(formatRoleLabel(undefined)).toBe("Student");
  });

  it("classifies manager, admin, and access level accurately", () => {
    for (const role of MANAGER_ROLES) {
      expect(isManagerRole(role), role).toBe(true);
      expect(getAccessLevel(role), role).toBe("manager");
    }
    expect(isManagerRole("student")).toBe(false);
    expect(isManagerRole(null)).toBe(false);
    expect(isManagerRole(undefined)).toBe(false);
    expect(getAccessLevel("student")).toBe("student");
    expect(getAccessLevel(null)).toBe("student");
    expect(getAccessLevel(undefined)).toBe("student");

    expect(isAdminRole("admin")).toBe(true);
    for (const role of NON_ADMIN_ROLES) {
      expect(isAdminRole(role), role).toBe(false);
    }
    expect(isAdminRole(null)).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
  });
});

describe("canManageDeadlines matrix", () => {
  for (const role of [...ALL_ROLES, null, undefined] as const) {
    for (const classStatus of CLASS_STATUSES) {
      for (const isOffline of [false, true]) {
        for (const deadlineLifecycle of DEADLINE_LIFECYCLES) {
          const expected =
            role !== null &&
            role !== undefined &&
            role !== "student" &&
            classStatus === "active" &&
            !isOffline &&
            deadlineLifecycle === "active";

          it(`role=${String(role)} class=${classStatus} offline=${isOffline} deadline=${deadlineLifecycle} -> ${expected}`, () => {
            expect(
              canManageDeadlines(role, {
                classStatus,
                isOffline,
                deadlineLifecycle,
              })
            ).toBe(expected);
          });
        }
      }
    }
  }

  it("defaults context to active online editable state", () => {
    expect(canManageDeadlines("teacher")).toBe(true);
    expect(canManageDeadlines("cr")).toBe(true);
    expect(canManageDeadlines("gr")).toBe(true);
    expect(canManageDeadlines("admin")).toBe(true);
    expect(canManageDeadlines("student")).toBe(false);
    expect(canManageDeadlines(null)).toBe(false);
  });
});

describe("roster, admin, purge, and personal completion helpers", () => {
  it("grants read-only roster visibility to all Managers only", () => {
    for (const role of MANAGER_ROLES) {
      expect(canViewClassRoster(role), role).toBe(true);
    }
    expect(canViewClassRoster("student")).toBe(false);
    expect(canViewClassRoster(null)).toBe(false);
    expect(canViewClassRoster(undefined)).toBe(false);
  });

  it("restricts class administration strictly to Admin", () => {
    expect(canAdministerClass("admin")).toBe(true);
    for (const role of NON_ADMIN_ROLES) {
      expect(canAdministerClass(role), role).toBe(false);
    }
    expect(canAdministerClass(null)).toBe(false);
    expect(canAdministerClass(undefined)).toBe(false);
  });

  it("restricts active-class admin mutations to online Admin in active classes", () => {
    expect(canMutateActiveClassAdmin("admin")).toBe(true);
    expect(
      canMutateActiveClassAdmin("admin", { classStatus: "active", isOffline: false })
    ).toBe(true);
    expect(
      canMutateActiveClassAdmin("admin", { classStatus: "archived", isOffline: false })
    ).toBe(false);
    expect(
      canMutateActiveClassAdmin("admin", { classStatus: "active", isOffline: true })
    ).toBe(false);
    for (const role of NON_ADMIN_ROLES) {
      expect(
        canMutateActiveClassAdmin(role, { classStatus: "active", isOffline: false }),
        role
      ).toBe(false);
    }
    expect(canMutateActiveClassAdmin(null)).toBe(false);
  });

  it("allows purging cancelled deadlines only for online Admin", () => {
    for (const role of [...ALL_ROLES, null, undefined] as const) {
      for (const lifecycle of DEADLINE_LIFECYCLES) {
        for (const isOffline of [false, true]) {
          const expected =
            role === "admin" && lifecycle === "cancelled" && !isOffline;
          expect(
            canPurgeCancelledDeadline(role, lifecycle, { isOffline }),
            `role=${String(role)} lifecycle=${lifecycle} offline=${isOffline}`
          ).toBe(expected);
        }
      }
    }
  });

  it("allows personal completion tracking for any authenticated role only when active and online", () => {
    for (const role of [...ALL_ROLES, null, undefined] as const) {
      for (const classStatus of CLASS_STATUSES) {
        for (const deadlineLifecycle of DEADLINE_LIFECYCLES) {
          for (const isOffline of [false, true]) {
            const expected =
              Boolean(role) &&
              classStatus === "active" &&
              deadlineLifecycle === "active" &&
              !isOffline;
            expect(
              canTrackPersonalCompletion(role, {
                classStatus,
                deadlineLifecycle,
                isOffline,
              }),
              `role=${String(role)} class=${classStatus} deadline=${deadlineLifecycle} offline=${isOffline}`
            ).toBe(expected);
          }
        }
      }
    }
  });
});

describe("getPermissions", () => {
  it("evaluates complete flag sets for each role in an active online class", () => {
    expect(getPermissions({ role: "student" })).toEqual({
      role: "student",
      roleLabel: "Student",
      accessLevel: "student",
      isManager: false,
      isAdmin: false,
      isStudent: true,
      isRepresentative: false,
      isTeacher: false,
      isArchived: false,
      isOffline: false,
      canPublish: false,
      canManageDeadlines: false,
      canViewRoster: false,
      canManageAdmin: false,
      canMutateAdmin: false,
      canToggleCompletion: true,
    });

    expect(getPermissions({ role: "teacher" })).toEqual({
      role: "teacher",
      roleLabel: "Teacher",
      accessLevel: "manager",
      isManager: true,
      isAdmin: false,
      isStudent: false,
      isRepresentative: false,
      isTeacher: true,
      isArchived: false,
      isOffline: false,
      canPublish: true,
      canManageDeadlines: true,
      canViewRoster: true,
      canManageAdmin: false,
      canMutateAdmin: false,
      canToggleCompletion: true,
    });

    expect(getPermissions({ role: "cr" })).toEqual({
      role: "cr",
      roleLabel: "CR",
      accessLevel: "manager",
      isManager: true,
      isAdmin: false,
      isStudent: false,
      isRepresentative: true,
      isTeacher: false,
      isArchived: false,
      isOffline: false,
      canPublish: true,
      canManageDeadlines: true,
      canViewRoster: true,
      canManageAdmin: false,
      canMutateAdmin: false,
      canToggleCompletion: true,
    });

    expect(getPermissions({ role: "gr" })).toEqual({
      role: "gr",
      roleLabel: "GR",
      accessLevel: "manager",
      isManager: true,
      isAdmin: false,
      isStudent: false,
      isRepresentative: true,
      isTeacher: false,
      isArchived: false,
      isOffline: false,
      canPublish: true,
      canManageDeadlines: true,
      canViewRoster: true,
      canManageAdmin: false,
      canMutateAdmin: false,
      canToggleCompletion: true,
    });

    expect(getPermissions({ role: "admin" })).toEqual({
      role: "admin",
      roleLabel: "Admin",
      accessLevel: "manager",
      isManager: true,
      isAdmin: true,
      isStudent: false,
      isRepresentative: false,
      isTeacher: false,
      isArchived: false,
      isOffline: false,
      canPublish: true,
      canManageDeadlines: true,
      canViewRoster: true,
      canManageAdmin: true,
      canMutateAdmin: true,
      canToggleCompletion: true,
    });
  });

  it("falls back to student for null/undefined roles", () => {
    expect(getPermissions({ role: null }).role).toBe("student");
    expect(getPermissions({ role: undefined }).accessLevel).toBe("student");
    expect(getPermissions({ role: undefined }).roleLabel).toBe("Student");
  });

  it("disables write flags when archived or offline while keeping role read visibility", () => {
    const archivedAdmin = getPermissions({
      role: "admin",
      classStatus: "archived",
    });
    expect(archivedAdmin.isArchived).toBe(true);
    expect(archivedAdmin.canManageDeadlines).toBe(false);
    expect(archivedAdmin.canPublish).toBe(false);
    expect(archivedAdmin.canMutateAdmin).toBe(false);
    expect(archivedAdmin.canToggleCompletion).toBe(false);
    expect(archivedAdmin.canManageAdmin).toBe(true);
    expect(archivedAdmin.canViewRoster).toBe(true);

    const offlineTeacher = getPermissions({
      role: "teacher",
      classStatus: "active",
      isOffline: true,
    });
    expect(offlineTeacher.isOffline).toBe(true);
    expect(offlineTeacher.canManageDeadlines).toBe(false);
    expect(offlineTeacher.canPublish).toBe(false);
    expect(offlineTeacher.canToggleCompletion).toBe(false);
    expect(offlineTeacher.canViewRoster).toBe(true);
  });
});
