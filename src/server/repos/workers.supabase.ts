import type { Worker } from "@/data/store";
import type { WorkerRepo } from "./types";
import { createServiceClient } from "@/server/supabase";

const supabase = createServiceClient();

const today = (): string => new Date().toISOString().split("T")[0];

function rowToWorker(row: Record<string, unknown>): Worker {
  return {
    id:         row.id as string,
    name:       row.name as string,
    payRate:    Number(row.pay_rate),
    payType:    (row.pay_type as Worker["payType"]) ?? "hourly",
    archivedAt: (row.archived_at as string) ?? undefined,
  };
}

export const supabaseWorkerRepo: WorkerRepo = {
  async list() {
    const { data, error } = await supabase
      .from("workers")
      .select("*")
      .order("name");
    if (error) throw error;
    return (data ?? []).map((r) => rowToWorker(r as Record<string, unknown>));
  },

  async get(id) {
    const { data, error } = await supabase
      .from("workers")
      .select("*")
      .eq("id", id)
      .single();
    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return rowToWorker(data as Record<string, unknown>);
  },

  async create(input) {
    const { data, error } = await supabase
      .from("workers")
      .insert({
        name:     input.name,
        pay_rate: input.payRate,
        pay_type: input.payType ?? "hourly",
      })
      .select()
      .single();
    if (error) throw error;
    return rowToWorker(data as Record<string, unknown>);
  },

  async update(id, patch) {
    const sql: Record<string, unknown> = {};
    if (patch.name       !== undefined) sql.name       = patch.name;
    if (patch.payRate    !== undefined) sql.pay_rate   = patch.payRate;
    if (patch.payType    !== undefined) sql.pay_type   = patch.payType;
    if (patch.archivedAt !== undefined) sql.archived_at = patch.archivedAt ?? null;

    const { data, error } = await supabase
      .from("workers")
      .update(sql)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return rowToWorker(data as Record<string, unknown>);
  },

  async archive(id) {
    return this.update(id, { archivedAt: today() });
  },

  async unarchive(id) {
    const { data, error } = await supabase
      .from("workers")
      .update({ archived_at: null })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return rowToWorker(data as Record<string, unknown>);
  },
};
