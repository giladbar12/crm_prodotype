"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workers as workersRepo, jobs as jobsRepo } from "@/server/repos";
import { requireSession } from "@/server/auth";

const NewWorkerSchema = z.object({
  name:       z.string().min(1),
  payRate: z.number().positive(),
  payType:    z.enum(["hourly", "daily"]).default("hourly"),
});

export async function listWorkers() {
  await requireSession();
  return workersRepo.list();
}

export async function createWorker(input: unknown) {
  await requireSession();
  const data = NewWorkerSchema.parse(input);
  const worker = await workersRepo.create(data);
  // Roster page is the obvious one. The new worker also needs to appear in
  // the per-job labor section's "add worker" dropdown — that's a dynamic
  // route, so we invalidate the entire /jobs/[id] family.
  revalidatePath("/workers");
  revalidatePath("/jobs/[id]", "page");
  return worker;
}

/** Update mutable worker fields. Currently only hourly rate is editable post-creation. */
export async function updateWorker(id: string, patch: { payRate: number }) {
  await requireSession();
  const worker = await workersRepo.update(id, patch);
  revalidatePath("/workers");
  revalidatePath("/jobs/[id]", "page");
  return worker;
}

/**
 * Update a worker's hourly rate with two modes:
 * - retroactive: also rewrites every existing labor line for this worker so
 *   historical pay records reflect the corrected rate.
 * - forward-only: updates the reference rate on the roster; existing labor
 *   lines (which snapshot the rate at assignment time) are left unchanged.
 */
export async function updateWorkerRate(
  id: string,
  payRate: number,
  retroactive: boolean,
  payType: "hourly" | "daily" = "hourly",
) {
  await requireSession();
  const worker = await workersRepo.update(id, { payRate, payType });

  if (retroactive) {
    const allJobs = await jobsRepo.list();
    const affected = allJobs.filter((j) => j.laborLines.some((l) => l.workerId === id));
    await Promise.all(
      affected.map((j) =>
        jobsRepo.setLaborLines(
          j.id,
          j.laborLines.map((l) => (l.workerId === id ? { ...l, payRate } : l)),
        ),
      ),
    );
    revalidatePath("/");
    revalidatePath("/jobs");
    revalidatePath("/jobs/[id]", "page");
    revalidatePath("/reports");
  }

  revalidatePath("/workers");
  return worker;
}

/**
 * Archive a worker (soft delete). The labor lines they're on stay intact —
 * archive only removes them from the "+ Add Worker" dropdowns on jobs.
 */
export async function archiveWorker(id: string) {
  await requireSession();
  const worker = await workersRepo.archive(id);
  revalidatePath("/workers");
  revalidatePath("/jobs/[id]", "page");
  return worker;
}

/**
 * Reverse the archive — the worker is assignable to new jobs again.
 */
export async function unarchiveWorker(id: string) {
  await requireSession();
  const worker = await workersRepo.unarchive(id);
  revalidatePath("/workers");
  revalidatePath("/jobs/[id]", "page");
  return worker;
}
