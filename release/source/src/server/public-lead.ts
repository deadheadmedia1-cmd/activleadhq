import { contactError, normalizeContact } from "@/domain/reduce";
import { nextWorkingSlot, parseHourMinute } from "@/domain/time";
import { TIMEZONE } from "@/domain/types";
import { appQuery } from "@/server/db";

export type IngestStatus = "accepted" | "duplicate" | "unavailable" | "limited" | "invalid";

export async function ingestPublicLead(input: {
  publicId: string;
  name: string;
  contact: string;
  service: string;
  description: string;
  honeypot: string;
}): Promise<IngestStatus> {
  if (input.honeypot.trim()) return "accepted";
  if (input.name.trim().length < 1 || input.name.trim().length > 120) return "invalid";
  if (input.service.trim().length < 1 || input.service.trim().length > 160) return "invalid";
  if (contactError(input.contact)) return "invalid";
  const context = await appQuery<{ hours_start: string; hours_end: string }>(
    "SELECT hours_start, hours_end FROM private.form_context($1)",
    [input.publicId],
  );
  const hours = context.rows[0];
  if (!hours) return "unavailable";
  const start = parseHourMinute(hours.hours_start);
  const end = parseHourMinute(hours.hours_end);
  const due = nextWorkingSlot(
    new Date(),
    TIMEZONE,
    start === null ? 9 : Math.floor(start / 60),
    end === null ? 17 : Math.floor(end / 60),
  );
  const saved = await appQuery<{ ingest_public_lead: IngestStatus }>(
    "SELECT private.ingest_public_lead($1, $2, $3, $4, $5, $6, $7) AS ingest_public_lead",
    [input.publicId, input.name, input.contact, normalizeContact(input.contact), input.service, input.description, due],
  );
  return saved.rows[0]?.ingest_public_lead ?? "unavailable";
}
