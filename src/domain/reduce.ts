import { createFixtures, memberName } from "@/domain/fixtures";
import { isOutsideBusinessHours, parseHourMinute, zonedWallTimeToUtc } from "@/domain/time";
import { contactKey, discoveryEvent, quoteTotal, scoreInput } from "@/domain/expansion";
import { adLeadDraft, enrichmentDraft, missedCallDraft, prospectDraft, prospectTransition } from "@/domain/remaining";
import type { ApplyResult, ContactMethod, DemoState, Lead, Lifecycle, Qualification, ScoreEvidence, Stage } from "@/domain/types";
import { PALETTES, QUALIFICATIONS, SOURCES, STAGES, isOpenStage, isSuccessOutcome, isTerminal, outcomesFor } from "@/domain/types";
import type { PaletteId } from "@/domain/types";

export type Meta = { now: Date; operationId: string; nextId: () => string };

export type ContactInput = {
  method: ContactMethod;
  outcome: string;
  notes: string;
  next: "schedule" | "won" | "lost" | "closed";
  dueLocal: string;
  overrideHours: boolean;
  amount: string;
  reason: string;
};

export type ScheduleInput = { dueLocal: string; overrideHours: boolean };

export type LeadInput = {
  name: string;
  contact: string;
  service: string;
  source: string;
  description: string;
  ownerId: string;
  dueLocal: string;
  overrideHours: boolean;
};

export type PipelineInput = {
  qualification: Qualification;
  stage: Stage | "";
  value: string;
  reason: string;
};

export type TerminalInput = {
  action: "won" | "lost" | "closed";
  amount: string;
  reason: string;
  confirmed: boolean;
};

export type DemoAction =
  | { type: "save-profile"; businessName: string }
  | { type: "save-hours"; start: string; end: string; responseTargetMinutes: number }
  | { type: "save-form"; configured: boolean }
  | { type: "set-palette"; palette: PaletteId }
  | { type: "set-rail"; compact: boolean }
  | { type: "dismiss-onboarding" }
  | { type: "resume-onboarding" }
  | { type: "add-lead"; input: LeadInput }
  | { type: "edit-lead"; leadId: string; expectedVersion: number; input: LeadInput }
  | { type: "reassign"; leadId: string; expectedVersion: number; ownerId: string }
  | { type: "record-contact"; leadId: string; expectedVersion: number; input: ContactInput }
  | { type: "reschedule"; leadId: string; expectedVersion: number; input: ScheduleInput }
  | { type: "set-terminal"; leadId: string; expectedVersion: number; input: TerminalInput }
  | { type: "set-pipeline"; leadId: string; expectedVersion: number; input: PipelineInput }
  | { type: "reopen"; leadId: string; expectedVersion: number; input: ScheduleInput }
  | { type: "set-appearance"; mode: "light" | "dark" }
  | { type: "save-campaign"; name: string; source: string; costMinor: number | null }
  | { type: "record-consent"; contact: string; purpose: "inquiry" | "marketing"; granted: boolean }
  | { type: "suppress-contact"; contact: string; reason: string }
  | { type: "set-score"; leadId: string; expectedVersion: number; evidence: ScoreEvidence }
  | { type: "save-estimate"; leadId: string; laborMinor: number; materialsMinor: number; note: string }
  | { type: "record-scan"; url: string; status: "recorded" | "blocked"; note: string }
  | { type: "record-discovery"; externalProjectId: string; eventType: string; summary: string; signed: boolean }
  | { type: "set-offline"; enabled: boolean }
  | { type: "set-push"; enabled: boolean }
  | { type: "set-mailbox"; mailbox: string }
  | { type: "save-prospect"; name: string; website: string; note: string }
  | { type: "set-prospect"; id: string; status: "reviewed" | "rejected" }
  | { type: "convert-prospect"; id: string; contact: string; service: string }
  | { type: "save-enrichment"; leadId: string; company: string; city: string; website: string }
  | { type: "set-brand"; whiteLabel: boolean; publicLabel: string }
  | { type: "add-missed-call"; phone: string }
  | { type: "add-ad-lead"; name: string; contact: string; platform: string };

const fail = (state: DemoState, message: string, field?: string): ApplyResult => ({ ok: false, state, message, field });
const ok = (state: DemoState, message: string): ApplyResult => ({ ok: true, state, message });

function digest(action: DemoAction): string {
  return JSON.stringify(action);
}

function claimOperation(state: DemoState, action: DemoAction, operationId: string): ApplyResult | null {
  const previous = state.operationDigests[operationId];
  const next = digest(action);
  if (!previous) return null;
  if (previous === next) return ok(state, "Already saved.");
  return fail(state, "This save was already used for a different change.");
}

