# Backend Implementation Plan — From Zero

A complete, beginner-friendly guide to giving this Next.js CRM a real backend. **No prior Node.js experience assumed.** Every concept is explained the first time it appears, and every step ends with a way to verify it worked.

The plan is intentionally split into two parts:

1. **Sections 1–4** — read straight through. They explain what Node.js / Next.js / this app actually are, and what we're trying to build. No code yet.
2. **Phases 0–11** — work through in order, one at a time. Each phase is one or two commits. The app keeps running between phases — you can stop anywhere and ship.

When a code sample uses a concept that hasn't been introduced yet, look for a "**Why this works**" box near it.

---

> **Current status — updated 2026-05-07**
>
> **Phases 0–9 are fully complete.** The entire server architecture described below is already in place and running. The app is backed by the in-memory repository; all client pages are server components + client component pairs; every mutation goes through a server action with Zod validation and `requireSession()`.
>
> **What remains before `BACKEND=supabase` works:**
> 1. Implement the Supabase repo methods (all throw `NOT_IMPLEMENTED` today)
> 2. Swap `getSession()` in `auth.ts` for the real Supabase server client
> 3. Write and apply the SQL migration (`supabase/migrations/0001_init.sql`)
> 4. Fill in `.env.local` with real Supabase URL + keys
>
> **Architecture note — shared data model (updated 2026-05-07):**
> This is a team CRM: all authenticated users see and edit the same jobs, workers, and notifications. There is no per-user data isolation. RLS policies allow any authenticated user to read and write all rows. User identity is preserved via `created_by` audit columns on `jobs` and `workers` for accountability; it does not gate access. `owner_id` columns have been removed from the schema.
>
> **Deferred until after Supabase MVP:**
> - Google Calendar sync (stub in place, `TODO[google-calendar]`)
> - Reports year-range filter
> - Notifications mark-read click handler
> - `createNotification()` wired into `markComplete`
>
> **New features added after this plan was written** (reflected in the updated SQL schema in Phase 10):
> - `payRate` / `payType` ("hourly" or "daily") on workers and labor lines
> - Bid archive with reason note + optional "Trash" label
> - PDF file upload (base64 data URLs, blob-URL viewer); needs Supabase Storage swap
> - Completed jobs lock materials/labor editing; actual cost shown in pipeline
> - Stage transitions accessible from the per-job detail page

---

## Table of contents

1. What we're doing and why
2. Mental model: Node.js, Next.js, and this app
3. Glossary you'll come back to
4. Where we are today vs. where we're going
5. Phase 0 — environment setup
6. Phase 1 — domain types and validation (zod)
7. Phase 2 — repository interfaces
8. Phase 3 — in-memory repository (the active backend)
9. Phase 4 — Supabase repository stub
10. Phase 5 — server actions
11. Phase 6 — auth shim
12. Phase 7 — file storage shim
13. Phase 8 — Google Calendar shim
14. Phase 9 — rewire client pages
15. Phase 10 — Supabase schema (planning artifact)
16. Phase 11 — testing strategy
17. Switching to Supabase: the final checklist
18. Suggested commit sequence
19. Appendix A — npm and Node cheat sheet
20. Appendix B — common errors and what they mean

---

## 1. What we're doing and why

Right now the app stores everything in memory. Open `/jobs/j1`, edit a contact, save, refresh the page — your changes are gone. The reason is that every "save" lives inside React's `useState` on a page that just re-rendered, and the seed data in `src/data/store.ts` is hardcoded into the JavaScript bundle the browser downloads. There is no server-side state, no database, no authentication.

A real backend gives us three things the app currently lacks:

- **Persistence** — data survives reloads, browser restarts, and device changes.
- **Authentication** — only authenticated users can access or modify data. All authenticated users share the same dataset; individual logins are tracked in audit fields (`created_by`) for accountability, not for access control.
- **Centralization** — the same job edited on a phone is the same job seen on a desktop, in real time.

Eventually we'll use **Supabase** (a hosted Postgres database + auth + file storage product) for all three. But before signing up for Supabase or writing a single SQL query, there's a lot of structural work we can do that makes the eventual swap mechanical:

- Define the **shape** of every backend operation (the "contract").
- Build an **in-memory implementation** of that contract — fake data, but real-looking flow.
- Rewire the UI so it talks to the contract via Next.js server actions instead of mutating React state directly.
- Stub out **auth**, **file storage**, and **Google Calendar** behind small wrappers, with `TODO[…]` markers at the exact lines that will need real wiring later.

When all that's done, plugging Supabase in is mostly: add a few env vars, write the queries, run a SQL migration. The UI doesn't change.

This document walks you through every step.

---

## 2. Mental model: Node.js, Next.js, and this app

If you've never worked with Node.js, this section is the most important one. The rest of the doc assumes you understand the model laid out here.

### 2.1 What is Node.js?

Originally, JavaScript only ran inside web browsers. **Node.js** is a separate runtime — basically, a program that lets JavaScript code execute on a regular computer (your laptop, a cloud server) the way Python or Ruby does. When you run `npm run dev`, you're starting a long-lived Node.js process that listens for incoming HTTP requests and responds to them.

Two consequences are worth internalizing:

- **JavaScript code can run in two very different places.** It can run in a user's browser ("client side") *or* on Node.js ("server side"). The language is the same, but the capabilities are not. Server-side code can read files, talk to a database, and access secrets. Client-side code cannot.
- **The server is a process.** It has to be started (`npm run dev` or `npm run start`), it can crash, and killing the terminal kills the server.

In this project, the dev server defaults to `http://localhost:3000`. That's a Node.js process running on your machine, serving the app over HTTP.

### 2.2 What is npm?

**npm** ("Node Package Manager") is the standard tool for installing and tracking third-party libraries (called **packages**). It comes with Node.js — if you have Node, you have npm.

Three files / folders matter:

- `package.json` — the human-readable list of every dependency and the version range you want. **Committed to git.**
- `package-lock.json` — a precise lockfile that pins exactly which version of each package was installed (down to transitive dependencies). **Committed to git.** Guarantees that everyone on the team and CI gets the exact same code.
- `node_modules/` — the folder where the actual installed package code lives. Can be huge (hundreds of MB). **Never committed.** Recreated by running `npm install`.

When you see this in a TypeScript file:

```ts
import { z } from "zod";
```

It means "find the package called `zod` in `node_modules/` and import its `z` export." When you see:

```ts
import { initialJobs } from "@/data/store";
```

The `@/` prefix is a project-specific shortcut configured in `tsconfig.json` that means "from `src/`". So this resolves to `src/data/store.ts`.

The most common npm commands you'll use:

- `npm install` — install everything in `package.json` (run once after cloning).
- `npm install some-package` — add a new dependency and update `package.json`.
- `npm install -D some-package` — same but record it as a *dev*-only dep (e.g. tests, type stubs).
- `npm run dev` — run the script named `dev` in `package.json` (in this project, that starts Next.js in dev mode).
- `npm run build` — run the production build (`next build`).
- `npm run lint` — run ESLint over the codebase.

### 2.3 What is Next.js?

Next.js is a framework that sits on top of React and Node.js. It does several jobs that would otherwise be painful to assemble yourself:

- **Dev server with hot reload.** Save a file, the browser updates without a full reload (called "Fast Refresh" or "HMR" — Hot Module Replacement). React state mostly survives.
- **File-based routing.** A file at `src/app/jobs/page.tsx` becomes the URL `/jobs`. A folder named `[id]` is a dynamic segment, so `src/app/jobs/[id]/page.tsx` matches `/jobs/anything-here` and exposes `id = "anything-here"` to the component.
- **Server-side execution.** Some code can be marked to run on the server only — the browser never sees it. This is how we'll talk to the database without exposing credentials.

In this project we're using Next.js's **App Router** (the newer of two routing systems Next.js supports). Everything in `src/app/` is App Router-style.

### 2.4 Client components vs. server components

Open any file under `src/app/`. Some start with `"use client";` on line 1, others don't. This is the most important distinction in the codebase:

- **Server component** — a `.tsx` file *without* `"use client"`. It runs **only on the server**, during the request that loads the page. It can `await` data from the database, read environment variables, and use secrets. It cannot use `useState`, `useEffect`, `onClick` handlers, or anything else that needs the browser. Its output is HTML that gets sent over the wire.
- **Client component** — a `.tsx` file *with* `"use client";` at the top. It runs on the server first (to produce initial HTML), and then *also* in the browser, where React "hydrates" it and starts handling clicks, typing, etc. It can use all the React hooks. It cannot directly access secrets, the file system, or the database.

Right now, every page in this app is a client component, which is why every page imports the seed data directly. Part of the work below is **splitting** some pages into a thin server component (for fetching data on the server) and a separate client component (for the interactive UI).

### 2.5 Server actions

A **server action** is a regular-looking function with `"use server"` at the top of its file. The trick: even though a client component can call it like any other function, Next.js secretly turns the call into an HTTP request, runs the function on the server, and ships the result back. From the calling code, it's just `await updateJob(id, patch)`.

This is the mechanism we'll use for every save, create, and delete. It replaces the need for us to write a REST API by hand.

### 2.6 Why TypeScript?

TypeScript is JavaScript plus a type system. Types exist only during compilation — once your code runs, they've been stripped away. The win is that a typo like `job.bidsze` becomes a *compile error* (caught when you save the file, before users hit it), not a silent runtime bug at midnight.

We'll lean heavily on `interface` (TypeScript's way of describing the shape of data) to specify exactly what each backend operation accepts and returns. The compiler then guarantees the rest of the code matches those shapes.

