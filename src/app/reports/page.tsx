import { listJobs } from "@/server/actions/jobs";
import ReportsClient from "./ReportsClient";

/**
 * Server component. Runs on the server during the request, fetches the
 * source-of-truth job list via the action layer (which calls the active
 * repo, currently the in-memory one), and hands it to the client component
 * for the existing UI.
 */
export default async function ReportsPage() {
  const jobs = await listJobs();
  return <ReportsClient jobs={jobs} />;
}