function withOperation(state: DemoState, action: DemoAction, operationId: string): DemoState {
  return { ...state, operationDigests: { ...state.operationDigests, [operationId]: digest(action) } };
}

function findLead(state: DemoState, leadId: string): Lead | undefined {
  return state.leads.find((lead) => lead.id === leadId);
}

function replaceLead(state: DemoState, lead: Lead): DemoState {
  return { ...state, leads: state.leads.map((item) => (item.id === lead.id ? lead : item)) };
}

function versionGuard(state: DemoState, leadId: string, expectedVersion: number): ApplyResult | Lead {
  const lead = findLead(state, leadId);
  if (!lead) return fail(state, "That customer is not in this workspace.");
  if (lead.version !== expectedVersion) {
    return fail(state, "This customer was updated. Review the latest details, then save again.");
  }
  return lead;
}

export function normalizeContact(value: string): string {
  const trimmed = value.trim();
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, "");
  return digits;
}

export function contactError(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a phone number or email.";
  if (trimmed.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "Enter a valid email address.";
    return null;
  }
  if (trimmed.replace(/\D/g, "").length < 7) return "Enter a phone number or email.";
  return null;
}

export function parseAmount(value: string): { ok: true; minor: number | null } | { ok: false; message: string } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, minor: null };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return { ok: false, message: "Enter a valid dollar amount with up to two decimal places." };
  const [dollars, cents = ""] = trimmed.split(".");
  return { ok: true, minor: Number(dollars) * 100 + Number(cents.padEnd(2, "0")) };
}

function resolveDue(
  state: DemoState,
  dueLocal: string,
  overrideHours: boolean,
  now: Date,
): { ok: true; iso: string } | { ok: false; message: string; field: string } {
  const parsed = zonedWallTimeToUtc(dueLocal, state.timezone);
  if (!parsed.ok) return { ok: false, message: parsed.message, field: "due" };
  if (new Date(parsed.iso).getTime() <= now.getTime()) {
    return { ok: false, message: "Choose a follow-up time in the future.", field: "due" };
  }
  const [start, end] = [parseHourMinute(state.hoursStart), parseHourMinute(state.hoursEnd)];
  if (start === null || end === null) return { ok: false, message: "Business hours are not valid.", field: "due" };
  if (isOutsideBusinessHours(parsed.iso, state.timezone, Math.floor(start / 60), Math.floor(end / 60)) && !overrideHours) {
    return {
      ok: false,
      message: "That time is outside business hours. Confirm it if you still want to schedule it.",
      field: "due",
    };
  }
  return { ok: true, iso: parsed.iso };
}

function duplicate(state: DemoState, name: string, contact: string, exceptId?: string): string | null {
  const key = normalizeContact(contact);
  const match = state.leads.find(
    (lead) =>
      lead.id !== exceptId &&
      lead.name.trim().toLowerCase() === name.trim().toLowerCase() &&
      normalizeContact(lead.contact) === key,
  );
  return match ? `This matches ${match.name}. Open that customer instead of adding a duplicate.` : null;
}

