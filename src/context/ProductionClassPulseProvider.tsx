"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, WifiOff } from "lucide-react";
import { ClassPulseContext, type ClassPulseContextValue, type CreateClassPayload, type CreateDeadlinePayload } from "@/context/ClassPulseContext";
import { type AppState, mapClass, mapDeadline } from "@/lib/appState";
import { DEFAULT_PREFERENCES } from "@/lib/seedData";
import { canTrackPersonalCompletion } from "@/lib/permissions";
import { clearUserOfflineSnapshots, saveOfflineSnapshot } from "@/lib/pwa/offlineStore";
import { clearOfflineIdentity, readOfflineIdentity, saveOfflineIdentity } from "@/lib/pwa/offlineSession";
import { Button } from "@/components/ui/Button";
import { ToastRegion } from "@/components/ui/ToastRegion";
import type { CohortClass, NotificationActivityItem, NotificationPreferences, PushStatus, ToastMessage, UserProfile } from "@/types";

const NO_CLASS: CohortClass = { id: "", name: "No class joined", department: "", semester: "", inviteCode: "", status: "active", ownerId: "", createdAt: "" };
const NO_USER: UserProfile = { id: "", name: "", email: "", avatarInitials: "", createdAt: "" };

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

export async function requestJson(path: string, method = "GET", body?: unknown) {
  const response = await fetch(path, { method, cache: "no-store", headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      result.error ?? "The request failed. Please try again.",
      typeof result.code === "string" ? result.code : undefined
    );
  }
  return result;
}

