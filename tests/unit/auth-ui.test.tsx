// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthForm } from "@/components/auth/AuthForm";

const mocks = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpAccount: vi.fn(),
  switchPersona: vi.fn(),
  pushToast: vi.fn(),
  push: vi.fn(),
}));
const fetchMock = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/supabaseBrowser", () => ({ getSupabaseBrowserClient: () => ({ auth: mocks }) }));
vi.mock("@/context/ClassPulseContext", () => ({ useClassPulse: () => mocks }));

beforeEach(() => {
  vi.resetAllMocks();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "false");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function fillLogin() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "existing@test.invalid" } });
  fireEvent.change(screen.getByLabelText("Password", { exact: true }), { target: { value: "incorrect-password" } });
}

describe("production authentication UI", () => {
  it("checks credentials via /api/auth/login and rejects invalid credentials", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Invalid login credentials" }, { status: 401 }));
    render(<AuthForm initialMode="login" />);
    fillLogin();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("alert");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        body: JSON.stringify({ email: "existing@test.invalid", password: "incorrect-password" }),
      })
    );
    expect(screen.getByRole("alert").textContent).toContain("Invalid login credentials");
    expect(mocks.signInWithEmail).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.pushToast).not.toHaveBeenCalled();
  });

  it("reports connection failures cleanly without granting a preview identity", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<AuthForm initialMode="login" />);
    fillLogin();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Network error — unable to reach ClassPulse");
    expect(mocks.switchPersona).not.toHaveBeenCalled();
  });

  it("starts Google OAuth instead of signing in as a seeded student", async () => {
    mocks.signInWithOAuth.mockResolvedValue({ data: {}, error: new Error("Provider unavailable") });
    render(<AuthForm initialMode="login" nextPath="/join?code=TESTCLASS1" />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    await screen.findByRole("alert");
    expect(mocks.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        options: { redirectTo: "http://localhost:3000/auth/callback?next=%2Fjoin%3Fcode%3DTESTCLASS1" },
      })
    );
    expect(mocks.switchPersona).not.toHaveBeenCalled();
  });

  it("requests a recovery email via /api/auth/forgot-password and only then shows success", async () => {
    fetchMock.mockResolvedValue(Response.json({ sent: true }));
    render(<AuthForm initialMode="forgot" />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "existing@test.invalid" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    await screen.findByRole("status");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/forgot-password",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "existing@test.invalid" }),
      })
    );
    expect(screen.queryByText("Enter new password →")).toBeNull();
  });

  it("does not claim a recovery email was sent after provider failure", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Email unavailable" }, { status: 400 }));
    render(<AuthForm initialMode="forgot" />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "existing@test.invalid" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    await screen.findByRole("alert");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("rejects a password update when /api/auth/reset-password fails", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Auth session missing" }, { status: 401 }));
    render(<AuthForm initialMode="reset" />);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "strong-password" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "strong-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
    await screen.findByRole("alert");
    expect(mocks.pushToast).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("disables repeat submissions while sign in is pending", async () => {
    let resolve: (value: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise<Response>((r) => { resolve = r; }));
    render(<AuthForm initialMode="login" />);
    fillLogin();
    const button = screen.getByRole("button", { name: "Sign in" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve(Response.json({ error: "Invalid login credentials" }, { status: 401 }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Invalid login credentials"));
  });

  it("displays initialError and clears form errors when switching modes", () => {
    render(<AuthForm initialMode="login" initialError="Sign-in could not be completed." />);
    expect(screen.getByRole("alert").textContent).toContain("Sign-in could not be completed.");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("submits pending signup via /api/auth/signup with invite code and shows admin approval screen", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ status: "pending_approval", email: "zainab@test.invalid" }, { status: 201 })
    );

    render(<AuthForm initialMode="signup" nextPath="/join?code=BSCS5A2027" />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Zainab Tariq" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "Zainab@Test.Invalid" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "strong-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await screen.findByText("Account created — waiting for approval");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/signup",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Zainab Tariq",
          email: "zainab@test.invalid",
          password: "strong-password",
          inviteCode: "BSCS5A2027",
        }),
      })
    );
    expect(screen.getByRole("button", { name: "Go to sign in" })).toBeTruthy();
  });

  it("explains admin approval wait when sign-in fails with Email not confirmed", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          error:
            "Your account is still waiting for Class Admin approval. You will be added shortly — please try signing in again once approved.",
        },
        { status: 403 }
      )
    );
    render(<AuthForm initialMode="login" />);
    fillLogin();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("waiting for Class Admin approval");
  });

  it("shows a clear fallback message when Google OAuth is disabled in Supabase", async () => {
    mocks.signInWithOAuth.mockResolvedValue({
      data: {},
      error: new Error("Unsupported provider: provider is not enabled"),
    });
    render(<AuthForm initialMode="login" />);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Google sign-in is not enabled yet");
  });
});
