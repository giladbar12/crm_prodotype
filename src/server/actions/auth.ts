"use server";

import { redirect } from "next/navigation";
import { createAuthClient } from "@/server/supabase";

export async function loginAction(formData: FormData) {
  const email    = ((formData.get("email")    as string) ?? "").trim().toLowerCase();
  const password =  (formData.get("password") as string) ?? "";

  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Invalid email or password" };

  redirect("/");
}

export async function logoutAction() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  redirect("/login");
}
