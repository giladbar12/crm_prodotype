/**
 * Worker stats freshness check.
 *
 * Setup: pick a worker (w1, Mike Torres) who's already on j1 in the seed.
 * Snapshot their totals computed from listJobs(); add 50 estimated hours +
 * 25 actual hours to their j1 line; recompute totals; assert each metric
 * moved by exactly the expected delta.
 *
 * This is the same computation the /workers page does — if this passes,
 * the page renders correctly given fresh data.
 */
import { listJobs } from "../src/server/actions/jobs";
import { jobs as jobsRepo } from "../src/server/repos";
import {
  calcLineEstimatedPay,
  calcLineActualPay,
  type LaborLine,
} from "../src/data/store";

interface WorkerTotals {
  jobs: number;
  estimatedHours: number;
  actualHours: number;
  estimatedPay: number;
  actualPay: number;
}

async function statsFor(workerId: string): Promise<WorkerTotals> {
  const all = await listJobs();
  const onJobs = all.filter((j) => j.laborLines.some((l) => l.workerId === workerId));
  const totals: WorkerTotals = {
    jobs: onJobs.length,
    estimatedHours: 0,
    actualHours: 0,
    estimatedPay: 0,
    actualPay: 0,
  };
  for (const job of onJobs) {
    const line = job.laborLines.find((l) => l.workerId === workerId);
    if (!line) continue;
    totals.estimatedHours += line.estimatedHours;
    totals.actualHours += line.actualHours;
    totals.estimatedPay += calcLineEstimatedPay(line);
    totals.actualPay += calcLineActualPay(line);
  }
  return totals;
}

function assertEq<T>(actual: T, expected: T, label: string) {
  if (actual !== expected) {
    console.error(`FAIL: ${label} — expected ${expected}, got ${actual}`);
    process.exit(1);
  }
}

async function main() {
  const WORKER = "w1"; // Mike Torres
  const JOB = "j1";    // Dave's Hot Chicken — Mike is on this one
  const ADD_EST = 50;
  const ADD_ACT = 25;

  const before = await statsFor(WORKER);
  console.log(
    `before: jobs=${before.jobs} estHrs=${before.estimatedHours} actHrs=${before.actualHours} ` +
      `estPay=${before.estimatedPay.toFixed(0)} actPay=${before.actualPay.toFixed(0)}`,
  );

  // Mutate the labor line through the same path setJobLaborLines uses.
  const job = await jobsRepo.get(JOB);
  if (!job) throw new Error(`${JOB} missing`);
  const line = job.laborLines.find((l) => l.workerId === WORKER);
  if (!line) throw new Error(`${WORKER} not on ${JOB}; pick a different fixture`);
  const updatedLines: LaborLine[] = job.laborLines.map((l) =>
    l.workerId === WORKER
      ? { ...l, estimatedHours: l.estimatedHours + ADD_EST, actualHours: l.actualHours + ADD_ACT }
      : l,
  );
  await jobsRepo.setLaborLines(JOB, updatedLines);

  const after = await statsFor(WORKER);
  console.log(
    `after:  jobs=${after.jobs} estHrs=${after.estimatedHours} actHrs=${after.actualHours} ` +
      `estPay=${after.estimatedPay.toFixed(0)} actPay=${after.actualPay.toFixed(0)}`,
  );

  // jobs count shouldn't change (worker was already on j1).
  assertEq(after.jobs, before.jobs, "jobs count");
  assertEq(after.estimatedHours, before.estimatedHours + ADD_EST, "estHours");
  assertEq(after.actualHours, before.actualHours + ADD_ACT, "actHours");
  // Pay deltas use the line's snapshotted hourly rate.
  const estPayDelta = ADD_EST * line.hourlyRate;
  const actPayDelta = ADD_ACT * line.hourlyRate;
  assertEq(after.estimatedPay, before.estimatedPay + estPayDelta, "estPay");
  assertEq(after.actualPay, before.actualPay + actPayDelta, "actPay");

  console.log("\nWorker stats are derived live from the repo; no field is stuck.");
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
