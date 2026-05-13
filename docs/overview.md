# Luxebuild CRM — Overview

## What It Is

Luxebuild CRM is an internal tool for a construction business to manage the full lifecycle of jobs — from initial bid through active work to completion. It tracks jobs, crew assignments, materials, contacts, and documents in one place.

## Who Uses It

A small internal team (authenticated users only). There is no per-user data isolation — all authenticated users share the same data. Access is all-or-nothing: sign in or see nothing.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 6 |
| Styling | Tailwind CSS 4 |
| Charts | Recharts |
| Validation | Zod 4 |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth (email + password) |
| File Storage | Supabase Storage |
| Backend switch | `BACKEND` env var (`memory` \| `supabase`) |

## Core Entities

- **Job** — the central record. Has a type (Commercial / Insurance / Residential), a stage (Bid → Active → Completed), and embeds contacts, materials, labor lines, and files.
- **Worker** — a crew member with a pay rate. Soft-deletable (archived, not removed) to preserve pay history.
- **LaborLine** — links a worker to a job with a snapshotted pay rate and hour counts. The snapshot ensures a pay rate change on a worker doesn't retroactively alter completed job costs.
- **Notification** — system-generated alerts (e.g. material overdue, job completed) tied to a job.

## Page Structure

| Route | Purpose |
|---|---|
| `/` | Home dashboard — active jobs pipeline + KPI cards |
| `/jobs` | All-jobs table with filters by stage/type |
| `/jobs/[id]` | Job detail — tabbed sections for basics, financials, contacts, materials, crew, files |
| `/workers` | Worker roster + per-worker stats |
| `/reports` | Profit & loss summary for completed jobs |
| `/login` | Email/password sign-in |
