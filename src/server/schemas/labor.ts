import { z } from "zod";

/**
 * Runtime validator for a per-worker labor line on a job. Mirrors LaborLine in
 * @/data/store. The payRate is intentionally part of the line (not joined
 * from the Worker table) so a later change to a Worker's reference rate
 * doesn't retroactively shift historical jobs.
 */
export const LaborLineSchema = z.object({
  workerId:        z.string().min(1),
  payRate:      z.number().nonnegative(),
  payType:         z.enum(["hourly", "daily"]).optional().default("hourly"),
  estimatedHours:  z.number().nonnegative(),
  actualHours:     z.number().nonnegative(),
});

export type LaborLineInput = z.infer<typeof LaborLineSchema>;
