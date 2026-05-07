import { listJobs } from "@/server/actions/jobs";
import AllJobsClient from "./AllJobsClient";

/**
 * Server component. Fetches all jobs through the action layer and hands them
 * to the client for filtering and the New Job modal.
 */
export default async function AllJobsPage() {
  const jobs = await listJobs();
  return <AllJobsClient initialJobs={jobs} />;
}