export function applyDemo(state: DemoState, action: DemoAction, meta: Meta): ApplyResult {
  switch (action.type) {
    case "save-profile": {
      const businessName = action.businessName.trim();
      if (!businessName) return fail(state, "Enter the business name.", "businessName");
      if (businessName.length > 80) return fail(state, "Use 80 characters or fewer.", "businessName");
      return ok({ ...state, businessName, profileSaved: true }, "Business profile saved.");
    }
    case "save-hours": {
      const start = parseHourMinute(action.start);
      const end = parseHourMinute(action.end);
      if (start === null || end === null || end <= start) {
        return fail(state, "Enter an opening time that is earlier than the closing time.", "hours");
      }
      if (!Number.isInteger(action.responseTargetMinutes) || action.responseTargetMinutes < 1 || action.responseTargetMinutes > 1440) {
        return fail(state, "Enter a response target between 1 and 1440 minutes.", "target");
      }
      return ok(
        {
          ...state,
          hoursStart: action.start,
          hoursEnd: action.end,
          responseTargetMinutes: action.responseTargetMinutes,
          hoursSaved: true,
        },
        "Business hours saved. Existing follow-ups were left on their current times.",
      );
    }
    case "save-form":
      return ok({ ...state, formConfigured: action.configured }, action.configured ? "Form marked configured." : "Form marked not configured.");
    case "set-palette":
      if (!PALETTES.includes(action.palette)) return fail(state, "Choose a saved palette.");
      return ok({ ...state, palette: action.palette }, "Appearance saved.");
    case "set-appearance":
      if (action.mode !== "light" && action.mode !== "dark") return fail(state, "Choose light or dark.");
      return ok({ ...state, appearanceMode: action.mode }, "Appearance saved.");
    case "set-offline":
      return ok({ ...state, offlineCapture: action.enabled }, action.enabled ? "Offline Quick Add is on for this browser." : "Offline Quick Add is off.");
    case "set-push":
      return ok({ ...state, pushOptIn: action.enabled }, action.enabled ? "Push notices are on. They stay generic." : "Push notices are off.");
    case "set-mailbox": {
      const mailbox = action.mailbox.trim().toLowerCase();
      if (mailbox && !/^[^\s@]+@[^\s@]+$/.test(mailbox)) return fail(state, "Enter the mailbox that may create inquiries.", "mailbox");
      return ok({ ...state, intakeMailbox: mailbox }, mailbox ? "Intake mailbox saved." : "Intake mailbox cleared.");
    }
    case "set-brand": {
      const label = action.publicLabel.trim();
      if (action.whiteLabel && (label.length < 2 || label.length > 80)) return fail(state, "Enter the name customers should see.", "brand");
      return ok({ ...state, whiteLabel: action.whiteLabel, publicLabel: label }, action.whiteLabel ? "Public form name saved." : "Public form uses the standard title.");
    }
    case "save-prospect":
      return saveProspect(state, action, meta);
    case "set-prospect":
      return setProspect(state, action);
    case "save-enrichment":
      return saveEnrichment(state, action);
    case "add-missed-call":
      return addMissedCall(state, action, meta);
    case "add-ad-lead":
      return addAdLead(state, action, meta);
    case "save-campaign":
      return saveCampaign(state, action, meta);
    case "record-consent":
      return recordConsent(state, action, meta);
    case "suppress-contact":
      return suppressContact(state, action);
    case "save-estimate":
      return saveEstimate(state, action, meta);
    case "record-scan":
      return recordScan(state, action, meta);
    case "record-discovery":
      return recordDiscovery(state, action, meta);
    case "set-score":
      return setScore(state, action);
    case "set-rail":
      return ok({ ...state, railCompact: action.compact }, action.compact ? "Navigation collapsed." : "Navigation expanded.");
    case "dismiss-onboarding":
      return ok({ ...state, onboardingDismissed: true }, "Checklist hidden. Resume it from Settings.");
    case "resume-onboarding":
      return ok({ ...state, onboardingDismissed: false }, "Checklist restored.");
    case "add-lead":
    case "edit-lead":
    case "reassign":
    case "record-contact":
    case "reschedule":
    case "set-terminal":
    case "set-pipeline":
    case "reopen":
    case "convert-prospect": {
      const claimed = claimOperation(state, action, meta.operationId);
      if (claimed) return claimed;
      const result = applyMutation(state, action, meta);
      if (!result.ok) return result;
      return { ...result, state: withOperation(result.state, action, meta.operationId) };
    }
    default:
      return fail(state, "That action is not available.");
  }
}

function applyMutation(state: DemoState, action: DemoAction, meta: Meta): ApplyResult {
  if (action.type === "add-lead") return addLead(state, action.input, meta);
  if (action.type === "edit-lead") return editLead(state, action.leadId, action.expectedVersion, action.input, meta);
  if (action.type === "reassign") return reassign(state, action.leadId, action.expectedVersion, action.ownerId, meta);
  if (action.type === "record-contact") return recordContact(state, action.leadId, action.expectedVersion, action.input, meta);
  if (action.type === "reschedule") return reschedule(state, action.leadId, action.expectedVersion, action.input, meta);
  if (action.type === "set-terminal") return setTerminal(state, action.leadId, action.expectedVersion, action.input, meta);
  if (action.type === "set-pipeline") return setPipeline(state, action.leadId, action.expectedVersion, action.input, meta);
  if (action.type === "reopen") return reopen(state, action.leadId, action.expectedVersion, action.input, meta);
  if (action.type === "convert-prospect") return convertProspect(state, action, meta);
  return fail(state, "That action is not available.");
}

function validateLeadFields(state: DemoState, input: LeadInput, exceptId?: string): ApplyResult | null {
  if (!input.name.trim()) return fail(state, "Enter the customer name.", "name");
  if (input.name.trim().length > 120) return fail(state, "Use 120 characters or fewer for the name.", "name");
  const contact = contactError(input.contact);
  if (contact) return fail(state, contact, "contact");
  if (!input.service.trim()) return fail(state, "Enter the service they asked about.", "service");
  if (input.service.trim().length > 120) return fail(state, "Use 120 characters or fewer for the service.", "service");
  if (!(SOURCES as readonly string[]).includes(input.source)) return fail(state, "Choose a source.", "source");
  if (input.description.length > 2000) return fail(state, "Use 2000 characters or fewer for the note.", "description");
  if (!state.members.some((member) => member.id === input.ownerId)) return fail(state, "Choose an owner.", "owner");
  const dup = duplicate(state, input.name, input.contact, exceptId);
  if (dup) return fail(state, dup, "contact");
  return null;
}

