import { describe, expect, it } from "vitest";
import { getOfflineSnapshotExpiry } from "@/lib/pwa/offlineStore";

describe("offline snapshot expiry", () => {
  it("caps legacy snapshots at 24 hours after sync", () => {
    expect(getOfflineSnapshotExpiry({
      syncedAt: "2026-12-01T10:00:00Z",
      expiresAt: "2026-12-15T10:00:00Z",
    })).toBe(Date.parse("2026-12-02T10:00:00Z"));
  });

  it("honors an earlier explicit expiry", () => {
    expect(getOfflineSnapshotExpiry({
      syncedAt: "2026-12-01T10:00:00Z",
      expiresAt: "2026-12-01T11:00:00Z",
    })).toBe(Date.parse("2026-12-01T11:00:00Z"));
  });
});
