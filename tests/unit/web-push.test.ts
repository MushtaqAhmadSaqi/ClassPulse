import { afterEach, describe, expect, it, vi } from "vitest";
import * as webpush from "web-push";
import { sendWebPushMessage } from "@/lib/server/webPush";
vi.mock("web-push", () => ({ sendNotification: vi.fn() }));
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });
const payload = { title: "Test", body: "Test", url: "/dashboard", tag: "test" };
describe("real push delivery results", () => {
  it("does not report delivery without VAPID credentials", async () => {
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "");
    expect((await sendWebPushMessage("https://push.test.invalid", { p256dh: "key", auth: "key" }, payload)).delivered).toBe(false);
    expect(webpush.sendNotification).not.toHaveBeenCalled();
  });
  it("calls the push transport and reports provider success", async () => {
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "public"); vi.stubEnv("VAPID_PRIVATE_KEY", "private");
    vi.mocked(webpush.sendNotification).mockResolvedValue({ statusCode: 201 } as never);
    expect((await sendWebPushMessage("https://push.test.invalid", { p256dh: "key", auth: "key" }, payload)).delivered).toBe(true);
    expect(webpush.sendNotification).toHaveBeenCalledWith(expect.any(Object), JSON.stringify(payload), expect.any(Object));
  });
  it("reports expired subscriptions and transport failures truthfully", async () => {
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "public"); vi.stubEnv("VAPID_PRIVATE_KEY", "private");
    vi.mocked(webpush.sendNotification).mockRejectedValue(Object.assign(new Error("Gone"), { statusCode: 410 }));
    expect(await sendWebPushMessage("https://push.test.invalid", { p256dh: "key", auth: "key" }, payload)).toMatchObject({ delivered: false, expired: true });
  });
});
