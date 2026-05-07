/**
 * Supabase implementation of JobRepo — STUB.
 *
 * Every method throws `NOT_IMPLEMENTED` with a TODO[supabase] hint pointing
 * at the SQL / Supabase JS call that should land here.
 *
 * Why we create this file before any of it works:
 *   - TypeScript guarantees this object satisfies JobRepo, the same contract
 *     memoryJobRepo satisfies. If a method is added to JobRepo later, this
 *     file fails to compile until you add the new method (with a TODO).
 *   - The driver switch in index.ts can pick this implementation with a
 *     single env var flip — no other file in the codebase changes.
 *   - The eventual "wire Supabase" task becomes a checklist: grep for
 *     TODO[supabase], replace the throw with the real query, run the
 *     contract tests.
 */
import type { JobRepo } from "./types";
import { NOT_IMPLEMENTED } from "./_supabase-stub";

export const supabaseJobRepo: JobRepo = {
  async list() {
    // TODO[supabase]:
    //   const { data, error } = await supabase
    //     .from("jobs")
    //     .select("*, contacts:job_contacts(*), materials:job_materials(*), labor:job_labor_lines(*), files:job_files(*)")
    //     .order("created_at", { ascending: false });
    //   if (error) throw error;
    //   return data.map(rowToJob);
    throw NOT_IMPLEMENTED("jobs.list");
  },

  async get(id) {
    // TODO[supabase]:
    //   const { data, error } = await supabase
    //     .from("jobs")
    //     .select("*, contacts:job_contacts(*), materials:job_materials(*), labor:job_labor_lines(*), files:job_files(*)")
    //     .eq("id", id)
    //     .maybeSingle();
    //   if (error) throw error;
    //   return data ? rowToJob(data) : null;
    void id;
    throw NOT_IMPLEMENTED("jobs.get");
  },

  async create(input) {
    // TODO[supabase]: insert into jobs in a tx, then bulk-insert contacts.
    //   The schema in supabase/migrations/0001_init.sql has owner_id NOT NULL —
    //   pull the user id from `requireSession()` in the calling action and
    //   pass it through here.
    void input;
    throw NOT_IMPLEMENTED("jobs.create");
  },

  async update(id, patch) {
    // TODO[supabase]:
    //   const { data, error } = await supabase
    //     .from("jobs")
    //     .update(jobToRow(patch))
    //     .eq("id", id)
    //     .select()
    //     .single();
    //   if (error) throw error;
    //   return rowToJob(data);
    void id; void patch;
    throw NOT_IMPLEMENTED("jobs.update");
  },

  async archive(id) {
    // TODO[supabase]:
    //   await supabase.from("jobs")
    //     .update({ archived_at: new Date().toISOString().split("T")[0] })
    //     .eq("id", id).single();
    void id;
    throw NOT_IMPLEMENTED("jobs.archive");
  },

  async unarchive(id) {
    // TODO[supabase]:
    //   await supabase.from("jobs")
    //     .update({ archived_at: null })
    //     .eq("id", id).single();
    void id;
    throw NOT_IMPLEMENTED("jobs.unarchive");
  },

  async setContacts(id, contacts) {
    // TODO[supabase]: easiest correct approach is delete-all-then-insert in a
    // transaction (avoids diffing against the existing rows by id). Use the
    // RPC pattern or wrap in supabase.rpc("set_job_contacts", { job_id, rows }).
    void id; void contacts;
    throw NOT_IMPLEMENTED("jobs.setContacts");
  },

  async setMaterials(id, materials) {
    // TODO[supabase]: same diff-or-replace pattern as setContacts.
    void id; void materials;
    throw NOT_IMPLEMENTED("jobs.setMaterials");
  },

  async setLaborLines(id, lines) {
    // TODO[supabase]: same diff-or-replace pattern as setContacts.
    void id; void lines;
    throw NOT_IMPLEMENTED("jobs.setLaborLines");
  },

  async addFile(id, file) {
    // TODO[supabase]: insert into job_files. The row carries `storage_path`
    // (returned from the storage helper), not the bytes themselves.
    void id; void file;
    throw NOT_IMPLEMENTED("jobs.addFile");
  },

  async removeFile(id, fileId) {
    // TODO[supabase]: delete from job_files + remove the storage object.
    //   await supabase.from("job_files").delete().eq("id", fileId);
    //   await supabase.storage.from("blueprints").remove([storagePath]);
    void id; void fileId;
    throw NOT_IMPLEMENTED("jobs.removeFile");
  },
};
