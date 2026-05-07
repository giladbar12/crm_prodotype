/**
 * Google Calendar shim.
 *
 * Today: returns nulls — no event is created.
 * Future: OAuth handshake + Calendar API call + persist `googleCalendarEventId`
 * on the job row.
 */

export interface CalendarSyncResult {
  eventId: string | null;
  syncedAt: string | null;
}

export async function pushJobToCalendar(jobId: string): Promise<CalendarSyncResult> {
  // TODO[google-calendar]: when OAuth is wired:
  //   1. fetch the user's Google tokens from a calendar_credentials table.
  //   2. fetch the job (start/end/title/contacts) via jobs.get(jobId).
  //   3. create or update an event using the Google Calendar API.
  //   4. persist `googleCalendarEventId` on the job row.
  void jobId;
  return { eventId: null, syncedAt: null };
}
