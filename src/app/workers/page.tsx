import { listWorkers } from "@/server/actions/workers";
import { listJobs } from "@/server/actions/jobs";
import WorkersClient from "./WorkersClient";

/**
 * Server component. Fetches the worker roster + jobs in parallel and hands
 * them to the client component for the existing UI.
 */
export default async function WorkersPage() {
  const [workers, jobs] = await Promise.all([listWorkers(), listJobs()]);
  return <WorkersClient initialWorkers={workers} jobs={jobs} />;
}
