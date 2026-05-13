# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # start Next.js dev server on http://localhost:3000
npm run build    # production build (runs type checking)
npm start        # serve a prior production build
```

No lint or test scripts exist yet.

## Architecture Overview

**Luxebuild CRM** is a Next.js 16 App Router application for managing construction jobs, workers, and bids. The frontend uses React Server Components where possible; interactive UI lives in `*Client.tsx` files marked `"use client"`.

### Backend switch

`src/server/repos/index.ts` reads `process.env.BACKEND` at startup and exports one of two implementations for each repo:

- `BACKEND=memory` (default) — in-process data, zero external deps, survives a restart with seed data from `src/data/memory-store.ts`
- `BACKEND=supabase` — PostgreSQL via Supabase, requires `.env.local` (see below)

All call sites import `{ jobs, workers, notifications }` from `@/server/repos` and never know which driver is active.

### Repository layer (`src/server/repos/`)

Three interfaces in `types.ts` define the contracts (`JobRepo`, `WorkerRepo`, `NotificationRepo`). Each has two implementations:

| file | driver |
|---|---|
| `jobs.memory.ts` / `workers.memory.ts` / `notifications.memory.ts` | in-memory |
| `jobs.supabase.ts` / `workers.supabase.ts` / `notifications.supabase.ts` | Supabase |

Supabase repos use a `rowTo*()` mapper to convert snake_case DB columns → camelCase TypeScript. Nested child tables (`job_contacts`, `job_materials`, `job_labor_lines`, `job_files`) are fetched with `FULL_SELECT = "*, job_contacts(*), ..."` and mapped inline. Section-level mutations (`setContacts`, `setMaterials`, `setLaborLines`) do a full delete-then-insert for simplicity.

### Supabase clients (`src/server/supabase.ts`)

Two distinct clients — never mix them up:

- `createAuthClient()` — async, uses `@supabase/ssr` + `cookies()`, anon key. For session inspection only.
- `createServiceClient()` — sync, uses `@supabase/supabase-js`, service role key. Bypasses RLS. Used by all repo methods and `src/server/storage.ts`.

### Auth (`src/server/auth.ts`)

`requireSession()` calls `supabase.auth.getUser()` and redirects to `/login` if no valid session. Every server action calls this as its first line. Login/logout are in `src/server/actions/auth.ts` using `signInWithPassword` / `signOut`.

### Server actions (`src/server/actions/`)

Thin layer: `requireSession` → Zod parse input → call repo → `revalidatePath` for every cached page that displays the changed data → return updated record. Schemas live in `src/server/schemas/`.

### File uploads (`src/server/storage.ts`)

Files are uploaded from the client as a `FormData` with a raw `File` object. The server action `uploadJobFileAction` passes the `File` to `uploadJobFile()`, which uploads to the private Supabase Storage bucket `job-files` at path `{jobId}/{uuid}-{filename}` and returns a `JobFile` with a `storagePath`. Signed URLs (1-hour TTL) are generated on-demand via `getSignedFileUrl(storagePath)` — never stored. `removeFile` in the job repo deletes both the DB row and the storage object (best-effort).

### Database schema (`supabase/migrations/0001_init.sql`)

7 tables: `workers`, `jobs`, `job_contacts`, `job_materials`, `job_labor_lines`, `job_files`, `notifications`. All have RLS enabled with a shared-team policy: `auth.role() = 'authenticated'`. The service role key bypasses RLS from server code.

After running the migration in the Supabase SQL Editor, also run:
```sql
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role, authenticated, anon;
```
This is required when "Automatically expose new tables" is OFF (the secure default).

### Environment variables (`.env.local`)

```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
BACKEND=supabase
```

Omit `BACKEND` or set it to `memory` for fully local development without Supabase.

### Key data types (`src/data/store.ts`)

`Job` is the central type. It embeds `Contact[]`, `Material[]`, `LaborLine[]`, and `JobFile[]` as denormalized arrays. `JobFile.storagePath` is the Supabase Storage path (used by the supabase backend); `JobFile.url` is a base64 data URL (memory backend only).

### Deferred / not yet wired

- Google Calendar sync (`TODO[google-calendar]` in `src/server/calendar.ts`)
- `createNotification()` call inside `markComplete`
- Notifications mark-read click handler in the UI
- Reports year-range filter
