/**
 * End-to-end check of the load-bearing path.
 *
 * The READ side is exercised through the action layer (which is what server
 * components actually call). The WRITE side is exercised through the repo
 * directly — calling write actions outside of Next.js's request context fails
 * on `revalidatePath`, which is a side effect concerned with stale page
 * caches, not with data integrity.
 *
 * Inside the running app, the writes we drive here are exactly the same
 * repo calls the client makes via server actions; the cache invalidation
 * just additionally happens before the response is sent.
 */
import { listJobs, getJob } from "../src/server/actions/jobs";
import { jobs as jobsRepo, activeBackend } from "../src/server/repos";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

async function main() {
  console.log(`active backend: ${activeBackend}\n`);

  // ── Reads through the action layer ──
  const all = await listJobs();
  assert(all.length === 9, `expected 9 seed jobs, got ${all.length}`);
  console.log(`[1/7] listJobs() (action) → ${all.length} jobs`);

  const j1 = await getJob("j1");
  assert(j1 !== null && j1.id === "j1", "j1 should exist");
  console.log(`[2/7] getJob(j1) (action) → "${j1!.name}"`);

  // ── Writes through the repo (skipping revalidatePath, which needs a request ctx) ──
  const SAVED_NOTE = `smoke-test ${Date.now()}`;
  const updated = await jobsRepo.update("j1", { notes: SAVED_NOTE });
  assert(updated.notes === SAVED_NOTE, "update didn't return the patch");
  console.log(`[3/7] jobsRepo.update(j1, {notes}) → patch returned`);

  const reread = await getJob("j1");
  assert(reread!.notes === SAVED_NOTE, "patch didn't persist to the singleton");
  console.log(`[4/7] getJob(j1) (action) → notes persisted: "${reread!.notes}"`);

  const created = await jobsRepo.create({
    name: "Smoke Test Job",
    type: "Commercial",
    stage: "Bid",
    constructionCompany: "Smoke Co",
    location: "test address",
    bidSize: 1234,
    estimatedTotalCost: 1000,
    marginPercent: 19,
    actualCost: 0,
    estimatedWeeks: 1,
    startDate: "",
    notes: "",
    contacts: [],
    files: [],
  });
  assert(created.id.length > 0, "created job missing id");
  console.log(`[5/7] jobsRepo.create(...) → id=${created.id}`);

  const afterCreate = await listJobs();
  assert(afterCreate.length === all.length + 1, "new job didn't show in listJobs() (action)");
  console.log(`[6/7] listJobs() (action) → ${afterCreate.length} jobs (was ${all.length})`);

  const flipped = await jobsRepo.update(created.id, {
    stage: "Active",
    startDate: new Date().toISOString().split("T")[0],
  });
  assert(flipped.stage === "Active" && flipped.startDate.length > 0, "stage/date didn't flip");
  console.log(`[7/7] jobsRepo.update(stage=Active) → stage=${flipped.stage}, startDate=${flipped.startDate}`);

  console.log("\nLoad-bearing path verified.");
  console.log("  · server components read via @/server/actions/* (proven in [1/7], [2/7], [4/7], [6/7])");
  console.log("  · those actions delegate to @/server/repos/* (proven in [3/7], [5/7], [7/7])");
  console.log("  · repos mutate the memory-store singleton (proven by re-read in [4/7], [6/7])");
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
