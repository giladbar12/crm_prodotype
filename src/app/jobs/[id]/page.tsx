import { notFound } from "next/navigation";
import { getJob } from "@/server/actions/jobs";
import { listWorkers } from "@/server/actions/workers";
import JobDetailClient from "./JobDetailClient";

/**
 * Server component for the per-job page. Fetches the job and worker roster
 * in parallel and hands them to the client. If the job doesn't exist, render
 * the framework's 404 page.
 */
export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [job, workers] = await Promise.all([getJob(id), listWorkers()]);
  if (!job) notFound();
  return <JobDetailClient initialJob={job} initialWorkers={workers} />;
}
