// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ProductionClassPulseProvider } from "@/context/ProductionClassPulseProvider";
import { DeadlineFeed } from "@/components/deadlines/DeadlineFeed";
import { DeadlineDetail } from "@/components/deadlines/DeadlineDetail";
import { NotificationSettings } from "@/components/notifications/NotificationSettings";
import AdminPage from "@/app/(dashboard)/admin/page";
import RosterPage from "@/app/(dashboard)/settings/roster/page";
import type { AppState } from "@/lib/appState";
import type { UserRole } from "@/types";
import { DEFAULT_PREFERENCES } from "@/lib/seedData";

vi.mock("@/lib/pwa/offlineStore", () => ({
  clearUserOfflineSnapshots: vi.fn().mockResolvedValue(undefined),
  saveOfflineSnapshot: vi.fn().mockResolvedValue(undefined),
}));

const navMocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => navMocks,
  usePathname: () => "/dashboard",
}));

const fetchMock = vi.fn();

const futureIso = (hoursFromNow: number) =>
  new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();

function buildFixture(role: UserRole): AppState {
  const selfId = "user-self";
  const otherId = "user-other";
  const isAdmin = role === "admin";
  return {
    user: {
      id: selfId,
      name: `Test ${role.toUpperCase()}`,
      email: `${role}@nu.edu.pk`,
      avatarInitials: "TU",
      createdAt: "2026-12-01T00:00:00Z",
    },
    classes: [
      {
        id: "class-1",
        name: "BSCS-5A",
        department: "Computer Science",
        semester: "Spring 2027",
        inviteCode: "BSCS5A2027",
        status: "active",
        ownerId: isAdmin ? selfId : otherId,
        createdAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "class-2",
        name: "BSCS-4A",
        department: "Computer Science",
        semester: "Fall 2026",
        inviteCode: "BSCS4A2026",
        status: "archived",
        ownerId: isAdmin ? selfId : otherId,
        createdAt: "2026-09-01T00:00:00Z",
      },
    ],
    members: [
      {
        id: "mem-self-1",
        classId: "class-1",
        userId: selfId,
        name: `Test ${role.toUpperCase()}`,
        email: `${role}@nu.edu.pk`,
        role,
        status: "active",
        joinedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "mem-other-1",
        classId: "class-1",
        userId: otherId,
        name: "Zainab Tariq",
        email: isAdmin ? "zainab.tariq@nu.edu.pk" : "",
        role: isAdmin ? "student" : "admin",
        status: "active",
        joinedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "mem-self-2",
        classId: "class-2",
        userId: selfId,
        name: `Test ${role.toUpperCase()}`,
        email: `${role}@nu.edu.pk`,
        role: "student",
        status: "active",
        joinedAt: "2026-09-01T00:00:00Z",
      },
    ],
    deadlines: [
      {
        id: "dl-active-1",
        classId: "class-1",
        title: "Quiz 2: Graph Traversal",
        course: "CS-301 Algorithms",
        category: "quiz",
        dueAt: futureIso(12),
        instructions: "Cover BFS and **DFS**.",
        portalUrl: "https://lms.nu.edu.pk/quiz-2",
        lifecycle: "active",
        authorId: otherId,
        authorName: "Zainab Tariq",
        authorRole: "cr",
        schedulingRevision: 1,
        notifyOnCreate: true,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "dl-cancelled-1",
        classId: "class-1",
        title: "Cancelled Lab 3",
        course: "CS-304 Databases",
        category: "lab",
        dueAt: futureIso(48),
        instructions: "Cancelled by instructor.",
        lifecycle: "cancelled",
        authorId: otherId,
        authorName: "Zainab Tariq",
        authorRole: "cr",
        cancelledByName: "Zainab Tariq",
        cancelledByRole: "cr",
        cancelledAt: "2026-12-02T00:00:00Z",
        schedulingRevision: 1,
        notifyOnCreate: true,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-02T00:00:00Z",
      },
      {
        id: "dl-other-class",
        classId: "class-2",
        title: "Archived Midterm Review",
        course: "CS-201 Data Structures",
        category: "exam",
        dueAt: futureIso(72),
        instructions: "Historical reference from Fall 2026.",
        lifecycle: "active",
        authorId: otherId,
        authorName: "Zainab Tariq",
        authorRole: "admin",
        schedulingRevision: 1,
        notifyOnCreate: false,
        createdAt: "2026-09-10T00:00:00Z",
        updatedAt: "2026-09-10T00:00:00Z",
      },
    ],
    completedIds: [],
    preferences: { ...DEFAULT_PREFERENCES },
  };
}

