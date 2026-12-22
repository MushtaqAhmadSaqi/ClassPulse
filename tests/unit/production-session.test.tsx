// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProductionClassPulseProvider } from "@/context/ProductionClassPulseProvider";
import { ClassPulseProvider, useClassPulse } from "@/context/ClassPulseContext";
import { clearOfflineIdentity, readOfflineIdentity, saveOfflineIdentity } from "@/lib/pwa/offlineSession";
import { DEFAULT_PREFERENCES, createSeedClasses, createSeedDeadlines, createSeedMembers, createSeedNotifications } from "@/lib/seedData";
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

  it("shows Permission denied and refreshes session role when a mutation returns 403 mid-session", async () => {
    const demotedFixture: AppState = {
      ...fixture,
      members: fixture.members.map((m) =>
        m.classId === "class-one" ? { ...m, role: "student" } : m
      ),
    };
    let sessionCalls = 0;
    fetchMock.mockImplementation((url: string) => {
      if (url === "/api/session") {
        sessionCalls += 1;
        return Promise.resolve(Response.json(sessionCalls === 1 ? fixture : demotedFixture));
      }
      return Promise.resolve(
        Response.json(
          { error: "Manager access (Teacher, CR, GR, or Admin) is required.", code: "FORBIDDEN_MANAGER_REQUIRED" },
          { status: 403 }
        )
      );
    });
    function DemotionProbe() {
      const ctx = useClassPulse();
      return (
        <>
          <p>{ctx.hydrated ? `${ctx.currentRole}:${ctx.activeClass.id}` : "Loading"}</p>
          <button
            onClick={() => {
              void ctx.cancelDeadline("dl-1");
            }}
          >
            Cancel deadline
          </button>
        </>
      );
    }
    render(<ProductionClassPulseProvider><DemotionProbe /></ProductionClassPulseProvider>);
    await screen.findByText("admin:class-one");
    fireEvent.click(screen.getByText("Cancel deadline"));
    await screen.findByText("Permission denied");
    await screen.findByText("student:class-one");
    expect(sessionCalls).toBe(2);
  });

  it("offers an Undo action on production completion toasts that reverses the PUT request", async () => {
    const deadlineFixture: AppState = {
      ...fixture,
      deadlines: [
        {
          id: "dl-active-1",
          classId: "class-one",
          title: "Quiz 2: Graph Traversal",
          course: "CS-301 Algorithms",
          category: "quiz",
          dueAt: new Date(Date.now() + 86400000).toISOString(),
          instructions: "Cover BFS and DFS",
          lifecycle: "active",
          authorId: "real-user",
          authorName: "Existing tester",
          authorRole: "admin",
          schedulingRevision: 1,
          notifyOnCreate: true,
          createdAt: "2026-12-08T00:00:00Z",
          updatedAt: "2026-12-08T00:00:00Z",
        },
      ],
    };
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(url === "/api/session" ? Response.json(deadlineFixture) : Response.json({ ok: true }))
    );
    function CompletionProbe() {
      const ctx = useClassPulse();
      return (
        <>
          <p>{ctx.hydrated ? "Ready" : "Loading"}</p>
          <button onClick={() => ctx.toggleDeadlineDone("dl-active-1")}>Toggle done</button>
        </>
      );
    }
    render(<ProductionClassPulseProvider><CompletionProbe /></ProductionClassPulseProvider>);
    await screen.findByText("Ready");
    fireEvent.click(screen.getByText("Toggle done"));
    const undoBtn = await screen.findByRole("button", { name: "Undo" });
    fireEvent.click(undoBtn);
    await waitFor(() => {
      const completionCalls = fetchMock.mock.calls.filter(([url]) => url === "/api/assignments/dl-active-1/completion");
      expect(completionCalls).toHaveLength(2);
      expect(JSON.parse(completionCalls[0][1].body)).toEqual({ isDone: true });
      expect(JSON.parse(completionCalls[1][1].body)).toEqual({ isDone: false });
    });
  });

  it("merges the Teacher demo persona into legacy localStorage and blocks unauthorized demo mutations", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "true");
    const legacyState = {
      currentUserId: "user-zainab",
      activeClassId: "class-bscs-5a",
      signedIn: true,
      users: {
        "user-zainab": {
          id: "user-zainab",
          name: "Zainab Tariq",
          email: "zainab.tariq@nu.edu.pk",
          avatarInitials: "ZT",
          createdAt: "2026-09-01T08:00:00.000Z",
        },
      },
      classes: createSeedClasses(),
      members: createSeedMembers().filter((m) => m.userId !== "user-sana"),
      deadlines: [
        ...createSeedDeadlines(),
        {
          ...createSeedDeadlines()[0],
          id: "dl-custom-local",
          title: "Custom Local Deadline",
        },
      ],
      completedByUser: { "user-zainab": [] },
      notifications: createSeedNotifications(),
      pushStatus: "not-enabled",
      preferences: DEFAULT_PREFERENCES,
      lastSyncedAt: new Date().toISOString(),
    };
    localStorage.setItem("classpulse_app_state_v1", JSON.stringify(legacyState));
    function DemoProbe() {
      const ctx = useClassPulse();
      return (
        <>
          <p>{ctx.hydrated ? `${ctx.currentUser.name}:${ctx.currentRole}:${ctx.deadlines.some(d => d.id === "dl-custom-local")}` : "Loading"}</p>
          <button onClick={() => ctx.switchPersona("user-sana")}>Switch teacher</button>
          <button
            onClick={() => {
              try {
                void ctx.createDeadline({
                  title: "Blocked Student Deadline",
                  course: "CS-301",
                  category: "quiz",
                  dueAt: new Date(Date.now() + 86400000).toISOString(),
                  instructions: "",
                  notifyImmediately: false,
                });
              } catch {
                // Expected denial
              }
            }}
          >
            Attempt publish
          </button>
        </>
      );
    }
    try {
      render(<ClassPulseProvider><DemoProbe /></ClassPulseProvider>);
      await screen.findByText("Zainab Tariq:student:true");
      fireEvent.click(screen.getByText("Attempt publish"));
      await screen.findByText("Permission denied");
      fireEvent.click(screen.getByText("Switch teacher"));
      await screen.findByText("Dr. Sana Malik:teacher:true");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