function addLead(state: DemoState, input: LeadInput, meta: Meta): ApplyResult {
  if (state.leads.length >= 100) return fail(state, "This workspace holds 100 customers.");
  const invalid = validateLeadFields(state, input);
  if (invalid) return invalid;
  const due = resolveDue(state, input.dueLocal, input.overrideHours, meta.now);
  if (!due.ok) return fail(state, due.message, due.field);
  const at = meta.now.toISOString();
  const lead: Lead = {
    id: meta.nextId(),
    name: input.name.trim(),
    service: input.service.trim(),
    source: input.source,
    contact: input.contact.trim(),
    ownerId: input.ownerId,
    description: input.description.trim(),
    lifecycle: "New",
    dueAt: due.iso,
    createdAt: at,
    firstAttemptAt: null,
    firstSuccessAt: null,
    wonAt: null,
    wonAmountMinor: null,
    qualification: "Unreviewed",
    firstTouchSource: input.source,
    score: { service: null, budget: null, need: null, authority: null, urgency: null, engagement: null },
    stage: null,
    opportunityValueMinor: null,
    stageReason: "",
    version: 1,
    createdByUser: true,
    hoursStartAtReceipt: state.hoursStart,
    hoursEndAtReceipt: state.hoursEnd,
    events: [
      { id: meta.nextId(), kind: "received", text: "Lead received", at, byUser: true },
      { id: meta.nextId(), kind: "assigned", text: `Assigned to ${memberName(state, input.ownerId)}`, at, byUser: true },
      { id: meta.nextId(), kind: "followup", text: "Follow-up scheduled", at, byUser: true },
    ],
  };
  return ok({ ...state, leads: [lead, ...state.leads] }, "Customer added.");
}

function editLead(state: DemoState, leadId: string, expectedVersion: number, input: LeadInput, meta: Meta): ApplyResult {
  const guard = versionGuard(state, leadId, expectedVersion);
  if (!("id" in guard)) return guard;
  const invalid = validateLeadFields(state, input, leadId);
  if (invalid) return invalid;
  let dueIso = guard.dueAt;
  let scheduled = false;
  if (!isTerminal(guard.lifecycle)) {
    const parsed = zonedWallTimeToUtc(input.dueLocal, state.timezone);
    if (!parsed.ok) return fail(state, parsed.message, "due");
    const unchanged = guard.dueAt !== null && new Date(guard.dueAt).getTime() === new Date(parsed.iso).getTime();
    dueIso = parsed.iso;
    if (!unchanged) {
      const due = resolveDue(state, input.dueLocal, input.overrideHours, meta.now);
      if (!due.ok) return fail(state, due.message, due.field);
      dueIso = due.iso;
      scheduled = true;
    }
  }
  const at = meta.now.toISOString();
  const events = [...guard.events, { id: meta.nextId(), kind: "edit" as const, text: "Customer details updated", at, byUser: true }];
  if (scheduled) events.push({ id: meta.nextId(), kind: "followup", text: "Follow-up scheduled", at, byUser: true });
  const lead: Lead = {
    ...guard,
    name: input.name.trim(),
    service: input.service.trim(),
    source: input.source,
    contact: input.contact.trim(),
    ownerId: input.ownerId,
    description: input.description.trim(),
    dueAt: dueIso,
    version: guard.version + 1,
    events,
  };
  return ok(replaceLead(state, lead), "Customer updated.");
}

function reassign(state: DemoState, leadId: string, expectedVersion: number, ownerId: string, meta: Meta): ApplyResult {
  const guard = versionGuard(state, leadId, expectedVersion);
  if (!("id" in guard)) return guard;
  if (isTerminal(guard.lifecycle)) return fail(state, "Reopen this inquiry before assigning a new owner.");
  if (!state.members.some((member) => member.id === ownerId)) return fail(state, "Choose an owner.");
  const at = meta.now.toISOString();
  const lead: Lead = {
    ...guard,
    ownerId,
    version: guard.version + 1,
    events: [
      ...guard.events,
      { id: meta.nextId(), kind: "assigned", text: `Assigned to ${memberName(state, ownerId)}`, at, byUser: true },
    ],
  };
  return ok(replaceLead(state, lead), "Owner updated.");
}

