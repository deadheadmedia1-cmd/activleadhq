import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { applyDemo } from "@/domain/reduce";
import type { DemoAction } from "@/domain/reduce";
import { normalizeContact } from "@/domain/reduce";
import type { Activity, DemoState, Lead, Member } from "@/domain/types";
import { DEFAULT_PALETTE, TIMEZONE } from "@/domain/types";
import type { BoundSession } from "@/server/db";

const OWNER_ONLY = new Set<DemoAction["type"]>(["save-profile", "save-hours", "save-form", "reassign"]);

export type WorkspaceResult = {
  ok: boolean;
  status: number;
  message: string;
  field?: string;
  state: DemoState;
};

function iso(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

type LeadRow = {
  id: string;
  name: string;
  service: string;
  source: string;
  contact: string;
  owner_membership_id: string | null;
  description: string;
  lifecycle: Lead["lifecycle"];
  due_at: Date | null;
  created_at: Date;
  first_attempt_at: Date | null;
  first_success_at: Date | null;
  won_at: Date | null;
  won_amount_minor: number | null;
  qualification: Lead["qualification"];
  stage: Lead["stage"];
  opportunity_value_minor: number | null;
  stage_reason: string;
  version: number;
  created_by_user: boolean;
  hours_start_at_receipt: string;
  hours_end_at_receipt: string;
};

type ActivityRow = {
  id: string;
  lead_id: string;
  kind: Activity["kind"];
  body: string;
  notes: string | null;
  at: Date;
  by_user: boolean;
  operation_id: string | null;
};

export async function loadWorkspace(client: PoolClient): Promise<DemoState> {
  const org = await client.query<{
    name: string;
    hours_start: string;
    hours_end: string;
    response_target_minutes: number;
    profile_saved: boolean;
    hours_saved: boolean;
    form_configured: boolean;
  }>("SELECT name, hours_start, hours_end, response_target_minutes, profile_saved, hours_saved, form_configured FROM organization");
  const organization = org.rows[0];
  if (!organization) throw new Error("The signed-in business is not available.");
  const preference = await client.query<{
    palette: DemoState["palette"];
    rail_compact: boolean;
    onboarding_dismissed: boolean;
  }>("SELECT palette, rail_compact, onboarding_dismissed FROM user_preference");
  const pref = preference.rows[0];
  const members = await client.query<{ id: string; display_name: string; role: string }>(
    "SELECT id, display_name, role FROM membership WHERE state = 'active' ORDER BY created_at",
  );
  const form = await client.query<{ public_id: string }>("SELECT public_id FROM form_source");
  const leads = await client.query<LeadRow>(
    `SELECT id, name, service, source, contact, owner_membership_id, description, lifecycle, due_at, created_at,
            first_attempt_at, first_success_at, won_at, won_amount_minor, qualification, stage,
            opportunity_value_minor, stage_reason, version, created_by_user,
            hours_start_at_receipt, hours_end_at_receipt
     FROM lead ORDER BY created_at DESC`,
  );
  const activities = await client.query<ActivityRow>(
    "SELECT id, lead_id, kind, body, notes, at, by_user, operation_id FROM lead_activity ORDER BY at ASC, id ASC",
  );
  const digests = await client.query<{ operation_id: string; digest: string }>(
    "SELECT operation_id, digest FROM idempotency",
  );
  const events = new Map<string, Activity[]>();
  for (const row of activities.rows) {
    const list = events.get(row.lead_id) ?? [];
    list.push({
      id: row.id,
      kind: row.kind,
      text: row.body,
      notes: row.notes ?? undefined,
      at: iso(row.at) ?? new Date(0).toISOString(),
      byUser: row.by_user,
      operationId: row.operation_id ?? undefined,
    });
    events.set(row.lead_id, list);
  }
  return {
    schemaVersion: 1,
    businessName: organization.name,
    timezone: TIMEZONE,
    hoursStart: organization.hours_start,
    hoursEnd: organization.hours_end,
    responseTargetMinutes: organization.response_target_minutes,
    profileSaved: organization.profile_saved,
    hoursSaved: organization.hours_saved,
    formConfigured: organization.form_configured,
    palette: pref?.palette ?? DEFAULT_PALETTE,
    railCompact: pref?.rail_compact ?? false,
    onboardingDismissed: pref?.onboarding_dismissed ?? false,
    leads: leads.rows.map((row) => ({
      id: row.id,
      name: row.name,
      service: row.service,
      source: row.source,
      contact: row.contact,
      ownerId: row.owner_membership_id ?? "",
      description: row.description,
      lifecycle: row.lifecycle,
      dueAt: iso(row.due_at),
      createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
      firstAttemptAt: iso(row.first_attempt_at),
      firstSuccessAt: iso(row.first_success_at),
      wonAt: iso(row.won_at),
      wonAmountMinor: row.won_amount_minor,
      qualification: row.qualification,
      stage: row.stage,
      opportunityValueMinor: row.opportunity_value_minor,
      stageReason: row.stage_reason,
      version: row.version,
      createdByUser: row.created_by_user,
      hoursStartAtReceipt: row.hours_start_at_receipt,
      hoursEndAtReceipt: row.hours_end_at_receipt,
      events: events.get(row.id) ?? [],
    })),
    members: members.rows.map((row): Member => ({
      id: row.id,
      name: row.display_name,
      role: row.role === "owner" ? "Owner" : "Member",
    })),
    operationDigests: Object.fromEntries(digests.rows.map((row) => [row.operation_id, row.digest])),
    publicFormId: form.rows[0]?.public_id ?? null,
  };
}

async function saveWorkspace(client: PoolClient, state: DemoState): Promise<void> {
  await client.query(
    `UPDATE organization
        SET name = $1, hours_start = $2, hours_end = $3, response_target_minutes = $4,
            profile_saved = $5, hours_saved = $6, form_configured = $7
      WHERE id = private.current_org()`,
    [
      state.businessName,
      state.hoursStart,
      state.hoursEnd,
      state.responseTargetMinutes,
      state.profileSaved,
      state.hoursSaved,
      state.formConfigured,
    ],
  );
  await client.query(
    `UPDATE user_preference
        SET palette = $1, rail_compact = $2, onboarding_dismissed = $3
      WHERE user_id = private.current_user_id()`,
    [state.palette, state.railCompact, state.onboardingDismissed],
  );
  await client.query("UPDATE form_source SET enabled = $1", [state.formConfigured]);
  for (const lead of state.leads) {
    await client.query(
      `INSERT INTO lead (
         id, organization_id, name, service, source, contact, contact_key, owner_membership_id, description,
         lifecycle, due_at, created_at, first_attempt_at, first_success_at, won_at, won_amount_minor,
         qualification, stage, opportunity_value_minor, stage_reason, version,
         created_by_user, hours_start_at_receipt, hours_end_at_receipt
       )
       SELECT $1, private.current_org(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         service = EXCLUDED.service,
         source = EXCLUDED.source,
         contact = EXCLUDED.contact,
         contact_key = EXCLUDED.contact_key,
         owner_membership_id = EXCLUDED.owner_membership_id,
         description = EXCLUDED.description,
         lifecycle = EXCLUDED.lifecycle,
         due_at = EXCLUDED.due_at,
         first_attempt_at = EXCLUDED.first_attempt_at,
         first_success_at = EXCLUDED.first_success_at,
         won_at = EXCLUDED.won_at,
         won_amount_minor = EXCLUDED.won_amount_minor,
         qualification = EXCLUDED.qualification,
         stage = EXCLUDED.stage,
         opportunity_value_minor = EXCLUDED.opportunity_value_minor,
         stage_reason = EXCLUDED.stage_reason,
         version = EXCLUDED.version,
         created_by_user = EXCLUDED.created_by_user`,
      [
        lead.id,
        lead.name,
        lead.service,
        lead.source,
        lead.contact,
        normalizeContact(lead.contact),
        lead.ownerId || null,
        lead.description,
        lead.lifecycle,
        lead.dueAt,
        lead.createdAt,
        lead.firstAttemptAt,
        lead.firstSuccessAt,
        lead.wonAt,
        lead.wonAmountMinor,
        lead.qualification,
        lead.stage,
        lead.opportunityValueMinor,
        lead.stageReason,
        lead.version,
        lead.createdByUser,
        lead.hoursStartAtReceipt,
        lead.hoursEndAtReceipt,
      ],
    );
    for (const event of lead.events) {
      await client.query(
        `INSERT INTO lead_activity (id, organization_id, lead_id, kind, body, notes, at, by_user, operation_id)
         SELECT $1, private.current_org(), $2, $3, $4, $5, $6, $7, $8
         WHERE NOT EXISTS (SELECT 1 FROM lead_activity WHERE id = $1)`,
        [event.id, lead.id, event.kind, event.text, event.notes ?? null, event.at, event.byUser, event.operationId ?? null],
      );
    }
    await syncFollowUp(client, lead);
  }
  for (const [operationId, digest] of Object.entries(state.operationDigests)) {
    await client.query(
      `INSERT INTO idempotency (organization_id, operation_id, digest)
       SELECT private.current_org(), $1, $2
       ON CONFLICT DO NOTHING`,
      [operationId, digest],
    );
  }
}

async function syncFollowUp(client: PoolClient, lead: Lead): Promise<void> {
  const current = await client.query<{ due_at: Date }>(
    "SELECT due_at FROM follow_up WHERE lead_id = $1 AND state = 'active'",
    [lead.id],
  );
  const existing = current.rows[0] ? iso(current.rows[0].due_at) : null;
  if (!lead.dueAt) {
    if (existing) {
      await client.query("UPDATE follow_up SET state = 'cancelled' WHERE lead_id = $1 AND state = 'active'", [lead.id]);
    }
    return;
  }
  if (existing === lead.dueAt) return;
  if (existing) {
    await client.query("UPDATE follow_up SET state = 'cancelled' WHERE lead_id = $1 AND state = 'active'", [lead.id]);
  }
  await client.query(
    `INSERT INTO follow_up (id, organization_id, lead_id, due_at, state)
     SELECT gen_random_uuid(), private.current_org(), $1, $2, 'active'`,
    [lead.id, lead.dueAt],
  );
}

export async function applyWorkspaceAction(
  client: PoolClient,
  session: BoundSession,
  action: DemoAction,
  operationId: string,
  requestId: string,
  now = new Date(),
): Promise<WorkspaceResult> {
  await client.query("SELECT id FROM organization WHERE id = private.current_org() FOR UPDATE");
  const state = await loadWorkspace(client);
  if (session.role !== "owner" && OWNER_ONLY.has(action.type)) {
    return { ok: false, status: 403, message: "Only an owner can change that.", state };
  }
  const result = applyDemo(state, action, { now, operationId, nextId: () => randomUUID() });
  if (!result.ok) {
    return { ok: false, status: 422, message: result.message, field: result.field, state: result.state };
  }
  await saveWorkspace(client, result.state);
  const target = "leadId" in action ? action.leadId : null;
  await client.query(
    `INSERT INTO audit_event (organization_id, actor_user_id, action, target_id, request_id)
     SELECT private.current_org(), private.current_user_id(), $1, $2, $3`,
    [action.type, target, requestId],
  );
  return { ok: true, status: 200, message: result.message, state: result.state };
}
