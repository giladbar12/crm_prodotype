/**
 * Shared helper for Supabase repo stubs.
 *
 * Every method in *.supabase.ts files throws via this helper so that:
 *   1. The error message is uniform — easy to grep, easy to spot in logs.
 *   2. Forgetting to implement a method becomes a clear runtime signal,
 *      not a silent "undefined returned from a Promise" bug.
 *
 * When the driver switch (index.ts) selects `memory`, none of these throw —
 * the Supabase methods are imported but never called.
 */
export const NOT_IMPLEMENTED = (method: string): Error =>
  new Error(
    `[supabase] ${method} not yet implemented — see TODO[supabase] in this file. ` +
      `Set BACKEND=memory in .env.local to use the in-memory driver instead.`,
  );
