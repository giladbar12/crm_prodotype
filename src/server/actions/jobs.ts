"use server";

/**
 * Server actions for jobs.
 *
 * Pattern in each action: requireSession â†’ parse input via zod â†’ call the
 * repo â†’ revalidate every page that displays a touched field â†’ return the
 * updated record.
 *
 * Cross-page invalidation matters because Next.js caches server-component
 * renders. Without it, a worker's hours edited on /jobs/[id] would not
 * show up on /workers until the user did a hard refresh. Each action below
 * notes which pages depend on which fields.
 */
import { revalidatePath } from "next/cache";
import { jobs as jobsRepo } from "@/server/repos";
import { requireSession } from "@/server/auth";
import {
  NewJobSchema,
  JobBasicsPatch,
  JobFinancialsPatch,
  JobContactsPatch,
  JobMaterialsPatch,
  JobLaborPatch,
} from "@/server/schemas";

import type { JobFile } from "@/data/store";
import { uploadJobFile, getJobFileUrl } from "@/server/storage";

/* â”€â”€ Reads â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

export async function listJobs() {
  await requireSession();
  return jobsRepo.list();
}

export async function getJob(id: string) {
  await requireSession();
  return jobsRepo.get(id);
}

/* â”€â”€ Create / pipeline transitions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

export async function createJob(input: unknown) {
  await requireSession();
  const data = NewJobSchema.parse(input);
  const job = await jobsRepo.create(data);
  // New rows show up on the home pipeline and the all-jobs table immediately;
  // if the user filed a Completed bid (rare but possible), reports too.
  revalidatePath("/");
  revalidatePath("/jobs");
  if (job.stage === "Completed") revalidatePath("/reports");
  return job;
}

export async function acceptBid(id: string) {
  await requireSession();
  const job = await jobsRepo.update(id, {
    stage: "Active",
    startDate: new Date().toISOString().split("T")[0],
  });
  // Stage move shifts the job between pipeline columns + reshuffles the all-jobs filters.
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  return job;
}

export async function archiveJob(id: string, reason: string, label?: "trash") {
  await requireSession();
  const job = await jobsRepo.archive(id, reason, label);
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  return job;
}

export async function unarchiveJob(id: string) {
  await requireSession();
  const job = await jobsRepo.unarchive(id);
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  return job;
}

/** Undo acceptBid: moves an Active job back to Bid and clears the start date. */
export async function revertToBid(id: string) {
  await requireSession();
  const job = await jobsRepo.update(id, { stage: "Bid", startDate: "" });
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  return job;
}

export async function markComplete(id: string) {
  await requireSession();
  const job = await jobsRepo.update(id, {
    stage: "Completed",
    completedAt: new Date().toISOString().split("T")[0],
  });
  // Same as acceptBid + reports now show the job in the P&L list.
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/reports");
  return job;
}

/** Undo markComplete: moves a Completed job back to Active and clears completedAt. */
export async function revertToActive(id: string) {
  await requireSession();
  const job = await jobsRepo.update(id, { stage: "Active", completedAt: undefined });
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/reports");
  return job;
}

