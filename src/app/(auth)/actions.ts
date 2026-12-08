"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/server/supabaseServer";
import { loginSchema, signupSchema, forgotPasswordSchema } from "@/lib/validation/auth";

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return { error: "Sign in is not configured." };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: error.message };
  }
  redirect("/dashboard");
}

export async function signUpAction(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const parsed = signupSchema.safeParse({ name, email, password });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return { error: "Sign up is not configured." };
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: name },
      emailRedirectTo: `${appUrl}/auth/callback?next=/join`,
    },
  });
  if (error) {
    return { error: error.message };
  }
  redirect("/verify-email");
}

export async function forgotPasswordAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!forgotPasswordSchema.safeParse({ email }).success) return { error: "Enter a valid email." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Password recovery is not configured." };
  if (supabase && email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/auth/callback?next=/reset-password`,
    });
    if (error) return { error: error.message };
  }
  return {
    message:
      "If an account exists for that email, a recovery link has been sent.",
  };
}
