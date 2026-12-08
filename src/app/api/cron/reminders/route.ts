import { NextResponse } from "next/server";
import { createSupabaseWorkerClient } from "@/lib/server/supabaseWorker";
import { scanDueReminderJobs } from "@/lib/server/notificationJobs";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const secret = process.env.CRON_SECRET;

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const worker = createSupabaseWorkerClient();
  if (!worker) {
    return NextResponse.json({ error: "Reminder worker is not configured" }, { status: 503 });
  }

  const { data: activeAssignments, error } = await worker
    .from("assignments")
    .select("id, class_id, due_at, scheduling_revision, lifecycle, classes!inner(status)")
    .eq("lifecycle", "active").eq("classes.status", "active");
  if (error) return NextResponse.json({ error: "Could not scan deadlines" }, { status: 503 });

  const mapped = (activeAssignments ?? []).map((a) => ({
    id: a.id,
    classId: a.class_id,
    dueAt: a.due_at,
    schedulingRevision: a.scheduling_revision,
    lifecycle: a.lifecycle,
  }));

  const dueJobs = scanDueReminderJobs(mapped, Date.now(), 15);

  if (dueJobs.length > 0) {
    const { error: queueError } = await worker.from("notification_jobs").upsert(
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
    if (queueError) return NextResponse.json({ error: "Could not queue reminders" }, { status: 503 });
  }

  return NextResponse.json({
    scanned: mapped.length,
    queued: dueJobs.length,
  });
}
