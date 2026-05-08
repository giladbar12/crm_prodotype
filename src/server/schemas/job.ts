import { z } from "zod";
import { ContactSchema } from "./contact";
import { MaterialSchema } from "./material";
import { LaborLineSchema } from "./labor";

export const JobTypeSchema  = z.enum(["Commercial", "Insurance", "Residential"]);
export const JobStageSchema = z.enum(["Bid", "Active", "Completed"]);

/**
 * Input for creating a new job (the New Job modal).
 *
 * Required fields match what the form requires; everything else has a sensible
 * default. The repo layer is responsible for filling in `id`, `createdAt`,
 * `laborLines: []`, `materials: []`, `files: []` — those aren't part of the
 * input contract.
 */
const JobFileInputSchema = z.object({
  id:          z.string(),
  name:        z.string(),
  uploadedAt:  z.string(),
  url:         z.string().optional(),
});

export const NewJobSchema = z.object({
  name:                z.string().min(1),
  type:                JobTypeSchema,
  stage:               JobStageSchema.default("Bid"),
  constructionCompany: z.string(),
  location:            z.string(),
  bidSize:             z.number().nonnegative(),
  estimatedTotalCost:  z.number().nonnegative(),
  marginPercent:       z.number(),
  actualCost:          z.number().nonnegative().default(0),
  estimatedWeeks:      z.number().int().nonnegative().default(0),
  startDate:           z.string().default(""),     // ISO date (YYYY-MM-DD) or ""
  endDate:             z.string().optional(),
  completedAt:         z.string().optional(),
  notes:               z.string().default(""),
  contacts:            z.array(ContactSchema).default([]),
  files:               z.array(JobFileInputSchema).default([]),
});
export type NewJobInput = z.infer<typeof NewJobSchema>;

/* ── Per-section patch schemas ────────────────────────────────────────────
 * Each one mirrors a SectionId from JobDetailClient so the per-section "Save"
 * button maps to a single server action with a tightly-scoped schema.
 *
 * `.partial()` makes every field optional — the client only sends fields it
 * actually changed, the repo `update(id, patch)` merges them in.
 * ──────────────────────────────────────────────────────────────────────── */

export const JobBasicsPatch = z
  .object({
    name:                z.string().min(1),
    constructionCompany: z.string(),
    location:            z.string(),
    estimatedWeeks:      z.number().int().nonnegative(),
    startDate:           z.string(),
    endDate:             z.string().optional(),
    notes:               z.string(),
  })
  .partial();
export type JobBasicsInput = z.infer<typeof JobBasicsPatch>;

export const JobFinancialsPatch = z
  .object({
    bidSize:            z.number().nonnegative(),
    estimatedTotalCost: z.number().nonnegative(),
    actualCost:         z.number().nonnegative(),
    marginPercent:      z.number(),
  })
  .partial();
export type JobFinancialsInput = z.infer<typeof JobFinancialsPatch>;

/** Whole-list replacements — saved as one transaction by the repo. */
export const JobContactsPatch  = z.array(ContactSchema);
export const JobMaterialsPatch = z.array(MaterialSchema);
export const JobLaborPatch     = z.array(LaborLineSchema);