function recordContact(
  state: DemoState,
  leadId: string,
  expectedVersion: number,
  input: ContactInput,
  meta: Meta,
): ApplyResult {
  const guard = versionGuard(state, leadId, expectedVersion);
  if (!("id" in guard)) return guard;
  if (isTerminal(guard.lifecycle)) return fail(state, "This inquiry is closed. Reopen it before recording a new contact.");
  const allowed = outcomesFor(input.method);
  if (!input.outcome) return fail(state, "Choose what happened.", "outcome");
  if (!allowed.includes(input.outcome)) return fail(state, "Choose an outcome for that contact method.", "outcome");
  if (input.notes.length > 2000) return fail(state, "Use 2000 characters or fewer for notes.", "notes");

  let dueAt = guard.dueAt;
  let lifecycle: Lifecycle = guard.lifecycle;
  const success = isSuccessOutcome(input.outcome);
  let wonAt = guard.wonAt;
  let wonAmountMinor = guard.wonAmountMinor;
  let stage = guard.stage;
  let opportunityValueMinor = guard.opportunityValueMinor;
  let stageReason = guard.stageReason;
  const extraEvents: Lead["events"] = [];
  const at = meta.now.toISOString();

  if (input.next === "schedule") {
    const due = resolveDue(state, input.dueLocal, input.overrideHours, meta.now);
    if (!due.ok) return fail(state, due.message, due.field);
    dueAt = due.iso;
    lifecycle = success ? "Contacted" : guard.lifecycle === "New" ? "New" : guard.lifecycle;
    extraEvents.push({ id: meta.nextId(), kind: "followup", text: "Follow-up scheduled", at, byUser: true });
  } else {
    if (input.reason.length > 500) return fail(state, "Use 500 characters or fewer for the reason.", "reason");
    const amount = parseAmount(input.amount);
    if (!amount.ok) return fail(state, amount.message, "amount");
    dueAt = null;
    if (input.next === "won") {
      lifecycle = "Won";
      stage = "Won";
      if (!wonAt) wonAt = at;
      if (amount.minor !== null) {
        wonAmountMinor = amount.minor;
        opportunityValueMinor = amount.minor;
      }
    } else if (input.next === "lost") {
      lifecycle = "Lost";
      stage = "Lost";
      stageReason = input.reason.trim();
    } else {
      lifecycle = "Closed";
      if (isOpenStage(stage)) stage = null;
    }
    extraEvents.push({
      id: meta.nextId(),
      kind: "status",
      text: lifecycle === "Won" ? "Marked won" : lifecycle === "Lost" ? "Marked lost" : "Inquiry closed",
      at,
      notes: input.reason.trim() || undefined,
      byUser: true,
    });
  }

  const lead: Lead = {
    ...guard,
    lifecycle,
    dueAt,
    wonAt,
    wonAmountMinor,
    stage,
    opportunityValueMinor,
    stageReason,
    firstAttemptAt: guard.firstAttemptAt ?? at,
    firstSuccessAt: success ? (guard.firstSuccessAt ?? at) : guard.firstSuccessAt,
    version: guard.version + 1,
    events: [
      ...guard.events,
      {
        id: meta.nextId(),
        kind: "contact",
        text: `${input.method} · ${input.outcome}`,
        at,
        notes: input.notes.trim() || undefined,
        byUser: true,
        operationId: meta.operationId,
      },
      ...extraEvents,
    ],
  };

  const message = success
    ? "Contact saved. This counts as reaching the customer."
    : input.next === "won"
      ? "Contact saved. The inquiry is marked won. This attempt is not a successful contact."
      : "Contact saved. This attempt is not a successful contact.";
  return ok(replaceLead(state, lead), message);
}

function reschedule(state: DemoState, leadId: string, expectedVersion: number, input: ScheduleInput, meta: Meta): ApplyResult {
  const guard = versionGuard(state, leadId, expectedVersion);
  if (!("id" in guard)) return guard;
  if (isTerminal(guard.lifecycle)) return fail(state, "Reopen this inquiry before scheduling a follow-up.");
  const due = resolveDue(state, input.dueLocal, input.overrideHours, meta.now);
  if (!due.ok) return fail(state, due.message, due.field);
  const at = meta.now.toISOString();
  const lead: Lead = {
    ...guard,
    dueAt: due.iso,
    version: guard.version + 1,
    events: [...guard.events, { id: meta.nextId(), kind: "followup", text: "Follow-up rescheduled", at, byUser: true }],
  };
  return ok(replaceLead(state, lead), "Follow-up updated. The previous time was replaced.");
}

