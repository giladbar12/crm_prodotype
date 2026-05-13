import { redirect } from "next/navigation";
import { createAuthClient } from "@/server/supabase";

export interface Session {
  userId: string;
  email: string;
}

/**
 * Returns the current session from Supabase Auth, or null if not signed in.
 * Safe to call from server components and server actions.
 */
export async function getSession(): Promise<Session | null> {
  const supabase = await createAuthClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { userId: user.id, email: user.email! };
}

/**
 * Returns the current session or redirects to /login.
 * Use at the top of every protected server action and server component.
 */
export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}
