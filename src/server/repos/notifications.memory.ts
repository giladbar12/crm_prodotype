/**
 * In-memory implementation of NotificationRepo. Backed by @/server/memory-store.
 *
 * `create` puts new notifications at the front of the list (newest-first).
 * `list` returns them in insertion order — callers that want a specific
 * sort can do it themselves.
 */
import { db } from "@/server/memory-store";
import { generateId } from "@/data/store";
import type { Notification } from "@/data/store";
import type { NotificationRepo } from "./types";

const today = (): string => new Date().toISOString().split("T")[0];

export const memoryNotificationRepo: NotificationRepo = {
  async list() {
    return db.notifications.slice();
  },

  async markRead(id) {
    const idx = db.notifications.findIndex((n) => n.id === id);
    if (idx < 0) throw new Error(`Notification ${id} not found`);
    db.notifications[idx] = { ...db.notifications[idx], read: true };
    return db.notifications[idx];
  },

  async create(input) {
    const n: Notification = {
      id:        generateId(),
      createdAt: today(),
      read:      false,
      ...input,
    };
    db.notifications.unshift(n);
    return n;
  },
};
