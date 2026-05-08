/**
 * In-memory implementation of JobRepo. Backed by the singleton in
 * @/server/memory-store.
 *
 * Every method returns a Promise (per the JobRepo contract) so the call
 * sites are stable when we swap to the Supabase implementation later.
 */
import { db } from "@/server/memory-store";
import { generateId } from "@/data/store";
import type { Job } from "@/data/store";
import type { JobRepo } from "./types";

const today = (): string => new Date().toISOString().split("T")[0];

export const memoryJobRepo: JobRepo = {
  async list() {
    // .slice() makes a shallow copy so callers can't accidentally mutate
    // the internal array.
    return db.jobs.slice();
  },

  async get(id) {
    return db.jobs.find((j) => j.id === id) ?? null;
  },

  async create(input) {
    const job: Job = {
      // Spread first so id / createdAt / list initializers below can't be
      // accidentally overwritten by the input.
      ...input,
      id: generateId(),
      contacts:   [...input.contacts],
      laborLines: [],
      materials:  [],
      files:      input.files ? [...input.files] : [],
      createdAt:  today(),
    };
    db.jobs.push(job);
    return job;
  },

  async update(id, patch) {
    const idx = db.jobs.findIndex((j) => j.id === id);
    if (idx < 0) throw new Error(`Job ${id} not found`);
    db.jobs[idx] = { ...db.jobs[idx], ...patch };
    return db.jobs[idx];
  },

  async archive(id, reason, label?) {
    const job = await this.get(id);
    if (!job) throw new Error(`Job ${id} not found`);
    if (job.stage !== "Bid") throw new Error("Only Bid-stage jobs can be archived");
    return this.update(id, { archivedAt: today(), archiveReason: reason, archiveLabel: label });
  },

  async unarchive(id) {
    return this.update(id, { archivedAt: undefined, archiveReason: undefined, archiveLabel: undefined });
  },

  async setContacts(id, contacts) {
    return this.update(id, { contacts: [...contacts] });
  },

  async setMaterials(id, materials) {
    return this.update(id, { materials: [...materials] });
  },

  async setLaborLines(id, lines) {
    return this.update(id, { laborLines: [...lines] });
  },

  async addFile(id, file) {
    const job = await this.get(id);
    if (!job) throw new Error(`Job ${id} not found`);
    return this.update(id, { files: [...job.files, file] });
  },

  async removeFile(id, fileId) {
    const job = await this.get(id);
    if (!job) throw new Error(`Job ${id} not found`);
    return this.update(id, { files: job.files.filter((f) => f.id !== fileId) });
  },
};
