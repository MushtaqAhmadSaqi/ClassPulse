import type { AppState } from "@/lib/appState";

const KEY = "classpulse_offline_identity_v1";
const TTL = 24 * 60 * 60 * 1000;

// A device-local label for read-only snapshots, never proof of an online session.
export function saveOfflineIdentity(data: AppState) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ expiresAt: Date.now() + TTL,
      data: { user: data.user, classes: data.classes.map(c => ({ ...c, inviteCode: "" })),
        members: data.members.filter(m => m.userId === data.user.id).map(m => ({ ...m, role: "student", email: "" })),
        deadlines: [], completedIds: [], preferences: data.preferences } }));
  } catch { /* Storage can be disabled. */ }
}
export function readOfflineIdentity(): AppState | null {
  try {
    const cached = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return cached?.expiresAt > Date.now() && cached.data?.user?.id && Array.isArray(cached.data.classes) && Array.isArray(cached.data.members) ? cached.data : null;
  } catch { return null; }
}
export function clearOfflineIdentity() {
  try { localStorage.removeItem(KEY); } catch { /* Storage can be disabled. */ }
}
