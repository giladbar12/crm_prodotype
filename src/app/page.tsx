import { listJobs } from "@/server/actions/jobs";
import { listNotifications } from "@/server/actions/notifications";
import HomeClient from "./HomeClient";

/**
 * Server component for the home page. Fetches jobs + notifications in
 * parallel and hands them down. The client component renders the pipeline,
 * dashboard, and New Job modal as before.
 */
export default async function HomePage() {
  const [jobs, notifications] = await Promise.all([
    listJobs(),
    listNotifications(),
  ]);
  return <HomeClient initialJobs={jobs} initialNotifications={notifications} />;
}
