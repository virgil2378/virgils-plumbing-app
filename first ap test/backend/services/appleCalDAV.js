export async function createEvent({ uid, summary, description, startISO, endISO, location }) {
  console.log("[CalDAV] createEvent", { uid, startISO, endISO, location });
  return { href: `/caldav/events/${uid}.ics`, etag: `"stub-etag-1"` };
}
export async function updateEvent({ href, etag, uid, summary, description, startISO, endISO, location }) {
  console.log("[CalDAV] updateEvent", { href, etag, uid });
  return { etag: `"stub-etag-2"` };
}
export async function deleteEvent({ href, etag }) {
  console.log("[CalDAV] deleteEvent", { href, etag });
  return { ok: true };
}