function setTerminal(state: DemoState, leadId: string, expectedVersion: number, input: TerminalInput, meta: Meta): ApplyResult {
  const guard = versionGuard(state, leadId, expectedVersion);
  if (!("id" in guard)) return guard;
  if (!input.confirmed) return fail(state, "Confirm this outcome before saving.", "confirmed");
  const amount = parseAmount(input.amount);
  if (!amount.ok) return fail(state, amount.message, "amount");
  if (input.reason.length > 500) return fail(state, "Use 500 characters or fewer for the reason.", "reason");
  const at = meta.now.toISOString();
  const lifecycle: Lifecycle = input.action === "won" ? "Won" : input.action === "lost" ? "Lost" : "Closed";
  const stage = lifecycle === "Won" ? "Won" : lifecycle === "Lost" ? "Lost" : isOpenStage(guard.stage) ? null : guard.stage;
  const lead: Lead = {
    ...guard,
    lifecycle,
    stage,
    stageReason: input.reason.trim() || guard.stageReason,
    opportunityValueMinor: lifecycle === "Won" && amount.minor !== null ? amount.minor : guard.opportunityValueMinor,
    dueAt: null,
    wonAt: lifecycle === "Won" ? (guard.wonAt ?? at) : guard.wonAt,
    wonAmountMinor: lifecycle === "Won" && amount.minor !== null ? amount.minor : guard.wonAmountMinor,
    version: guard.version + 1,
    events: [
      ...guard.events,
      {
        id: meta.nextId(),
        kind: "status",
        text: lifecycle === "Won" ? "Marked won" : lifecycle === "Lost" ? "Marked lost" : "Inquiry closed",
        at,
        notes: input.reason.trim() || undefined,
        byUser: true,
      },
    ],
  };
  return ok(replaceLead(state, lead), `Inquiry marked ${lifecycle.toLowerCase()}. Open follow-ups were cleared.`);
}

function reopen(state: DemoState, leadId: string, expectedVersion: number, input: ScheduleInput, meta: Meta): ApplyResult {
  const guard = versionGuard(state, leadId, expectedVersion);
  if (!("id" in guard)) return guard;
  if (!isTerminal(guard.lifecycle)) return fail(state, "This inquiry is already open.");
  const due = resolveDue(state, input.dueLocal, input.overrideHours, meta.now);
  if (!due.ok) return fail(state, due.message, due.field);
  const at = meta.now.toISOString();
  const lead: Lead = {
    ...guard,
    lifecycle: guard.firstSuccessAt ? "Contacted" : "New",
    stage: guard.stage === "Won" || guard.stage === "Lost" ? null : guard.stage,
    dueAt: due.iso,
    version: guard.version + 1,
    events: [...guard.events, { id: meta.nextId(), kind: "status", text: "Inquiry reopened", at, byUser: true }],
  };
  return ok(replaceLead(state, lead), "Inquiry reopened with a new follow-up.");
}

function setPipeline(state: DemoState, leadId: string, expectedVersion: number, input: PipelineInput, meta: Meta): ApplyResult {
  const guard = versionGuard(state, leadId, expectedVersion);
  if (!("id" in guard)) return guard;
  if (!(QUALIFICATIONS as readonly string[]).includes(input.qualification)) return fail(state, "Choose a qualification.", "qualification");
  if (input.stage !== "" && !(STAGES as readonly string[]).includes(input.stage)) return fail(state, "Choose a pipeline stage.", "stage");
  const amount = parseAmount(input.value);
  if (!amount.ok) return fail(state, amount.message, "value");
  if (input.reason.length > 500) return fail(state, "Use 500 characters or fewer for the reason.", "reason");
  const stage: Stage | null = input.stage === "" ? null : input.stage;
  if (input.qualification === "Disqualified" && !input.reason.trim()) {
    return fail(state, "Enter why this inquiry is disqualified.", "reason");
  }
  if (stage === "Lost" && !input.reason.trim()) return fail(state, "Enter why this opportunity was lost.", "reason");
  if (isOpenStage(stage) && isTerminal(guard.lifecycle)) {
    return fail(state, "Reopen this inquiry before putting it back in the pipeline.");
  }
  const at = meta.now.toISOString();
  let lifecycle = guard.lifecycle;
  let dueAt = guard.dueAt;
  let wonAt = guard.wonAt;
  let wonAmountMinor = guard.wonAmountMinor;
  if (stage === "Won") {
    lifecycle = "Won";
    dueAt = null;
    wonAt = guard.wonAt ?? at;
    if (amount.minor !== null) wonAmountMinor = amount.minor;
  } else if (stage === "Lost") {
    lifecycle = "Lost";
    dueAt = null;
  }
  const lead: Lead = {
    ...guard,
    lifecycle,
    dueAt,
    wonAt,
    wonAmountMinor,
    qualification: input.qualification,
    stage,
    opportunityValueMinor: amount.minor !== null ? amount.minor : guard.opportunityValueMinor,
    stageReason: input.reason.trim(),
    version: guard.version + 1,
    events: [
      ...guard.events,
      {
        id: meta.nextId(),
        kind: "status",
        text: stage ? `Qualification ${input.qualification}. Stage ${stage}.` : `Qualification ${input.qualification}.`,
        at,
        notes: input.reason.trim() || undefined,
        byUser: true,
      },
    ],
  };
  return ok(replaceLead(state, lead), stage ? `Saved in ${stage}.` : "Qualification saved.");
}

