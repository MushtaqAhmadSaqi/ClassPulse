import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dispatchPendingNotificationJobs } from "@/lib/server/notificationDispatch";

const mocks = vi.hoisted(() => ({
  createWorker: vi.fn(),
  sendWebPush: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("@/lib/server/supabaseWorker", () => ({
  createSupabaseWorkerClient: mocks.createWorker,
}));

vi.mock("@/lib/server/webPush", () => ({
  sendWebPushMessage: mocks.sendWebPush,
}));

vi.mock("@/lib/server/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/email")>()),
  sendEmail: mocks.sendEmail,
}));

beforeEach(() => {
  vi.resetAllMocks();
  delete process.env.RESEND_API_KEY;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("dispatchPendingNotificationJobs", () => {
  it("claims pending jobs, sends Web Push to active subscribers, deactivates expired endpoints, and marks job sent", async () => {
    const jobUpdateEq = vi.fn().mockResolvedValue({ error: null });
    const subUpdateEq = vi.fn().mockResolvedValue({ error: null });

    const fakeWorker = {
      from: (table: string) => {
        if (table === "notification_jobs") {
          return {
            select: () => ({
              eq: () => ({
                lte: () => ({
                  eq: () => ({
                    limit: async () => ({
                      data: [
                        {
                          id: "job-1",
                          assignment_id: "dl-1",
                          class_id: "cls-1",
                          event_type: "created",
                          attempts: 0,
                          scheduling_revision: 1,
                        },
                      ],
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
            update: (patch: Record<string, unknown>) => {
              if (patch.status === "claimed") {
                return {
                  eq: () => ({
                    eq: () => ({
                      select: () => ({
                        maybeSingle: async () => ({ data: { id: "job-1" }, error: null }),
                      }),
                    }),
                  }),
                };
              }
              return { eq: jobUpdateEq };
            },
          };
        }
        if (table === "assignments") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "dl-1",
                    title: "Quiz 1: Logic",
                    course: "CS-101",
                    due_at: "2027-03-10T10:30:00Z",
                    lifecycle: "active",
                    scheduling_revision: 1,
                  },
                }),
              }),
            }),
          };
        }
        if (table === "classes") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: "cls-1", name: "SP25-BAI", status: "active" },
                }),
              }),
            }),
          };
        }
        if (table === "class_members") {
          return {
            select: () => ({
              eq: () => ({
                eq: async () => ({
                  data: [
                    { user_id: "u-1", users: { id: "u-1", email: "s1@test.invalid" } },
                    { user_id: "u-2", users: { id: "u-2", email: "s2@test.invalid" } },
                  ],
                }),
              }),
            }),
          };
        }
        if (table === "notification_preferences") {
          return {
            select: () => ({
              in: async () => ({ data: [] }),
            }),
          };
        }
        if (table === "push_subscriptions") {
          return {
            select: () => ({
              in: () => ({
                eq: async () => ({
                  data: [
                    {
                      id: "sub-1",
                      user_id: "u-1",
                      endpoint: "https://push.example/ok",
                      p256dh: "k1",
                      auth: "a1",
                    },
                    {
                      id: "sub-2",
                      user_id: "u-2",
                      endpoint: "https://push.example/expired",
                      p256dh: "k2",
                      auth: "a2",
                    },
                  ],
                }),
              }),
            }),
            update: () => ({ eq: subUpdateEq }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };

    mocks.createWorker.mockReturnValue(fakeWorker);
    mocks.sendWebPush
      .mockResolvedValueOnce({ delivered: true })
      .mockResolvedValueOnce({ delivered: false, expired: true, reason: "Gone" });

    const summary = await dispatchPendingNotificationJobs({ assignmentId: "dl-1", limit: 5 });

    expect(summary).toEqual({ claimed: 1, sent: 1, failed: 0, skipped: 0 });
    expect(mocks.sendWebPush).toHaveBeenCalledTimes(2);
    expect(subUpdateEq).toHaveBeenCalledWith("id", "sub-2");
    expect(jobUpdateEq).toHaveBeenCalledWith("id", "job-1");
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});
