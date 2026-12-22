import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { POST as publish } from "@/app/api/assignments/route";
import { DELETE as purgeAssignment, PATCH as updateAssignment } from "@/app/api/assignments/[id]/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as createClass } from "@/app/api/classes/route";
import { PATCH as updateClass } from "@/app/api/classes/[classId]/route";
import { GET as listMembers } from "@/app/api/classes/[classId]/members/route";
import { DELETE as removeMember, PATCH as updateMemberRole } from "@/app/api/classes/[classId]/members/[userId]/route";
import { DELETE as declinePending, GET as listPending, POST as approvePending } from "@/app/api/classes/[classId]/pending/route";
import { POST as scan } from "@/app/api/cron/reminders/route";
import { POST as dispatch } from "@/app/api/notifications/dispatch/route";
import { GET as getSession } from "@/app/api/session/route";
import { GET as callback } from "@/app/auth/callback/route";
import { GET as confirm } from "@/app/auth/confirm/route";
import { POST as join } from "@/app/api/classes/join/route";
const mocks = vi.hoisted(() => ({ user: vi.fn(), membership: vi.fn(), anyAdminMembership: vi.fn(), createCohortClass: vi.fn(), publishAssignment: vi.fn(), dispatchJobs: vi.fn(), rpc: vi.fn(), worker: vi.fn(), from: vi.fn(), signInWithPassword: vi.fn(), getUser: vi.fn() }));
vi.mock("@/lib/server/session", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/server/session")>(), getAuthenticatedSessionUser: mocks.user }));
vi.mock("@/lib/server/supabaseServer", () => ({ isSupabaseConfigured: () => true, createSupabaseServerClient: async () => ({ rpc: mocks.rpc, from: mocks.from, auth: { signInWithPassword: mocks.signInWithPassword, getUser: mocks.getUser } }) }));
vi.mock("@/lib/server/supabaseWorker", () => ({ createSupabaseWorkerClient: mocks.worker }));
vi.mock("@/lib/server/assignments", () => ({ listClassAssignments: vi.fn(), publishAssignment: mocks.publishAssignment }));
vi.mock("@/lib/server/classes", () => ({ createCohortClass: mocks.createCohortClass }));
vi.mock("@/lib/server/notificationDispatch", () => ({ dispatchPendingNotificationJobs: mocks.dispatchJobs }));
vi.mock("@/lib/server/authorization", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/server/authorization")>(), requireActiveMembership: mocks.membership, requireAnyActiveAdminMembership: mocks.anyAdminMembership }));
beforeEach(() => { vi.resetAllMocks(); mocks.user.mockResolvedValue({ id: "verified-user" }); mocks.publishAssignment.mockResolvedValue({ id: "saved" }); mocks.dispatchJobs.mockResolvedValue({ claimed: 0, sent: 0, failed: 0, skipped: 0 }); });
afterEach(() => vi.unstubAllEnvs());
function request(body: object) { return new Request("https://app.test.invalid/api/assignments", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }); }
function payload() { return { classId: "my-class", authorId: "forged-author", title: "Test deadline", course: "CS-101", category: "quiz", instructions: "Read the chapter", dueAt: new Date(Date.now() + 3 * 86400000).toISOString(), notifyImmediately: true }; }
describe("API authorization boundaries", () => {
  it("rejects unauthenticated publishing", async () => { mocks.user.mockResolvedValue(null); expect((await publish(request(payload()))).status).toBe(401); expect(mocks.publishAssignment).not.toHaveBeenCalled(); });
  for (const role of ["student", "teacher", "cr", "gr", "admin"]) {
    it(`enforces ${role} publishing rights using the verified actor`, async () => {
      mocks.membership.mockResolvedValue({ role, classes: { status: "active" } });
      const res = await publish(request(payload()));
      expect(res.status).toBe(role === "student" ? 403 : 201);
      if (role !== "student") expect(mocks.publishAssignment).toHaveBeenCalledWith("my-class", "verified-user", expect.any(Object));
      else {
        expect(await res.json()).toMatchObject({ code: "FORBIDDEN_MANAGER_REQUIRED" });
        expect(mocks.publishAssignment).not.toHaveBeenCalled();
      }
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

  it("enforces PATCH and DELETE /api/assignments/[id] across all five roles and lifecycle states", async () => {
    const activeRow = {
      id: "dl-1",
      class_id: "c-1",
      lifecycle: "active",
      due_at: new Date(Date.now() + 2 * 86400000).toISOString(),
      scheduling_revision: 1,
    };
    const cancelledRow = { ...activeRow, lifecycle: "cancelled" };

    for (const role of ["student", "teacher", "cr", "gr", "admin"] as const) {
      mocks.membership.mockResolvedValue({ role, classes: { id: "c-1", status: "active" } });
      const single = vi.fn().mockResolvedValue({ data: { ...activeRow, title: "Updated" }, error: null });
      const update = vi.fn().mockReturnValue({ eq: () => ({ select: () => ({ single }) }) });
      const delEq = vi.fn().mockResolvedValue({ error: null });
      mocks.from.mockReturnValue({
        select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: activeRow }) }) }),
        update,
        delete: () => ({ eq: delEq }),
      });

      const editRes = await updateAssignment(
        new Request("https://app.test.invalid/api/assignments/dl-1", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload()),
        }),
        { params: Promise.resolve({ id: "dl-1" }) }
      );
      expect(editRes.status, `PATCH edit ${role}`).toBe(role === "student" ? 403 : 200);
      if (role === "student") {
        expect(await editRes.json()).toMatchObject({ code: "FORBIDDEN_MANAGER_REQUIRED" });
        expect(update).not.toHaveBeenCalled();
      }

      const cancelRes = await updateAssignment(
        new Request("https://app.test.invalid/api/assignments/dl-1", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lifecycle: "cancelled" }),
        }),
        { params: Promise.resolve({ id: "dl-1" }) }
      );
      expect(cancelRes.status, `PATCH cancel ${role}`).toBe(role === "student" ? 403 : 200);

      const purgeActiveRes = await purgeAssignment(
        new Request("https://app.test.invalid/api/assignments/dl-1", { method: "DELETE" }),
        { params: Promise.resolve({ id: "dl-1" }) }
      );
      expect(purgeActiveRes.status, `DELETE active ${role}`).toBe(role === "admin" ? 409 : 403);
      expect(delEq).not.toHaveBeenCalled();
    }

    mocks.membership.mockResolvedValue({ role: "teacher", classes: { id: "c-1", status: "archived" } });
    mocks.from.mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: activeRow }) }) }),
    });
    const archivedPatch = await updateAssignment(
      new Request("https://app.test.invalid/api/assignments/dl-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload()),
      }),
      { params: Promise.resolve({ id: "dl-1" }) }
    );
    expect(archivedPatch.status).toBe(403);
    expect(await archivedPatch.json()).toMatchObject({ code: "CLASS_ARCHIVED" });

    mocks.from.mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: cancelledRow }) }) }),
      delete: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }),
    });
    for (const role of ["student", "teacher", "cr", "gr"] as const) {
      mocks.membership.mockResolvedValue({ role, classes: { id: "c-1", status: "active" } });
      const res = await purgeAssignment(
        new Request("https://app.test.invalid/api/assignments/dl-1", { method: "DELETE" }),
        { params: Promise.resolve({ id: "dl-1" }) }
      );
      expect(res.status, `DELETE cancelled ${role}`).toBe(403);
      expect(await res.json()).toMatchObject({ code: "FORBIDDEN_ADMIN_REQUIRED" });
    }
    mocks.membership.mockResolvedValue({ role: "admin", classes: { id: "c-1", status: "active" } });
    const adminPurge = await purgeAssignment(
      new Request("https://app.test.invalid/api/assignments/dl-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "dl-1" }) }
    );
    expect(adminPurge.status).toBe(200);
  });

  it("enforces roster access and masks classmate emails for Teacher, CR, and GR", async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        { id: "m-1", user_id: "u-1", display_name: "Zainab", role: "student", joined_at: "2026-12-01T00:00:00Z", email: "zainab@nu.edu.pk" },
      ],
      error: null,
    });

    mocks.membership.mockResolvedValue({ role: "student", classes: { id: "c-1", status: "active" } });
    const studentRes = await listMembers(new Request("https://app.test.invalid/api/classes/c-1/members"), {
      params: Promise.resolve({ classId: "c-1" }),
    });
    expect(studentRes.status).toBe(403);
    expect(await studentRes.json()).toMatchObject({ code: "FORBIDDEN_MANAGER_REQUIRED" });

    for (const role of ["teacher", "cr", "gr"] as const) {
      mocks.membership.mockResolvedValue({ role, classes: { id: "c-1", status: "active" } });
      const res = await listMembers(new Request("https://app.test.invalid/api/classes/c-1/members"), {
        params: Promise.resolve({ classId: "c-1" }),
      });
      expect(res.status, `GET members ${role}`).toBe(200);
      const json = await res.json();
      expect(json.members[0].email).toBeUndefined();
    }

    mocks.membership.mockResolvedValue({ role: "admin", classes: { id: "c-1", status: "active" } });
    const adminRes = await listMembers(new Request("https://app.test.invalid/api/classes/c-1/members"), {
      params: Promise.resolve({ classId: "c-1" }),
    });
    expect(adminRes.status).toBe(200);
    expect((await adminRes.json()).members[0].email).toBe("zainab@nu.edu.pk");
  });

  it("restricts class creation, class settings, member role updates, and pending approvals to admins", async () => {
    mocks.anyAdminMembership.mockResolvedValue(null);
    const createDenied = await createClass(
      new Request("https://app.test.invalid/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "BSCS-6A", department: "Computer Science", semester: "Fall 2027" }),
      })
    );
    expect(createDenied.status).toBe(403);
    expect(await createDenied.json()).toMatchObject({ code: "FORBIDDEN_ADMIN_REQUIRED" });
    expect(mocks.createCohortClass).not.toHaveBeenCalled();

    mocks.anyAdminMembership.mockResolvedValue({ id: "m-admin", role: "admin" });
    mocks.createCohortClass.mockResolvedValue({ id: "c-new", name: "BSCS-6A" });
    const createOk = await createClass(
      new Request("https://app.test.invalid/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "BSCS-6A", department: "Computer Science", semester: "Fall 2027" }),
      })
    );
    expect(createOk.status).toBe(201);

    for (const role of ["student", "teacher", "cr", "gr"] as const) {
      mocks.membership.mockResolvedValue({ role, classes: { id: "c-1", name: "BSCS-5A", status: "active" } });
      for (const action of ["rotate_invite", "archive", "restore"] as const) {
        const classRes = await updateClass(
          new Request("https://app.test.invalid/api/classes/c-1", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          }),
          { params: Promise.resolve({ classId: "c-1" }) }
        );
        expect(classRes.status, `PATCH class ${action} ${role}`).toBe(403);
      }
      const roleRes = await updateMemberRole(
        new Request("https://app.test.invalid/api/classes/c-1/members/u-2", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "teacher" }),
        }),
        { params: Promise.resolve({ classId: "c-1", userId: "u-2" }) }
      );
      expect(roleRes.status, `PATCH member ${role}`).toBe(403);

      const rmRes = await removeMember(
        new Request("https://app.test.invalid/api/classes/c-1/members/u-2", { method: "DELETE" }),
        { params: Promise.resolve({ classId: "c-1", userId: "u-2" }) }
      );
      expect(rmRes.status, `DELETE member ${role}`).toBe(403);

      const pendingGet = await listPending(new Request("https://app.test.invalid/api/classes/c-1/pending"), {
        params: Promise.resolve({ classId: "c-1" }),
      });
      expect(pendingGet.status, `GET pending ${role}`).toBe(403);
      const pendingPost = await approvePending(
        new Request("https://app.test.invalid/api/classes/c-1/pending", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: "11111111-1111-4111-8111-111111111111", role: "teacher" }),
        }),
        { params: Promise.resolve({ classId: "c-1" }) }
      );
      expect(pendingPost.status, `POST pending ${role}`).toBe(403);
      const pendingDel = await declinePending(
        new Request("https://app.test.invalid/api/classes/c-1/pending", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: "11111111-1111-4111-8111-111111111111" }),
        }),
        { params: Promise.resolve({ classId: "c-1" }) }
      );
      expect(pendingDel.status, `DELETE pending ${role}`).toBe(403);
    }

    mocks.membership.mockResolvedValue({ role: "admin", classes: { id: "c-1", name: "BSCS-5A", status: "archived" } });
    const archivedRotate = await updateClass(
      new Request("https://app.test.invalid/api/classes/c-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rotate_invite" }),
      }),
      { params: Promise.resolve({ classId: "c-1" }) }
    );
    expect(archivedRotate.status).toBe(409);
    expect(await archivedRotate.json()).toMatchObject({ code: "CLASS_ARCHIVED" });

    const archivedMemberPatch = await updateMemberRole(
      new Request("https://app.test.invalid/api/classes/c-1/members/u-2", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "teacher" }),
      }),
      { params: Promise.resolve({ classId: "c-1", userId: "u-2" }) }
    );
    expect(archivedMemberPatch.status).toBe(409);

    mocks.membership.mockResolvedValue({ role: "admin", classes: { id: "c-1", name: "BSCS-5A", status: "active" } });
    mocks.rpc.mockResolvedValue({ error: null });
    const assignTeacher = await updateMemberRole(
      new Request("https://app.test.invalid/api/classes/c-1/members/u-2", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "teacher" }),
      }),
      { params: Promise.resolve({ classId: "c-1", userId: "u-2" }) }
    );
    expect(assignTeacher.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("manage_cohort_member", {
      target_class: "c-1",
      target_user: "u-2",
      next_role: "teacher",
      remove_member: false,
    });

    const getUserById = vi.fn().mockResolvedValue({ data: { user: { user_metadata: {} } }, error: null });
    const updateUserById = vi.fn().mockResolvedValue({ error: null });
    mocks.worker.mockReturnValue({ auth: { admin: { getUserById, updateUserById } } });
    const approveTeacher = await approvePending(
      new Request("https://app.test.invalid/api/classes/c-1/pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "11111111-1111-4111-8111-111111111111", role: "teacher" }),
      }),
      { params: Promise.resolve({ classId: "c-1" }) }
    );
    expect(approveTeacher.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("approve_cohort_member", {
      target_class: "c-1",
      target_user: "11111111-1111-4111-8111-111111111111",
      assigned_role: "teacher",
    });

    const approveDefault = await approvePending(
      new Request("https://app.test.invalid/api/classes/c-1/pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "11111111-1111-4111-8111-111111111111" }),
      }),
      { params: Promise.resolve({ classId: "c-1" }) }
    );
    expect(approveDefault.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("approve_cohort_member", {
      target_class: "c-1",
      target_user: "11111111-1111-4111-8111-111111111111",
      assigned_role: "student",
    });
  });

  it("redacts inviteCode for students in GET /api/session and keeps it for managers", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "u-1", email: "user@nu.edu.pk", created_at: "2026-12-01T00:00:00Z" } },
      error: null,
    });
    const cohortRow = {
      id: "c-1",
      name: "BSCS-5A",
      department: "CS",
      semester: "Spring 2027",
      invite_code: "BSCS5A2027",
      status: "active",
      owner_id: "u-admin",
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    };
    mocks.from.mockImplementation((table: string) => {
      if (table === "users") {
        return { select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { display_name: "Test User" }, error: null }) }) }) };
      }
      if (table === "classes") {
        return { select: () => Promise.resolve({ data: [cohortRow], error: null }) };
      }
      if (table === "assignments") {
        return { select: () => ({ order: () => Promise.resolve({ data: [], error: null }) }) };
      }
      if (table === "user_task_status") {
        return { select: () => ({ eq: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }) }) };
      }
      if (table === "notification_preferences") {
        return { select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }) }) };
      }
      return {};
    });

    for (const role of ["student", "teacher", "cr", "gr", "admin"] as const) {
      mocks.rpc.mockResolvedValue({
        data: [{ id: "m-1", user_id: "u-1", display_name: "Test User", email: "user@nu.edu.pk", role, joined_at: "2026-12-01T00:00:00Z" }],
        error: null,
      });
      const res = await getSession();
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.classes[0].inviteCode, `session inviteCode for ${role}`).toBe(
        role === "student" ? "" : "BSCS5A2027"
      );
    }
  });
});
