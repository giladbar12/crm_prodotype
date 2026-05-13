# Database

## Overview

PostgreSQL hosted on Supabase. The schema is defined in `supabase/migrations/0001_init.sql`.

## Enums

```sql
job_type        = 'Commercial' | 'Insurance' | 'Residential'
job_stage       = 'Bid' | 'Active' | 'Completed'
material_status = 'Needed' | 'Ordered' | 'Delivered'
pay_type        = 'hourly' | 'daily'
```

## Tables

### `workers`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | DB-generated |
| `name` | text NOT NULL | |
| `pay_rate` | numeric(10,2) NOT NULL | Reference rate — not used in cost calcs directly; snapshotted onto labor lines |
| `pay_type` | pay_type NOT NULL | Default `hourly` |
| `archived_at` | timestamptz | Null = active. Set to soft-delete a worker |
| `created_by` | uuid → auth.users | Nullable; set null on user deletion |
| `created_at` | timestamptz NOT NULL | Default `now()` |

### `jobs`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | DB-generated |
| `name` | text NOT NULL | |
| `type` | job_type NOT NULL | |
| `stage` | job_stage NOT NULL | Default `Bid` |
| `construction_company` | text | |
| `location` | text | |
| `bid_size` | numeric(12,2) | Revenue — what the customer pays |
| `estimated_total_cost` | numeric(12,2) | Internal cost projection |
| `margin_percent` | numeric(6,2) | Manually entered by the user |
| `actual_cost` | numeric(12,2) | Running actual spend |
| `estimated_weeks` | int | |
| `start_date` | date | Set when bid is accepted |
| `end_date` | date | Optional projected end |
| `completed_at` | date | Set by `markComplete` action |
| `archived_at` | date | Set by `archiveJob` action (Bid stage only) |
| `archive_reason` | text | Required note when archiving |
| `archive_label` | text | Constrained to `'trash'` or NULL |
| `notes` | text | |
| `google_calendar_event_id` | text | Reserved for future Calendar integration |
| `created_by` | uuid → auth.users | |
| `created_at` | timestamptz | |

### `job_contacts`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `job_id` | uuid → jobs | CASCADE delete |
| `position` | int | Display order index |
| `name`, `role`, `phone`, `email`, `company`, `address`, `notes` | text | All nullable |

The entire contact list is replaced atomically on each save (delete-then-insert). `position` preserves the user-defined ordering.

### `job_materials`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | DB-generated — **never pass a client-side ID** |
| `job_id` | uuid → jobs | CASCADE delete |
| `name` | text NOT NULL | |
| `quantity` | numeric(12,2) | Default 1 |
| `unit_cost` | numeric(12,2) | Default 0 |
| `status` | material_status | Default `Needed` |
| `ordered_at` | date | |
| `delivered_at` | date | |

Replaced atomically on each save. DB-generated UUIDs are returned after the round-trip `get()` that follows every `setMaterials` call.

### `job_labor_lines`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `job_id` | uuid → jobs | CASCADE delete |
| `worker_id` | uuid → workers | RESTRICT delete (can't delete a worker with active labor lines) |
| `pay_rate` | numeric(10,2) | Snapshotted at assignment — editable per job |
| `pay_type` | pay_type | Snapshotted at assignment |
| `estimated_hours` | numeric(10,2) | Hours or days depending on pay_type |
| `actual_hours` | numeric(10,2) | Logged hours/days |

Unique constraint on `(job_id, worker_id)` — one line per worker per job. Replaced atomically on each save.

### `job_files`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `job_id` | uuid → jobs | CASCADE delete |
| `name` | text NOT NULL | Original filename |
| `storage_path` | text | Nullable. Supabase Storage path: `{jobId}/{uuid}-{filename}` |
| `uploaded_at` | timestamptz | |

`storage_path` is nullable to allow the memory backend's base64 files (which have no storage path) to share the same type. See [file-uploads.md](./file-uploads.md).

### `notifications`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `job_id` | uuid → jobs NOT NULL | CASCADE delete |
| `message` | text NOT NULL | |
| `type` | text | Constrained to `info`, `success`, `warning` |
| `read` | boolean NOT NULL | Default false |
| `created_at` | timestamptz | |

## Row Level Security

RLS is enabled on all tables. The policy is a shared-team model — any authenticated user can read and write all rows:

```sql
-- example; all 7 tables have the equivalent policy
create policy jobs_team on public.jobs
  for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
```

Server-side code uses the **service role key**, which bypasses RLS entirely. The RLS policies exist as a safety net if the anon key is ever used accidentally on a data endpoint.

## Running the Migration

1. Open the Supabase project → SQL Editor
2. Paste the full contents of `supabase/migrations/0001_init.sql` and run
3. Because "Automatically expose new tables" is OFF (the project default), you must also run:

```sql
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role, authenticated, anon;
```

Without step 3, all repo calls will fail with `permission denied for table <name>` (Postgres error `42501`), even with the service role key, because `GRANT` and RLS are separate enforcement layers.

## Relationships Diagram

```
auth.users
  └─ workers (created_by)
  └─ jobs    (created_by)

jobs
  ├─ job_contacts     (CASCADE)
  ├─ job_materials    (CASCADE)
  ├─ job_labor_lines  (CASCADE)  ←── workers (RESTRICT)
  ├─ job_files        (CASCADE)
  └─ notifications    (CASCADE)
```
