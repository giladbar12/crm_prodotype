/**
 * Supabase implementation of WorkerRepo — STUB.
 * See jobs.supabase.ts for the design rationale.
 */
import type { WorkerRepo } from "./types";
import { NOT_IMPLEMENTED } from "./_supabase-stub";

export const supabaseWorkerRepo: WorkerRepo = {
  async list() {
    // TODO[supabase]:
    //   const { data, error } = await supabase.from("workers")
    //     .select("*").order("created_at", { ascending: true });
    throw NOT_IMPLEMENTED("workers.list");
  },

  async get(id) {
    // TODO[supabase]:
    //   const { data } = await supabase.from("workers").select("*").eq("id", id).maybeSingle();
    void id;
    throw NOT_IMPLEMENTED("workers.get");
  },

  async create(input) {
    // TODO[supabase]:
    //   const { data, error } = await supabase.from("workers")
    //     .insert({ ...input, owner_id: session.userId })
    //     .select().single();
    void input;
    throw NOT_IMPLEMENTED("workers.create");
  },

  async update(id, patch) {
    // TODO[supabase]:
    //   await supabase.from("workers").update(patch).eq("id", id);
    void id; void patch;
    throw NOT_IMPLEMENTED("workers.update");
  },

  async archive(id) {
    // TODO[supabase]:
    //   await supabase.from("workers")
    //     .update({ archived_at: new Date().toISOString() })
    //     .eq("id", id);
    //   .single();
    void id;
    throw NOT_IMPLEMENTED("workers.archive");
  },

  async unarchive(id) {
    // TODO[supabase]:
    //   await supabase.from("workers")
    //     .update({ archived_at: null })
    //     .eq("id", id)
    //     .single();
    void id;
    throw NOT_IMPLEMENTED("workers.unarchive");
  },

};
