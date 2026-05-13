import { NextResponse } from "next/server";
import { createAuthClient } from "@/server/supabase";

/**
 * Handles the OAuth/invite/password-reset code exchange.
 * Supabase redirects here after the user clicks an email link.
 * We exchange the one-time code for a real session, then send the
 * user to the app (or back to /login on failure).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
