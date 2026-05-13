# Architecture

## Request Flow

```
Browser
  └─ Next.js App Router (RSC)
       ├─ Server Components  →  read data directly via repo
       └─ Client Components  →  call Server Actions
                                    └─ requireSession()
                                    └─ Zod.parse(input)
                                    └─ repo method (jobs / workers / notifications)
                                    └─ revalidatePath(...)
                                    └─ return updated record
```

Server Components fetch and render data. Client Components (`"use client"` / `*Client.tsx`) handle interactivity and call Server Actions for writes. There is no REST API layer — mutations go through Server Actions only.

## Backend Switch

`src/server/repos/index.ts` reads `process.env.BACKEND` at module load time (i.e., at server startup) and exports one repo implementation per entity:

```
BACKEND=memory    →  in-memory implementations (default)
BACKEND=supabase  →  Supabase PostgreSQL implementations
```

All call sites import `{ jobs, workers, notifications }` from `@/server/repos`. They never know which driver is active. Changing `BACKEND` requires a server restart.

This allows fully offline development (`BACKEND=memory`) with zero external dependencies, and a clean swap to production Supabase by changing one env var.

## Repository Layer (`src/server/repos/`)

### Interfaces (`types.ts`)

Three interfaces define the complete contract:

- `JobRepo` — 11 methods: `list`, `get`, `create`, `update`, `archive`, `unarchive`, `setContacts`, `setMaterials`, `setLaborLines`, `addFile`, `removeFile`
- `WorkerRepo` — 6 methods: `list`, `get`, `create`, `update`, `archive`, `unarchive`
- `NotificationRepo` — 3 methods: `list`, `markRead`, `create`

### Memory implementations (`*.memory.ts`)

- Backed by `src/data/memory-store.ts` — a module-level array initialized from seed data in `src/data/store.ts`
- State survives hot-reloads within a dev session but resets on a cold restart
- Returns resolved Promises immediately (no I/O)

### Supabase implementations (`*.supabase.ts`)

Each file holds a `createServiceClient()` instance at module scope (one per server process) and a `rowTo*()` function that maps snake_case DB columns to camelCase TypeScript types.

**Jobs repo specifics:**
- Uses `FULL_SELECT = "*, job_contacts(*), job_materials(*), job_labor_lines(*), job_files(*)"` so every `get()` / `list()` call returns the full denormalized record in a single query.
- Section-level mutations (`setContacts`, `setMaterials`, `setLaborLines`) do a full `DELETE` then `INSERT` for simplicity. No partial update diffing.
- `job_materials.id` is a DB-generated UUID. The TypeScript `Material.id` is populated after the round-trip `get()` that follows every mutation — never passed in by the caller.

## Server Actions (`src/server/actions/`)

Pattern enforced in every action:

```ts
export async function someAction(id: string, input: unknown) {
  await requireSession();              // auth gate — redirects to /login if not signed in
  const data = SomeSchema.parse(input); // Zod validation
  const result = await repo.method(id, data); // repo call
  revalidatePath("/affected-page");    // invalidate Next.js page cache
  return result;
}
```

`revalidatePath` is called for every page that renders data from the mutated entity. Comments in each action explain which pages depend on which fields.

## Data Types (`src/data/store.ts`)

`Job` is the root type. It fully embeds its child entities as arrays:

```
Job
 ├─ contacts: Contact[]
 ├─ materials: Material[]
 ├─ laborLines: LaborLine[]   ← pay rate snapshotted at assignment time
 └─ files: JobFile[]          ← storagePath (Supabase) or url (memory)
```

Helper functions in `store.ts` handle cost derivations: `calcLaborCost`, `calcMaterialsCost`, `calcProfit`, `calcMargin`. These are pure functions — no side effects — and are used in both Server Components and Client Components.

## Zod Schemas (`src/server/schemas/`)

Every write operation is validated at the server action boundary. Schemas live in `src/server/schemas/` and are imported only by server actions — never by client code.

## Cache Invalidation

Next.js caches rendered Server Component pages. After any mutation, the action calls `revalidatePath` for every route that displays the changed data. Without this, edits on `/jobs/[id]` would not appear on `/` or `/workers` until a hard reload. The set of paths per action is documented in comments inside `src/server/actions/jobs.ts`.
