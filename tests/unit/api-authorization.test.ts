import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { POST as publish } from "@/app/api/assignments/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { PATCH as updateClass } from "@/app/api/classes/[classId]/route";
import { DELETE as declinePending, GET as listPending, POST as approvePending } from "@/app/api/classes/[classId]/pending/route";
import { POST as scan } from "@/app/api/cron/reminders/route";
import { POST as dispatch } from "@/app/api/notifications/dispatch/route";
import { GET as callback } from "@/app/auth/callback/route";
import { GET as confirm } from "@/app/auth/confirm/route";
import { POST as join } from "@/app/api/classes/join/route";
const mocks = vi.hoisted(() => ({ user: vi.fn(), membership: vi.fn(), publishAssignment: vi.fn(), dispatchJobs: vi.fn(), rpc: vi.fn(), worker: vi.fn(), from: vi.fn(), signInWithPassword: vi.fn() }));
vi.mock("@/lib/server/session", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/server/session")>(), getAuthenticatedSessionUser: mocks.user }));
vi.mock("@/lib/server/supabaseServer", () => ({ isSupabaseConfigured: () => true, createSupabaseServerClient: async () => ({ rpc: mocks.rpc, from: mocks.from, auth: { signInWithPassword: mocks.signInWithPassword } }) }));
vi.mock("@/lib/server/supabaseWorker", () => ({ createSupabaseWorkerClient: mocks.worker }));
vi.mock("@/lib/server/assignments", () => ({ listClassAssignments: vi.fn(), publishAssignment: mocks.publishAssignment }));
vi.mock("@/lib/server/notificationDispatch", () => ({ dispatchPendingNotificationJobs: mocks.dispatchJobs }));
vi.mock("@/lib/server/authorization", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/server/authorization")>(), requireActiveMembership: mocks.membership }));
beforeEach(() => { vi.resetAllMocks(); mocks.user.mockResolvedValue({ id: "verified-user" }); mocks.publishAssignment.mockResolvedValue({ id: "saved" }); mocks.dispatchJobs.mockResolvedValue({ claimed: 0, sent: 0, failed: 0, skipped: 0 }); });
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
  it("rejects empty classId before membership check when publishing", async () => {
    const body = { ...payload(), classId: "   " };
    const response = await publish(request(body));
    expect(response.status).toBe(400);
    expect(mocks.membership).not.toHaveBeenCalled();
  });
  it("rotates invite codes using the cohort name prefix instead of UUID", async () => {
    mocks.membership.mockResolvedValue({ role: "admin", classes: { id: "uuid-1234", name: "BSCS-5A", status: "active" } });
    const single = vi.fn().mockResolvedValue({ data: { invite_code: "BSCS5A9999" }, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const eq = vi.fn().mockReturnValue({ select });
    const update = vi.fn().mockReturnValue({ eq });
    mocks.from.mockReturnValue({ update });

    const req = new Request("https://app.test.invalid/api/classes/uuid-1234", {
      method: "PATCH",
      body: JSON.stringify({ action: "rotate_invite" }),
      headers: { "Content-Type": "application/json" },
    });
    const response = await updateClass(req, { params: Promise.resolve({ classId: "uuid-1234" }) });
    expect(response.status).toBe(200);
    const updatedPayload = update.mock.calls[0][0] as { invite_code: string };
    expect(updatedPayload.invite_code).toMatch(/^BSCS5A[A-Z0-9]{4}$/);
  });

  it("creates pending unconfirmed users on POST /api/auth/signup and maps duplicate emails to 409", async () => {
    const createUser = vi.fn().mockResolvedValue({ data: { user: { id: "u-1" } }, error: null });
    mocks.worker.mockReturnValue({ auth: { admin: { createUser } } });

    const res = await signup(
      new Request("https://app.test.invalid/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Mushtaq Ahmad",
          email: "SP25-BAI-047@ISBSTUDENT.COMSATS.EDU.PK",
          password: "strong-password",
          inviteCode: "bscs5a-2027",
        }),
      })
    );
    expect(res.status).toBe(201);
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "sp25-bai-047@isbstudent.comsats.edu.pk",
        email_confirm: false,
        user_metadata: expect.objectContaining({
          display_name: "Mushtaq Ahmad",
          approval_status: "pending",
          requested_invite_code: "BSCS5A2027",
        }),
      })
    );

    createUser.mockResolvedValueOnce({ data: null, error: new Error("User already been registered") });
    const dup = await signup(
      new Request("https://app.test.invalid/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Mushtaq Ahmad",
          email: "sp25-bai-047@isbstudent.comsats.edu.pk",
          password: "strong-password",
        }),
      })
    );
    expect(dup.status).toBe(409);
  });

  it("blocks non-admins from pending approvals and lets admins approve or safely decline pending users", async () => {
    mocks.membership.mockResolvedValue({ role: "cr", classes: { id: "c-1", status: "active" } });
    const forbidden = await listPending(new Request("https://app.test.invalid/api/classes/c-1/pending"), {
      params: Promise.resolve({ classId: "c-1" }),
    });
    expect(forbidden.status).toBe(403);

    mocks.membership.mockResolvedValue({ role: "admin", classes: { id: "c-1", status: "active" } });
    const listUsers = vi.fn().mockResolvedValue({
      data: {
        users: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            email: "pending@nu.edu.pk",
            email_confirmed_at: null,
            created_at: "2026-12-08T10:00:00Z",
            user_metadata: { display_name: "Pending Student", requested_invite_code: "BSCS5A2027" },
          },
          {
            id: "22222222-2222-4222-8222-222222222222",
            email: "confirmed@nu.edu.pk",
            email_confirmed_at: "2026-12-08T09:00:00Z",
            created_at: "2026-12-08T09:00:00Z",
            user_metadata: { display_name: "Confirmed Student" },
          },
        ],
      },
      error: null,
    });
    const getUserById = vi.fn().mockResolvedValue({
      data: { user: { id: "11111111-1111-4111-8111-111111111111", email_confirmed_at: null, user_metadata: { display_name: "Pending Student" } } },
      error: null,
    });
    const updateUserById = vi.fn().mockResolvedValue({ error: null });
    const deleteUser = vi.fn().mockResolvedValue({ error: null });
    mocks.worker.mockReturnValue({ auth: { admin: { listUsers, getUserById, updateUserById, deleteUser } } });
    mocks.from.mockReturnValue({
      select: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }),
    });
    mocks.rpc.mockResolvedValue({ error: null });

    const listRes = await listPending(new Request("https://app.test.invalid/api/classes/c-1/pending"), {
      params: Promise.resolve({ classId: "c-1" }),
    });
    expect(listRes.status).toBe(200);
    const listed = await listRes.json();
    expect(listed.pending).toHaveLength(1);
    expect(listed.pending[0].email).toBe("pending@nu.edu.pk");

    const approveRes = await approvePending(
      new Request("https://app.test.invalid/api/classes/c-1/pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "11111111-1111-4111-8111-111111111111", role: "student" }),
      }),
      { params: Promise.resolve({ classId: "c-1" }) }
    );
    expect(approveRes.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("approve_cohort_member", {
      target_class: "c-1",
      target_user: "11111111-1111-4111-8111-111111111111",
      assigned_role: "student",
    });
    expect(updateUserById).toHaveBeenCalledWith(
      "11111111-1111-4111-8111-111111111111",
      expect.objectContaining({ email_confirm: true })
    );

    getUserById.mockResolvedValueOnce({
      data: { user: { id: "22222222-2222-4222-8222-222222222222", email_confirmed_at: "2026-12-08T09:00:00Z" } },
      error: null,
    });
    const declineConfirmed = await declinePending(
      new Request("https://app.test.invalid/api/classes/c-1/pending", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "22222222-2222-4222-8222-222222222222" }),
      }),
      { params: Promise.resolve({ classId: "c-1" }) }
    );
    expect(declineConfirmed.status).toBe(409);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("dispatches push jobs immediately on publish when notifyImmediately is true and skips when false", async () => {
    mocks.membership.mockResolvedValue({ role: "cr", classes: { status: "active" } });

    const notifyRes = await publish(request(payload()));
    expect(notifyRes.status).toBe(201);
    expect(mocks.dispatchJobs).toHaveBeenCalledWith({ assignmentId: "saved", limit: 5 });

    mocks.dispatchJobs.mockClear();
    const silentRes = await publish(request({ ...payload(), notifyImmediately: false }));
    expect(silentRes.status).toBe(201);
    expect(mocks.dispatchJobs).not.toHaveBeenCalled();
  });

  it("handles POST /api/auth/login via same-origin server client and maps unconfirmed accounts to 403", async () => {
    mocks.signInWithPassword.mockResolvedValueOnce({ error: new Error("Email not confirmed") });
    const pendingRes = await loginRoute(
      new Request("https://app.test.invalid/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "Friend@Test.Invalid", password: "password123" }),
      })
    );
    expect(pendingRes.status).toBe(403);
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: "friend@test.invalid",
      password: "password123",
    });

    mocks.signInWithPassword.mockResolvedValueOnce({ error: new Error("Invalid login credentials") });
    const badRes = await loginRoute(
      new Request("https://app.test.invalid/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "friend@test.invalid", password: "wrong-password" }),
      })
    );
    expect(badRes.status).toBe(401);

    mocks.signInWithPassword.mockResolvedValueOnce({ error: null });
    const okRes = await loginRoute(
      new Request("https://app.test.invalid/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "Friend@Test.Invalid", password: "password123" }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ signedIn: true });
  });
});
