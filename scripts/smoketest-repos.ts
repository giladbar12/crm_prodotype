/**
 * Runtime smoke test for the repos driver switch.
 *
 * Run twice — once per backend — to verify both cases:
 *   BACKEND=memory   npx tsx scripts/smoketest-repos.ts
 *   BACKEND=supabase npx tsx scripts/smoketest-repos.ts
 *
 * Exits 0 on success, non-zero on failure. Phase 11 of the plan replaces
 * this with proper vitest contract tests.
 */
import { jobs, workers, notifications, activeBackend } from "../src/server/repos";

async function checkMemory() {
  const allJobs = await jobs.list();
  const allWorkers = await workers.list();
  const allNotifs = await notifications.list();

  if (allJobs.length === 0)    throw new Error("expected seed jobs in memory store");
  if (allWorkers.length === 0) throw new Error("expected seed workers in memory store");
  if (allNotifs.length === 0)  throw new Error("expected seed notifications in memory store");

  // round-trip a single job by id
  const sample = allJobs[0];
  const fetched = await jobs.get(sample.id);
  if (!fetched || fetched.id !== sample.id) {
    throw new Error("jobs.get(id) didn't round-trip");
  }

  console.log(
    `[memory] OK — backend=${activeBackend}, jobs=${allJobs.length}, ` +
      `workers=${allWorkers.length}, notifications=${allNotifs.length}, ` +
      `first job="${sample.name}"`,
  );
}

async function checkSupabase() {
  let threw = false;
  try {
    await jobs.list();
  } catch (err) {
    threw = true;
    if (!(err instanceof Error) || !err.message.includes("not yet implemented")) {
      throw new Error(`supabase stub threw the wrong error: ${err}`);
    }
  }
  if (!threw) throw new Error("supabase stub jobs.list() did not throw");

  console.log(`[supabase] OK — backend=${activeBackend}, stub threw NOT_IMPLEMENTED`);
}

async function main() {
  if (activeBackend === "memory")        await checkMemory();
  else if (activeBackend === "supabase") await checkSupabase();
  else                                   throw new Error(`unknown backend: ${activeBackend}`);
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
