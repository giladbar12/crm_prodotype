"use server";

import { revalidatePath } from "next/cache";
import { notifications as notifRepo } from "@/server/repos";
import { requireSession } from "@/server/auth";

export async function listNotifications() {
  await requireSession();
  return notifRepo.list();
}

export async function markNotificationRead(id: string) {
  await requireSession();
  const updated = await notifRepo.markRead(id);
  revalidatePath("/");
  return updated;
}
