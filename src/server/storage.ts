import { generateId } from "@/data/store";
import type { JobFile } from "@/data/store";
import { createServiceClient } from "@/server/supabase";

const BUCKET = "job-files";
const today = (): string => new Date().toISOString().split("T")[0];

/**
 * Uploads a file to Supabase Storage and returns the metadata row to persist.
 * Path pattern: {jobId}/{id}-{filename}  — keeps all files for a job together.
 */
export async function uploadJobFile(jobId: string, file: File): Promise<JobFile> {
  const supabase = createServiceClient();
  const id = generateId();
  const storagePath = `${jobId}/${id}-${file.name}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, file, { contentType: file.type || "application/pdf" });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);

  return { id, name: file.name, uploadedAt: today(), storagePath };
}

/**
 * Returns a 1-hour signed URL for a previously-uploaded file.
 * Call this at view time — never store the signed URL itself.
 */
export async function getJobFileUrl(storagePath: string): Promise<string> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, 3600);
  if (error) throw new Error(`Signed URL failed: ${error.message}`);
  return data.signedUrl;
}
