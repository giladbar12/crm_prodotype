/**
 * Auth shim.
 *
 * Today: cookie-backed stub session. `loginAction` sets a hardcoded token in
 * an HTTP-only cookie; `getSession` reads it back. No database involved —
 * the session resets on cookie expiry or browser clear, same as the rest of
 * the in-memory state.
 *
 * Future (Supabase): swap `getSession` for the Supabase server client. Every
 * server action already calls `requireSession()` and every protected page
 * redirects to /login on null — so the swap is a single function body change.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export interface Session {
  userId: string;
  email: string;
}

export const SESSION_COOKIE = "crm_session";
export const STUB_TOKEN     = "stub-v1";

const STUB_USER: Session = {
  userId: "stub-user-1",
  email:  "owner@example.com",
};

/**
 * Returns the current session, or null if the user is not signed in.
 */
export async function getSession(): Promise<Session | null> {
  // TODO[supabase-auth]: replace with the real Supabase server client:
  //   const supabase = createServerClient(url, key, { cookies: () => cookies() });
  //   const { data: { user } } = await supabase.auth.getUser();
  //   if (!user) return null;
  //   return { userId: user.id, email: user.email! };
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return token === STUB_TOKEN ? STUB_USER : null;
}

/**
 * Returns the current session or redirects to /login. Use in every server
 * action and every protected server component.
 */
export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}
