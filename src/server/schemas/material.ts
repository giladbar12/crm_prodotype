import { z } from "zod";

export const MaterialStatusSchema = z.enum(["Needed", "Ordered", "Delivered"]);

/**
 * Runtime validator for a Material line on a job. Mirrors Material in
 * @/data/store. `id` is required because the per-section save sends the full
 * list back; new rows still need ids (the UI generates them via generateId()).
 */
export const MaterialSchema = z.object({
  id:           z.string().min(1),
  name:         z.string(),
  quantity:     z.number().nonnegative(),
  unitCost:     z.number().nonnegative(),
  status:       MaterialStatusSchema,
  orderedAt:    z.string().optional(),
  deliveredAt:  z.string().optional(),
});

export type MaterialInput = z.infer<typeof MaterialSchema>;
