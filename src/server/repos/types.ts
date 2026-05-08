/**
 * Repository contracts — the only place the rest of the server is allowed
 * to depend on for data access. Both the in-memory implementation
 * (Phase 3) and the Supabase implementation (Phase 4) must satisfy these
 * interfaces verbatim, which makes the eventual swap a single import line
 * in `index.ts`.
 *
 * Every method returns a Promise so callers can `await` regardless of which
 * driver is active. The in-memory driver returns resolved Promises immediately;
 * the Supabase driver will await network round trips.
 */
import type {
  Job,
  Worker,
  Contact,
  Material,
  LaborLine,
  JobFile,
  Notification,
} from "@/data/store";
import type { NewJobInput } from "@/server/schemas/job";

export interface JobRepo {
  /** All jobs, newest-first by creation date. */
  list(): Promise<Job[]>;
  /** A single job with all child rows (contacts, materials, labor, files). */
  get(id: string): Promise<Job | null>;
  /** Create a new job from validated input. Generates id + createdAt. */
  create(input: NewJobInput): Promise<Job>;
  /** Patch any subset of job fields. Returns the updated record. */
  update(id: string, patch: Partial<Job>): Promise<Job>;
  /** Soft delete a bid: sets archivedAt + reason + optional trash label. Only valid for Bid-stage jobs. */
  archive(id: string, reason: string, label?: "trash"): Promise<Job>;
  /** Reverse archive: clears archivedAt, archiveReason, archiveLabel. */
  unarchive(id: string): Promise<Job>;

  /* ── Section-level mutations ────────────────────────────────────────────
   * These mirror the per-section editing UI in JobDetailClient. Each one
   * replaces the whole list for the corresponding section in a single tx.
   * ────────────────────────────────────────────────────────────────────── */
  setContacts(id: string, contacts: Contact[]): Promise<Job>;
  setMaterials(id: string, materials: Material[]): Promise<Job>;
  setLaborLines(id: string, lines: LaborLine[]): Promise<Job>;
  addFile(id: string, file: JobFile): Promise<Job>;
  removeFile(id: string, fileId: string): Promise<Job>;
}

export interface WorkerRepo {
  /** All workers — both active and archived. Filter by archivedAt at the call site. */
  list(): Promise<Worker[]>;
  get(id: string): Promise<Worker | null>;
  create(input: { name: string; payRate: number; payType?: "hourly" | "daily" }): Promise<Worker>;
  update(id: string, patch: Partial<Worker>): Promise<Worker>;
  /** Soft delete: sets archivedAt. The worker keeps appearing on past labor lines. */
  archive(id: string): Promise<Worker>;
  /** Reverse archive: clears archivedAt so the worker is assignable again. */
  unarchive(id: string): Promise<Worker>;
}

export interface NotificationRepo {
  list(): Promise<Notification[]>;
  markRead(id: string): Promise<Notification>;
  /** Generates id, createdAt, and read=false; caller supplies the rest. */
  create(input: Omit<Notification, "id" | "createdAt" | "read">): Promise<Notification>;
}
