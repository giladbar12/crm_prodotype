/**
 * Module-level singleton holding the in-memory tables that back the
 * `*.memory.ts` repositories.
 *
 * In production (compiled, never reloading) you'd just declare these arrays
 * once and be done. In Next.js dev mode, modules get re-evaluated on every
 * file save (Hot Module Reload) — which would otherwise wipe the data every
 * time you hit Cmd+S. Stashing the store on `globalThis` keeps it alive
 * across module reloads, so the dev experience matches what Supabase will
 * eventually feel like (your edits persist while the dev server runs).
 *
 * The data still resets on a full process restart (`npm run dev` again or
 * a server crash). That's intentional — this is a memory-only driver.
 *
 * Important: nothing else in the app should import this file directly. The
 * repos are the only thing that touches the singleton; the rest of the
 * codebase talks to the repos through their interfaces.
 */
import {
  initialJobs,
  initialWorkers,
  initialNotifications,
} from "@/data/store";
import type { Job, Worker, Notification } from "@/data/store";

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
