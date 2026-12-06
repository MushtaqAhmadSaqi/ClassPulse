import { NextResponse } from "next/server";
import { createSupabaseWorkerClient } from "@/lib/server/supabaseWorker";
import { scanDueReminderJobs } from "@/lib/server/notificationJobs";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const secret = process.env.CRON_SECRET;

  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const worker = createSupabaseWorkerClient();
  if (!worker) {
    return NextResponse.json({ scanned: 0, queued: 0, mode: "local" });
  }

  const { data: activeAssignments } = await worker
    .from("assignments")
    .select("id, class_id, due_at, scheduling_revision, lifecycle")
    .eq("lifecycle", "active");

  const mapped = (activeAssignments ?? []).map((a) => ({
    id: a.id,
    classId: a.class_id,
    dueAt: a.due_at,
    schedulingRevision: a.scheduling_revision,
    lifecycle: a.lifecycle,
  }));

  const dueJobs = scanDueReminderJobs(mapped, Date.now(), 15);

  if (dueJobs.length > 0) {
    await worker.from("notification_jobs").upsert(
      dueJobs.map((j) => ({
        assignment_id: j.assignmentId,
        class_id: j.classId,
        event_type: j.eventType,
        scheduling_revision: j.schedulingRevision,
        dedupe_key: j.dedupeKey,
        status: "pending",
      })),
      { onConflict: "dedupe_key", ignoreDuplicates: true }
    );
  }

  return NextResponse.json({
    scanned: mapped.length,
    queued: dueJobs.length,
  });
}
