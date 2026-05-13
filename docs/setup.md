# Setup Guide

## Local Development (Memory Backend)

No external services required. The app runs entirely in-process with seed data.

```bash
npm install
npm run dev        # http://localhost:3000
```

Login uses the stub credentials defined in `src/server/actions/auth.ts` — check the file for the hardcoded email/password used in memory mode.

`BACKEND` defaults to `memory` when the env var is absent.

---

## Production Setup (Supabase Backend)

### 1. Create a Supabase project

- Region: `us-east-1` (or nearest to your users)
- Enable RLS: yes
- "Automatically expose new tables": **OFF** (the secure default)

### 2. Run the database migration

In the Supabase dashboard → SQL Editor, run the full contents of:

```
supabase/migrations/0001_init.sql
```

Then, because "Automatically expose new tables" is OFF, also run:

```sql
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role, authenticated, anon;
```

Skipping this causes `permission denied for table <name>` (error code `42501`) on every data call.

### 3. Configure Auth URLs

Supabase dashboard → Authentication → URL Configuration:

- **Site URL**: your app's URL (e.g. `http://localhost:3000` for local)
- **Redirect URLs**: `http://localhost:3000/**` (add production URL when deploying)

### 4. Create the storage bucket

Supabase dashboard → Storage → New bucket:

- Name: `job-files`
- Visibility: **Private**

### 5. Create a user

Supabase dashboard → Authentication → Users → Add user:

- Enter email and password directly
- Do not use invite links unless you have completed step 3 first (invite links produce `otp_expired` errors otherwise)

### 6. Get API keys

Supabase dashboard → Project Settings → API:

- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **Anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **Service role key** (secret) → `SUPABASE_SERVICE_ROLE_KEY`

### 7. Create `.env.local`

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
BACKEND=supabase
```

### 8. Start the server

```bash
npm run dev
```

The server reads `BACKEND` at startup — restart required any time you change this value.

---

## Environment Variables Reference

| Variable | Required for | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase backend | Project URL from dashboard |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase backend | Public key — safe to expose in browser |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase backend | Secret key — server-side only, never expose |
| `BACKEND` | Both | `memory` (default) or `supabase` |

---

## Switching Between Backends

Change `BACKEND` in `.env.local` and restart the dev server. The memory backend uses seed data from `src/data/store.ts`; the Supabase backend uses the live database. They do not share data.