To run the type check manually:

```bash
npx tsc --noEmit
```

`--noEmit` means "only check, don't write any output". A clean run prints nothing.


---

## 3. Glossary you'll come back to

Skim now, return as needed.

- **Repository** — a module whose only job is to read and write a particular kind of data. `JobRepo.list()` returns all jobs. The thing calling the repo doesn't know whether the data lives in memory, in Postgres, or on the moon.
- **Stub** — a fake implementation that satisfies an interface but doesn't really do anything (returns canned data, or throws "not implemented"). Keeps the rest of the system compilable while you defer the real work.
- **Shim** — a thin wrapper around an external service (auth, storage, calendar). We'll have a shim for Supabase Auth so the rest of the code can call `getSession()` today, even though the shim returns a fake user.
- **Server action** — a function defined in a file with `"use server"`. Callable from a client component. Secretly runs on the server, not in the browser.
- **Migration** — a SQL file in `supabase/migrations/` that evolves the database schema. Stored in git. Run in order to bring a fresh database up to the current state.
- **RLS (Row Level Security)** — a Postgres feature where you write rules in SQL that say "user X can only see rows where `owner_id = X`". Supabase relies heavily on this.
- **Environment variable** — a key/value pair that lives outside source code, typically in `.env.local`. Available in Node.js as `process.env.VAR_NAME`. Variables prefixed with `NEXT_PUBLIC_` are also exposed to the browser; everything else is server-only.
- **Zod** — a runtime validation library. Define a schema (`z.object({ name: z.string() })`), call `.parse(input)`, get back a validated and typed object — or it throws.
- **`tsc --noEmit`** — runs the TypeScript compiler in "check only" mode. No JS output, just type errors.
- **HMR / Fast Refresh** — when you save a file in dev, the page updates without a full reload, preserving most state. That's why the in-memory store uses a `globalThis` trick (Phase 3) — to keep state alive across saves.
- **Promise** — JavaScript's way of representing a value that doesn't exist yet. `await somePromise` waits for it to resolve. Anything that talks to a database, a file, or the network returns a Promise.
- **`async` / `await`** — `async` marks a function that returns a Promise; `await` pauses inside an `async` function until a Promise resolves. Lets you write asynchronous code that reads top-to-bottom.

---

## 4. Where we are today vs. where we're going

### 4.1 Today (as of 2026-05-07 — Phases 0–9 complete)

The full architecture below has been implemented. The app runs on the in-memory backend.

**Data model** (`src/data/store.ts`):
- `Job` — full pipeline lifecycle (Bid → Active → Completed), bid archive with reason + label, contacts, materials, labor lines, PDF files, start/end/completedAt dates, notes
- `Worker` — name, `payRate` ($/hr or $/day), `payType` ("hourly" | "daily"), soft-archive
- `LaborLine` — `workerId`, `payRate`, `payType`, `estimatedHours`, `actualHours` (hours or days depending on payType)
- `Material` — name, qty, unit cost, status (Needed/Ordered/Delivered) with dates
- `JobFile` — name, uploadedAt, base64 data URL (temporary; moves to Supabase Storage path)

**Server layer** (`src/server/`):
- `schemas/` — Zod validators for all write operations
- `repos/types.ts` — `JobRepo`, `WorkerRepo`, `NotificationRepo` interfaces
- `repos/*.memory.ts` — active in-memory implementations backed by a `globalThis` singleton
- `repos/*.supabase.ts` — stubs that throw `NOT_IMPLEMENTED`; interfaces are satisfied
- `repos/index.ts` — `BACKEND` env-var switch (memory ↔ supabase)
- `actions/jobs.ts` — all job CRUD, pipeline transitions, per-section saves, archive/restore, file add/remove, worker assignment
- `actions/workers.ts` — create, rate update (forward + retroactive), archive/restore
- `actions/notifications.ts` — list, mark-read
- `auth.ts` — stub `getSession()` / `requireSession()` with `TODO[supabase-auth]`
- `storage.ts` — stub `uploadJobFile()` with `TODO[supabase-storage]`
- `calendar.ts` — stub `pushJobToCalendar()` with `TODO[google-calendar]`

**Client pages** (all split into server component + client component):
- `app/page.tsx` + `HomeClient.tsx` — pipeline board, new-job modal, accept/complete buttons
- `app/jobs/page.tsx` + `AllJobsClient.tsx` — jobs table with stage/type filters, archive modal
- `app/jobs/[id]/page.tsx` + `JobDetailClient.tsx` — per-section edit/save/cancel, stage transitions, file upload/view
- `app/workers/page.tsx` + `WorkersClient.tsx` — crew roster, worker detail popup, hourly/daily assignment
- `app/reports/page.tsx` + `ReportsClient.tsx` — P&L dashboard

### 4.2 Target architecture

```
┌─────────────────────────┐    server actions    ┌──────────────────────────┐
│  React client pages     │ ───────────────────► │  src/server/actions/*    │
│  (jobs/[id], jobs, ...) │                      │  (validate → call repo)  │
└─────────────────────────┘                      └────────────┬─────────────┘
                                                              │
                                                              ▼
                                                 ┌──────────────────────────┐
                                                 │  src/server/repos/*      │
                                                 │  Repository interfaces   │
                                                 └────────────┬─────────────┘
                                                              │
                                              ┌───────────────┴───────────────┐
                                              ▼                               ▼
                                ┌────────────────────────┐    ┌────────────────────────────┐
                                │  *.memory.ts           │    │  *.supabase.ts             │
                                │  (active right now)    │    │  (stub with TODO[supabase])│
                                └────────────────────────┘    └────────────────────────────┘

                                  src/server/auth.ts          ← stub session, TODO[supabase-auth]
                                  src/server/storage.ts       ← stub file upload, TODO[supabase-storage]
                                  src/server/calendar.ts      ← stub event push, TODO[google-calendar]
```

Two firm rules:

1. **Client code never imports `@/data/store` again.** Reads come from a server component (or a typed server action). Writes go through server actions only.
2. **The repository is the only thing that ever talks to a backend.** Server actions never reach into Supabase directly; they only call the repo. This shrinks the swap surface to a single layer.

### 4.3 Suggested directory layout

```
src/
├── data/
│   └── store.ts                 ← keep types + math helpers; seed data MOVES into the memory repo
├── server/
│   ├── schemas/                 ← zod input validation
│   │   ├── job.ts
│   │   ├── worker.ts
│   │   ├── contact.ts
│   │   ├── material.ts
│   │   └── labor.ts
│   ├── repos/
│   │   ├── index.ts             ← chooses memory vs supabase via env
│   │   ├── types.ts             ← interfaces (JobRepo, WorkerRepo, NotificationRepo)
│   │   ├── jobs.memory.ts
│   │   ├── jobs.supabase.ts     ← STUB
│   │   ├── workers.memory.ts
│   │   ├── workers.supabase.ts  ← STUB
│   │   ├── notifications.memory.ts
│   │   └── notifications.supabase.ts ← STUB
│   ├── actions/                 ← "use server" entry points
│   │   ├── jobs.ts
│   │   ├── workers.ts
│   │   ├── files.ts
│   │   ├── calendar.ts
│   │   └── notifications.ts
│   ├── auth.ts                  ← getSession / requireSession stub
│   ├── storage.ts               ← uploadJobFile stub
│   ├── calendar.ts              ← pushJobToCalendar stub
│   └── memory-store.ts          ← module-level singleton holding the in-memory tables
└── app/
    ├── jobs/
    │   ├── page.tsx             ← server component (reads via repo)
    │   ├── JobsClient.tsx       ← existing client UI, now receives data as props
    │   └── [id]/
    │       ├── page.tsx         ← server component
    │       └── JobDetailClient.tsx  ← the current per-section editing client
    ├── workers/...              ← same pattern
    └── reports/...              ← same pattern
```

You don't need to follow this layout to the byte. The thing that matters is the **boundary between client / server-actions / repo / driver**.


---

## 5. Phase 0 — environment setup

### What we're doing

Add the one new dependency we need (zod, for input validation), create the env file Supabase will eventually need, and set up a single env switch that picks "memory" vs "supabase" backend.

### Steps

1. **Install zod.** From the project root in your terminal:

   ```bash
   npm install zod
   ```

   This downloads the package into `node_modules/`, adds an entry to `package.json` under `"dependencies"`, and updates `package-lock.json`. Commit both `package.json` and `package-lock.json`.

   > **Why this works.** `npm install <name>` does three jobs at once: download the package, list it as a dependency, and lock the exact version. The next person who clones the repo and runs `npm install` will get the same code you do.

2. **Create `.env.local`** at the project root (same folder as `package.json`). This file holds secrets and config. Next.js auto-loads it in dev. **It's already in `.gitignore`** — never commit it.

   Paste this content:

   ```
   # TODO[supabase]: fill these in once the Supabase project is created.
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=

   # When set to "supabase", server/repos/index.ts switches from memory repos to
   # the Supabase ones. Leave as "memory" until Supabase is wired.
   BACKEND=memory
   ```

   > **Why two flavors of key?** Supabase will give you an *anon key* (safe to expose to browsers — usable only with RLS) and a *service role key* (full access — server only). The `NEXT_PUBLIC_` prefix is what tells Next.js a value is allowed in the browser bundle. We mark the URL and anon key public; the service role key has no prefix, so it stays server-only. Don't change this even when you fill the values in.

3. **Verify nothing broke.** Run:

   ```bash
   npx tsc --noEmit
   npm run dev
   ```

   The first command should print nothing (clean type-check). The second should boot the dev server on `http://localhost:3000` as before.

