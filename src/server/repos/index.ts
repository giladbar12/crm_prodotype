/**
 * Repository driver switch.
 *
 * The rest of the server imports from THIS file:
 *
 *   import { jobs, workers, notifications } from "@/server/repos";
 *
 * It picks one implementation per repo based on the BACKEND env var:
 *
 *   BACKEND=memory    (or unset) → in-memory repos backed by memory-store.ts
 *   BACKEND=supabase             → supabase repos (currently stubs)
 *
 * Defaulting to "memory" when the variable is missing keeps local development
 * boring: clone the repo, `npm install`, `npm run dev`, everything works
 * without external dependencies.
 *
 * The variable is read at module import time (when the server starts),
 * so flipping it requires a server restart to take effect.
 */
import { memoryJobRepo }            from "./jobs.memory";
import { memoryWorkerRepo }         from "./workers.memory";
import { memoryNotificationRepo }   from "./notifications.memory";
import { supabaseJobRepo }          from "./jobs.supabase";
import { supabaseWorkerRepo }       from "./workers.supabase";
import { supabaseNotificationRepo } from "./notifications.supabase";
import type { JobRepo, WorkerRepo, NotificationRepo } from "./types";

type BackendName = "memory" | "supabase";

/** Resolve the active backend, defaulting to memory. */
function resolveBackend(): BackendName {
  const raw = (process.env.BACKEND ?? "memory").trim().toLowerCase();
  if (raw === "supabase") return "supabase";
  // Anything else (including "memory", "", undefined, typos) → memory.
  // We log when it's something unexpected so misconfiguration surfaces early.
  if (raw !== "memory" && raw !== "") {
    // eslint-disable-next-line no-console
    console.warn(
      `[repos] Unrecognized BACKEND="${raw}", falling back to memory. ` +
        `Valid values: "memory", "supabase".`,
    );
  }
  return "memory";
}

const backend: BackendName = resolveBackend();
const useSupabase = backend === "supabase";

/* ── Public exports ───────────────────────────────────────────────────────
 * Typed as their interface — call sites never see whether they're holding
 * a memory or supabase implementation.
 * ───────────────────────────────────────────────────────────────────────── */
export const jobs: JobRepo                   = useSupabase ? supabaseJobRepo          : memoryJobRepo;
export const workers: WorkerRepo             = useSupabase ? supabaseWorkerRepo       : memoryWorkerRepo;
export const notifications: NotificationRepo = useSupabase ? supabaseNotificationRepo : memoryNotificationRepo;

/** Surfaces the active backend for diagnostics / logging. */
export const activeBackend: BackendName = backend;