function renderWithRole(role: UserRole, ui: React.ReactNode) {
  const fixture = buildFixture(role);
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url === "/api/session") {
      return Promise.resolve(Response.json(fixture));
    }
    if (url === "/api/assignments" && init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      return Promise.resolve(
        Response.json(
          {
            assignment: {
              id: "dl-created-1",
              class_id: body.classId,
              author_id: fixture.user.id,
              title: body.title,
              course: body.course,
              category: body.category,
              due_at: body.dueAt,
              instructions: body.instructions ?? "",
              portal_url: body.portalUrl ?? null,
              lifecycle: "active",
              scheduling_revision: 1,
              notify_on_create: body.notifyImmediately ?? true,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          },
          { status: 201 }
        )
      );
    }
    if (url.includes("/completion")) {
      return Promise.resolve(Response.json({ assignmentId: "dl-active-1", isDone: true }));
    }
    if (url === "/api/notification-preferences") {
      return Promise.resolve(Response.json({ preferences: JSON.parse(String(init?.body ?? "{}")) }));
    }
    if (url === "/api/push/subscribe") {
      return Promise.resolve(Response.json({ unsubscribed: true }));
    }
    if (url.endsWith("/pending")) {
      if (init?.method === "POST") {
        return Promise.resolve(Response.json({ approved: true }));
      }
      return Promise.resolve(
        Response.json({
          pending: [
            {
              id: "pending-user-1",
              name: "Mushtaq Ahmad",
              email: "sp25-bai-047@isbstudent.comsats.edu.pk",
              createdAt: "2026-12-08T15:00:00Z",
              requestedCode: "BSCS5A2027",
            },
          ],
        })
      );
    }
    return Promise.resolve(Response.json({ ok: true }));
  });
  return render(<ProductionClassPulseProvider>{ui}</ProductionClassPulseProvider>);
}

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset();
  navMocks.push.mockReset();
  navMocks.replace.mockReset();
  navMocks.back.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  );
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Student view", () => {
  it("includes the featured deadline in the tab results and announces empty searches", async () => {
    renderWithRole("student", <DeadlineFeed />);
    const results = await screen.findByRole("tabpanel");
    expect(within(results).getByRole("link", { name: /Quiz 2: Graph Traversal/i })).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no-match" } });
    expect(within(results).getByRole("status").textContent).toBe("0 matching deadlines");
    fireEvent.click(within(results).getByRole("button", { name: "Clear filters" }));
    expect(document.activeElement).toBe(screen.getByRole("tab", { selected: true }));
  });
  it("shows deadlines and private completion toggle without Add/Edit/Reschedule publishing controls", async () => {
    renderWithRole("student", <DeadlineFeed />);
    await screen.findByText("Quiz 2: Graph Traversal");

    expect(screen.queryByRole("button", { name: /Add deadline/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Edit Quiz 2/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Reschedule Quiz 2/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Mark Quiz 2: Graph Traversal done" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/assignments/dl-active-1/completion",
        expect.objectContaining({ method: "PUT", body: JSON.stringify({ isDone: true }) })
      )
    );
  });

  it("hides Join class in Settings when already enrolled in an active cohort", async () => {
    renderWithRole("student", <NotificationSettings />);
    await screen.findByText("student@nu.edu.pk");
    expect(screen.queryByRole("link", { name: "Join class" })).toBeNull();
  });

  it("blocks Student from /admin and /settings/roster", async () => {
    renderWithRole("student", <AdminPage />);
    await screen.findByText("Class Admin access required");

    cleanup();
    renderWithRole("student", <RosterPage />);
    await screen.findByText("Class managers only");
  });

  it("opens DeadlineDetail for any enrolled cohort without Edit, Reschedule, or Cancel buttons for Student", async () => {
    renderWithRole("student", <DeadlineDetail deadlineId="dl-active-1" />);
    await screen.findByText("Quiz 2: Graph Traversal");
    expect(screen.getByRole("link", { name: /Open course portal/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Add to calendar/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Copy link/i })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Edit$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Reschedule$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Cancel deadline/i })).toBeNull();

    cleanup();
    renderWithRole("student", <DeadlineDetail deadlineId="dl-other-class" />);
    await screen.findByText("Archived Midterm Review");
  });
});

