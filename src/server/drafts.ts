import type { PoolClient } from "pg";
import { allowsEstimate } from "@/domain/draft";
import type { DraftChannel, DraftLength, DraftPurpose, DraftTone } from "@/domain/draft";
import { draftPacket, produceDraft } from "@/domain/draft-policy";
import type { DraftCompleter } from "@/domain/draft-policy";
import { aiConfigured, completeDraft } from "@/server/ai-provider";

const CHANNELS = new Set<DraftChannel>(["text", "email"]);
const PURPOSES = new Set<DraftPurpose>(["initial", "follow-up", "estimate", "final"]);
const TONES = new Set<DraftTone>(["professional", "friendly", "direct"]);
const LENGTHS = new Set<DraftLength>(["concise", "detailed"]);

export type DraftRequest = {
  leadId?: unknown;
  channel?: unknown;
  purpose?: unknown;
  tone?: unknown;
  length?: unknown;
  instructions?: unknown;
};

type LeadRow = {
  name: string;
  service: string;
  lifecycle: string;
  business_name: string;
};

export async function createAccountDraft(
  client: PoolClient,
  input: DraftRequest,
  completer: DraftCompleter | null,
): Promise<{ ok: true; source: "template" | "provider"; subject: string; body: string; notice: string } | { ok: false; status: number; message: string }> {
  if (typeof input.leadId !== "string" || !CHANNELS.has(input.channel as DraftChannel) || !PURPOSES.has(input.purpose as DraftPurpose) || !TONES.has(input.tone as DraftTone) || !LENGTHS.has(input.length as DraftLength)) {
    return { ok: false, status: 422, message: "Choose a channel, purpose, tone, and length." };
  }
  const purpose = input.purpose as DraftPurpose;
  const lead = await client.query<LeadRow>(
    `SELECT l.name, l.service, l.lifecycle, o.name AS business_name
       FROM lead l
       JOIN organization o ON o.id = l.organization_id
      WHERE l.id = $1 AND l.organization_id = private.current_org()`,
    [input.leadId],
  );
  const row = lead.rows[0];
  if (!row) return { ok: false, status: 404, message: "That customer is not in this workspace." };
  if (purpose === "estimate" && !allowsEstimate(row.service)) {
    return { ok: false, status: 422, message: "Choose a purpose that matches this inquiry. No estimate is on file." };
  }
  const gate = await client.query<{ draft_gate: string }>("SELECT private.draft_gate() AS draft_gate");
  const decision = gate.rows[0]?.draft_gate;
  if (decision === "opt-out") {
    await client.query("SELECT private.record_draft($1, $2)", ["denied", "opt-out"]);
    return { ok: false, status: 403, message: "AI drafts are off until an owner turns them on. You can still write from the template." };
  }
  if (decision === "quota") {
    await client.query("SELECT private.record_draft($1, $2)", ["denied", "quota"]);
    return { ok: false, status: 429, message: "This business has reached today's draft limit. Use the template." };
  }
  const packet = draftPacket({
    businessName: row.business_name,
    customerName: row.name,
    service: row.service,
    lifecycle: row.lifecycle,
    channel: input.channel as DraftChannel,
    purpose,
    tone: input.tone as DraftTone,
    length: input.length as DraftLength,
    instructions: typeof input.instructions === "string" ? input.instructions : "",
  });
  const produced = await produceDraft(packet, completer ?? (aiConfigured() ? completeDraft : null));
  const outcome = produced.policy === "block" ? "fallback" : produced.source;
  await client.query("SELECT private.record_draft($1, $2)", [outcome, produced.policy]);
  const notice = produced.policy === "block"
    ? "The other wording was not used because it added a promise that is not on file. This is the template. It was not sent."
    : produced.source === "template"
      ? "This is the reviewed template. No external model is named for this computer. It was not sent."
      : "Review the message before you send it yourself. ActivLead HQ did not send it.";
  return { ok: true, source: produced.source, subject: produced.draft.subject, body: produced.draft.body, notice };
}
