/**
 * Supabase implementation of NotificationRepo — STUB.
 * See jobs.supabase.ts for the design rationale.
 */
import type { NotificationRepo } from "./types";
import { NOT_IMPLEMENTED } from "./_supabase-stub";

export const supabaseNotificationRepo: NotificationRepo = {
  async list() {
    // TODO[supabase]:
    //   const { data } = await supabase.from("notifications")
    //     .select("*").order("created_at", { ascending: false });
    throw NOT_IMPLEMENTED("notifications.list");
  },

  async markRead(id) {
    // TODO[supabase]:
    //   const { data } = await supabase.from("notifications")
    //     .update({ read: true }).eq("id", id).select().single();
    void id;
    throw NOT_IMPLEMENTED("notifications.markRead");
  },

  async create(input) {
    // TODO[supabase]:
    //   const { data } = await supabase.from("notifications")
    //     .insert({ ...input, owner_id: session.userId, read: false })
    //     .select().single();
    void input;
    throw NOT_IMPLEMENTED("notifications.create");
  },
};