describe("Teacher view", () => {
  it("shows Teacher badge, previews a deadline as student before publishing, and quick-reschedules from card", async () => {
    renderWithRole("teacher", <DeadlineFeed />);
    await screen.findByText("Quiz 2: Graph Traversal");
    expect(screen.getAllByText("Teacher").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Add deadline/i }));
    const createDialog = await screen.findByRole("dialog");
    fireEvent.change(within(createDialog).getByLabelText(/Title/i), {
      target: { value: "Lab 7: Graph Algorithms" },
    });
    fireEvent.click(within(createDialog).getByRole("button", { name: /Add instructions or portal link/i }));
    fireEvent.change(within(createDialog).getByLabelText(/Instructions/i), {
      target: { value: "Review **Dijkstra** carefully." },
    });
    fireEvent.click(within(createDialog).getByRole("tab", { name: /Preview as student/i }));
    expect(within(createDialog).getByText("Lab 7: Graph Algorithms")).toBeTruthy();
    expect(within(createDialog).getByText("Dijkstra").tagName).toBe("STRONG");
    expect(within(createDialog).getByText("Teacher")).toBeTruthy();

    fireEvent.click(within(createDialog).getByRole("button", { name: /Publish deadline/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/assignments",
        expect.objectContaining({ method: "POST" })
      )
    );
    await screen.findByText(/Lab 7: Graph Algorithms is now live/i);
    fireEvent.click(within(createDialog).getByRole("button", { name: /Back to deadlines/i }));

    fireEvent.click(screen.getByRole("button", { name: /Reschedule Quiz 2: Graph Traversal/i }));
    const rescheduleDialog = await screen.findByRole("dialog");
    expect(within(rescheduleDialog).getByText("Reschedule deadline")).toBeTruthy();
    fireEvent.click(within(rescheduleDialog).getByRole("button", { name: "+1 day" }));
    fireEvent.click(within(rescheduleDialog).getByRole("button", { name: /Save new due time/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/assignments/dl-active-1",
        expect.objectContaining({ method: "PATCH" })
      )
    );
  });

  it("allows Teacher to view read-only roster without emails, blocks /admin with roster shortcut, and shows DeadlineDetail actions", async () => {
    renderWithRole("teacher", <RosterPage />);
    await screen.findByText("Class roster (2)");
    expect(screen.getByText("BSCS5A2027")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Rotate/i })).toBeNull();
    expect(screen.queryByText("zainab.tariq@nu.edu.pk")).toBeNull();

    cleanup();
    renderWithRole("teacher", <AdminPage />);
    const rosterLink = await screen.findByRole("link", { name: "View class roster" });
    expect(screen.getByText("Class Admin access required")).toBeTruthy();
    expect(rosterLink.getAttribute("href")).toBe("/settings/roster");

    cleanup();
    renderWithRole("teacher", <DeadlineDetail deadlineId="dl-active-1" />);
    await screen.findByText("Quiz 2: Graph Traversal");
    expect(screen.getByRole("button", { name: /^Reschedule$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Edit$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Cancel deadline/i })).toBeTruthy();
  });
});

describe("CR and GR views", () => {
  for (const role of ["cr", "gr"] as const) {
    it(`allows ${role.toUpperCase()} to publish deadlines, view read-only roster without emails, and blocks /admin`, async () => {
      renderWithRole(role, <DeadlineFeed />);
      const addButton = await screen.findByRole("button", { name: /Add deadline/i });
      fireEvent.click(addButton);

      const dialog = await screen.findByRole("dialog");
      fireEvent.change(within(dialog).getByLabelText(/Title/i), {
        target: { value: "Lab 6: Indexing" },
      });
      fireEvent.click(within(dialog).getByRole("button", { name: /Publish deadline/i }));

      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          "/api/assignments",
          expect.objectContaining({ method: "POST" })
        )
      );
      await screen.findByText(/Lab 6: Indexing is now live/i);

      cleanup();
      renderWithRole(role, <RosterPage />);
      await screen.findByText("Class roster (2)");
      expect(screen.getByText("BSCS5A2027")).toBeTruthy();
      expect(screen.queryByRole("button", { name: /Rotate/i })).toBeNull();
      expect(screen.queryByText("zainab.tariq@nu.edu.pk")).toBeNull();

      cleanup();
      renderWithRole(role, <AdminPage />);
      await screen.findByText("Class Admin access required");
    });

    it(`shows Edit and Cancel controls in DeadlineDetail for ${role.toUpperCase()}`, async () => {
      renderWithRole(role, <DeadlineDetail deadlineId="dl-active-1" />);
      await screen.findByText("Quiz 2: Graph Traversal");
      expect(screen.getByRole("button", { name: /^Edit$/i })).toBeTruthy();
      expect(screen.getByRole("button", { name: /Cancel deadline/i })).toBeTruthy();
    });
  }
});

