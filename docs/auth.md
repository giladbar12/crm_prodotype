# Authentication

## Method

Email + password via Supabase Auth. There is no self-registration — users must be created manually in the Supabase dashboard (Authentication → Users → Add user).

## Two Supabase Clients

These are intentionally separate and must never be confused:

### `createAuthClient()` — `src/server/supabase.ts`

```ts
export async function createAuthClient() { ... }
```

- Package: `@supabase/ssr`
- Key: **anon key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- Async — needs `await cookies()` from `next/headers`
- Reads and writes the session cookie for the current request
- Used **only** for session inspection (`auth.getUser()`) and sign-in/sign-out
- Subject to RLS policies

### `createServiceClient()` — `src/server/supabase.ts`

```ts
export function createServiceClient() { ... }
```

- Package: `@supabase/supabase-js`
- Key: **service role key** (`SUPABASE_SERVICE_ROLE_KEY`)
- Synchronous — no cookies, no request context
- Bypasses RLS entirely
- Used by all repo methods and file storage operations
- **Never expose to the browser** — this key has full database access

## Session Handling

`src/server/auth.ts` exposes two functions:

```ts
getSession(): Promise<Session | null>
// Calls supabase.auth.getUser() via the auth client.
// Returns { userId, email } or null — never throws.

requireSession(): Promise<Session>
// Calls getSession(). If null, redirects to /login.
// Used as the first line of every server action and protected server component.
```

The `Session` type is minimal on purpose — just `{ userId: string; email: string }`. Only the fields that callers actually need.

## Login Flow

1. User submits `/login` form
2. `loginAction(formData)` in `src/server/actions/auth.ts` calls `supabase.auth.signInWithPassword`
3. Supabase sets a session cookie via the SSR client
4. On success, redirect to `/`
5. On failure, return an error string to display in the UI

## Logout Flow

`logoutAction()` calls `supabase.auth.signOut()`, which clears the session cookie, then redirects to `/login`.

## Auth Callback Route

`src/app/auth/callback/route.ts` handles the OAuth code exchange for magic link / OAuth flows. It's wired up but not actively used (login is password-only today). It exchanges the `?code=` param for a session via `exchangeCodeForSession`, then redirects to `/`.

## Supabase Dashboard Configuration

Required settings in the Supabase project → Authentication → URL Configuration:

- **Site URL**: `http://localhost:3000` (or the production URL)
- **Redirect URLs**: `http://localhost:3000/**`

Without these set, invite emails and magic links will produce `otp_expired` errors on redirect.

## Adding a New User

1. Supabase dashboard → Authentication → Users → Add user
2. Enter email and password directly (do not use invite links unless URL configuration is set up first)
3. The user can log in immediately — no email verification flow needed for password-based auth
