import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
const ids = {
  student: "00000000-0000-0000-0000-000000000001",
  cr: "00000000-0000-0000-0000-000000000002",
  gr: "00000000-0000-0000-0000-000000000003",
  admin: "00000000-0000-0000-0000-000000000004",
  outsider: "00000000-0000-0000-0000-000000000005",
  cohort: "10000000-0000-0000-0000-000000000001",
  other: "10000000-0000-0000-0000-000000000002",
  active: "20000000-0000-0000-0000-000000000001",
  cancelled: "20000000-0000-0000-0000-000000000002",
};
async function asUser<T>(id: string, action: () => Promise<T>) {
  await db.exec("SET ROLE authenticated");
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [id]);
  try { return await action(); } finally { await db.exec("RESET ROLE"); }
}
beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;`);
  for (const file of ["0001_core_schema.sql", "0002_notifications.sql", "0003_security_policies.sql", "0005_live_access.sql", "0006_admin_approval.sql"]) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  for (const [role, id] of Object.entries(ids).slice(0, 5)) {
    await db.query("INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES ($1, $2, $3)", [id, `${role}@test.invalid`, JSON.stringify({ display_name: role })]);
  }
  for (const [id, code] of [[ids.cohort, "TESTCLASS1"], [ids.other, "OTHERCLASS"]]) {
    await db.query("INSERT INTO public.classes(id, name, department, semester, invite_code, owner_id) VALUES ($1,'Test cohort','Computing','Spring 2027',$2,$3)", [id, code, ids.admin]);
  }
  for (const role of ["student", "cr", "gr", "admin"] as const) {
    await db.query("INSERT INTO public.class_members(class_id,user_id,role) VALUES ($1,$2,$3)", [ids.cohort, ids[role], role]);
  }
  for (const [id, lifecycle] of [[ids.active, "active"], [ids.cancelled, "cancelled"]]) {
    await db.query("INSERT INTO public.assignments(id,class_id,author_id,title,course,category,due_at,lifecycle) VALUES ($1,$2,$3,'Test assignment','CS-101','assignment',now()+interval '3 days',$4)", [id, ids.cohort, ids.cr, lifecycle]);
  }
}, 60_000);
afterAll(() => db.close());

describe("live database role and enrollment security", () => {
  it("creates profiles automatically without a recursive membership policy", async () => {
    const result = await asUser(ids.student, () => db.query("SELECT * FROM public.classes"));
    expect(result.rows).toHaveLength(1);
    const profile = await asUser(ids.student, () => db.query("SELECT display_name FROM public.users"));
    expect(profile.rows).toEqual([{ display_name: "student" }]);
  });
  it("isolates another cohort and blocks student publishing", async () => {
    expect((await asUser(ids.outsider, () => db.query("SELECT * FROM public.assignments"))).rows).toHaveLength(0);
    await expect(asUser(ids.student, () => db.query("INSERT INTO public.assignments(class_id,author_id,title,course,category,due_at) VALUES ($1,$2,'Forbidden','CS-101','quiz',now()+interval '1 day')", [ids.cohort, ids.student]))).rejects.toThrow(/row-level security/);
  });
  for (const role of ["cr", "gr", "admin"] as const) {
    it(`allows ${role} publishing and editing in its own active class`, async () => {
      const result = await asUser(ids[role], () => db.query("INSERT INTO public.assignments(class_id,author_id,title,course,category,due_at) VALUES ($1,$2,'Role test','CS-101','quiz',now()+interval '1 day') RETURNING id", [ids.cohort, ids[role]]));
      expect(result.rows).toHaveLength(1);
      const edited = await asUser(ids[role], () => db.query("UPDATE public.assignments SET title='Role test edited' WHERE id=$1 RETURNING id", [(result.rows[0] as { id: string }).id]));
      expect(edited.rows).toHaveLength(1);
    });
  }
  it("preserves admin role when rejoining the same class", async () => {
    await asUser(ids.admin, () => db.query("SELECT public.join_cohort('TESTCLASS1')"));
    const result = await db.query("SELECT role FROM public.class_members WHERE class_id=$1 AND user_id=$2", [ids.cohort, ids.admin]);
    expect(result.rows).toEqual([{ role: "admin" }]);
  });
  it("enrolls a new member as student and prevents a second active enrollment", async () => {
    await asUser(ids.outsider, () => db.query("SELECT public.join_cohort('TESTCLASS1')"));
    const result = await db.query("SELECT role FROM public.class_members WHERE user_id=$1", [ids.outsider]);
    expect(result.rows).toEqual([{ role: "student" }]);
    await expect(asUser(ids.outsider, () => db.query("SELECT public.join_cohort('OTHERCLASS')"))).rejects.toThrow(/already have an active class/);
  });
  it("hides classmates' email addresses from CR and GR", async () => {
    for (const role of ["cr", "gr"] as const) {
      const result = await asUser(ids[role], () => db.query<{ user_id: string; email: string | null }>("SELECT * FROM public.class_roster($1)", [ids.cohort]));
      expect(result.rows.filter(r => r.user_id !== ids[role]).every(r => r.email === null)).toBe(true);
      expect(result.rows.length).toBeGreaterThan(1);
    }
    const result = await asUser(ids.admin, () => db.query<{ email: string }>("SELECT * FROM public.class_roster($1)", [ids.cohort]));
    expect(result.rows.every(r => r.email)).toBe(true);
  });
  it("prevents a representative from managing roles or purging records", async () => {
    await expect(asUser(ids.cr, () => db.query("SELECT public.manage_cohort_member($1,$2,'admin')", [ids.cohort, ids.student]))).rejects.toThrow(/Admin access/);
    expect((await asUser(ids.gr, () => db.query("DELETE FROM public.assignments WHERE id=$1 RETURNING id", [ids.cancelled]))).rows).toHaveLength(0);
  });
  it("protects the last admin against removal and demotion", async () => {
    await expect(asUser(ids.admin, () => db.query("SELECT public.manage_cohort_member($1,$2,'student')", [ids.cohort, ids.admin]))).rejects.toThrow(/at least one admin/);
    await expect(asUser(ids.admin, () => db.query("SELECT public.manage_cohort_member($1,$2,NULL,true)", [ids.cohort, ids.admin]))).rejects.toThrow(/at least one admin/);
  });
  it("keeps completion private and restricts it to enrolled deadlines", async () => {
    await asUser(ids.student, () => db.query("INSERT INTO public.user_task_status(user_id,assignment_id,is_done) VALUES ($1,$2,true)", [ids.student, ids.active]));
    expect((await asUser(ids.cr, () => db.query("SELECT * FROM public.user_task_status"))).rows).toHaveLength(0);
    await expect(asUser(ids.student, () => db.query("INSERT INTO public.user_task_status(user_id,assignment_id,is_done) VALUES ($1,$2,true)", [ids.cr, ids.active]))).rejects.toThrow(/row-level security/);
  });
  it("allows admin role updates, then blocks removed members from rejoining", async () => {
    await asUser(ids.admin, () => db.query("SELECT public.manage_cohort_member($1,$2,'gr')", [ids.cohort, ids.outsider]));
    await asUser(ids.admin, () => db.query("SELECT public.manage_cohort_member($1,$2,NULL,true)", [ids.cohort, ids.outsider]));
    await expect(asUser(ids.outsider, () => db.query("SELECT public.join_cohort('TESTCLASS1')"))).rejects.toThrow(/removed/);
    expect((await asUser(ids.outsider, () => db.query("SELECT * FROM public.assignments"))).rows).toHaveLength(0);
  });
  it("only purges cancelled deadlines as admin", async () => {
    expect((await asUser(ids.admin, () => db.query("DELETE FROM public.assignments WHERE id=$1 RETURNING id", [ids.active]))).rows).toHaveLength(0);
    expect((await asUser(ids.admin, () => db.query("DELETE FROM public.assignments WHERE id=$1 RETURNING id", [ids.cancelled]))).rows).toHaveLength(1);
  });
  it("increments scheduling revision only on reschedule and withdraws old jobs", async () => {
    await asUser(ids.cr, () => db.query("UPDATE public.assignments SET title='Edited without reschedule' WHERE id=$1", [ids.active]));
    expect((await db.query<{ scheduling_revision: number }>("SELECT scheduling_revision FROM public.assignments WHERE id=$1", [ids.active])).rows[0].scheduling_revision).toBe(1);
    await asUser(ids.cr, () => db.query("UPDATE public.assignments SET due_at=due_at+interval '1 day', scheduling_revision=999 WHERE id=$1", [ids.active]));
    expect((await db.query<{ scheduling_revision: number }>("SELECT scheduling_revision FROM public.assignments WHERE id=$1", [ids.active])).rows[0].scheduling_revision).toBe(2);
    const jobs = (await db.query<{ event_type: string; status: string }>("SELECT event_type,status FROM public.notification_jobs WHERE assignment_id=$1 ORDER BY created_at", [ids.active])).rows;
    expect(jobs).toContainEqual({ event_type: "created", status: "skipped" });
    expect(jobs).toContainEqual({ event_type: "updated", status: "pending" });
  });
  it("queues a cancellation, preserves its record, and blocks further edits", async () => {
    const created = await asUser(ids.gr, () => db.query<{ id: string }>("INSERT INTO public.assignments(class_id,author_id,title,course,category,due_at,notify_on_create) VALUES ($1,$2,'Cancel test','CS-101','quiz',now()+interval '1 day',false) RETURNING id", [ids.cohort, ids.gr]));
    const id = created.rows[0].id;
    expect((await db.query("SELECT * FROM public.notification_jobs WHERE assignment_id=$1", [id])).rows).toHaveLength(0);
    await asUser(ids.gr, () => db.query("UPDATE public.assignments SET lifecycle='cancelled' WHERE id=$1", [id]));
    expect((await db.query("SELECT event_type,status FROM public.notification_jobs WHERE assignment_id=$1", [id])).rows).toEqual([{ event_type: "cancelled", status: "pending" }]);
    await expect(asUser(ids.cr, () => db.query("UPDATE public.assignments SET title='Cannot edit cancellation' WHERE id=$1", [id]))).rejects.toThrow(/read-only/);
    expect((await asUser(ids.student, () => db.query("SELECT * FROM public.assignments WHERE id=$1", [id]))).rows).toHaveLength(1);
  });
  it("grants the worker access to scan deadlines and queue jobs", async () => {
    await db.exec("SET ROLE service_role");
    try { expect((await db.query("SELECT * FROM public.assignments")).rows.length).toBeGreaterThan(0); }
    finally { await db.exec("RESET ROLE"); }
  });
  it("archives classes as read-only while preserving historical access", async () => {
    await asUser(ids.admin, () => db.query("UPDATE public.classes SET status='archived' WHERE id=$1", [ids.cohort]));
    expect((await asUser(ids.cr, () => db.query("UPDATE public.assignments SET title='Forbidden edit' WHERE id=$1 RETURNING id", [ids.active]))).rows).toHaveLength(0);
    await expect(asUser(ids.student, () => db.query("UPDATE public.user_task_status SET is_done=false WHERE assignment_id=$1", [ids.active]))).rejects.toThrow(/row-level security/);
    expect((await asUser(ids.student, () => db.query("SELECT * FROM public.assignments WHERE id=$1", [ids.active]))).rows).toHaveLength(1);
    await expect(asUser(ids.outsider, () => db.query("SELECT public.join_cohort('TESTCLASS1')"))).rejects.toThrow(/archived/);
    await asUser(ids.admin, () => db.query("UPDATE public.classes SET status='active' WHERE id=$1", [ids.cohort]));
  });
  it("creates a class and its admin membership in one transaction", async () => {
    await expect(asUser(ids.student, () => db.query("SELECT public.create_cohort('Test 2','Computing','Fall 2027','ATOMIC1234')"))).rejects.toThrow(/Admin access/);
    await asUser(ids.admin, () => db.query("SELECT public.create_cohort('Test 2','Computing','Fall 2027','ATOMIC1234')"));
    const result = await db.query("SELECT cm.role FROM public.class_members cm JOIN public.classes c ON c.id=cm.class_id WHERE c.invite_code='ATOMIC1234'");
    expect(result.rows).toEqual([{ role: "admin" }]);
  });
  it("allows only admins of active classes to approve and add accounts via approve_cohort_member", async () => {
    await expect(asUser(ids.student, () => db.query("SELECT public.approve_cohort_member($1,$2,'student')", [ids.cohort, ids.outsider]))).rejects.toThrow(/Admin access/);
    await expect(asUser(ids.cr, () => db.query("SELECT public.approve_cohort_member($1,$2,'student')", [ids.cohort, ids.outsider]))).rejects.toThrow(/Admin access/);
    await expect(asUser(ids.gr, () => db.query("SELECT public.approve_cohort_member($1,$2,'student')", [ids.cohort, ids.outsider]))).rejects.toThrow(/Admin access/);

    await asUser(ids.admin, () => db.query("SELECT public.approve_cohort_member($1,$2,'cr')", [ids.cohort, ids.outsider]));
    const updated = await db.query("SELECT role, status FROM public.class_members WHERE class_id=$1 AND user_id=$2", [ids.cohort, ids.outsider]);
    expect(updated.rows).toEqual([{ role: "cr", status: "active" }]);

    await asUser(ids.admin, () => db.query("UPDATE public.classes SET status='archived' WHERE id=$1", [ids.cohort]));
    await expect(asUser(ids.admin, () => db.query("SELECT public.approve_cohort_member($1,$2,'student')", [ids.cohort, ids.outsider]))).rejects.toThrow(/read-only/);
    await asUser(ids.admin, () => db.query("UPDATE public.classes SET status='active' WHERE id=$1", [ids.cohort]));
  });
});