describe("Admin view", () => {
  it("asks for confirmation before declining a pending account", async () => {
    renderWithRole("admin", <AdminPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = screen.getByRole("dialog", { name: "Decline account request?" });
    expect(within(dialog).getByText("Mushtaq Ahmad")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep request" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
  });
  it("renders invite rotation, roster management with member emails, purge queue, archive, and create class", async () => {
    renderWithRole("admin", <AdminPage />);
    await screen.findByText("Class administration");

    expect(screen.getByText("BSCS5A2027")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Rotate/i })).toBeTruthy();
    expect(await screen.findByText("Pending account approvals (1)")).toBeTruthy();
    expect(screen.getByText("Mushtaq Ahmad")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Approve & add/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/classes/class-1/pending",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ userId: "pending-user-1", role: "student" }),
        })
      )
    );
    expect(screen.getAllByText("zainab.tariq@nu.edu.pk").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("combobox", { name: /Role for Zainab Tariq/i }).length).toBeGreaterThan(0);
    expect(screen.getByText("Cancelled deadlines (1)")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Purge/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Archive class/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Create class/i }));
    const createDialog = await screen.findByRole("dialog");
    expect(within(createDialog).getByText("Create new class")).toBeTruthy();
  });
});

describe("Settings, push sync, and preference updates", () => {
  it("detects denied browser notification permission as blocked", async () => {
    vi.stubGlobal("Notification", { permission: "denied" });
    vi.stubGlobal("PushManager", function PushManager() {});
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { ready: Promise.resolve({ pushManager: { getSubscription: vi.fn() } }) },
    });

    renderWithRole("student", <NotificationSettings />);
    await screen.findByText(/Permission denied in browser settings/i);
  });

  it("unsubscribes and deletes push subscription on Turn off on this device, and preserves rapid preference toggles", async () => {
    const unsubscribe = vi.fn().mockResolvedValue(true);
    const getSubscription = vi.fn().mockResolvedValue({
      endpoint: "https://push.example.test/sub-1",
      unsubscribe,
    });
    vi.stubGlobal("Notification", { permission: "granted" });
    vi.stubGlobal("PushManager", function PushManager() {});
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { ready: Promise.resolve({ pushManager: { getSubscription } }) },
    });

    renderWithRole("student", <NotificationSettings />);
    const turnOffButton = await screen.findByRole("button", { name: /Turn off on this device/i });
    fireEvent.click(turnOffButton);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/push/subscribe",
        expect.objectContaining({
          method: "DELETE",
          body: JSON.stringify({ endpoint: "https://push.example.test/sub-1" }),
        })
      );
      expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    const toggle48h = screen.getByLabelText("48 hours before") as HTMLInputElement;
    const toggle24h = screen.getByLabelText("24 hours before") as HTMLInputElement;
    fireEvent.click(toggle48h);
    fireEvent.click(toggle24h);

    await waitFor(() => {
      const prefCalls = fetchMock.mock.calls.filter(([url]) => url === "/api/notification-preferences");
      expect(prefCalls).toHaveLength(2);
      const lastBody = JSON.parse(String(prefCalls[1][1]?.body));
      expect(lastBody.remind48h).toBe(false);
      expect(lastBody.remind24h).toBe(false);
    });
  });
});

describe("Admin Teacher role assignment", () => {
  it("lists Teacher in PendingApprovalsPanel and RosterTable and uses formatted labels in confirmation", async () => {
    renderWithRole("admin", <AdminPage />);
    const pendingSelect = await screen.findByRole("combobox", { name: /Assign role for Mushtaq Ahmad/i });
    expect(within(pendingSelect).getByRole("option", { name: "Teacher" })).toBeTruthy();

    const rosterSelects = screen.getAllByRole("combobox", { name: /Role for Zainab Tariq/i });
    expect(within(rosterSelects[0]).getByRole("option", { name: "Teacher" })).toBeTruthy();
    fireEvent.change(rosterSelects[0], { target: { value: "teacher" } });

    const confirmDialog = await screen.findByRole("dialog");
    expect(confirmDialog.textContent).toContain("Teacher");
    expect(confirmDialog.textContent).not.toContain("TEACHER");
  });
});
