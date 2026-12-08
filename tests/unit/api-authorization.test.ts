import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { POST as publish } from "@/app/api/assignments/route";
import { POST as scan } from "@/app/api/cron/reminders/route";
import { POST as dispatch } from "@/app/api/notifications/dispatch/route";
import { GET as callback } from "@/app/auth/callback/route";
import { GET as confirm } from "@/app/auth/confirm/route";
import { POST as join } from "@/app/api/classes/join/route";
const mocks = vi.hoisted(() => ({ user: vi.fn(), membership: vi.fn(), publishAssignment: vi.fn(), rpc: vi.fn(), worker: vi.fn() }));
vi.mock("@/lib/server/session", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/server/session")>(), getAuthenticatedSessionUser: mocks.user }));
vi.mock("@/lib/server/supabaseServer", () => ({ isSupabaseConfigured: () => true, createSupabaseServerClient: async () => ({ rpc: mocks.rpc }) }));
vi.mock("@/lib/server/supabaseWorker", () => ({ createSupabaseWorkerClient: mocks.worker }));
vi.mock("@/lib/server/assignments", () => ({ listClassAssignments: vi.fn(), publishAssignment: mocks.publishAssignment }));
vi.mock("@/lib/server/authorization", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/server/authorization")>(), requireActiveMembership: mocks.membership }));
beforeEach(() => { vi.resetAllMocks(); mocks.user.mockResolvedValue({ id: "verified-user" }); mocks.publishAssignment.mockResolvedValue({ id: "saved" }); });
afterEach(() => vi.unstubAllEnvs());
function request(body: object) { return new Request("https://app.test.invalid/api/assignments", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }); }
function payload() { return { classId: "my-class", authorId: "forged-author", title: "Test deadline", course: "CS-101", category: "quiz", instructions: "Read the chapter", dueAt: new Date(Date.now() + 3 * 86400000).toISOString(), notifyImmediately: true }; }
describe("API authorization boundaries", () => {
  it("rejects unauthenticated publishing", async () => { mocks.user.mockResolvedValue(null); expect((await publish(request(payload()))).status).toBe(401); expect(mocks.publishAssignment).not.toHaveBeenCalled(); });
  for (const role of ["student", "cr", "gr", "admin"]) {
    it(`enforces ${role} publishing rights using the verified actor`, async () => {
      mocks.membership.mockResolvedValue({ role, classes: { status: "active" } });
      expect((await publish(request(payload()))).status).toBe(role === "student" ? 403 : 201);
      if (role !== "student") expect(mocks.publishAssignment).toHaveBeenCalledWith("my-class", "verified-user", expect.any(Object));
      else expect(mocks.publishAssignment).not.toHaveBeenCalled();
    });
  }
  it("rejects publishing to an archived class even by an admin", async () => { mocks.membership.mockResolvedValue({ role: "admin", classes: { status: "archived" } }); expect((await publish(request(payload()))).status).toBe(403); });
  it("rejects cross-cohort publishing", async () => { mocks.membership.mockResolvedValue(null); expect((await publish(request(payload()))).status).toBe(403); });
  it("fails closed when worker authentication secrets are absent", async () => {
    vi.stubEnv("CRON_SECRET", ""); vi.stubEnv("DISPATCH_SECRET", "");
    expect((await scan(request({}))).status).toBe(401); expect((await dispatch(request({}))).status).toBe(401); expect(mocks.worker).not.toHaveBeenCalled();
  });
  it("rejects missing OAuth codes and email confirmation tokens", async () => {
    expect((await callback(new Request("https://app.test.invalid/auth/callback?next=/admin"))).headers.get("location")).toContain("/login?error=oauth_failed");
    expect((await confirm(new Request("https://app.test.invalid/auth/confirm?next=/admin"))).headers.get("location")).toContain("/verify-email?error=expired_or_invalid");
  });
  it("does not claim enrollment succeeded after a database rejection", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error("Membership removed") });
    const response = await join(request({ code: "TESTCLASS1" }));
    expect(response.status).toBe(409); expect(await response.json()).toEqual({ error: "Membership removed" });
  });
});