function saveProspect(state: DemoState, action: Extract<DemoAction, { type: "save-prospect" }>, meta: Meta): ApplyResult {
  const draft = prospectDraft(action);
  if (!draft.ok) return fail(state, draft.message, "name");
  if (state.prospects.length >= 50) return fail(state, "This workspace holds 50 prospects.");
  return ok({
    ...state,
    prospects: [...state.prospects, { id: meta.nextId(), name: draft.name, website: draft.website, note: draft.note, status: "pending" }],
  }, "Prospect saved for review. It is not an inquiry.");
}

function setProspect(state: DemoState, action: Extract<DemoAction, { type: "set-prospect" }>): ApplyResult {
  const current = state.prospects.find((item) => item.id === action.id);
  if (!current) return fail(state, "That prospect is not in this workspace.");
  const change = prospectTransition(current.status, action.status);
  if (!change.ok) return fail(state, change.message);
  return ok({
    ...state,
    prospects: state.prospects.map((item) => (item.id === current.id ? { ...item, status: action.status } : item)),
  }, action.status === "reviewed" ? "Prospect marked reviewed." : "Prospect rejected. No inquiry was created.");
}

function convertProspect(state: DemoState, action: Extract<DemoAction, { type: "convert-prospect" }>, meta: Meta): ApplyResult {
  const current = state.prospects.find((item) => item.id === action.id);
  if (!current) return fail(state, "That prospect is not in this workspace.");
  if (current.status !== "reviewed") return fail(state, "Review this prospect before it becomes an inquiry.");
  const ownerId = state.members.find((member) => member.role === "Owner")?.id ?? "";
  const added = addLead(state, {
    name: current.name,
    contact: action.contact,
    service: action.service,
    source: "Manual entry",
    description: current.note || "Converted from a reviewed prospect.",
    ownerId,
    dueLocal: "2027-06-15T10:00",
    overrideHours: true,
  }, meta);
  if (!added.ok) return added;
  return ok({
    ...added.state,
    prospects: added.state.prospects.map((item) => (item.id === current.id ? { ...item, status: "approved" } : item)),
  }, "Prospect converted to an inquiry.");
}

function saveEnrichment(state: DemoState, action: Extract<DemoAction, { type: "save-enrichment" }>): ApplyResult {
  if (!state.leads.some((lead) => lead.id === action.leadId)) return fail(state, "That customer is not in this workspace.");
  const draft = enrichmentDraft(action);
  if (!draft.ok) return fail(state, draft.message);
  const next = state.enrichments.filter((item) => item.leadId !== action.leadId);
  return ok({
    ...state,
    enrichments: [...next, { leadId: action.leadId, company: draft.company, city: draft.city, website: draft.website }],
  }, "Details saved. Nothing was looked up.");
}

function addMissedCall(state: DemoState, action: Extract<DemoAction, { type: "add-missed-call" }>, meta: Meta): ApplyResult {
  const draft = missedCallDraft(action.phone);
  if (!draft.ok) return fail(state, draft.message, "contact");
  const ownerId = state.members.find((member) => member.role === "Owner")?.id ?? "";
  const added = addLead(state, {
    name: "Missed call",
    contact: draft.contact,
    service: "Call back",
    source: "Phone",
    description: "Missed call. No message was sent.",
    ownerId,
    dueLocal: "2027-06-15T10:00",
    overrideHours: true,
  }, meta);
  if (!added.ok) return added;
  return ok(added.state, "Missed call saved. No message was sent.");
}

function addAdLead(state: DemoState, action: Extract<DemoAction, { type: "add-ad-lead" }>, meta: Meta): ApplyResult {
  const draft = adLeadDraft(action);
  if (!draft.ok) return fail(state, draft.message, "name");
  const ownerId = state.members.find((member) => member.role === "Owner")?.id ?? "";
  const added = addLead(state, {
    name: draft.name,
    contact: draft.contact,
    service: "Advertising inquiry",
    source: "Advertising",
    description: draft.description,
    ownerId,
    dueLocal: "2027-06-15T10:00",
    overrideHours: true,
  }, meta);
  if (!added.ok) return added;
  return ok(added.state, "Inquiry saved. The ad account was not contacted.");
}

