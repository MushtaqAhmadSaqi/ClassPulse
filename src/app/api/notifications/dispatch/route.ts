import { NextResponse } from "next/server";
import { createSupabaseWorkerClient } from "@/lib/server/supabaseWorker";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const secret = process.env.DISPATCH_SECRET;

  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const worker = createSupabaseWorkerClient();
  if (!worker) {
    return NextResponse.json({ claimed: 0, mode: "local" });
  }

  const { data: pending } = await worker
    .from("notification_jobs")
    .select("id")
    .eq("status", "pending")
    .limit(25);

  return NextResponse.json({ claimed: pending?.length ?? 0 });
}
