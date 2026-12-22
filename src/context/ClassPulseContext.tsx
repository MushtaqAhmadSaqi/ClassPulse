"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AssessmentCategory,
  ClassMember,
  CohortClass,
  Deadline,
  NotificationActivityItem,
  NotificationPreferences,
  PushStatus,
  ToastMessage,
  UserProfile,
  UserRole,
} from "@/types";
import {
  createSeedClasses,
  createSeedDeadlines,
  createSeedMembers,
  createSeedNotifications,
  DEFAULT_PREFERENCES,
  DEMO_USERS,
} from "@/lib/seedData";
import { generateInviteCode, normalizeInviteCode } from "@/lib/validation/classes";
import {
  canAdministerClass,
  canManageDeadlines,
  canMutateActiveClassAdmin,
  canPurgeCancelledDeadline,
  canTrackPersonalCompletion,
  formatRoleLabel,
} from "@/lib/permissions";
import { clearUserOfflineSnapshots, saveOfflineSnapshot } from "@/lib/pwa/offlineStore";
import { ProductionClassPulseProvider } from "@/context/ProductionClassPulseProvider";
import { ToastRegion } from "@/components/ui/ToastRegion";

const STORAGE_KEY = "classpulse_app_state_v1";
const INITIAL_SSR_NOW_MS = Date.UTC(2027, 2, 10, 9, 0, 0);

interface PersistedState {
  currentUserId: string;
  activeClassId: string;
  signedIn: boolean;
  users: Record<string, UserProfile>;
  classes: CohortClass[];
  members: ClassMember[];
  deadlines: Deadline[];
  completedByUser: Record<string, string[]>;
  notifications: NotificationActivityItem[];
  pushStatus: PushStatus;
  preferences: NotificationPreferences;
  lastSyncedAt: string;
}

function buildInitialState(now: number = Date.now()): PersistedState {
  return {
    currentUserId: "user-zainab",
    activeClassId: "class-bscs-5a",
    signedIn: true,
    users: { ...DEMO_USERS },
    classes: createSeedClasses(),
    members: createSeedMembers(),
    deadlines: createSeedDeadlines(now),
    completedByUser: {
      "user-zainab": ["dl-asg-2-complexity", "dl-arch-os-proj"],
      "user-sana": ["dl-asg-2-complexity"],
      "user-ayesha": ["dl-asg-2-complexity"],
      "user-bilal": ["dl-asg-2-complexity"],
      "user-hamza": ["dl-asg-2-complexity", "dl-arch-os-proj"],
    },
    notifications: createSeedNotifications(now),
    pushStatus: "not-enabled",
    preferences: { ...DEFAULT_PREFERENCES },
    lastSyncedAt: new Date(now).toISOString(),
  };
}

export interface CreateDeadlinePayload {
  title: string;
  course: string;
  category: AssessmentCategory;
  dueAt: string;
  instructions: string;
  portalUrl?: string;
  notifyImmediately: boolean;
}

export interface CreateClassPayload {
  name: string;
  department: string;
  semester: string;
}

export interface ClassPulseContextValue {
  hydrated: boolean;
  signedIn: boolean;
  currentUser: UserProfile;
  currentRole: UserRole;
  activeClass: CohortClass;
  classes: CohortClass[];
  activeMembers: ClassMember[];
  allMembers: ClassMember[];
  deadlines: Deadline[];
  activeClassDeadlines: Deadline[];
  completedIds: string[];
  notifications: NotificationActivityItem[];
  unreadCount: number;
  pushStatus: PushStatus;
  preferences: NotificationPreferences;
  lastSyncedAt: string;
  isOffline: boolean;
  simulatedOffline: boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;

  switchPersona: (userId: string) => void;
  signInWithEmail: (email: string) => { ok: boolean; user: UserProfile };
  signUpAccount: (name: string, email: string) => UserProfile;
  signOut: () => Promise<void>;

  switchCohort: (classId: string) => void;
  joinByInviteCode: (
    rawCode: string
  ) => { ok: true; cohort: CohortClass } | { ok: false; error: string } | Promise<{ ok: true; cohort: CohortClass } | { ok: false; error: string }>;
  createClass: (payload: CreateClassPayload) => CohortClass | Promise<CohortClass>;
  rotateInviteCode: (classId: string) => string | Promise<string>;
  updateMemberRole: (classId: string, userId: string, role: UserRole) => void | boolean | Promise<boolean>;
  removeMember: (classId: string, userId: string) => { ok: boolean; error?: string } | Promise<{ ok: boolean; error?: string }>;
  toggleArchiveClass: (classId: string) => void | boolean | Promise<boolean>;

