/**
 * In-memory implementation of WorkerRepo. Backed by @/server/memory-store.
 */
import { db } from "@/server/memory-store";
import { generateId } from "@/data/store";
import type { Worker } from "@/data/store";
import type { WorkerRepo } from "./types";

const today = (): string => new Date().toISOString().split("T")[0];

export const memoryWorkerRepo: WorkerRepo = {
  async list() {
    return db.workers.slice();
  },

  async get(id) {
    return db.workers.find((w) => w.id === id) ?? null;
  },

  async create(input) {
    const worker: Worker = { id: generateId(), ...input };
    db.workers.push(worker);
    return worker;
  },

  async update(id, patch) {
    const idx = db.workers.findIndex((w) => w.id === id);
    if (idx < 0) throw new Error(`Worker ${id} not found`);
    db.workers[idx] = { ...db.workers[idx], ...patch };
    return db.workers[idx];
  },

  async archive(id) {
    return this.update(id, { archivedAt: today() });
  },

  async unarchive(id) {
    // Set to undefined explicitly so the field is cleared in the spread.
    return this.update(id, { archivedAt: undefined });
  },

};
