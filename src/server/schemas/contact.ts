import { z } from "zod";

/**
 * Runtime validator for a Contact. Mirrors the Contact interface in @/data/store.
 *
 * All fields are optional because the existing data treats every field as
 * optional; what makes a contact "real" is having at least one identifying
 * value (name/phone/email/company). That higher-level rule is enforced at the
 * action / form layer, not at the schema.
 */
export const ContactSchema = z.object({
  name:    z.string().optional(),
  role:    z.string().optional(),
  phone:   z.string().optional(),
  // Either a valid email OR an empty string (the form leaves this empty by default
  // when the user hasn't filled it in yet).
  email:   z.union([z.string().email(), z.literal("")]).optional(),
  company: z.string().optional(),
  address: z.string().optional(),
  notes:   z.string().optional(),
});

export type ContactInput = z.infer<typeof ContactSchema>;