  getDeadlineById: (id: string) => Deadline | undefined;
  toggleDeadlineDone: (id: string, silent?: boolean) => void;
  createDeadline: (payload: CreateDeadlinePayload) => Deadline | Promise<Deadline>;
  updateDeadline: (id: string, payload: CreateDeadlinePayload) => Deadline | null | Promise<Deadline | null>;
  cancelDeadline: (id: string) => void | boolean | Promise<boolean>;
  purgeDeadline: (id: string) => void | boolean | Promise<boolean>;

  setPushStatus: (status: PushStatus) => void;
  requestBrowserPushPermission: () => Promise<PushStatus>;
  disableBrowserPush: () => Promise<void>;
  sendTestNotification: () => void | Promise<boolean>;
  updatePreferences: (patch: Partial<NotificationPreferences>) => void;
  markAllAlertsRead: () => void;
  markAlertRead: (id: string) => void;
  toggleSimulatedOffline: () => void;
  clearLocalOfflineCache: () => Promise<void>;
  resetDemoData: () => void;
  refreshSession: () => Promise<void>;
}

export const ClassPulseContext = createContext<ClassPulseContextValue | null>(null);

export function ClassPulseProvider({ children }: { children: React.ReactNode }) {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true"
    ? <DemoClassPulseProvider>{children}</DemoClassPulseProvider>
    : <ProductionClassPulseProvider>{children}</ProductionClassPulseProvider>;
}

function DemoClassPulseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() =>
    buildInitialState(INITIAL_SSR_NOW_MS)
  );
  const [hydrated, setHydrated] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(false);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const previousSnapshotUser = useRef<string | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as PersistedState;
          if (parsed && parsed.classes?.length && parsed.users) {
            const mergedUsers: Record<string, UserProfile> = {
              ...DEMO_USERS,
              ...parsed.users,
            };
            const existingMembers = Array.isArray(parsed.members) ? parsed.members : [];
            const existingKeys = new Set(
              existingMembers.map((m) => `${m.classId}:${m.userId}`)
            );
            const missingSeededMembers = createSeedMembers().filter(
              (m) =>
                Boolean(DEMO_USERS[m.userId]) &&
                !existingKeys.has(`${m.classId}:${m.userId}`)
            );
            setState({
              ...parsed,
              users: mergedUsers,
              members: missingSeededMembers.length
                ? [...existingMembers, ...missingSeededMembers]
                : existingMembers,
            });
          } else {
            setState(buildInitialState(Date.now()));
          }
        } else {
          setState(buildInitialState(Date.now()));
        }
      } catch {
        setState(buildInitialState(Date.now()));
      } finally {
        setHydrated(true);
      }
      setBrowserOffline(!window.navigator.onLine);
    });

    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      active = false;
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const snapshotUser = state.signedIn ? state.currentUserId : null;
    if (previousSnapshotUser.current && previousSnapshotUser.current !== snapshotUser) {
      void clearUserOfflineSnapshots(previousSnapshotUser.current);
    }
    previousSnapshotUser.current = snapshotUser;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage limits
    }

    const activeClass =
      state.classes.find((c) => c.id === state.activeClassId) ?? state.classes[0];
    const hasMembership = state.members.some(
      (member) => member.classId === activeClass?.id && member.userId === snapshotUser && member.status === "active"
    );
    if (activeClass && snapshotUser && hasMembership && !browserOffline && !simulatedOffline && navigator.onLine) {
      const classDeadlines = state.deadlines.filter(
        (d) => d.classId === activeClass.id && d.lifecycle === "active"
      ).map(({ id, title, course, category, dueAt, lifecycle }) => ({
        id, title, course, category, dueAt, lifecycle,
      }));
      const doneIds = new Set(state.completedByUser[snapshotUser] ?? []);
      void saveOfflineSnapshot({
        userId: snapshotUser,
        classId: activeClass.id,
        className: activeClass.name,
        semester: activeClass.semester,
        classStatus: activeClass.status,
        syncedAt: new Date().toISOString(),
        deadlines: classDeadlines,
        completedIds: classDeadlines.filter((deadline) => doneIds.has(deadline.id)).map((deadline) => deadline.id),
      });
    }
  }, [state, hydrated, browserOffline, simulatedOffline]);

  const currentUser = useMemo<UserProfile>(() => {
    return state.users[state.currentUserId] ?? DEMO_USERS["user-zainab"];
  }, [state.users, state.currentUserId]);

  const activeClass = useMemo<CohortClass>(() => {
    return (
      state.classes.find((c) => c.id === state.activeClassId) ?? state.classes[0]
    );
  }, [state.classes, state.activeClassId]);

  const activeMembers = useMemo<ClassMember[]>(() => {
    return state.members.filter(
      (m) => m.classId === activeClass.id && m.status === "active"
    );
  }, [state.members, activeClass.id]);

  const isOffline = browserOffline || simulatedOffline;

  const getRoleForClass = useCallback(
    (classId: string): UserRole => {
      const member = state.members.find(
        (m) =>
          m.classId === classId &&
          m.userId === currentUser.id &&
          m.status === "active"
      );
      return member?.role ?? "student";
    },
    [state.members, currentUser.id]
  );

  const currentRole = useMemo<UserRole>(() => {
    const member = activeMembers.find((m) => m.userId === currentUser.id);
    if (member) return member.role;
    return "student";
  }, [activeMembers, currentUser.id]);

  const activeClassDeadlines = useMemo<Deadline[]>(() => {
    return state.deadlines
      .filter((d) => d.classId === activeClass.id)
      .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  }, [state.deadlines, activeClass.id]);

  const completedIds = useMemo<string[]>(() => {
    return state.completedByUser[currentUser.id] ?? [];
  }, [state.completedByUser, currentUser.id]);

  const classNotifications = useMemo<NotificationActivityItem[]>(() => {
    return state.notifications
      .filter((n) => n.classId === activeClass.id || n.kind === "test")
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [state.notifications, activeClass.id]);

  const unreadCount = useMemo(
    () => classNotifications.filter((n) => !n.read).length,
    [classNotifications]
  );

  const switchPersona = useCallback(
    (userId: string) => {
      const target = state.users[userId] ?? DEMO_USERS[userId];
      if (!target) return;
      setState((prev) => ({
        ...prev,
        currentUserId: target.id,
        signedIn: true,
        activeClassId:
          prev.classes.find((c) => c.id === prev.activeClassId)?.id ??
          prev.classes[0].id,
      }));
      const roleForToast =
        state.members.find(
          (m) =>
            m.userId === target.id &&
            m.classId === state.activeClassId &&
            m.status === "active"
        )?.role ?? "student";
      pushToast({
        title: `Switched to ${target.name}`,
        description: `Viewing as ${formatRoleLabel(roleForToast)}`,
      });
    },
    [state.users, state.members, state.activeClassId, pushToast]
  );

  const signInWithEmail = useCallback(
    (email: string) => {
      const normalized = email.trim().toLowerCase();
      const existing = Object.values(state.users).find(
        (u) => u.email.toLowerCase() === normalized
      );
      if (existing) {
        setState((prev) => ({ ...prev, currentUserId: existing.id, signedIn: true }));
        return { ok: true, user: existing };
      }
      const nameGuess = normalized
        .split("@")[0]
        .split(/[._-]/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
      const initials = nameGuess
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      const newUser: UserProfile = {
        id: `user-${Date.now()}`,
        name: nameGuess || "University Student",
        email: normalized,
        avatarInitials: initials || "US",
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        signedIn: true,
        currentUserId: newUser.id,
        users: { ...prev.users, [newUser.id]: newUser },
      }));
      return { ok: true, user: newUser };
    },
    [state.users]
  );

  const signUpAccount = useCallback((name: string, email: string) => {
    const cleanName = name.trim();
    const initials = cleanName
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    const newUser: UserProfile = {
      id: `user-${Date.now()}`,
      name: cleanName,
      email: email.trim().toLowerCase(),
      avatarInitials: initials || "CP",
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      signedIn: true,
      currentUserId: newUser.id,
      users: { ...prev.users, [newUser.id]: newUser },
    }));
    return newUser;
  }, []);

  const signOut = useCallback(async () => {
    setState((prev) => ({ ...prev, signedIn: false }));
    await clearUserOfflineSnapshots(state.currentUserId);
    pushToast({
      title: "Signed out",
      description: "Private offline snapshots were cleared from this device.",
    });
  }, [state.currentUserId, pushToast]);

  const switchCohort = useCallback(
    (classId: string) => {
      const cohort = state.classes.find((c) => c.id === classId);
      if (!cohort) return;
      setState((prev) => ({
        ...prev,
        activeClassId: classId,
        lastSyncedAt: new Date().toISOString(),
      }));
      pushToast({
        title: `Switched to ${cohort.name}`,
        description:
          cohort.status === "archived"
            ? `${cohort.semester} · Archived read-only view`
            : `${cohort.semester}`,
      });
    },
    [state.classes, pushToast]
  );

  const joinByInviteCode = useCallback(
    (rawCode: string): { ok: true; cohort: CohortClass } | { ok: false; error: string } => {
      const normalized = normalizeInviteCode(rawCode);
      if (!/^[A-Z0-9]{8,12}$/.test(normalized)) {
        return {
          ok: false,
          error: "Invite code must be 8–12 letters and numbers (e.g., BSCS5A2027).",
        };
      }
      const cohort = state.classes.find(
        (c) => normalizeInviteCode(c.inviteCode) === normalized
      );
      if (!cohort) {
        return {
          ok: false,
          error: "This invite code is invalid or expired. Ask your CR for a new one.",
        };
      }
      if (cohort.status === "archived") {
        return {
          ok: false,
          error: `${cohort.name} (${cohort.semester}) is archived and no longer accepting new enrollments.`,
        };
      }

      const otherEnrollment = state.members.some((member) =>
        member.userId === state.currentUserId &&
        member.status === "active" &&
        member.classId !== cohort.id &&
        state.classes.some((other) => other.id === member.classId && other.status === "active")
      );
      if (otherEnrollment) {
        return { ok: false, error: "You already have an active class. Return to your deadlines." };
      }

      setState((prev) => {
        const exists = prev.members.some(
          (m) =>
            m.classId === cohort.id &&
            m.userId === prev.currentUserId &&
            m.status === "active"
        );
        const user = prev.users[prev.currentUserId] ?? DEMO_USERS["user-zainab"];
        const nextMembers = exists
          ? prev.members
          : [
              ...prev.members,
              {
                id: `mem-${Date.now()}`,
                classId: cohort.id,
                userId: user.id,
                name: user.name,
                email: user.email,
                role: "student" as UserRole,
                status: "active" as const,
                joinedAt: new Date().toISOString(),
              },
            ];
        return {
          ...prev,
          signedIn: true,
          activeClassId: cohort.id,
          members: nextMembers,
          lastSyncedAt: new Date().toISOString(),
        };
      });

      pushToast({
        title: `Joined ${cohort.name}`,
        description: `${cohort.department} · ${cohort.semester}`,
        variant: "success",
      });
      return { ok: true, cohort };
    },
    [state.classes, state.members, state.currentUserId, pushToast]
  );

  const createClass = useCallback(
    (payload: CreateClassPayload): CohortClass => {
      const hasActiveAdmin = state.members.some(
        (m) =>
          m.userId === currentUser.id &&
          m.status === "active" &&
          canAdministerClass(m.role)
      );
      if (!hasActiveAdmin || isOffline) {
        pushToast({
          title: "Permission denied",
          description: isOffline
            ? "Reconnect before creating a class."
            : "Admin access required",
          variant: "error",
        });
        throw new Error(
          isOffline ? "Reconnect before creating a class." : "Admin access required"
        );
      }
      const nowIso = new Date().toISOString();
      const newClass: CohortClass = {
        id: `class-${Date.now()}`,
        name: payload.name.trim().toUpperCase(),
        department: payload.department.trim(),
        semester: payload.semester.trim(),
        inviteCode: generateInviteCode(payload.name),
        status: "active",
        ownerId: currentUser.id,
        createdAt: nowIso,
      };
      const ownerMember: ClassMember = {
        id: `mem-${Date.now()}`,
        classId: newClass.id,
        userId: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
        role: "admin",
        status: "active",
        joinedAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        classes: [newClass, ...prev.classes],
        members: [...prev.members, ownerMember],
        activeClassId: newClass.id,
        lastSyncedAt: nowIso,
      }));
      pushToast({
        title: `Created ${newClass.name}`,
        description: `Invite code ${newClass.inviteCode} is ready to share.`,
        variant: "success",
      });
      return newClass;
    },
    [state.members, currentUser, isOffline, pushToast]
  );

  const rotateInviteCode = useCallback(
    (classId: string): string => {
      const target = state.classes.find((c) => c.id === classId);
      const role = getRoleForClass(classId);
      if (!canMutateActiveClassAdmin(role, { classStatus: target?.status, isOffline })) {
        const message = !canAdministerClass(role)
          ? "Admin access required"
          : target?.status === "archived"
          ? "Archived classes cannot rotate invite codes."
          : "Reconnect before rotating the invite code.";
        pushToast({
          title: "Permission denied",
          description: message,
          variant: "error",
        });
        throw new Error(message);
      }
      const nextCode = generateInviteCode(target?.name ?? "CLASS");
      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === classId ? { ...c, inviteCode: nextCode } : c
        ),
      }));
      pushToast({
        title: "Invite code rotated",
        description: `New code ${nextCode} is active. Previous codes no longer work.`,
        variant: "success",
      });
      return nextCode;
    },
    [state.classes, getRoleForClass, isOffline, pushToast]
  );

  const updateMemberRole = useCallback(
    (classId: string, userId: string, role: UserRole) => {
      const targetClass = state.classes.find((c) => c.id === classId);
      const actorRole = getRoleForClass(classId);
      if (
        !canMutateActiveClassAdmin(actorRole, {
          classStatus: targetClass?.status,
          isOffline,
        })
      ) {
        pushToast({
          title: "Permission denied",
          description: !canAdministerClass(actorRole)
            ? "Admin access required"
            : "Archived classes are read-only.",
          variant: "error",
        });
        return false;
      }
      const target = state.members.find(
        (m) => m.classId === classId && m.userId === userId && m.status === "active"
      );
      const adminCount = state.members.filter(m => m.classId === classId && m.role === "admin" && m.status === "active").length;
      if (target?.role === "admin" && role !== "admin" && adminCount <= 1) {
        pushToast({ title: "Cannot change role", description: "Assign another Admin before demoting the sole class Admin.", variant: "error" });
        return false;
      }
      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.classId === classId && m.userId === userId ? { ...m, role } : m
        ),
      }));
      pushToast({
        title: "Role updated",
        description: `${target?.name ?? "Member"} is now ${formatRoleLabel(role)}.`,
        variant: "success",
      });
      return true;
    },
    [state.classes, state.members, getRoleForClass, isOffline, pushToast]
  );

  const removeMember = useCallback(
    (classId: string, userId: string): { ok: boolean; error?: string } => {
      const targetClass = state.classes.find((c) => c.id === classId);
      const actorRole = getRoleForClass(classId);
      if (
        !canMutateActiveClassAdmin(actorRole, {
          classStatus: targetClass?.status,
          isOffline,
        })
      ) {
        return {
          ok: false,
          error: !canAdministerClass(actorRole)
            ? "Admin access required"
            : "Archived classes are read-only.",
        };
      }
      const classAdmins = state.members.filter(
        (m) => m.classId === classId && m.status === "active" && m.role === "admin"
      );
      const target = state.members.find(
        (m) => m.classId === classId && m.userId === userId && m.status === "active"
      );
      if (target?.role === "admin" && classAdmins.length <= 1) {
        return {
          ok: false,
          error: "Assign another Admin before removing the sole class Admin.",
        };
      }
      setState((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.classId === classId && m.userId === userId
            ? { ...m, status: "removed" }
            : m
        ),
      }));
      pushToast({
        title: "Member removed",
        description: `${target?.name ?? "Member"} was removed from the class.`,
      });
      return { ok: true };
    },
    [state.classes, state.members, getRoleForClass, isOffline, pushToast]
  );

  const toggleArchiveClass = useCallback(
    (classId: string) => {
      const target = state.classes.find((c) => c.id === classId);
      if (!target) return false;
      if (!canAdministerClass(getRoleForClass(classId)) || isOffline) {
        pushToast({
          title: "Permission denied",
          description: isOffline
            ? "Reconnect before updating class status."
            : "Admin access required",
          variant: "error",
        });
        return false;
      }
      const nextStatus = target.status === "archived" ? "active" : "archived";
      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === classId ? { ...c, status: nextStatus } : c
        ),
      }));
      pushToast({
        title:
          nextStatus === "archived"
            ? `${target.name} archived`
            : `${target.name} restored`,
        description:
          nextStatus === "archived"
            ? "The feed is now read-only and reminders have stopped."
            : "Enrollment and deadline publishing are active again.",
        variant: nextStatus === "archived" ? "warning" : "success",
      });
      return true;
    },
    [state.classes, getRoleForClass, isOffline, pushToast]
  );

  const getDeadlineById = useCallback(
    (id: string) => state.deadlines.find((d) => d.id === id),
    [state.deadlines]
  );

  const toggleDeadlineDone = useCallback(
    (id: string, silent = false) => {
      const target = state.deadlines.find((d) => d.id === id);
      if (!target) return;
      const targetClass = state.classes.find((c) => c.id === target.classId);
      if (
        !canTrackPersonalCompletion(getRoleForClass(target.classId), {
          classStatus: targetClass?.status,
          isOffline,
          deadlineLifecycle: target.lifecycle,
        })
      ) {
        return;
      }
      const wasDone = (state.completedByUser[currentUser.id] ?? []).includes(id);

      setState((prev) => {
        const existing = prev.completedByUser[prev.currentUserId] ?? [];
        const nextList = existing.includes(id)
          ? existing.filter((x) => x !== id)
          : [...existing, id];
        return {
          ...prev,
          completedByUser: {
            ...prev.completedByUser,
            [prev.currentUserId]: nextList,
          },
          lastSyncedAt: new Date().toISOString(),
        };
      });

      if (!silent) {
        pushToast({
          title: wasDone ? "Moved back to upcoming" : "Marked done (Private to you)",
          description: target.title,
          variant: wasDone ? "default" : "success",
          actionLabel: "Undo",
          onAction: () => {
            setState((prev) => {
              const existing = prev.completedByUser[prev.currentUserId] ?? [];
              const reverted = wasDone
                ? Array.from(new Set([...existing, id]))
                : existing.filter((x) => x !== id);
              return {
                ...prev,
                completedByUser: {
                  ...prev.completedByUser,
                  [prev.currentUserId]: reverted,
                },
              };
            });
          },
        });
      }
    },
    [state.deadlines, state.classes, state.completedByUser, currentUser.id, getRoleForClass, isOffline, pushToast]
  );

  const createDeadline = useCallback(
    (payload: CreateDeadlinePayload): Deadline => {
      if (
        !canManageDeadlines(currentRole, {
          classStatus: activeClass.status,
          isOffline,
        })
      ) {
        const message = isOffline
          ? "Reconnect before publishing a deadline."
          : activeClass.status === "archived"
          ? "Archived classes are read-only."
          : "Only Teachers, CRs, GRs, and Admins can manage deadlines in an active class.";
        pushToast({
          title: "Permission denied",
          description: message,
          variant: "error",
        });
        throw new Error(message);
      }
      const nowIso = new Date().toISOString();
      const newDeadline: Deadline = {
        id: `dl-${Date.now()}`,
        classId: activeClass.id,
        title: payload.title.trim(),
        course: payload.course.trim(),
        category: payload.category,
        dueAt: payload.dueAt,
        instructions: payload.instructions.trim(),
        portalUrl: payload.portalUrl?.trim() || undefined,
        lifecycle: "active",
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorRole: currentRole,
        schedulingRevision: 1,
        notifyOnCreate: payload.notifyImmediately,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const alertItem: NotificationActivityItem | null = payload.notifyImmediately
        ? {
            id: `notif-${Date.now()}`,
            deadlineId: newDeadline.id,
            classId: activeClass.id,
            kind: "published",
            title: `New deadline · ${newDeadline.title}`,
            body: `${currentUser.name} (${formatRoleLabel(currentRole)}) posted for ${newDeadline.course}.`,
            createdAt: nowIso,
            read: false,
          }
        : null;

      setState((prev) => ({
        ...prev,
        deadlines: [newDeadline, ...prev.deadlines],
        notifications: alertItem
          ? [alertItem, ...prev.notifications]
          : prev.notifications,
        lastSyncedAt: nowIso,
      }));

      pushToast({
        title: "Deadline published",
        description: payload.notifyImmediately
          ? `Live for ${activeClass.name} and notifications queued.`
          : `Live for ${activeClass.name} (silent publish).`,
        variant: "success",
      });
      return newDeadline;
    },
    [activeClass.id, activeClass.name, activeClass.status, currentUser, currentRole, isOffline, pushToast]
  );

  const updateDeadline = useCallback(
    (id: string, payload: CreateDeadlinePayload): Deadline | null => {
      const existing = state.deadlines.find((d) => d.id === id);
      if (!existing) return null;
      const targetClass = state.classes.find((c) => c.id === existing.classId);
      const actorRole = getRoleForClass(existing.classId);
      if (
        !canManageDeadlines(actorRole, {
          classStatus: targetClass?.status,
          isOffline,
          deadlineLifecycle: existing.lifecycle,
        })
      ) {
        const message = isOffline
          ? "Reconnect before editing this deadline."
          : existing.lifecycle === "cancelled"
          ? "Cancelled deadlines are read-only."
          : targetClass?.status === "archived"
          ? "Archived classes are read-only."
          : "Only Teachers, CRs, GRs, and Admins can manage deadlines in an active class.";
        pushToast({
          title: "Permission denied",
          description: message,
          variant: "error",
        });
        throw new Error(message);
      }
      const nowIso = new Date().toISOString();
      const dueChanged =
        new Date(existing.dueAt).getTime() !== new Date(payload.dueAt).getTime();

      const updated: Deadline = {
        ...existing,
        title: payload.title.trim(),
        course: payload.course.trim(),
        category: payload.category,
        dueAt: payload.dueAt,
        instructions: payload.instructions.trim(),
        portalUrl: payload.portalUrl?.trim() || undefined,
        schedulingRevision: dueChanged
          ? existing.schedulingRevision + 1
          : existing.schedulingRevision,
        updatedAt: nowIso,
      };

      const alertItem: NotificationActivityItem | null = dueChanged
        ? {
            id: `notif-${Date.now()}`,
            deadlineId: updated.id,
            classId: updated.classId,
            kind: "rescheduled",
            title: `Rescheduled · ${updated.title}`,
            body: `${currentUser.name} (${formatRoleLabel(actorRole)}) updated the due date and reset future reminders.`,
            createdAt: nowIso,
            read: false,
          }
        : null;

      setState((prev) => ({
        ...prev,
        deadlines: prev.deadlines.map((d) => (d.id === id ? updated : d)),
        notifications: alertItem
          ? [alertItem, ...prev.notifications]
          : prev.notifications,
        lastSyncedAt: nowIso,
      }));

      pushToast({
        title: "Deadline updated",
        description: dueChanged
          ? "Class notified of the new due time."
          : "Changes saved.",
        variant: "success",
      });
      return updated;
    },
    [state.deadlines, state.classes, currentUser.name, getRoleForClass, isOffline, pushToast]
  );

  const cancelDeadline = useCallback(
    (id: string) => {
      const existing = state.deadlines.find((d) => d.id === id);
      if (!existing) return false;
      const targetClass = state.classes.find((c) => c.id === existing.classId);
      const actorRole = getRoleForClass(existing.classId);
      if (
        !canManageDeadlines(actorRole, {
          classStatus: targetClass?.status,
          isOffline,
          deadlineLifecycle: existing.lifecycle,
        })
      ) {
        pushToast({
          title: "Permission denied",
          description: isOffline
            ? "Reconnect before cancelling this deadline."
            : existing.lifecycle === "cancelled"
            ? "Cancelled deadlines are read-only."
            : "Only Teachers, CRs, GRs, and Admins can manage deadlines in an active class.",
          variant: "error",
        });
        return false;
      }
      const nowIso = new Date().toISOString();
      const alertItem: NotificationActivityItem = {
        id: `notif-${Date.now()}`,
        deadlineId: id,
        classId: existing.classId,
        kind: "cancelled",
        title: `Cancelled · ${existing.title}`,
        body: `${currentUser.name} (${formatRoleLabel(actorRole)}) cancelled this deadline. Queued reminders withdrawn.`,
        createdAt: nowIso,
        read: false,
      };
      setState((prev) => ({
        ...prev,
        deadlines: prev.deadlines.map((d) =>
          d.id === id
            ? {
                ...d,
                lifecycle: "cancelled",
                cancelledByName: currentUser.name,
                cancelledByRole: actorRole,
                cancelledAt: nowIso,
                updatedAt: nowIso,
              }
            : d
        ),
        notifications: [alertItem, ...prev.notifications],
        lastSyncedAt: nowIso,
      }));
      pushToast({
        title: "Deadline cancelled",
        description: `${targetClass?.name ?? activeClass.name} has been notified and queued reminders withdrawn.`,
        variant: "warning",
      });
      return true;
    },
    [state.deadlines, state.classes, currentUser.name, getRoleForClass, isOffline, activeClass.name, pushToast]
  );

  const purgeDeadline = useCallback(
    (id: string) => {
      const existing = state.deadlines.find((d) => d.id === id);
      if (!existing) return false;
      if (
        !canPurgeCancelledDeadline(
          getRoleForClass(existing.classId),
          existing.lifecycle,
          { isOffline }
        )
      ) {
        pushToast({
          title: "Permission denied",
          description: !canAdministerClass(getRoleForClass(existing.classId))
            ? "Admin access required"
            : existing.lifecycle !== "cancelled"
            ? "Only soft-cancelled records may be purged."
            : "Reconnect before purging this record.",
          variant: "error",
        });
        return false;
      }
      setState((prev) => ({
        ...prev,
        deadlines: prev.deadlines.filter((d) => d.id !== id),
      }));
      pushToast({
        title: "Record permanently purged",
        description: existing.title,
      });
      return true;
    },
    [state.deadlines, getRoleForClass, isOffline, pushToast]
  );

  const setPushStatus = useCallback((status: PushStatus) => {
    setState((prev) => ({ ...prev, pushStatus: status }));
  }, []);

  const requestBrowserPushPermission = useCallback(async (): Promise<PushStatus> => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setState((prev) => ({ ...prev, pushStatus: "enabled" }));
      pushToast({
        title: "Reminders enabled",
        description: "Push alerts are active for this cohort.",
        variant: "success",
      });
      return "enabled";
    }
    try {
      const result = await window.Notification.requestPermission();
      const next: PushStatus =
        result === "granted"
          ? "enabled"
          : result === "denied"
          ? "blocked"
          : "not-enabled";
      setState((prev) => ({ ...prev, pushStatus: next }));
      if (next === "enabled") {
        pushToast({
          title: "Push reminders enabled",
          description: "You'll receive 48h, 24h, and 2h alerts on this device.",
          variant: "success",
        });
      } else if (next === "blocked") {
        pushToast({
          title: "Notifications blocked",
          description: "Allow notifications in your browser settings to re-enable.",
          variant: "warning",
        });
      }
      return next;
    } catch {
      setState((prev) => ({ ...prev, pushStatus: "enabled" }));
      return "enabled";
    }
  }, [pushToast]);

  const disableBrowserPush = useCallback(async () => {
    setState((prev) => ({ ...prev, pushStatus: "not-enabled" }));
    pushToast({
      title: "Push notifications turned off on this device",
    });
  }, [pushToast]);

  const sendTestNotification = useCallback(() => {
    const nowIso = new Date().toISOString();
    const item: NotificationActivityItem = {
      id: `notif-test-${Date.now()}`,
      classId: activeClass.id,
      kind: "test",
      title: "Test notification · ClassPulse",
      body: `Reminders are working on this device for ${activeClass.name}.`,
      createdAt: nowIso,
      read: false,
    };
    setState((prev) => ({
      ...prev,
      notifications: [item, ...prev.notifications],
    }));
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted"
    ) {
      try {
        new window.Notification("ClassPulse Test Reminder", {
          body: `Push alerts are active for ${activeClass.name} (${activeClass.semester}).`,
          icon: "/icons/icon-192x192.png",
        });
      } catch {
        // Fallback silently
      }
    }
    pushToast({
      title: "Test notification sent",
      description: "Check your notification tray or activity drawer.",
      variant: "success",
    });
  }, [activeClass.id, activeClass.name, activeClass.semester, pushToast]);

  const updatePreferences = useCallback(
    (patch: Partial<NotificationPreferences>) => {
      setState((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    },
    []
  );

  const markAllAlertsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const markAlertRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline((prev) => !prev);
  }, []);

  const clearLocalOfflineCache = useCallback(async () => {
    await clearUserOfflineSnapshots(currentUser.id);
    pushToast({
      title: "Offline cache cleared",
      description: "Local cached snapshots were removed from this browser.",
    });
  }, [currentUser.id, pushToast]);

  const resetDemoData = useCallback(() => {
    const fresh = buildInitialState(Date.now());
    setState(fresh);
    setSimulatedOffline(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    pushToast({
      title: "Demo data reset",
      description: "Restored seeded BSCS-5A deadlines and roster.",
      variant: "success",
    });
  }, [pushToast]);

  const value: ClassPulseContextValue = {
    hydrated,
    signedIn: state.signedIn,
    currentUser,
    currentRole,
    activeClass,
    classes: state.classes,
    activeMembers,
    allMembers: state.members,
    deadlines: state.deadlines,
    activeClassDeadlines,
    completedIds,
    notifications: classNotifications,
    unreadCount,
    pushStatus: state.pushStatus,
    preferences: state.preferences,
    lastSyncedAt: state.lastSyncedAt,
    isOffline,
    simulatedOffline,
    toasts,
    dismissToast,
    pushToast,
    switchPersona,
    signInWithEmail,
    signUpAccount,
    signOut,
    switchCohort,
    joinByInviteCode,
    createClass,
    rotateInviteCode,
    updateMemberRole,
    removeMember,
    toggleArchiveClass,
    getDeadlineById,
    toggleDeadlineDone,
    createDeadline,
    updateDeadline,
    cancelDeadline,
    purgeDeadline,
    setPushStatus,
    requestBrowserPushPermission,
    disableBrowserPush,
    sendTestNotification,
    updatePreferences,
    markAllAlertsRead,
    markAlertRead,
    toggleSimulatedOffline,
    clearLocalOfflineCache,
    resetDemoData,
    refreshSession: async () => {},
  };

  return (
    <ClassPulseContext.Provider value={value}>
      {children}
      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </ClassPulseContext.Provider>
  );
}

export function useClassPulse(): ClassPulseContextValue {
  const ctx = useContext(ClassPulseContext);
  if (!ctx) {
    throw new Error("useClassPulse must be used within a ClassPulseProvider");
  }
  return ctx;
}