export function ProductionClassPulseProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [activeId, setActiveId] = useState("");
  const [offline, setOffline] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushStatus>("not-enabled");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [readAlerts, setReadAlerts] = useState<string[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const generation = useRef(0);
  const snapshotUser = useRef<string | null>(null);
  const completionPending = useRef(new Set<string>());
  const preferencesRef = useRef<NotificationPreferences>(DEFAULT_PREFERENCES);

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = crypto.randomUUID();
    setToasts(prev => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 6000);
  }, []);

  const refresh = useCallback(async () => {
    const requestGeneration = ++generation.current;
    if (!navigator.onLine) {
      setOffline(true);
      const identity = readOfflineIdentity();
      preferencesRef.current = identity?.preferences ?? DEFAULT_PREFERENCES;
      setData(identity);
      snapshotUser.current = identity?.user.id ?? null;
      setHydrated(true);
      return;
    }
    try {
      const response = await fetch("/api/session", { cache: "no-store" });
      if (requestGeneration !== generation.current) return;
      if (response.status === 401) {
        if (snapshotUser.current) await clearUserOfflineSnapshots(snapshotUser.current);
        snapshotUser.current = null;
        clearOfflineIdentity();
        setData(null);
        setLoadError("");
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to load your class.");
      if (requestGeneration !== generation.current) return;
      if (snapshotUser.current && snapshotUser.current !== result.user.id) await clearUserOfflineSnapshots(snapshotUser.current);
      snapshotUser.current = result.user.id;
      preferencesRef.current = result.preferences ?? DEFAULT_PREFERENCES;
      setData(result);
      saveOfflineIdentity(result);
      setLastSyncedAt(new Date().toISOString());
      setLoadError("");
    } catch (error) {
      if (requestGeneration === generation.current) setLoadError(error instanceof Error ? error.message : "Unable to connect. Please retry.");
    } finally {
      if (requestGeneration === generation.current) setHydrated(true);
    }
  }, []);

  const reportError = useCallback((error: unknown) => {
    if (error instanceof ApiRequestError && error.status === 403) {
      pushToast({ title: "Permission denied", description: error.message, variant: "error" });
      void refresh();
      return;
    }
    pushToast({ title: "Changes were not saved", description: error instanceof Error ? error.message : "Please try again.", variant: "error" });
  }, [pushToast, refresh]);

  useEffect(() => {
    // Old preview state is never an authentication source in production.
    try { localStorage.removeItem("classpulse_app_state_v1"); } catch { /* Storage may be disabled. */ }
    const initial = window.setTimeout(() => void refresh(), 0);
    const onOnline = () => { setOffline(false); void refresh(); };
    const onOffline = () => setOffline(true);
    const onFocus = () => { if (navigator.onLine) void refresh(); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(onFocus, 30_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); window.removeEventListener("focus", onFocus); };
  }, [refresh]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setPushStatus("blocked");
        return;
      }
      if (Notification.permission === "granted") {
        try {
          const registration = await navigator.serviceWorker.ready;
          const sub = await registration.pushManager.getSubscription();
          if (!cancelled && sub) setPushStatus("enabled");
        } catch {
          // Ignore service worker lookup errors.
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUser = data?.user ?? NO_USER;
  const classes = data?.classes ?? [];
  const activeClass = classes.find(c => c.id === activeId) ?? classes.find(c => c.status === "active") ?? classes[0] ?? NO_CLASS;
  const activeMembers = data?.members.filter(m => m.classId === activeClass.id) ?? [];
  const currentRole = activeMembers.find(m => m.userId === currentUser.id)?.role ?? "student";
  const activeClassDeadlines = data?.deadlines.filter(d => d.classId === activeClass.id) ?? [];
  const completedIds = data?.completedIds ?? [];

  useEffect(() => {
    if (!data || !activeClass.id || offline || !navigator.onLine) return;
    void saveOfflineSnapshot({
      userId: data.user.id, classId: activeClass.id, className: activeClass.name, semester: activeClass.semester,
      classStatus: activeClass.status, syncedAt: new Date().toISOString(),
      deadlines: data.deadlines.filter(d => d.classId === activeClass.id && d.lifecycle === "active").map(({ id, title, course, category, dueAt, lifecycle }) => ({ id, title, course, category, dueAt, lifecycle })),
      completedIds: data.completedIds
    });
  }, [data, activeClass.id, activeClass.name, activeClass.semester, activeClass.status, offline]);

  // Activity is derived from persisted deadlines; it never pretends a push was delivered.
  const notifications = activeClassDeadlines.map<NotificationActivityItem>(d => ({
    id: `${d.id}:${d.updatedAt}`, deadlineId: d.id, classId: d.classId,
    kind: d.lifecycle === "cancelled" ? "cancelled" : d.schedulingRevision > 1 ? "rescheduled" : "published",
    title: `${d.lifecycle === "cancelled" ? "Cancelled" : d.schedulingRevision > 1 ? "Rescheduled" : "Published"} · ${d.title}`,
    body: d.course, createdAt: d.updatedAt, read: readAlerts.includes(`${d.id}:${d.updatedAt}`)
  })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  async function mutate(path: string, method: string, body?: unknown) {
    const result = await requestJson(path, method, body);
    await refresh();
    return result;
  }
  async function confirmMutation(path: string, method: string, body?: unknown) {
    try { await mutate(path, method, body); return true; }
    catch (error) { reportError(error); return false; }
  }
  async function saveDeadline(payload: CreateDeadlinePayload, id?: string) {
    const result = await mutate(id ? `/api/assignments/${id}` : "/api/assignments", id ? "PATCH" : "POST", { ...payload, classId: activeClass.id });
    pushToast({ title: id ? "Deadline updated" : "Deadline published", variant: "success" });
    return mapDeadline(result.assignment, data?.members);
  }
  const signOut = async () => {
    const response = await fetch("/auth/signout", { method: "POST" });
    if (!response.ok) { const error = new Error("Could not sign out. Please retry."); reportError(error); throw error; }
    generation.current++;
    if (currentUser.id) await clearUserOfflineSnapshots(currentUser.id);
    clearOfflineIdentity();
    setData(null);
    window.location.assign(new URL("/login", window.location.origin).href);
  };
  const toggleDeadlineDone = (id: string, silent = false) => {
    if (completionPending.current.has(id)) return;
    const deadline = activeClassDeadlines.find(d => d.id === id);
    if (
      !deadline ||
      !canTrackPersonalCompletion(currentRole, {
        classStatus: activeClass.status,
        isOffline: offline,
        deadlineLifecycle: deadline.lifecycle,
      })
    ) {
      return;
    }
    const done = !completedIds.includes(id);
    completionPending.current.add(id);
    void mutate(`/api/assignments/${id}/completion`, "PUT", { isDone: done }).then(() => {
      if (!silent) {
        pushToast({
          title: done ? "Marked done (Private to you)" : "Marked not done",
          description: deadline.title,
          variant: done ? "success" : "default",
          actionLabel: "Undo",
          onAction: () => {
            if (completionPending.current.has(id)) return;
            completionPending.current.add(id);
            void mutate(`/api/assignments/${id}/completion`, "PUT", { isDone: !done })
              .catch(reportError)
              .finally(() => completionPending.current.delete(id));
          },
        });
      }
    }).catch(reportError).finally(() => completionPending.current.delete(id));
  };
  const requestBrowserPushPermission = async (): Promise<PushStatus> => {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) { setPushStatus("unsupported"); return "unsupported"; }
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!key) { reportError(new Error("Push reminders are not configured yet.")); return "not-enabled"; }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { const status = permission === "denied" ? "blocked" : "not-enabled"; setPushStatus(status); return status; }
      const existingReg = await navigator.serviceWorker.getRegistration();
      if (!existingReg) await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      const padded = key.replace(/-/g, "+").replace(/_/g, "/");
      const bytes = Uint8Array.from(atob(padded + "=".repeat((4 - padded.length % 4) % 4)), c => c.charCodeAt(0));
      const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      await requestJson("/api/push/subscribe", "POST", subscription.toJSON());
      setPushStatus("enabled");
      return "enabled";
    } catch (error) {
      setPushStatus("not-enabled");
      const raw = error instanceof Error ? error.message : "";
      if (/push service error|aborterror/i.test(raw)) {
        reportError(
          new Error(
            "Browser push service couldn't connect. Clear this site's data in Chrome, check Private DNS/Wi-Fi, or try mobile data."
          )
        );
      } else {
        reportError(error);
      }
      return "not-enabled";
    }
  };
  const disableBrowserPush = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.ready;
        const sub = await registration.pushManager.getSubscription();
        if (sub) {
          await requestJson("/api/push/subscribe", "DELETE", { endpoint: sub.endpoint });
          await sub.unsubscribe();
        }
      }
      setPushStatus("not-enabled");
      pushToast({ title: "Push notifications turned off on this device" });
    } catch (error) {
      reportError(error);
    }
  };
  const value: ClassPulseContextValue = {
    hydrated, signedIn: Boolean(data), currentUser, currentRole, activeClass, classes, activeMembers,
    allMembers: data?.members ?? [], deadlines: data?.deadlines ?? [], activeClassDeadlines, completedIds,
    notifications, unreadCount: notifications.filter(n => !n.read).length, pushStatus, preferences: data?.preferences ?? DEFAULT_PREFERENCES,
    lastSyncedAt, isOffline: offline, simulatedOffline: false, toasts, pushToast,
    dismissToast: id => setToasts(prev => prev.filter(t => t.id !== id)),
    switchPersona: () => { throw new Error("Role preview is available only in demo mode."); },
    signInWithEmail: () => { throw new Error("Use secure sign in."); },
    signUpAccount: () => { throw new Error("Use secure sign up."); }, signOut,
    switchCohort: id => { if (classes.some(c => c.id === id)) setActiveId(id); },
    joinByInviteCode: async code => {
      try { const result = await mutate("/api/classes/join", "POST", { code }); const cohort = mapClass(result.cohort); setActiveId(cohort.id); return { ok: true, cohort }; }
      catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Unable to join class." }; }
    },
    createClass: async (payload: CreateClassPayload) => { const result = await mutate("/api/classes", "POST", payload); const cohort = mapClass(result.cohort); setActiveId(cohort.id); return cohort; },
    rotateInviteCode: async id => { const result = await mutate(`/api/classes/${id}`, "PATCH", { action: "rotate_invite" }); return result.cohort.invite_code; },
    updateMemberRole: (classId, userId, role) => confirmMutation(`/api/classes/${classId}/members/${userId}`, "PATCH", { role }),
    removeMember: async (classId, userId) => { try { await mutate(`/api/classes/${classId}/members/${userId}`, "DELETE"); return { ok: true }; } catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Unable to remove member." }; } },
    toggleArchiveClass: id => confirmMutation(`/api/classes/${id}`, "PATCH", { action: classes.find(c => c.id === id)?.status === "archived" ? "restore" : "archive" }),
    getDeadlineById: id => data?.deadlines.find(d => d.id === id), toggleDeadlineDone,
    createDeadline: payload => saveDeadline(payload), updateDeadline: (id, payload) => saveDeadline(payload, id),
    cancelDeadline: id => confirmMutation(`/api/assignments/${id}`, "PATCH", { lifecycle: "cancelled" }),
    purgeDeadline: id => confirmMutation(`/api/assignments/${id}`, "DELETE"),
    setPushStatus, requestBrowserPushPermission, disableBrowserPush,
    sendTestNotification: async () => { try { await requestJson("/api/push/test", "POST"); pushToast({ title: "Test notification sent" }); return true; } catch (error) { reportError(error); return false; } },
    updatePreferences: (patch) => {
      const nextPrefs: NotificationPreferences = { ...preferencesRef.current, ...patch };
      preferencesRef.current = nextPrefs;
      setData((prev) => (prev ? { ...prev, preferences: nextPrefs } : prev));
      void mutate("/api/notification-preferences", "PUT", nextPrefs).catch((error) => {
        reportError(error);
        void refresh();
      });
    },
    markAllAlertsRead: () => setReadAlerts(notifications.map(n => n.id)), markAlertRead: id => setReadAlerts(prev => [...prev, id]),
    toggleSimulatedOffline: () => { }, clearLocalOfflineCache: async () => { if (currentUser.id) await clearUserOfflineSnapshots(currentUser.id); },
    resetDemoData: () => { },
    refreshSession: refresh,
  };

  if (loadError && !data) {
    return (
      <main className="min-h-dvh flex items-center justify-center p-4">
        <div className="cp-panel max-w-md w-full p-6 sm:p-7 text-center flex flex-col items-center gap-4">
          <div className="grid size-12 place-items-center rounded-lg border border-status-cancelled-border bg-status-cancelled-bg text-status-cancelled-text">
            <WifiOff className="size-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1.5">
            <h1 className="text-headline-md text-on-surface">Unable to connect to ClassPulse</h1>
            <p role="alert" className="text-body-sm text-on-surface-muted">{loadError}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 w-full pt-1">
            <Button onClick={() => void refresh()}>Try again</Button>
            <a
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-outline-control bg-surface px-4 py-2 text-label-lg text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Sign in
            </a>
          </div>
        </div>
      </main>
    );
  }
  return (
    <ClassPulseContext.Provider value={value}>
      {children}
      {loadError && (
        <div
          role="alert"
          className="fixed top-0 inset-x-0 z-[80] bg-warning-banner-bg text-warning-banner-text border-b-2 border-warning-border px-4 py-1.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span className="text-label-md">
              Could not refresh class data. Showing the last successful update.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex min-h-[44px] items-center px-2.5 rounded-sm text-label-md font-semibold underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Retry
          </button>
        </div>
      )}
      <ToastRegion toasts={toasts} onDismiss={value.dismissToast} />
    </ClassPulseContext.Provider>
  );
}
