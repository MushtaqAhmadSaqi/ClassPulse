import type { OfflineSnapshot } from "@/types";

const DB_NAME = "classpulse-offline-v1";
const STORE_NAME = "snapshots";
const FALLBACK_PREFIX = "cp_offline_snapshot_";
const SNAPSHOT_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function buildSnapshotKey(userId: string, classId: string): string {
  return `${userId}:${classId}`;
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOfflineSnapshot(
  snapshot: Omit<OfflineSnapshot, "expiresAt">
): Promise<void> {
  if (typeof window === "undefined") return;
  const fullSnapshot: OfflineSnapshot = {
    ...snapshot,
    expiresAt: new Date(Date.now() + SNAPSHOT_TTL_MS).toISOString(),
  };
  const key = buildSnapshotKey(snapshot.userId, snapshot.classId);

  try {
    window.localStorage.setItem(`${FALLBACK_PREFIX}${key}`, JSON.stringify(fullSnapshot));
  } catch {
    // Ignore storage quota errors
  }

  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(fullSnapshot, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readOfflineSnapshot(
  userId: string,
  classId: string
): Promise<OfflineSnapshot | null> {
  if (typeof window === "undefined") return null;
  const key = buildSnapshotKey(userId, classId);

  const isExpired = (snap: OfflineSnapshot) =>
    new Date(snap.expiresAt).getTime() <= Date.now();

  const db = await openDatabase();
  if (db) {
    const idbSnap = await new Promise<OfflineSnapshot | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as OfflineSnapshot) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (idbSnap && !isExpired(idbSnap)) {
      return idbSnap;
    }
  }

  try {
    const raw = window.localStorage.getItem(`${FALLBACK_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineSnapshot;
    if (isExpired(parsed)) {
      window.localStorage.removeItem(`${FALLBACK_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearUserOfflineSnapshots(userId: string): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(`${FALLBACK_PREFIX}${userId}:`)) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore
  }

  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        for (const k of keysReq.result) {
          if (typeof k === "string" && k.startsWith(`${userId}:`)) {
            store.delete(k);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
