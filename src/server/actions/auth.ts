"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, STUB_TOKEN } from "@/server/auth";

const STUB_EMAIL    = "owner@example.com";
const STUB_PASSWORD = "password";

export async function loginAction(formData: FormData) {
  const email    = ((formData.get("email")    as string) ?? "").trim().toLowerCase();
  const password =  (formData.get("password") as string) ?? "";

  // TODO[supabase-auth]: swap for:
  //   const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  //   if (error) return { error: "Invalid email or password" };
  if (email !== STUB_EMAIL || password !== STUB_PASSWORD) {
    return { error: "Invalid email or password" };
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, STUB_TOKEN, {
    httpOnly: true,
    sameSite: "lax",
    path:     "/",
    // TODO[supabase-auth]: set maxAge from the Supabase session expiry
  });

  redirect("/");
}

export async function logoutAction() {
  // TODO[supabase-auth]: swap for supabase.auth.signOut()
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}