### Deliverable

`package.json` shows zod as a dependency. `.env.local` exists with the placeholder content. The app still runs.

### Commit

`chore: add zod and env scaffold for backend work`

---

## 6. Phase 1 — domain types and validation (zod)

### What we're doing

Two things, side by side:

- The **TypeScript types** in `src/data/store.ts` (`Job`, `Contact`, `Material`, etc.) describe shapes at compile time. They're great, but they don't help when data comes from the network — at that point, the compiler is gone.
- We'll add **zod schemas** that mirror those types but check at runtime. Every server action will run incoming data through a schema before touching the repo. If the input is malformed, the schema throws a clear error and the bad request never reaches the database.

### Why both?

- TypeScript types catch *programmer* mistakes ("I forgot a field when calling this function").
- zod catches *runtime* mistakes ("the request body is missing this field" or "this field is a string when it should be a number").

You need both, because the boundary between client and server is a trust boundary — the client could send anything, and the server must defend itself.

### Steps

1. **Move seed data out of `src/data/store.ts` and into the memory store** (which we'll create properly in Phase 3, but we can stage it now). For now, keep the file as-is — types and helpers stay; the `initialJobs` / `initialWorkers` / `initialNotifications` exports will move in Phase 3.

2. **Create `src/server/schemas/contact.ts`:**

   ```ts
   import { z } from "zod";

   /**
    * Zod schema for a Contact. Mirrors the Contact interface in @/data/store.
    * All fields are optional because our existing data treats every field as optional;
    * what makes a contact "real" is having at least one identifying value (handled
    * at the action layer).
    */
   export const ContactSchema = z.object({
     name:    z.string().optional(),
     role:    z.string().optional(),
     phone:   z.string().optional(),
     // Either a valid email OR an empty string (the form leaves this empty by default).
     email:   z.string().email().optional().or(z.literal("")),
     company: z.string().optional(),
     address: z.string().optional(),
     notes:   z.string().optional(),
   });
   export type ContactInput = z.infer<typeof ContactSchema>;
   ```

   > **Why this works.** `z.object({...})` builds a runtime validator. `z.infer<typeof ContactSchema>` extracts a TypeScript type *from* that validator, so we get types for free instead of duplicating them. `.parse(data)` returns a typed object on success or throws a `ZodError` on failure.

3. **Create `src/server/schemas/material.ts`:**

   ```ts
   import { z } from "zod";

   export const MaterialStatusSchema = z.enum(["Needed", "Ordered", "Delivered"]);

   export const MaterialSchema = z.object({
     id: z.string(),
     name: z.string(),
     quantity: z.number().nonnegative(),
     unitCost: z.number().nonnegative(),
     status: MaterialStatusSchema,
     orderedAt: z.string().optional(),
     deliveredAt: z.string().optional(),
   });
   export type MaterialInput = z.infer<typeof MaterialSchema>;
   ```

4. **Create `src/server/schemas/labor.ts`:**

   ```ts
   import { z } from "zod";

   export const LaborLineSchema = z.object({
     workerId: z.string(),
     hourlyRate: z.number().nonnegative(),
     estimatedHours: z.number().nonnegative(),
     actualHours: z.number().nonnegative(),
   });
   export type LaborLineInput = z.infer<typeof LaborLineSchema>;
   ```

5. **Create `src/server/schemas/job.ts`:**

   ```ts
   import { z } from "zod";
   import { ContactSchema } from "./contact";
   import { MaterialSchema } from "./material";
   import { LaborLineSchema } from "./labor";

   export const JobTypeSchema  = z.enum(["Commercial", "Insurance", "Residential"]);
   export const JobStageSchema = z.enum(["Bid", "Active", "Completed"]);

   /**
    * Input for creating a new job (the New Job modal).
    * Required fields match what the form requires; everything else has a sensible default.
    */
   export const NewJobSchema = z.object({
     name:                z.string().min(1),
     type:                JobTypeSchema,
     stage:               JobStageSchema.default("Bid"),
     constructionCompany: z.string(),
     location:            z.string(),
     bidSize:             z.number().nonnegative(),
     estimatedTotalCost:  z.number().nonnegative(),
     marginPercent:       z.number(),
     actualCost:          z.number().nonnegative().default(0),
     estimatedWeeks:      z.number().int().nonnegative().default(0),
     startDate:           z.string().default(""),     // ISO date (YYYY-MM-DD) or ""
     endDate:             z.string().optional(),
     completedAt:         z.string().optional(),
     notes:               z.string().default(""),
     contacts:            z.array(ContactSchema).default([]),
   });
   export type NewJobInput = z.infer<typeof NewJobSchema>;

   /**
    * Per-section patch schemas. Each one mirrors a SectionId from JobDetailClient
    * so that "Save" on a section maps to a single server action with a tight schema.
    */
   export const JobBasicsPatch = z.object({
     name:                z.string().min(1),
     constructionCompany: z.string(),
     location:            z.string(),
     estimatedWeeks:      z.number().int().nonnegative(),
     startDate:           z.string(),
     endDate:             z.string().optional(),
     notes:               z.string(),
   }).partial();

   export const JobFinancialsPatch = z.object({
     bidSize:            z.number().nonnegative(),
     estimatedTotalCost: z.number().nonnegative(),
     actualCost:         z.number().nonnegative(),
     marginPercent:      z.number(),
   }).partial();

   export const JobContactsPatch  = z.array(ContactSchema);
   export const JobMaterialsPatch = z.array(MaterialSchema);
   export const JobLaborPatch     = z.array(LaborLineSchema);
   ```

   > **Why `.partial()`?** It turns every field of an object schema optional. We use it for "patch" schemas because the client only sends the fields it changed.

6. **Re-export everything from one place.** Create `src/server/schemas/index.ts`:

   ```ts
   export * from "./contact";
   export * from "./material";
   export * from "./labor";
   export * from "./job";
   ```

   That way the rest of the server can do `import { NewJobSchema } from "@/server/schemas"` instead of hunting through subfiles.

### Verify

```bash
npx tsc --noEmit
```

Should be clean.

### Commit

`feat(server): zod schemas for jobs/contacts/materials/labor`


---

## 7. Phase 2 — repository interfaces

### What we're doing

Define a TypeScript **interface** for each repository (Jobs, Workers, Notifications). Nothing implements them yet — these are pure descriptions of the contract.

### Why interfaces?

An interface in TypeScript describes a shape: "anything calling itself a `JobRepo` must have these methods, with these argument types and return types." We'll write an in-memory implementation today (`memoryJobRepo`) and a Supabase implementation later (`supabaseJobRepo`). Both must satisfy the *same* interface, which means:

- The rest of the server code only depends on the interface.
- Swapping implementations is mechanical: change a single `import` line.
- The compiler refuses to let either implementation drift — if `JobRepo` adds a `delete` method, both files immediately fail to compile until both have it.

### Steps

1. **Create `src/server/repos/types.ts`:**

   ```ts
   import type {
     Job, Worker, Contact, Material, LaborLine, JobFile, Notification,
   } from "@/data/store";
   import type { NewJobInput } from "@/server/schemas/job";

   /**
    * The contract every JobRepo implementation must satisfy.
    * Methods return Promises — see "Why Promises everywhere" below.
    */
   export interface JobRepo {
     list(): Promise<Job[]>;
     get(id: string): Promise<Job | null>;
     create(input: NewJobInput): Promise<Job>;
     update(id: string, patch: Partial<Job>): Promise<Job>;
     remove(id: string): Promise<void>;

     // Section-level mutations matching the per-section editing UI in JobDetailClient.
     setContacts(id: string, contacts: Contact[]): Promise<Job>;
     setMaterials(id: string, materials: Material[]): Promise<Job>;
     setLaborLines(id: string, lines: LaborLine[]): Promise<Job>;
     addFile(id: string, file: JobFile): Promise<Job>;
     removeFile(id: string, fileId: string): Promise<Job>;
   }

   export interface WorkerRepo {
     list(): Promise<Worker[]>;
     get(id: string): Promise<Worker | null>;
     create(input: { name: string; hourlyRate: number }): Promise<Worker>;
     update(id: string, patch: Partial<Worker>): Promise<Worker>;
     remove(id: string): Promise<void>;
   }

   export interface NotificationRepo {
     list(): Promise<Notification[]>;
     markRead(id: string): Promise<Notification>;
     create(input: Omit<Notification, "id" | "createdAt" | "read">): Promise<Notification>;
   }
   ```

   > **Why Promises everywhere, even for the in-memory version?** Because the Supabase implementation will be async (it talks over the network). If the interface says "synchronous", we'd have to rewrite every call site once Supabase comes in. By making everything async from day one, the call sites are stable across implementations.

   > **What is `Partial<Job>`?** A built-in TypeScript helper that turns every field of `Job` optional. So `update(id, patch)` accepts any subset of job fields.

   > **What is `Omit<Notification, "id" | "createdAt" | "read">`?** Another built-in — "the type `Notification`, minus those three fields". The repo generates the id and createdAt itself, so callers don't supply them.

### Verify

```bash
npx tsc --noEmit
```

Clean.

### Commit

`feat(server): repository interfaces`

---

## 8. Phase 3 — in-memory repository (the active backend)

### What we're doing

Build a working in-memory implementation of every repo interface. The **dev experience should match what Supabase will eventually feel like** — mutations persist across page navigations, refreshes during a single dev session, etc.

### Why this matters

If we wire the UI to memory repos that match the Supabase contract, the UI is essentially "production ready" the day Supabase goes live. We can stop here and ship a single-user demo if we want — the only real difference between this and Supabase is that the data lives in RAM instead of on disk.

### 8.1 The singleton store

JavaScript modules are loaded once per process, so a top-level `let jobs = []` would be a perfectly good place to store data — except that Next.js's dev server reloads modules whenever a file changes. That would wipe the in-memory data on every save.

The fix is the **`globalThis` trick**: stash the store on the global object so it survives module reloads.

Create `src/server/memory-store.ts`:

```ts
import { initialJobs, initialWorkers, initialNotifications } from "@/data/store";
import type { Job, Worker, Notification } from "@/data/store";

/**
 * Module-level singleton holding the in-memory tables.
 *
 * In production (compiled, not dev-reloading) you'd just declare these arrays
 * once and be done. In dev, Next.js reloads modules on every save, which would
 * wipe the data. Stashing it on globalThis keeps it alive across reloads.
 *
 * The `declare global` block tells TypeScript that we're adding our own
 * property to the global object (otherwise it would complain).
 */
declare global {
  // eslint-disable-next-line no-var
  var __crmStore:
    | { jobs: Job[]; workers: Worker[]; notifications: Notification[] }
    | undefined;
}

export const db =
  globalThis.__crmStore ??
  (globalThis.__crmStore = {
    jobs:          structuredClone(initialJobs),
    workers:       structuredClone(initialWorkers),
    notifications: structuredClone(initialNotifications),
  });
```

> **Why `structuredClone`?** It deep-copies the seed data. If we just assigned `initialJobs` directly, mutating a job would mutate the original imported array — confusing during debugging.

> **What's the `??` operator?** "Nullish coalescing": `a ?? b` returns `a` if `a` is not `null`/`undefined`, else `b`. Here it means "use the existing global store if it's already there; otherwise create one and stash it."

### 8.2 The Jobs repo

Create `src/server/repos/jobs.memory.ts`:

```ts
import { db } from "@/server/memory-store";
import { generateId } from "@/data/store";
import type { JobRepo } from "./types";
import type { Job } from "@/data/store";

export const memoryJobRepo: JobRepo = {
  async list() {
    // .slice() makes a shallow copy so callers can't mutate our internal array.
    return db.jobs.slice();
  },

  async get(id) {
    return db.jobs.find((j) => j.id === id) ?? null;
  },

  async create(input) {
    // Build a Job by taking everything from the validated input and filling
    // in the fields the schema doesn't provide.
    const job: Job = {
      ...input,
      id: generateId(),
      laborLines: [],
      materials: [],
      files: [],
      createdAt: new Date().toISOString().split("T")[0],
      // Schema gives us a default stage of "Bid"; preserve any explicit override.
      stage: input.stage,
    };
    db.jobs.push(job);
    return job;
  },

  async update(id, patch) {
    const idx = db.jobs.findIndex((j) => j.id === id);
    if (idx < 0) throw new Error(`Job ${id} not found`);
    db.jobs[idx] = { ...db.jobs[idx], ...patch };
    return db.jobs[idx];
  },

  async remove(id) {
    const idx = db.jobs.findIndex((j) => j.id === id);
    if (idx >= 0) db.jobs.splice(idx, 1);
  },

  async setContacts(id, contacts)   { return this.update(id, { contacts }); },
  async setMaterials(id, materials) { return this.update(id, { materials }); },
  async setLaborLines(id, lines)    { return this.update(id, { laborLines: lines }); },

  async addFile(id, file) {
    const job = await this.get(id);
    if (!job) throw new Error(`Job ${id} not found`);
    return this.update(id, { files: [...job.files, file] });
  },

  async removeFile(id, fileId) {
    const job = await this.get(id);
    if (!job) throw new Error(`Job ${id} not found`);
    return this.update(id, { files: job.files.filter((f) => f.id !== fileId) });
  },
};
```

> **Why all the `async`?** Each method returns a Promise (per the interface). Marking the function `async` is shorthand for "this function returns a Promise; the value I `return` will be wrapped in one."

### 8.3 The Workers repo

`src/server/repos/workers.memory.ts`:

```ts
import { db } from "@/server/memory-store";
import { generateId } from "@/data/store";
import type { WorkerRepo } from "./types";
import type { Worker } from "@/data/store";

export const memoryWorkerRepo: WorkerRepo = {
  async list() { return db.workers.slice(); },
  async get(id) { return db.workers.find((w) => w.id === id) ?? null; },
  async create(input) {
    const worker: Worker = { id: generateId(), ...input };
    db.workers.push(worker);
    return worker;
  },
  async update(id, patch) {
    const idx = db.workers.findIndex((w) => w.id === id);
    if (idx < 0) throw new Error(`Worker ${id} not found`);
    db.workers[idx] = { ...db.workers[idx], ...patch };
    return db.workers[idx];
  },
  async remove(id) {
    const idx = db.workers.findIndex((w) => w.id === id);
    if (idx >= 0) db.workers.splice(idx, 1);
  },
};
```

### 8.4 The Notifications repo

`src/server/repos/notifications.memory.ts`:

```ts
import { db } from "@/server/memory-store";
import { generateId } from "@/data/store";
import type { NotificationRepo } from "./types";
import type { Notification } from "@/data/store";

export const memoryNotificationRepo: NotificationRepo = {
  async list() { return db.notifications.slice(); },
  async markRead(id) {
    const idx = db.notifications.findIndex((n) => n.id === id);
    if (idx < 0) throw new Error(`Notification ${id} not found`);
    db.notifications[idx] = { ...db.notifications[idx], read: true };
    return db.notifications[idx];
  },
  async create(input) {
    const n: Notification = {
      id: generateId(),
      createdAt: new Date().toISOString().split("T")[0],
      read: false,
      ...input,
    };
    db.notifications.unshift(n); // newest first
    return n;
  },
};
```

### 8.5 Verify

```bash
npx tsc --noEmit
```

Should be clean. The repos exist but nothing's calling them yet — that comes in Phase 5.

### Commit

`feat(server): in-memory repos for jobs, workers, notifications`


---

## 9. Phase 4 — Supabase repository stub

### What we're doing

Create the *shape* of the Supabase implementations without writing any real queries. Every method throws a clear "not implemented" error, with a comment showing the eventual SQL/Supabase call. This way:

- The TypeScript compiler enforces that the Supabase repos satisfy the same `JobRepo` / `WorkerRepo` / `NotificationRepo` interfaces. If we add a method to the interface later, both implementations must implement it.
- When you sit down to wire Supabase, you have a checklist of exactly which methods need queries, with hints next to each.

### 9.1 Helper

Create `src/server/repos/_supabase-stub.ts`:

```ts
/**
 * Throw a uniform "not implemented" error from a Supabase stub method.
 * Used so every TODO[supabase] failure looks the same and is easy to grep.
 */
export const NOT_IMPLEMENTED = (method: string) =>
  new Error(`[supabase] ${method} not yet implemented — see TODO[supabase] in this file`);
```

### 9.2 jobs.supabase.ts

`src/server/repos/jobs.supabase.ts`:

```ts
import type { JobRepo } from "./types";
import { NOT_IMPLEMENTED } from "./_supabase-stub";

export const supabaseJobRepo: JobRepo = {
  async list() {
    // TODO[supabase]: return await supabase.from("jobs")
    //   .select("*, contacts(*), materials(*), labor_lines(*), files(*)")
    //   .order("created_at", { ascending: false });
    throw NOT_IMPLEMENTED("jobs.list");
  },
  async get(id) {
    // TODO[supabase]: select single by id, joining all child tables.
    void id;
    throw NOT_IMPLEMENTED("jobs.get");
  },
  async create(input) {
    // TODO[supabase]: insert into jobs, then bulk-insert contacts in a tx.
    void input;
    throw NOT_IMPLEMENTED("jobs.create");
  },
  async update(id, patch) {
    // TODO[supabase]: update jobs set (...) where id = $1
    void id; void patch;
    throw NOT_IMPLEMENTED("jobs.update");
  },
  async remove(id) {
    // TODO[supabase]: delete from jobs where id = $1
    // (relies on ON DELETE CASCADE for child rows; see Phase 10 schema)
    void id;
    throw NOT_IMPLEMENTED("jobs.remove");
  },
  async setContacts(id, contacts) {
    // TODO[supabase]: diff/upsert against the contacts table for this job.
    // Easiest correct approach: delete all + insert all, in a tx.
    void id; void contacts;
    throw NOT_IMPLEMENTED("jobs.setContacts");
  },
  async setMaterials(id, materials) {
    // TODO[supabase]: same pattern as contacts.
    void id; void materials;
    throw NOT_IMPLEMENTED("jobs.setMaterials");
  },
  async setLaborLines(id, lines) {
    // TODO[supabase]: same pattern as contacts.
    void id; void lines;
    throw NOT_IMPLEMENTED("jobs.setLaborLines");
  },
  async addFile(id, file) {
    // TODO[supabase]: insert into job_files (the row carries the storage path).
    void id; void file;
    throw NOT_IMPLEMENTED("jobs.addFile");
  },
  async removeFile(id, fileId) {
    // TODO[supabase]: delete from job_files + remove the storage object.
    void id; void fileId;
    throw NOT_IMPLEMENTED("jobs.removeFile");
  },
};
```

> **Why the `void id;` lines?** TypeScript's strict mode flags unused parameters. `void variable` is the conventional way to say "I'm intentionally not using this yet" without a noisy `// @ts-ignore`.

### 9.3 workers.supabase.ts and notifications.supabase.ts

Same structure — every method is `throw NOT_IMPLEMENTED(...)` with a SQL hint.

```ts
// src/server/repos/workers.supabase.ts
import type { WorkerRepo } from "./types";
import { NOT_IMPLEMENTED } from "./_supabase-stub";

export const supabaseWorkerRepo: WorkerRepo = {
  async list()         { throw NOT_IMPLEMENTED("workers.list"); },
  async get(id)        { void id; throw NOT_IMPLEMENTED("workers.get"); },
  async create(input)  { void input; throw NOT_IMPLEMENTED("workers.create"); },
  async update(id, p)  { void id; void p; throw NOT_IMPLEMENTED("workers.update"); },
  async remove(id)     { void id; throw NOT_IMPLEMENTED("workers.remove"); },
};
```

```ts
// src/server/repos/notifications.supabase.ts
import type { NotificationRepo } from "./types";
import { NOT_IMPLEMENTED } from "./_supabase-stub";

export const supabaseNotificationRepo: NotificationRepo = {
  async list()           { throw NOT_IMPLEMENTED("notifications.list"); },
  async markRead(id)     { void id; throw NOT_IMPLEMENTED("notifications.markRead"); },
  async create(input)    { void input; throw NOT_IMPLEMENTED("notifications.create"); },
};
```

### 9.4 The driver switch

Create `src/server/repos/index.ts`:

```ts
/**
 * Picks which repo implementation is active based on the BACKEND env var.
 * The rest of the server code only imports from this file.
 */
import { memoryJobRepo }          from "./jobs.memory";
import { supabaseJobRepo }        from "./jobs.supabase";
import { memoryWorkerRepo }       from "./workers.memory";
import { supabaseWorkerRepo }     from "./workers.supabase";
import { memoryNotificationRepo } from "./notifications.memory";
import { supabaseNotificationRepo } from "./notifications.supabase";

const useSupabase = process.env.BACKEND === "supabase";

export const jobs          = useSupabase ? supabaseJobRepo          : memoryJobRepo;
export const workers       = useSupabase ? supabaseWorkerRepo       : memoryWorkerRepo;
export const notifications = useSupabase ? supabaseNotificationRepo : memoryNotificationRepo;
```

> **Why a single switch file?** It's the only place that *knows* which implementation is real. Server actions just `import { jobs } from "@/server/repos"` — they're decoupled from the choice. Flipping `BACKEND=supabase` in `.env.local` is the entire activation.

### Verify

```bash
npx tsc --noEmit
```

If you add a method to a `Repo` interface in `types.ts` and forget to add it to one of the four implementations, this is the step that will catch it. Clean check confirms all six implementations satisfy their contracts.

### Commit

`feat(server): supabase repo stubs and driver switch`

---

## 10. Phase 5 — server actions

### What we're doing

Build the surface that client components actually call: `createJob`, `updateJobBasics`, `setJobContacts`, etc. Each is a server action that:

1. Verifies the user has a session (we'll stub this in Phase 6).
2. Validates the input via a zod schema.
3. Calls the appropriate repo method.
4. Tells Next.js to revalidate any pages whose cached output may have gone stale.

The per-section editing UI we built in `JobDetailClient` maps **one section per server action**. That's deliberate: each Save button in the UI corresponds to one schema, one repo call, one revalidation.

### 10.1 jobs.ts

Create `src/server/actions/jobs.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { jobs as jobsRepo } from "@/server/repos";
import { requireSession }   from "@/server/auth";
import {
  NewJobSchema,
  JobBasicsPatch,
  JobFinancialsPatch,
  JobContactsPatch,
  JobMaterialsPatch,
  JobLaborPatch,
} from "@/server/schemas";

/* ── Reads ───────────────────────────────────────────────────────────────── */

export async function listJobs() {
  await requireSession();
  return jobsRepo.list();
}

export async function getJob(id: string) {
  await requireSession();
  return jobsRepo.get(id);
}

/* ── Create / pipeline transitions ───────────────────────────────────────── */

export async function createJob(input: unknown) {
  await requireSession();
  const data = NewJobSchema.parse(input);
  const job = await jobsRepo.create(data);
  revalidatePath("/jobs");
  revalidatePath("/");
  return job;
}

export async function acceptBid(id: string) {
  await requireSession();
  const job = await jobsRepo.update(id, {
    stage: "Active",
    startDate: new Date().toISOString().split("T")[0],
  });
  revalidatePath("/");
  revalidatePath(`/jobs/${id}`);
  return job;
}

export async function markComplete(id: string) {
  await requireSession();
  const job = await jobsRepo.update(id, {
    stage: "Completed",
    completedAt: new Date().toISOString().split("T")[0],
  });
  revalidatePath("/");
  revalidatePath(`/jobs/${id}`);
  return job;
}

/* ── Per-section saves (one per SectionId in JobDetailClient) ────────────── */

export async function updateJobBasics(id: string, patch: unknown) {
  await requireSession();
  const data = JobBasicsPatch.parse(patch);
  const job = await jobsRepo.update(id, data);
  revalidatePath(`/jobs/${id}`);
  return job;
}

export async function updateJobFinancials(id: string, patch: unknown) {
  await requireSession();
  const data = JobFinancialsPatch.parse(patch);
  const job = await jobsRepo.update(id, data);
  revalidatePath(`/jobs/${id}`);
  return job;
}

export async function setJobContacts(id: string, contacts: unknown) {
  await requireSession();
  const data = JobContactsPatch.parse(contacts);
  const job = await jobsRepo.setContacts(id, data);
  revalidatePath(`/jobs/${id}`);
  return job;
}

export async function setJobMaterials(id: string, materials: unknown) {
  await requireSession();
  const data = JobMaterialsPatch.parse(materials);
  const job = await jobsRepo.setMaterials(id, data);
  revalidatePath(`/jobs/${id}`);
  return job;
}

export async function setJobLaborLines(id: string, lines: unknown) {
  await requireSession();
  const data = JobLaborPatch.parse(lines);
  const job = await jobsRepo.setLaborLines(id, data);
  revalidatePath(`/jobs/${id}`);
  return job;
}
```

> **Why `unknown` instead of typed parameters?** The data is coming over the network from a client we don't fully trust. Typing it as `unknown` forces us to validate it through `.parse()` before using it — there's no way to bypass.

> **Why `revalidatePath`?** Next.js caches server-rendered pages. After we mutate, we tell Next.js "the rendered HTML for `/jobs/123` is now out of date — re-render on the next request."

### 10.2 workers.ts and notifications.ts

`src/server/actions/workers.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { workers as workersRepo } from "@/server/repos";
import { requireSession } from "@/server/auth";
import { z } from "zod";

const NewWorker = z.object({
  name: z.string().min(1),
  hourlyRate: z.number().positive(),
});

export async function listWorkers() {
  await requireSession();
  return workersRepo.list();
}

export async function createWorker(input: unknown) {
  await requireSession();
  const data = NewWorker.parse(input);
  const worker = await workersRepo.create(data);
  revalidatePath("/workers");
  return worker;
}
```

`src/server/actions/notifications.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { notifications as notifRepo } from "@/server/repos";
import { requireSession } from "@/server/auth";

export async function listNotifications() {
  await requireSession();
  return notifRepo.list();
}

export async function markNotificationRead(id: string) {
  await requireSession();
  const updated = await notifRepo.markRead(id);
  revalidatePath("/");
  return updated;
}
```

### 10.3 files.ts and calendar.ts

We'll fill these in fully in Phases 7 and 8 (storage and calendar shims). For now, scaffold:

```ts
// src/server/actions/files.ts
"use server";
import { revalidatePath } from "next/cache";
import { jobs as jobsRepo } from "@/server/repos";
import { requireSession } from "@/server/auth";
import { uploadJobFile } from "@/server/storage";

export async function uploadBlueprint(jobId: string, file: File) {
  await requireSession();
  const meta = await uploadJobFile(jobId, file);
  const job = await jobsRepo.addFile(jobId, meta);
  revalidatePath(`/jobs/${jobId}`);
  return job;
}
```

```ts
// src/server/actions/calendar.ts
"use server";
import { requireSession } from "@/server/auth";
import { pushJobToCalendar } from "@/server/calendar";

export async function pushToCalendar(jobId: string) {
  await requireSession();
  return pushJobToCalendar(jobId);
}
```

### Verify

```bash
npx tsc --noEmit
```

You'll get errors at this point because `@/server/auth`, `@/server/storage`, and `@/server/calendar` don't exist yet. That's expected — Phases 6/7/8 fix it. If you want to keep the tree green between phases, scaffold those three files with the simplest possible stub right now:

```ts
// src/server/auth.ts
export async function requireSession() { return { userId: "stub", email: "stub@local" }; }
```

```ts
// src/server/storage.ts
export async function uploadJobFile(_jobId: string, file: File) {
  return { id: Math.random().toString(36).slice(2), name: file.name, uploadedAt: new Date().toISOString().split("T")[0] };
}
```

```ts
// src/server/calendar.ts
export async function pushJobToCalendar(_jobId: string) { return { eventId: null, syncedAt: null }; }
```

Then `npx tsc --noEmit` should be clean. The proper versions land in the next three phases.

### Commit

`feat(server): server actions for jobs, workers, notifications + scaffolds`


---

## 11. Phase 6 — auth shim

### What we're doing

Replace the throwaway `requireSession` stub with a slightly more structured one that has a clear seam for Supabase Auth. Still a fake user — but every server action goes through it, so the day Supabase Auth is wired, every action is auth-gated for free.

### Why this matters

If you skip this step and just keep `requireSession` returning a fixed user forever, plugging Supabase in later means hunting through every action. Doing it now turns a future hour-long task into a five-minute one.

### Steps

Replace `src/server/auth.ts`:

```ts
import { cookies } from "next/headers";

export interface Session {
  userId: string;
  email: string;
}

/**
 * Returns the current session, or null if the user is not signed in.
 *
 * STUB — returns a single fake user so the app works end-to-end. Wire this
 * to Supabase Auth when ready.
 */
export async function getSession(): Promise<Session | null> {
  // TODO[supabase-auth]: replace with the real Supabase server client:
  //   const supabase = createServerClient(url, key, { cookies: () => cookies() });
  //   const { data: { user } } = await supabase.auth.getUser();
  //   if (!user) return null;
  //   return { userId: user.id, email: user.email! };
  void cookies; // referenced so the import survives lint until Supabase is wired
  return { userId: "stub-user-1", email: "owner@example.com" };
}

/**
 * Returns the current session or throws. Use this from server actions that
 * require an authenticated user.
 */
export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) {
    // TODO[supabase-auth]: redirect("/login") once the login page exists.
    throw new Error("Unauthorized");
  }
  return s;
}
```

> **Why import `cookies` even though we don't use it?** Two reasons. First, it documents the future shape — Supabase's server client reads cookies to figure out who's signed in. Second, the `void cookies` line keeps ESLint quiet about the unused import; once Supabase is wired, the line goes away.

### Verify

```bash
npx tsc --noEmit
npm run dev
```

The dev server should still boot. Open any page; it should still render (because the action layer hasn't reached the UI yet — that's Phase 9).

### Commit

`feat(server): auth shim with Supabase TODOs`

---

## 12. Phase 7 — file storage shim

### What we're doing

A wrapper around uploading blueprint PDFs. Today: returns a fake metadata record; the bytes go nowhere. Eventually: uploads to a private Supabase Storage bucket and returns a path the file row in the database will point to.

### Steps

Replace `src/server/storage.ts`:

```ts
import { generateId } from "@/data/store";
import type { JobFile } from "@/data/store";

/**
 * Upload a blueprint or document for a job. Returns the metadata that should
 * be persisted in the job_files table.
 *
 * STUB — does not actually store the bytes. The returned record carries a
 * fake path so the rest of the flow works.
 */
export async function uploadJobFile(jobId: string, file: File): Promise<JobFile> {
  // TODO[supabase-storage]: upload to bucket "blueprints" with path
  //   `${jobId}/${id}-${file.name}`
  // and return the storage path in the JobFile row. Bucket is private; reads
  // happen via createSignedUrl().
  void jobId;
  return {
    id: generateId(),
    name: file.name,
    uploadedAt: new Date().toISOString().split("T")[0],
  };
}

/**
 * Build a downloadable URL for a previously-uploaded file.
 * STUB — returns "#" so links don't 404 in dev.
 */
export async function getJobFileUrl(_path: string): Promise<string> {
  // TODO[supabase-storage]: createSignedUrl(path, expiresIn) and return data.signedUrl.
  return "#";
}
```

> **The future schema.** When you add Supabase, the `JobFile` interface will gain a `storagePath: string` field. The repo's `addFile` will store both the human-friendly name and the storage path. `getJobFileUrl` will be called by the client to render the download link.

### Verify

```bash
npx tsc --noEmit
```

Clean.

### Commit

`feat(server): storage shim with Supabase TODOs`

---

## 13. Phase 8 — Google Calendar shim

### What we're doing

Same idea, applied to "push this job's start/end dates to a shared Google Calendar."

### Steps

Replace `src/server/calendar.ts`:

```ts
import { jobs as jobsRepo } from "@/server/repos";

export interface CalendarSyncResult {
  eventId: string | null;
  syncedAt: string | null;
}

/**
 * Push (or update) a Google Calendar event for the given job.
 * STUB — returns null, doesn't talk to Google.
 */
export async function pushJobToCalendar(jobId: string): Promise<CalendarSyncResult> {
  // TODO[google-calendar]: when OAuth is wired:
  //   1. fetch the user's Google tokens from a calendar_credentials table.
  //   2. fetch the job (start/end/title/contacts) via jobsRepo.get(jobId).
  //   3. create or update an event using the Google Calendar API.
  //   4. persist `googleCalendarEventId` on the job row.
  void jobsRepo; // referenced so the import survives until the TODO is resolved
  void jobId;
  return { eventId: null, syncedAt: null };
}
```

You'll also want to add an optional `googleCalendarEventId?: string` field to the `Job` interface in `src/data/store.ts` (the existing comment in that file already TODOs it). Add it now so the schema is set:

```ts
// in @/data/store
export interface Job {
  // ... existing fields
  googleCalendarEventId?: string;
}
```

### Verify

```bash
npx tsc --noEmit
```

Clean.

### Commit

`feat(server): calendar shim + googleCalendarEventId on Job`


---

## 14. Phase 9 — rewire client pages

### What we're doing

This is the biggest phase by line count, but it's mechanical: each page that currently imports `initialJobs` directly gets split into two files — a server component (for fetching) and a client component (for interaction).

### 14.1 Mental model: server component → client component

Today, the per-job page looks like this:

```
[browser] → /jobs/j1
[server] sends back a fully client component
[client] React boots, calls initialJobs.find(...), renders
```

After the rewrite:

```
[browser] → /jobs/j1
[server] runs page.tsx (server component)
         calls await getJob("j1")  ← runs the server action / repo
         passes the job into <JobDetailClient initialJob={...} />
         sends back the rendered HTML
[client] React boots, the existing UI is already there
         saves go through await updateJobBasics(...) ← server action
```

The data flow is now: the server is the source of truth, the client is a view + a way to send commands.

### 14.2 Worked example: jobs/[id]

Today:

```tsx
// src/app/jobs/[id]/page.tsx
"use client";
import { initialJobs, ... } from "@/data/store";

export default function JobDetail() {
  const params = useParams();
  const jobId = params?.id as string;
  const initialJob = initialJobs.find((j) => j.id === jobId);
  // ... 900 lines of UI
}
```

After: rename the existing file and add a thin server component above it.

**`src/app/jobs/[id]/page.tsx` (new — server component)**:

```tsx
import { notFound } from "next/navigation";
import { getJob } from "@/server/actions/jobs";
import { listWorkers } from "@/server/actions/workers";
import JobDetailClient from "./JobDetailClient";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [job, workers] = await Promise.all([getJob(id), listWorkers()]);
  if (!job) notFound();
  return <JobDetailClient initialJob={job} workers={workers} />;
}
```

**`src/app/jobs/[id]/JobDetailClient.tsx`** — the existing file, with these tweaks:

- Keep `"use client"` at the top.
- Change the component signature to accept props:
  ```tsx
  export default function JobDetailClient({
    initialJob,
    workers: workersProp,
  }: {
    initialJob: Job;
    workers: Worker[];
  }) {
    const [committed, setCommitted] = useState<Job>(initialJob);
    const [draft, setDraft] = useState<Job | null>(null);
    const [editingSection, setEditingSection] = useState<SectionId | null>(null);
    const [marginEdited, setMarginEdited] = useState(true);
    const [workers] = useState(workersProp);
    // ... rest unchanged
  ```
- Remove the import of `initialJobs` from `@/data/store` (still need types and helpers from there).
- Replace each per-section `saveEdit` branch with a server-action call:

  ```tsx
  const saveEdit = async () => {
    if (!draft || !editingSection) return;
    try {
      let updated: Job;
      switch (editingSection) {
        case "basics":
          updated = await updateJobBasics(draft.id, {
            name: draft.name,
            constructionCompany: draft.constructionCompany,
            location: draft.location,
            estimatedWeeks: draft.estimatedWeeks,
            startDate: draft.startDate,
            endDate: draft.endDate,
            notes: draft.notes,
          });
          break;
        case "contacts":
          updated = await setJobContacts(draft.id, draft.contacts);
          break;
        case "financials":
          updated = await updateJobFinancials(draft.id, {
            bidSize: draft.bidSize,
            estimatedTotalCost: draft.estimatedTotalCost,
            actualCost: draft.actualCost,
            marginPercent: draft.marginPercent,
          });
          break;
        case "materials":
          updated = await setJobMaterials(draft.id, draft.materials);
          break;
        case "labor":
          updated = await setJobLaborLines(draft.id, draft.laborLines);
          break;
        case "files":
        case "calendar":
          // these have their own actions invoked by the buttons inside the section
          updated = draft;
          break;
      }
      setCommitted(updated);
      setDraft(null);
      setEditingSection(null);
      setToast("Changes saved");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Save failed");
    }
  };
  ```

> **Why does this work even though `JobDetailClient` is a client component?** Server actions look like normal functions to the caller. Next.js's bundler handles the network boundary. The client doesn't need to know that `updateJobBasics` is actually an HTTP POST under the hood.

### 14.3 Apply the same split to:

- `src/app/page.tsx` (home / pipeline) — server `page.tsx` fetches jobs + notifications, renders `<HomeClient jobs={...} notifications={...} />`. The "+ New Job" submit and Accept / Complete buttons call `createJob` / `acceptBid` / `markComplete`.
- `src/app/jobs/page.tsx` (all jobs) — server fetches jobs; client does filtering only.
- `src/app/workers/page.tsx` — server fetches workers + jobs (for the assignment table); Add Worker calls `createWorker`.
- `src/app/reports/page.tsx` — server fetches jobs; report math stays client-side.

### 14.4 Verify

After each page split:

```bash
npx tsc --noEmit
npm run dev
```

Manually: open the page, edit something, save, refresh. Your change should still be there.

> **What's actually happening on refresh?** The server component re-fetches via `getJob(id)`, which calls `memoryJobRepo.get(id)`, which reads from the `globalThis` store. Because the store is on globalThis, the data survived the dev server's module reload.

### Commit

One commit per page is reasonable:

- `refactor(jobs/[id]): split into server page + JobDetailClient using server actions`
- `refactor(jobs): split list page into server + client`
- `refactor(home): split pipeline into server + client; wire createJob/accept/complete`
- `refactor(workers): split + wire createWorker`
- `refactor(reports): convert to server component`

---

## 15. Phase 10 — Supabase schema (planning artifact)

### What we're doing

Sketch the SQL that defines our database schema. We're not running it yet — Supabase doesn't exist for this project. The point is to lock down column names so the Supabase repos in Phase 4 can be filled in mechanically.

### Why design the schema now?

- Forces us to confirm the data model is sound before we start writing queries.
- Gives the Supabase repo's TODO comments concrete column references.
- The migration file itself becomes the input to `supabase db push` later.

### Steps

Create `supabase/migrations/0001_init.sql`:

```sql
-- Initial schema for the CRM. Apply via `supabase db push` once the project is created.
-- Column names follow snake_case; TypeScript models use camelCase — the Supabase repo
-- layer maps between them.

-- ── Enum types ──────────────────────────────────────────────────────────────
create type job_type        as enum ('Commercial', 'Insurance', 'Residential');
create type job_stage       as enum ('Bid', 'Active', 'Completed');
create type material_status as enum ('Needed', 'Ordered', 'Delivered');
create type pay_type        as enum ('hourly', 'daily');

-- ── Workers ─────────────────────────────────────────────────────────────────
create table public.workers (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null,
  pay_rate    numeric(10,2) not null,                -- $/hr or $/day depending on pay_type
  pay_type    pay_type    not null default 'hourly',
  archived_at timestamptz,                           -- null = active (soft delete)
  created_by  uuid        references auth.users(id) on delete set null,  -- audit trail
  created_at  timestamptz not null default now()
);
-- Index used by the active-workers dropdown:
-- create index workers_active_idx on public.workers where archived_at is null;

-- ── Jobs ─────────────────────────────────────────────────────────────────────
create table public.jobs (
  id                        uuid        primary key default gen_random_uuid(),
  name                      text        not null,
  type                      job_type    not null,
  stage                     job_stage   not null default 'Bid',
  construction_company      text        not null default '',
  location                  text        not null default '',
  bid_size                  numeric(12,2) not null default 0,
  estimated_total_cost      numeric(12,2) not null default 0,
  margin_percent            numeric(6,2)  not null default 0,
  actual_cost               numeric(12,2) not null default 0,
  estimated_weeks           int           not null default 0,
  start_date                date,
  end_date                  date,
  completed_at              date,
  archived_at               date,         -- null = not archived; only Bid-stage jobs are archived
  archive_reason            text,         -- required when archived_at is set
  archive_label             text check (archive_label in ('trash')),  -- null = real lost bid
  notes                     text          not null default '',
  google_calendar_event_id  text,         -- TODO[google-calendar]
  created_by                uuid          references auth.users(id) on delete set null,  -- audit trail
  created_at                timestamptz   not null default now()
);

-- ── Job contacts ─────────────────────────────────────────────────────────────
create table public.job_contacts (
  id       uuid primary key default gen_random_uuid(),
  job_id   uuid not null references public.jobs(id) on delete cascade,
  position int  not null,   -- preserves insertion order
  name     text, role    text, phone   text,
  email    text, company text, address text, notes text
);

-- ── Materials ────────────────────────────────────────────────────────────────
create table public.job_materials (
  id           uuid            primary key default gen_random_uuid(),
  job_id       uuid            not null references public.jobs(id) on delete cascade,
  name         text            not null,
  quantity     numeric(12,2)   not null default 1,
  unit_cost    numeric(12,2)   not null default 0,
  status       material_status not null default 'Needed',
  ordered_at   date,
  delivered_at date
);

-- ── Labor lines ──────────────────────────────────────────────────────────────
create table public.job_labor_lines (
  id               uuid      primary key default gen_random_uuid(),
  job_id           uuid      not null references public.jobs(id) on delete cascade,
  worker_id        uuid      not null references public.workers(id) on delete restrict,
  pay_rate         numeric(10,2) not null,  -- snapshotted at assignment; not joined from workers
  pay_type         pay_type  not null default 'hourly',
  estimated_hours  numeric(10,2) not null default 0,  -- units: hours OR days, per pay_type
  actual_hours     numeric(10,2) not null default 0,
  unique (job_id, worker_id)
);

-- ── Files ────────────────────────────────────────────────────────────────────
-- Currently the app stores PDFs as base64 data URLs in memory. When Supabase
-- Storage is wired, the upload action should:
--   1. Upload the bytes to bucket "job-files" at path `{job_id}/{id}-{filename}`.
--   2. Store the storage_path here (NOT the raw base64).
--   3. Generate signed URLs at read time via createSignedUrl().
-- The client-facing JobFile.url field will become a signed URL instead of base64.
create table public.job_files (
  id           uuid        primary key default gen_random_uuid(),
  job_id       uuid        not null references public.jobs(id) on delete cascade,
  name         text        not null,
  storage_path text        not null,  -- e.g. "j-abc123/floor-plan.pdf"
  uploaded_at  timestamptz not null default now()
);

-- ── Notifications ────────────────────────────────────────────────────────────
create table public.notifications (
  id         uuid    primary key default gen_random_uuid(),
  job_id     uuid    references public.jobs(id) on delete cascade,
  message    text    not null,
  type       text    not null check (type in ('info', 'success', 'warning')),
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Row Level Security ───────────────────────────────────────────────────────
-- Shared-data model: any authenticated user can read and write all rows.
-- There is no per-user isolation — all team members see the same jobs, workers,
-- and notifications. Default-deny is still active; without the policies below,
-- no rows would be visible even to authenticated users.
alter table public.workers          enable row level security;
alter table public.jobs             enable row level security;
alter table public.job_contacts     enable row level security;
alter table public.job_materials    enable row level security;
alter table public.job_labor_lines  enable row level security;
alter table public.job_files        enable row level security;
alter table public.notifications    enable row level security;

-- Top-level tables: any authenticated user gets full CRUD.
create policy workers_team on public.workers
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy jobs_team on public.jobs
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Child tables: same — any authenticated user can read/write rows for any job.
create policy contacts_team on public.job_contacts
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy materials_team on public.job_materials
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy labor_team on public.job_labor_lines
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy files_team on public.job_files
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy notifications_team on public.notifications
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ── Storage bucket ───────────────────────────────────────────────────────────
-- TODO[supabase-storage]: create private bucket "job-files".
-- Bucket policy: allow read/write only for paths starting with a job_id
-- owned by the current user. Storage is private — never expose public URLs.
```

### Glossary for this section

- **uuid** — universally unique identifier, like `"550e8400-e29b-41d4-a716-446655440000"`. Postgres can generate them; we use them as primary keys.
- **`auth.users`** — a built-in table that Supabase Auth manages. Every signed-up user has a row.
- **enum** — a custom type with a fixed set of allowed values. Postgres validates them at write time.
- **`on delete cascade`** — if the parent row is deleted, child rows go with it. Lets us delete a job and all its contacts in one shot.
- **`enable row level security`** — turns on RLS for the table. Without policies that grant access, *no rows are visible to anyone* — the default-deny stance is intentional.
- **`auth.uid()`** — Supabase's helper function that returns the current authenticated user's id from the request token.

### Commit

`chore: supabase migration sketch + storage bucket plan`

---

## 16. Phase 11 — testing strategy (cheap version)

### What we're doing

Set up just enough automated testing that the eventual Supabase swap is safe. We're not aiming for 100% coverage.

### Steps

1. **Install vitest:**

   ```bash
   npm install -D vitest
   ```

   `-D` records it under `"devDependencies"` — the production build doesn't need it.

2. **Add a test script to `package.json`:**

   ```json
   "scripts": {
     "test": "vitest"
   }
   ```

3. **Write a contract test that runs against any `JobRepo`.** Create `src/server/repos/__tests__/jobs.contract.ts`:

   ```ts
   import { describe, it, expect } from "vitest";
   import type { JobRepo } from "../types";

   /**
    * Generic contract test. Pass in any JobRepo implementation; this verifies
    * it satisfies the agreed-upon behavior.
    */
   export function jobRepoContract(name: string, getRepo: () => JobRepo) {
     describe(`JobRepo contract: ${name}`, () => {
       it("creates and gets back a job", async () => {
         const repo = getRepo();
         const created = await repo.create({
           name: "Test Job",
           type: "Commercial",
           stage: "Bid",
           constructionCompany: "Test Co",
           location: "Nowhere",
           bidSize: 1000,
           estimatedTotalCost: 800,
           marginPercent: 20,
           actualCost: 0,
           estimatedWeeks: 4,
           startDate: "",
           notes: "",
           contacts: [],
         });
         const fetched = await repo.get(created.id);
         expect(fetched?.name).toBe("Test Job");
       });

       it("returns null for missing ids", async () => {
         const repo = getRepo();
         expect(await repo.get("does-not-exist")).toBeNull();
       });

       // ... add the cases you care about: update, remove, setContacts, etc.
     });
   }
   ```

4. **Wire the memory implementation up to it:**

   ```ts
   // src/server/repos/__tests__/jobs.memory.test.ts
   import { jobRepoContract } from "./jobs.contract";
   import { memoryJobRepo } from "../jobs.memory";

   jobRepoContract("memory", () => memoryJobRepo);
   ```

5. **Run:**

   ```bash
   npm test
   ```

When Supabase comes online, you write a second harness that reuses the same contract:

```ts
// src/server/repos/__tests__/jobs.supabase.test.ts (later)
import { jobRepoContract } from "./jobs.contract";
import { supabaseJobRepo } from "../jobs.supabase";

jobRepoContract("supabase", () => supabaseJobRepo);
```

If both pass the same suite, the swap is safe.

### Commit

`chore: vitest + memory repo contract tests`


---

## 17. Switching to Supabase: the final checklist

> **Status (2026-05-07):** The five items marked 🔴 are hard blockers — the app will not work with `BACKEND=supabase` until all five are done. Everything else is polish or can be deferred post-launch.

### 🔴 Hard blockers

| # | File | What to do |
|---|------|------------|
| 1 | `src/server/repos/jobs.supabase.ts` | Replace all 10 `throw NOT_IMPLEMENTED` with real Supabase queries (see SQL schema in Phase 10 for column names) |
| 2 | `src/server/repos/workers.supabase.ts` | Same — 5 methods (list, get, create, update, archive/unarchive via `archived_at`) |
| 3 | `src/server/repos/notifications.supabase.ts` | Same — 3 methods |
| 4 | `src/server/auth.ts` | Swap stub `getSession()` for real `createServerClient(...).auth.getUser()`; redirect to `/login` from `requireSession()`. Pass `session.userId` as `created_by` in `repo.create()` calls for audit trail (nullable — won't reject rows if omitted). |

**Plus before any of the above will have data:**

| # | Action |
|---|--------|
| 5 | Create the Supabase project at supabase.com, copy URL + keys into `.env.local`, set `BACKEND=supabase` |
| 6 | Run `supabase db push` with the migration from Phase 10 |
| 7 | `npm install @supabase/ssr @supabase/supabase-js` |
| 8 | Build `/login` page (Supabase magic-link is ~30 lines); invite team members via Supabase Dashboard → Authentication → Users → "Invite user" |

### Recommended go-live order

1. Fill in `.env.local`, run the migration, install packages.
2. Wire auth (`src/server/auth.ts`) + build the login page. Verify `requireSession()` returns a real user. Invite the first team member via Supabase Dashboard → Auth → Users.
3. Implement `jobs.supabase.ts` — start with `list` + `get` + `create` + `update`. Run the contract test suite (`npm test`) after each method. Pass `session.userId` as `created_by` in `createJob`.
4. Implement `workers.supabase.ts` and `notifications.supabase.ts`.
5. Set `BACKEND=supabase`. Restart the dev server. Click through the full app.
6. Wire Supabase Storage for PDF files (see below) — independent of the CRUD swap.

### After launch — deferred items

| Marker | File | What to do |
|--------|------|------------|
| `TODO[supabase-storage]` | `src/server/storage.ts` | Upload PDF bytes to private bucket `"job-files"` at `{jobId}/{id}-{filename}`; store `storage_path` in `job_files` row; generate signed URLs at read time. Currently files are base64 data URLs — the `JobFile.url` field holds them. When Storage is wired, `url` becomes a signed URL instead. |
| `TODO[google-calendar]`  | `src/server/calendar.ts` | OAuth handshake + Calendar API call + persist `google_calendar_event_id` on the job |
| —                         | `src/app/reports/` | Year-range filter on the P&L view |
| —                         | `src/app/layout.tsx` | Notifications mark-read click handler |
| —                         | `src/server/actions/jobs.ts` (`markComplete`) | Call `createNotification()` when a job is completed |

### Column name mapping (TypeScript → SQL)

The Supabase repo must translate between camelCase TypeScript fields and snake_case Postgres columns. Key ones that are non-obvious:

| TypeScript | SQL column |
|------------|------------|
| `createdBy` | `created_by` |
| `payRate` | `pay_rate` |
| `payType` | `pay_type` |
| `estimatedHours` | `estimated_hours` |
| `actualHours` | `actual_hours` |
| `constructionCompany` | `construction_company` |
| `bidSize` | `bid_size` |
| `estimatedTotalCost` | `estimated_total_cost` |
| `marginPercent` | `margin_percent` |
| `actualCost` | `actual_cost` |
| `estimatedWeeks` | `estimated_weeks` |
| `startDate` | `start_date` |
| `endDate` | `end_date` |
| `completedAt` | `completed_at` |
| `archivedAt` | `archived_at` |
| `archiveReason` | `archive_reason` |
| `archiveLabel` | `archive_label` |
| `createdAt` | `created_at` |
| `googleCalendarEventId` | `google_calendar_event_id` |

---

## 18. Suggested commit sequence

Each step compiles and runs on its own — you can stop and ship after any of them.

1. `chore: add zod and env scaffold for backend work`
2. `feat(server): zod schemas for jobs/contacts/materials/labor`
3. `feat(server): repository interfaces`
4. `feat(server): in-memory repos for jobs, workers, notifications`
5. `feat(server): supabase repo stubs and driver switch`
6. `feat(server): server actions for jobs, workers, notifications + scaffolds`
7. `feat(server): auth shim with Supabase TODOs`
8. `feat(server): storage shim with Supabase TODOs`
9. `feat(server): calendar shim + googleCalendarEventId on Job`
10. `refactor(jobs/[id]): split into server page + JobDetailClient using server actions`
11. `refactor(jobs): split list page into server + client`
12. `refactor(home): split pipeline into server + client; wire createJob/accept/complete`
13. `refactor(workers): split + wire createWorker`
14. `refactor(reports): convert to server component`
15. `chore: supabase migration sketch + storage bucket plan`
16. `chore: vitest + memory repo contract tests`

---

## 19. Appendix A — npm and Node cheat sheet

If a command is unfamiliar, look here.

| Command                          | What it does                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| `node --version`                 | Print the installed Node.js version. The project expects Node 18+.                         |
| `npm --version`                  | Print the npm version (ships with Node).                                                   |
| `npm install`                    | Install every dependency listed in `package.json` into `node_modules/`.                    |
| `npm install some-package`       | Add a runtime dependency (records it under `"dependencies"` in `package.json`).            |
| `npm install -D some-package`    | Add a dev-only dependency (`"devDependencies"`).                                           |
| `npm uninstall some-package`     | Remove a dependency.                                                                       |
| `npm run dev`                    | Run the `dev` script from `package.json`. In this project, starts Next.js in dev mode.     |
| `npm run build`                  | Run the `build` script (production build).                                                 |
| `npm run lint`                   | Run ESLint over the project.                                                               |
| `npm test`                       | Run the `test` script (vitest, after Phase 11).                                            |
| `npx <tool>`                     | Run a tool installed in `node_modules/.bin` without typing the full path.                  |
| `npx tsc --noEmit`               | Type-check the project without emitting any JS. Clean output = clean types.                |

A few terms that come up often:

- **`process.env.NAME`** — read an environment variable. Server-side only unless prefixed `NEXT_PUBLIC_`.
- **`async function`** — a function that returns a Promise. You can `await` Promises inside it.
- **`await someFn()`** — pause until the Promise resolves; the value of the expression is what the Promise resolved to.
- **`try { ... } catch (err) { ... }`** — JavaScript's exception handling. Use this when calling server actions from the UI, since they can throw.

---

## 20. Appendix B — common errors and what they mean

A non-exhaustive map of "I tried something and got this" → "here's why."

### `Error: Can't find package 'zod'`

You imported zod but didn't install it. Run `npm install zod`.

### `Module not found: Can't resolve '@/server/auth'`

The file at `src/server/auth.ts` doesn't exist (or the path is wrong). Either create it with the stub from Phase 6, or fix the import. Remember `@/` means `src/`.

### `Error: Cannot use import outside a module` / `SyntaxError: Cannot use import statement`

Almost always means Node is trying to run the file directly without going through Next.js or TypeScript. You probably want `npm run dev`, not `node some-file.tsx`.

### `Type 'X' is not assignable to type 'Y'`

A TypeScript error. Read it carefully — usually it's pointing at the exact field that's wrong. If you've changed an interface, both implementations need to match the new shape.

### `Hydration failed because the server rendered HTML didn't match the client`

You used a value in a server component that's different on the server vs. the client (e.g. `Date.now()`, `Math.random()`, conditional based on `window`). Fix: either compute the value in `useEffect` (client-only), or pass a stable value down from the server.

### `Error: Unauthorized` thrown from a server action

Means `requireSession()` returned null. With the stub, this shouldn't happen. After Phase 6 + real auth, it means the user isn't signed in.

### `[supabase] X.Y not yet implemented`

You set `BACKEND=supabase` in `.env.local` but haven't filled in the Supabase repo method that was just called. Either flip `BACKEND` back to `memory` or implement the method.

### `Workspace still starting` (in this assistant's tooling)

Not an app error — you'll only see this in the agent's bash sandbox. Wait a few seconds and retry.

---

## Closing notes

Two takeaways worth holding on to:

1. **The repository pattern is the single most valuable abstraction in this plan.** Every other phase exists to support it. Once it's in place, swapping backends, mocking for tests, and reasoning about data flow all become small problems.
2. **You don't have to do all eleven phases before connecting Supabase.** A reasonable stop point is the end of Phase 9. At that point the app is fully working through server actions, just backed by memory. Phases 10 and 11 are nice-to-haves you could push past the Supabase swap if you'd rather get to "real" data first.

Good luck. The order is correct; the steps are mechanical; the tools tell you when you're wrong.
