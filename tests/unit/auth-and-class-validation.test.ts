import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/validation/auth";
import {
  createClassSchema,
  generateInviteCode,
  inviteCodeSchema,
  updateMemberRoleSchema,
  userRoleSchema,
} from "@/lib/validation/classes";
import {
  notificationPreferencesSchema,
  pushSubscriptionSchema,
} from "@/lib/validation/notifications";

describe("auth validation schemas", () => {
  it("validates login and signup payloads", () => {
    expect(
      loginSchema.safeParse({ email: "zainab@nu.edu.pk", password: "secret12" })
        .success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: "bad-email", password: "123" }).success
    ).toBe(false);

    expect(
      signupSchema.safeParse({
        name: "Zainab Tariq",
        email: "zainab@nu.edu.pk",
        password: "strongpassword",
      }).success
    ).toBe(true);
    expect(
      forgotPasswordSchema.safeParse({ email: "invalid" }).success
    ).toBe(false);
  });

  it("rejects mismatched confirmation passwords", () => {
    const mismatch = resetPasswordSchema.safeParse({
      password: "password123",
      confirmPassword: "password999",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toContain("confirmPassword");
    }
  });
});

describe("class, invite, and notification validation", () => {
  it("generates invite codes that pass inviteCodeSchema", () => {
    for (const name of ["BSCS-5A", "CS", "AI-2027-Fall"]) {
      const code = generateInviteCode(name);
      const parsed = inviteCodeSchema.safeParse(code);
      expect(parsed.success, `code ${code} from ${name}`).toBe(true);
    }
  });

  it("validates createClassSchema and updateMemberRoleSchema", () => {
    expect(
      createClassSchema.safeParse({
        name: "BSCS-6A",
        department: "Computer Science",
        semester: "Fall 2027",
      }).success
    ).toBe(true);
    for (const role of ["student", "teacher", "cr", "gr", "admin"]) {
      expect(userRoleSchema.safeParse(role).success, `userRoleSchema ${role}`).toBe(true);
      expect(
        updateMemberRoleSchema.safeParse({ role }).success,
        `updateMemberRoleSchema ${role}`
      ).toBe(true);
    }
    for (const invalidRole of ["owner", "dean", ""]) {
      expect(userRoleSchema.safeParse(invalidRole).success).toBe(false);
      expect(updateMemberRoleSchema.safeParse({ role: invalidRole }).success).toBe(false);
    }
  });

  it("validates push subscriptions and notification preferences defaults", () => {
    expect(
      pushSubscriptionSchema.safeParse({
        endpoint: "https://fcm.googleapis.com/fcm/send/abc",
        keys: { p256dh: "key1", auth: "key2" },
      }).success
    ).toBe(true);

    const prefs = notificationPreferencesSchema.parse({
      emailDigestEnabled: true,
    });
    expect(prefs).toEqual({
      emailDigestEnabled: true,
      digestFrequency: "daily",
      remind48h: true,
      remind24h: true,
      remind2h: true,
    });
  });
});
