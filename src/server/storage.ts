/**
 * File storage shim.
 *
 * Today: returns metadata-only stub records — bytes go nowhere. The UI flow
 * still works end-to-end because the JobFile row carrying the metadata is
 * persisted via the Jobs repo.
 *
 * Future (Supabase Storage): the bytes get uploaded to a private bucket and
 * the returned record carries the storage path. Reads use createSignedUrl().
 */
import { generateId } from "@/data/store";
import type { JobFile } from "@/data/store";

const today = (): string => new Date().toISOString().split("T")[0];

/**
 * Upload a blueprint or document for a job. Returns the metadata that
 * should be persisted in the job_files table.
 */
export async function uploadJobFile(jobId: string, file: File): Promise<JobFile> {
  // TODO[supabase-storage]: upload to bucket "blueprints" with path
  //   `${jobId}/${id}-${file.name}`
  // and return the storage path on the JobFile row. Bucket is private; reads
  // happen via createSignedUrl().
  void jobId;
  return {
    id:         generateId(),
    name:       file.name,
    uploadedAt: today(),
  };
}

/**
 * Build a downloadable URL for a previously-uploaded file.
 */
export async function getJobFileUrl(_path: string): Promise<string> {
  // TODO[supabase-storage]: createSignedUrl(path, expiresIn) and return data.signedUrl.
  return "#";
}
