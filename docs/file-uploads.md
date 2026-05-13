# File Uploads

## Storage Backend

Files are stored in a **private** Supabase Storage bucket named `job-files`. The bucket must exist before uploads work — create it in the Supabase dashboard → Storage → New bucket → name `job-files`, set to private.

## Upload Flow

```
1. User selects a file in the browser (JobDetailClient.tsx)
2. Client builds a FormData with the raw File object
3. Client calls uploadJobFileAction(jobId, formData) — a Server Action
4. Server Action extracts the File from FormData
5. uploadJobFile(jobId, file) in src/server/storage.ts:
     - Generates a UUID for the file record
     - Uploads bytes to Storage at path: {jobId}/{uuid}-{filename}
     - Returns a JobFile metadata object with storagePath set
6. jobsRepo.addFile(jobId, meta) inserts a row in job_files
7. revalidatePath("/jobs/[id]") triggers a page re-render
8. The updated Job is returned to the client
```

The raw `File` bytes travel as a `FormData` through the Server Action boundary — this is the standard Next.js pattern for file uploads. Base64 encoding is not used (that was the old memory-backend approach).

## Storage Path Convention

```
{jobId}/{uuid}-{originalFilename}
```

Example: `abc123/9f2e1a-floor-plan-v3.pdf`

All files for a job are co-located under the same prefix, making it easy to list or delete all files for a job if needed.

## Viewing Files (Signed URLs)

The `storage_path` stored in the DB is never a public URL — the bucket is private. At view time, the client calls:

```ts
getSignedFileUrl(storagePath) // Server Action in src/server/actions/jobs.ts
```

This calls `supabase.storage.from("job-files").createSignedUrl(storagePath, 3600)` and returns a URL valid for **1 hour**. The signed URL is opened in a new tab (`window.open`) — it is never stored anywhere.

The 1-hour TTL means stale URLs (e.g. from a long-lived tab) will stop working. The user re-clicks View to get a fresh one.

## Deleting Files (No Orphans)

`removeFile(jobId, fileId)` in `src/server/repos/jobs.supabase.ts`:

1. Fetches `storage_path` from the `job_files` row **before** deleting
2. Deletes the DB row
3. Calls `supabase.storage.from("job-files").remove([storagePath])` to delete the bytes

Step 3 is best-effort — if Storage removal fails, the DB row is already gone and the function does not re-throw. This avoids failing the user-facing delete action over a non-critical cleanup failure. Orphaned storage objects in this case would be inert (no DB reference, no signed URLs generated).

## `JobFile` Type

```ts
interface JobFile {
  id: string;
  name: string;           // original filename — display only
  uploadedAt: string;     // ISO date
  url?: string;           // base64 data URL — memory backend only
  storagePath?: string;   // Supabase Storage path — supabase backend only
}
```

Both `url` and `storagePath` are optional so the same type works across both backends. The view logic in `JobDetailClient.tsx` checks `file.storagePath` first; if absent, it falls back to `file.url` (memory backend).

## Memory Backend Behavior

With `BACKEND=memory`, files are stored as base64 data URLs in the in-memory store. No Supabase Storage calls are made. `storagePath` is undefined; `url` contains the base64 data. This means file uploads work fully offline during development.
