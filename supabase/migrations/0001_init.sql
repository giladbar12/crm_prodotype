-- Initial schema for the CRM. Apply via the Supabase SQL Editor or `supabase db push`.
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
  pay_rate    numeric(10,2) not null,
  pay_type    pay_type    not null default 'hourly',
  archived_at timestamptz,
  created_by  uuid        references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ── Jobs ────────────────────────────────────────────────────────────────────
create table public.jobs (
  id                        uuid          primary key default gen_random_uuid(),
  name                      text          not null,
  type                      job_type      not null,
  stage                     job_stage     not null default 'Bid',
  construction_company      text          not null default '',
  location                  text          not null default '',
  bid_size                  numeric(12,2) not null default 0,
  estimated_total_cost      numeric(12,2) not null default 0,
  margin_percent            numeric(6,2)  not null default 0,
  actual_cost               numeric(12,2) not null default 0,
  estimated_weeks           int           not null default 0,
  start_date                date,
  end_date                  date,
  completed_at              date,
  archived_at               date,
  archive_reason            text,
  archive_label             text check (archive_label in ('trash')),
  notes                     text          not null default '',
  google_calendar_event_id  text,
  created_by                uuid          references auth.users(id) on delete set null,
  created_at                timestamptz   not null default now()
);

-- ── Job contacts ─────────────────────────────────────────────────────────────
create table public.job_contacts (
  id       uuid primary key default gen_random_uuid(),
  job_id   uuid not null references public.jobs(id) on delete cascade,
  position int  not null,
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
  pay_rate         numeric(10,2) not null,
  pay_type         pay_type  not null default 'hourly',
  estimated_hours  numeric(10,2) not null default 0,
  actual_hours     numeric(10,2) not null default 0,
  unique (job_id, worker_id)
);

-- ── Files ────────────────────────────────────────────────────────────────────
create table public.job_files (
  id           uuid        primary key default gen_random_uuid(),
  job_id       uuid        not null references public.jobs(id) on delete cascade,
  name         text        not null,
  storage_path text,
  uploaded_at  timestamptz not null default now()
);

-- ── Notifications ────────────────────────────────────────────────────────────
create table public.notifications (
  id         uuid    primary key default gen_random_uuid(),
  job_id     uuid    not null references public.jobs(id) on delete cascade,
  message    text    not null,
  type       text    not null check (type in ('info', 'success', 'warning')),
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Row Level Security ───────────────────────────────────────────────────────
alter table public.workers          enable row level security;
alter table public.jobs             enable row level security;
alter table public.job_contacts     enable row level security;
alter table public.job_materials    enable row level security;
alter table public.job_labor_lines  enable row level security;
alter table public.job_files        enable row level security;
alter table public.notifications    enable row level security;

create policy workers_team on public.workers
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy jobs_team on public.jobs
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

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