function saveCampaign(state: DemoState, action: Extract<DemoAction, { type: "save-campaign" }>, meta: Meta): ApplyResult {
  const name = action.name.trim();
  if (name.length < 2 || name.length > 80) return fail(state, "Enter a campaign name.", "name");
  if (!(SOURCES as readonly string[]).includes(action.source)) return fail(state, "Choose a source.", "source");
  if (action.costMinor !== null && (!Number.isInteger(action.costMinor) || action.costMinor < 0)) {
    return fail(state, "Enter a cost of zero or more, or leave it blank.", "cost");
  }
  if (state.campaigns.length >= 50) return fail(state, "This workspace holds 50 campaigns.");
  return ok({
    ...state,
    campaigns: [...state.campaigns, { id: meta.nextId(), name, source: action.source, costMinor: action.costMinor }],
  }, "Campaign saved. First-touch source on existing inquiries stays as it was.");
}

function recordConsent(state: DemoState, action: Extract<DemoAction, { type: "record-consent" }>, meta: Meta): ApplyResult {
  const key = contactKey(action.contact);
  if (key.length < 3) return fail(state, "Enter the contact.", "contact");
  return ok({
    ...state,
    consents: [...state.consents, { id: meta.nextId(), contactKey: key, purpose: action.purpose, granted: action.granted, at: meta.now.toISOString() }],
  }, "Consent recorded.");
}

function suppressContact(state: DemoState, action: Extract<DemoAction, { type: "suppress-contact" }>): ApplyResult {
  const key = contactKey(action.contact);
  if (key.length < 3) return fail(state, "Enter the contact to suppress.", "contact");
  const reason = action.reason.trim();
  if (reason.length < 2 || reason.length > 200) return fail(state, "Enter why this contact is suppressed.", "reason");
  const rest = state.suppressions.filter((row) => row.contactKey !== key);
  return ok({ ...state, suppressions: [...rest, { contactKey: key, reason }] }, "Contact suppressed. Later sends stay blocked.");
}

function setScore(state: DemoState, action: Extract<DemoAction, { type: "set-score" }>): ApplyResult {
  const guard = versionGuard(state, action.leadId, action.expectedVersion);
  if (!("id" in guard)) return guard;
  const problem = scoreInput(action.evidence);
  if (problem) return fail(state, problem, "score");
  const lead: Lead = { ...guard, score: action.evidence, version: guard.version + 1 };
  return ok(replaceLead(state, lead), "Score saved. Qualification was not changed.");
}

function saveEstimate(state: DemoState, action: Extract<DemoAction, { type: "save-estimate" }>, meta: Meta): ApplyResult {
  const lead = state.leads.find((item) => item.id === action.leadId);
  if (!lead) return fail(state, "That customer is not in this workspace.");
  const total = quoteTotal(action.laborMinor, action.materialsMinor);
  if (!total.ok) return fail(state, total.message, "amount");
  const note = action.note.trim();
  if (note.length > 280) return fail(state, "Use 280 characters or fewer.", "note");
  return ok({
    ...state,
    estimates: [...state.estimates, { id: meta.nextId(), leadId: lead.id, laborMinor: action.laborMinor, materialsMinor: action.materialsMinor, note }],
  }, "Estimate saved on the worksheet. The inquiry amount was not changed.");
}

function recordScan(state: DemoState, action: Extract<DemoAction, { type: "record-scan" }>, meta: Meta): ApplyResult {
  if (action.url.length > 300 || action.note.length > 280) return fail(state, "That scan note is too long.");
  return ok({
    ...state,
    scans: [...state.scans, { id: meta.nextId(), url: action.url, at: meta.now.toISOString(), status: action.status, note: action.note }],
  }, action.status === "blocked" ? "Scan blocked." : "Scan recorded.");
}

function recordDiscovery(state: DemoState, action: Extract<DemoAction, { type: "record-discovery" }>, meta: Meta): ApplyResult {
  const checked = discoveryEvent(action);
  if (!checked.ok) return fail(state, checked.message);
  return ok({
    ...state,
    discoveries: [...state.discoveries, {
      id: meta.nextId(),
      externalProjectId: action.externalProjectId.trim(),
      eventType: checked.eventType,
      summary: action.summary.trim(),
      at: meta.now.toISOString(),
    }],
  }, "Discovery summary saved.");
}

export function freshFixtures(now: Date): DemoState {
  return createFixtures(now);
}