/* â”€â”€ Per-section saves (one per SectionId in JobDetailClient) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

export async function updateJobBasics(id: string, patch: unknown) {
  await requireSession();
  const data = JobBasicsPatch.parse(patch);
  const job = await jobsRepo.update(id, data);
  // name + constructionCompany render on /, /jobs, /jobs/[id]; for completed jobs
  // the P&L row on /reports also uses the name.
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  if (job.stage === "Completed") revalidatePath("/reports");
  return job;
}

export async function updateJobFinancials(id: string, patch: unknown) {
  await requireSession();
  const data = JobFinancialsPatch.parse(patch);
  const job = await jobsRepo.update(id, data);
  // bidSize / estimatedTotalCost / actualCost / marginPercent feed every dashboard.
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/reports");
  return job;
}

export async function setJobContacts(id: string, contacts: unknown) {
  await requireSession();
  const data = JobContactsPatch.parse(contacts);
  const job = await jobsRepo.setContacts(id, data);
  // Contacts only render on the per-job page. The sidebar search reads the
  // job list from the layout (re-fetched on every navigation), so no separate
  // invalidation is required there.
  revalidatePath("/jobs/[id]", "page");
  return job;
}

export async function setJobMaterials(id: string, materials: unknown) {
  await requireSession();
  const data = JobMaterialsPatch.parse(materials);
  const job = await jobsRepo.setMaterials(id, data);
  // The all-jobs table shows materials.length per row.
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  return job;
}

export async function setJobLaborLines(id: string, lines: unknown) {
  await requireSession();
  const data = JobLaborPatch.parse(lines);
  const job = await jobsRepo.setLaborLines(id, data);
  // Worker stats on /workers are derived entirely from job.laborLines â€”
  // without this revalidate, the cards/tables on /workers go stale.
  // Crew counts also surface in the all-jobs table and home active-jobs table.
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/workers");
  return job;
}

/* â”€â”€ Worker â†” Job assignment mutations â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

export async function assignWorkerToJob(
  jobId: string,
  workerId: string,
  payRate: number,
  estimatedHours = 0,
  actualHours = 0,
  payType: "hourly" | "daily" = "hourly",
) {
  await requireSession();
  const job = await jobsRepo.get(jobId);
  if (!job) throw new Error("Job not found");
  if (job.laborLines.some((l) => l.workerId === workerId)) throw new Error("Worker is already assigned to this job");
  const updated = await jobsRepo.setLaborLines(jobId, [
    ...job.laborLines,
    { workerId, payRate, payType, estimatedHours, actualHours },
  ]);
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/workers");
  revalidatePath("/reports");
  return updated;
}

export async function removeWorkerFromJob(jobId: string, workerId: string) {
  await requireSession();
  const job = await jobsRepo.get(jobId);
  if (!job) throw new Error("Job not found");
  const updated = await jobsRepo.setLaborLines(jobId, job.laborLines.filter((l) => l.workerId !== workerId));
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/workers");
  revalidatePath("/reports");
  return updated;
}

export async function updateWorkerJobRate(jobId: string, workerId: string, payRate: number) {
  await requireSession();
  const job = await jobsRepo.get(jobId);
  if (!job) throw new Error("Job not found");
  const updated = await jobsRepo.setLaborLines(jobId, job.laborLines.map((l) => l.workerId === workerId ? { ...l, payRate } : l));
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/workers");
  revalidatePath("/reports");
  return updated;
}

export async function updateWorkerJobLine(
  jobId: string,
  workerId: string,
  patch: { payRate: number; estimatedHours: number; actualHours: number; payType?: "hourly" | "daily" },
) {
  await requireSession();
  const job = await jobsRepo.get(jobId);
  if (!job) throw new Error("Job not found");
  const updated = await jobsRepo.setLaborLines(
    jobId,
    job.laborLines.map((l) => (l.workerId === workerId ? { ...l, ...patch } : l)),
  );
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/workers");
  revalidatePath("/reports");
  return updated;
}

export async function addJobFile(jobId: string, file: JobFile) {
  await requireSession();
  const job = await jobsRepo.addFile(jobId, file);
  revalidatePath("/jobs/[id]", "page");
  return job;
}

/** Uploads bytes to Supabase Storage then persists the metadata row. */
export async function uploadJobFileAction(jobId: string, formData: FormData) {
  await requireSession();
  const file = formData.get("file") as File;
  if (!file) throw new Error("No file in FormData");
  const meta = await uploadJobFile(jobId, file);
  const job  = await jobsRepo.addFile(jobId, meta);
  revalidatePath("/jobs/[id]", "page");
  return job;
}

/** Returns a short-lived signed URL for a stored file. Call at view time only. */
export async function getSignedFileUrl(storagePath: string): Promise<string> {
  await requireSession();
  return getJobFileUrl(storagePath);
}

export async function removeJobFile(jobId: string, fileId: string) {
  await requireSession();
  const job = await jobsRepo.removeFile(jobId, fileId);
  revalidatePath("/jobs/[id]", "page");
  return job;
}
