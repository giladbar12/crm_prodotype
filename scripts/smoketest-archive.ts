/**
 * Verifies the archive contract:
 *
 *   1. Pre-archive: w1 (Mike Torres) appears in listWorkers() with archivedAt undefined.
 *   2. archiveWorker(w1) sets archivedAt and the worker remains in listWorkers().
 *   3. Active filter: w1 is excluded; other workers untouched.
 *   4. j1's labor line for w1 is preserved verbatim — pay history is intact.
 *   5. unarchiveWorker(w1) clears archivedAt; w1 is back in the active set.
 *
 * Note: the action functions (archiveWorker, unarchiveWorker) trip on
 * `revalidatePath` outside Next.js's request context, so we drive the repo
 * directly. The action layer is identical (parse → repo → revalidatePath)
 * and is exercised in-browser when the user clicks Archive.
 */
import { listJobs } from "../src/server/actions/jobs";
import { listWorkers } from "../src/server/actions/workers";
import { workers as workersRepo } from "../src/server/repos";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exit(1);
  }
}

async function main() {
  const W = "w1";

  const before = await listWorkers();
  const w1Before = before.find((w) => w.id === W);
  assert(w1Before, "w1 should exist in seed");
  assert(!w1Before!.archivedAt, "w1 should start active");
  const seedActiveCount = before.filter((w) => !w.archivedAt).length;

  // Snapshot j1's labor line for w1 before we archive — we'll prove it's preserved.
  const jobsBefore = await listJobs();
  const j1Before = jobsBefore.find((j) => j.id === "j1");
  assert(j1Before, "j1 should exist");
  const w1LineBefore = j1Before!.laborLines.find((l) => l.workerId === W);
  assert(w1LineBefore, "w1 should be on j1");

  // Archive.
  const archived = await workersRepo.archive(W);
  assert(archived.archivedAt && archived.archivedAt.length > 0, "archive should set archivedAt");
  console.log(`[1/3] archived ${W} on ${archived.archivedAt}`);

  const after = await listWorkers();
  const w1After = after.find((w) => w.id === W);
  assert(w1After && w1After.archivedAt, "w1 should still appear in list, now archived");
  const activeAfter = after.filter((w) => !w.archivedAt);
  assert(
    activeAfter.length === seedActiveCount - 1,
    `active count should drop by 1 (was ${seedActiveCount}, got ${activeAfter.length})`,
  );
  assert(!activeAfter.some((w) => w.id === W), "w1 should NOT be in the active filter");
  console.log(`[2/3] active set: ${activeAfter.length} workers, archived w1 excluded`);

  // Pay history is untouched.
  const jobsAfter = await listJobs();
  const j1After = jobsAfter.find((j) => j.id === "j1");
  const w1LineAfter = j1After!.laborLines.find((l) => l.workerId === W);
  assert(w1LineAfter, "w1's labor line on j1 should be preserved after archive");
  assert(
    w1LineAfter!.estimatedHours === w1LineBefore!.estimatedHours &&
      w1LineAfter!.actualHours === w1LineBefore!.actualHours &&
      w1LineAfter!.hourlyRate === w1LineBefore!.hourlyRate,
    "labor line numbers must match pre-archive snapshot",
  );

  // Unarchive.
  const restored = await workersRepo.unarchive(W);
  assert(!restored.archivedAt, "unarchive should clear archivedAt");
  const final = await listWorkers();
  const finalActive = final.filter((w) => !w.archivedAt);
  assert(
    finalActive.length === seedActiveCount,
    `active count should return to ${seedActiveCount}, got ${finalActive.length}`,
  );
  console.log(`[3/3] unarchived: active back to ${finalActive.length}; pay history identical`);

  console.log("\nArchive flow verified: soft delete, history preserved, reversible.");
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
