// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProductionClassPulseProvider } from "@/context/ProductionClassPulseProvider";
import { useClassPulse } from "@/context/ClassPulseContext";
import { clearOfflineIdentity, readOfflineIdentity, saveOfflineIdentity } from "@/lib/pwa/offlineSession";
import { DEFAULT_PREFERENCES } from "@/lib/seedData";
import type { AppState } from "@/lib/appState";

vi.mock("@/lib/pwa/offlineStore", () => ({ clearUserOfflineSnapshots: vi.fn().mockResolvedValue(undefined), saveOfflineSnapshot: vi.fn().mockResolvedValue(undefined) }));
const fetchMock = vi.fn();
const fixture: AppState = {
  user: { id: "real-user", name: "Existing tester", email: "existing@test.invalid", avatarInitials: "ET", createdAt: "2026-12-08T00:00:00Z" },
  classes: ["class-one", "class-two"].map(id => ({ id, name: id, department: "Computing", semester: "2027", inviteCode: "TESTCLASS1", status: "active", ownerId: "real-user", createdAt: "2026-12-08T00:00:00Z" })),
  members: ["class-one", "class-two"].map((classId, i) => ({ id: `membership-${i}`, classId, userId: "real-user", name: "Existing tester", email: "existing@test.invalid", role: i === 0 ? "admin" : "student", status: "active", joinedAt: "2026-12-08T00:00:00Z" })),
  deadlines: [], completedIds: [], preferences: DEFAULT_PREFERENCES,
};
function Probe() {
  const ctx = useClassPulse();
  return <><p>{!ctx.hydrated ? "Loading session" : ctx.signedIn ? `${ctx.currentUser.name}:${ctx.currentRole}:${ctx.activeClass.id}` : "Signed out"}</p>
    <button onClick={() => ctx.switchCohort("class-two")}>Switch class</button>
    <button onClick={() => ctx.updateMemberRole("class-two", "other-user", "admin")}>Change role</button></>;
}
const renderProvider = () => render(<ProductionClassPulseProvider><Probe /></ProductionClassPulseProvider>);
beforeEach(() => { localStorage.clear(); fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); vi.spyOn(navigator, "onLine", "get").mockReturnValue(true); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("verified production sessions", () => {
  it("ignores forged demo local storage and remains signed out after a server 401", async () => {
    localStorage.setItem("classpulse_app_state_v1", JSON.stringify({ signedIn: true, currentUserId: "user-hamza" }));
    fetchMock.mockResolvedValue(Response.json({ error: "Unauthorized" }, { status: 401 }));
    renderProvider();
    await screen.findByText("Signed out");
    expect(localStorage.getItem("classpulse_app_state_v1")).toBeNull();
  });
  it("uses the server's profile and class-specific role", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(Response.json(fixture)));
    renderProvider();
    await screen.findByText("Existing tester:admin:class-one");
    fireEvent.click(screen.getByText("Switch class"));
    await screen.findByText("Existing tester:student:class-two");
  });
  it("reports rejected admin mutations and keeps the server role", async () => {
    fetchMock.mockImplementation((url: string) => Promise.resolve(url === "/api/session" ? Response.json(fixture) : Response.json({ error: "Admin access required" }, { status: 403 })));
    renderProvider();
    await screen.findByText("Existing tester:admin:class-one");
    fireEvent.click(screen.getByText("Switch class"));
    fireEvent.click(screen.getByText("Change role"));
    await screen.findByText("Admin access required");
    expect(screen.getByText("Existing tester:student:class-two")).toBeTruthy();
  });
  it("shows a recoverable connection error without falling back to seeded users", async () => {
    fetchMock.mockRejectedValue(new Error("Connection failed"));
    renderProvider();
    await screen.findByRole("alert");
    expect(screen.queryByText(/Zainab|Hamza/)).toBeNull();
    fetchMock.mockResolvedValue(Response.json(fixture));
    fireEvent.click(screen.getByText("Try again"));
    await screen.findByText("Existing tester:admin:class-one");
  });
  it("expires a session on the next refresh and clears its offline identity", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(fixture)).mockImplementation(() => Promise.resolve(Response.json({ error: "Unauthorized" }, { status: 401 })));
    renderProvider();
    await screen.findByText("Existing tester:admin:class-one");
    fireEvent(window, new Event("focus"));
    await screen.findByText("Signed out");
    expect(readOfflineIdentity()).toBeNull();
  });
  it("only restores device snapshots offline, with admin privileges stripped", async () => {
    saveOfflineIdentity(fixture);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderProvider();
    await screen.findByText("Existing tester:student:class-one");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("does not use an offline identity to bypass an online session check", async () => {
    saveOfflineIdentity(fixture);
    fetchMock.mockResolvedValue(Response.json({ error: "Unauthorized" }, { status: 401 }));
    renderProvider(); await screen.findByText("Signed out");
  });
  it("never stores invite codes or other members in the offline identity", async () => {
    saveOfflineIdentity({ ...fixture, members: [...fixture.members, { ...fixture.members[0], userId: "other-user", email: "private@test.invalid" }] });
    await waitFor(() => expect(readOfflineIdentity()).not.toBeNull());
    const stored = readOfflineIdentity()!;
    expect(stored.classes.every(c => c.inviteCode === "")).toBe(true);
    expect(stored.members.every(m => m.userId === fixture.user.id && m.role === "student")).toBe(true);
    clearOfflineIdentity(); expect(readOfflineIdentity()).toBeNull();
  });
});
