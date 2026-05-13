import type { Notification } from "@/data/store";
import type { NotificationRepo } from "./types";
import { createServiceClient } from "@/server/supabase";

const supabase = createServiceClient();

function rowToNotification(row: Record<string, unknown>): Notification {
  return {
    id:        row.id as string,
    jobId:     row.job_id as string,
    message:   row.message as string,
    type:      row.type as Notification["type"],
    read:      row.read as boolean,
    createdAt: row.created_at as string,
  };
}

export const supabaseNotificationRepo: NotificationRepo = {
  async list() {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => rowToNotification(r as Record<string, unknown>));
  },

  async markRead(id) {
    const { data, error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return rowToNotification(data as Record<string, unknown>);
  },

  async create(input) {
    const { data, error } = await supabase
      .from("notifications")
      .insert({
        job_id:  input.jobId,
        message: input.message,
        type:    input.type,
      })
      .select()
      .single();
    if (error) throw error;
    return rowToNotification(data as Record<string, unknown>);
  },
};
