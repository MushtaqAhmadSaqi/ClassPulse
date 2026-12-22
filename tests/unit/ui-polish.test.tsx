// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { RoleBadge } from "@/components/ui/Badge";
import { ToastRegion } from "@/components/ui/ToastRegion";
import { Modal } from "@/components/ui/Modal";
import { RosterTable } from "@/components/classes/RosterTable";
import { ClassPulseContext, type ClassPulseContextValue } from "@/context/ClassPulseContext";
import { DEFAULT_PREFERENCES } from "@/lib/seedData";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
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
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ThemeToggle", () => {
  it("toggles between light and dark theme preferences and persists to localStorage", () => {
    render(<ThemeToggle />);
    const toDark = screen.getByRole("button", { name: "Switch to dark theme" });
    fireEvent.click(toDark);

    const savedDark = JSON.parse(localStorage.getItem("classpulse-appearance") || "{}");
    expect(savedDark.theme).toBe("dark");

    const toLight = screen.getByRole("button", { name: "Switch to light theme" });
    fireEvent.click(toLight);

    const savedLight = JSON.parse(localStorage.getItem("classpulse-appearance") || "{}");
    expect(savedLight.theme).toBe("light");
  });
});

describe("ToastRegion", () => {
  it("renders toast variants, triggers Undo action, and dismisses", () => {
    const onUndo = vi.fn();
    const onDismiss = vi.fn();
    render(
      <ToastRegion
        toasts={[
          {
            id: "t-1",
            title: "Marked done (Private to you)",
            description: "Quiz 2: Graph Traversal",
            variant: "success",
            actionLabel: "Undo",
            onAction: onUndo,
          },
        ]}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText("Marked done (Private to you)")).toBeTruthy();
    expect(screen.getByText("Quiz 2: Graph Traversal")).toBeTruthy();

    expect(screen.getByRole("status")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith("t-1");

    fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it("uses role='alert' for error toasts and renders all five RoleBadge labels", () => {
    render(
      <>
        <ToastRegion
          toasts={[
            { id: "t-err", title: "Permission denied", description: "Admin required", variant: "error" },
            { id: "t-info", title: "Synced", variant: "default" },
          ]}
          onDismiss={vi.fn()}
        />
        <RoleBadge role="student" />
        <RoleBadge role="teacher" />
        <RoleBadge role="cr" />
        <RoleBadge role="gr" />
        <RoleBadge role="admin" />
      </>
    );

    expect(screen.getByRole("alert").textContent).toContain("Permission denied");
    expect(screen.getByRole("status").textContent).toContain("Synced");
    for (const label of ["Student", "Teacher", "CR", "GR", "Admin"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });
});

describe("Modal focus trap and Escape dismissal", () => {
  it("traps Tab cycling inside dialog and closes on Escape", () => {
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
      { width: 100, height: 40 } as DOMRect,
    ] as unknown as DOMRectList);

    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Confirm action">
        <div className="p-4 flex gap-2">
          <button type="button">First</button>
          <button type="button">Last</button>
        </div>
      </Modal>
    );

    const closeBtn = screen.getByRole("button", { name: "Close" });
    const lastBtn = screen.getByRole("button", { name: "Last" });

    lastBtn.focus();
    expect(document.activeElement).toBe(lastBtn);
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastBtn);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("RosterTable search and filter recovery", () => {
  it("clears search input and resets filtered empty state back to full roster", () => {
    const mockCtx: ClassPulseContextValue = {
      hydrated: true,
      signedIn: true,
      currentUser: {
        id: "u-1",
        name: "Ayesha Khan",
        email: "ayesha@nu.edu.pk",
        avatarInitials: "AK",
        createdAt: "2026-09-01T00:00:00Z",
      },
      currentRole: "cr",
      activeClass: {
        id: "c-1",
        name: "BSCS-5A",
        department: "CS",
        semester: "Spring 2027",
        inviteCode: "BSCS5A2027",
        status: "active",
        ownerId: "u-admin",
        createdAt: "2026-09-01T00:00:00Z",
      },
      classes: [],
      activeMembers: [
        {
          id: "m-1",
          classId: "c-1",
          userId: "u-1",
          name: "Ayesha Khan",
          email: "",
          role: "cr",
          status: "active",
          joinedAt: "2026-09-01T00:00:00Z",
        },
        {
          id: "m-2",
          classId: "c-1",
          userId: "u-2",
          name: "Zainab Tariq",
          email: "",
          role: "student",
          status: "active",
          joinedAt: "2026-09-01T00:00:00Z",
        },
      ],
      allMembers: [],
      deadlines: [],
      activeClassDeadlines: [],
      completedIds: [],
      notifications: [],
      unreadCount: 0,
      pushStatus: "not-enabled",
      preferences: DEFAULT_PREFERENCES,
      lastSyncedAt: "2026-09-01T00:00:00Z",
      isOffline: false,
      simulatedOffline: false,
      toasts: [],
      dismissToast: vi.fn(),
      pushToast: vi.fn(),
      switchPersona: vi.fn(),
      signInWithEmail: vi.fn(),
      signUpAccount: vi.fn(),
      signOut: vi.fn(),
      switchCohort: vi.fn(),
      joinByInviteCode: vi.fn(),
      createClass: vi.fn(),
      rotateInviteCode: vi.fn(),
      updateMemberRole: vi.fn(),
      removeMember: vi.fn(),
      toggleArchiveClass: vi.fn(),
      getDeadlineById: vi.fn(),
      toggleDeadlineDone: vi.fn(),
      createDeadline: vi.fn(),
      updateDeadline: vi.fn(),
      cancelDeadline: vi.fn(),
      purgeDeadline: vi.fn(),
      setPushStatus: vi.fn(),
      requestBrowserPushPermission: vi.fn(),
      disableBrowserPush: vi.fn(),
      sendTestNotification: vi.fn(),
      updatePreferences: vi.fn(),
      markAllAlertsRead: vi.fn(),
      markAlertRead: vi.fn(),
      toggleSimulatedOffline: vi.fn(),
      clearLocalOfflineCache: vi.fn(),
      resetDemoData: vi.fn(),
      refreshSession: vi.fn(),
    };

    render(
      <ClassPulseContext.Provider value={mockCtx}>
        <RosterTable isAdminView={false} />
      </ClassPulseContext.Provider>
    );

    const searchBox = screen.getByRole("searchbox", { name: "Search roster" });
    fireEvent.change(searchBox, { target: { value: "Nobody" } });

    expect(screen.getByText("0 matching members")).toBeTruthy();
    expect(screen.getByText("No members match your filter.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear roster search" }));
    expect(screen.getAllByText("Ayesha Khan").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Zainab Tariq").length).toBeGreaterThan(0);
  });
});
