import type { DemoAction, LeadInput, ContactInput, ScheduleInput, TerminalInput } from "@/domain/reduce";
import { PALETTES, METHODS } from "@/domain/types";
import type { ContactMethod, PaletteId } from "@/domain/types";

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function keys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.length > max) return null;
  return value;
}

function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function leadInput(value: unknown): LeadInput | null {
  const input = record(value);
  if (!input || !keys(input, ["name", "contact", "service", "source", "description", "ownerId", "dueLocal", "overrideHours"])) {
    return null;
  }
  const name = text(input.name, 120);
  const contact = text(input.contact, 200);
  const service = text(input.service, 160);
  const source = text(input.source, 80);
  const description = text(input.description, 2000);
  const ownerId = text(input.ownerId, 80);
  const dueLocal = text(input.dueLocal, 40);
  const overrideHours = bool(input.overrideHours);
  if (!name || !contact || !service || !source || description === null || !ownerId || dueLocal === null || overrideHours === null) {
    return null;
  }
  return { name, contact, service, source, description, ownerId, dueLocal, overrideHours };
}

function scheduleInput(value: unknown): ScheduleInput | null {
  const input = record(value);
  if (!input || !keys(input, ["dueLocal", "overrideHours"])) return null;
  const dueLocal = text(input.dueLocal, 40);
  const overrideHours = bool(input.overrideHours);
  if (dueLocal === null || overrideHours === null) return null;
  return { dueLocal, overrideHours };
}

function contactInput(value: unknown): ContactInput | null {
  const input = record(value);
  if (!input || !keys(input, ["method", "outcome", "notes", "next", "dueLocal", "overrideHours", "amount", "reason"])) {
    return null;
  }
  const method = text(input.method, 20);
  const outcome = text(input.outcome, 80);
  const notes = text(input.notes, 2000);
  const next = text(input.next, 20);
  const dueLocal = text(input.dueLocal, 40);
  const overrideHours = bool(input.overrideHours);
  const amount = text(input.amount, 20);
  const reason = text(input.reason, 200);
  if (
    !method ||
    !(METHODS as readonly string[]).includes(method) ||
    outcome === null ||
    notes === null ||
    (next !== "schedule" && next !== "won" && next !== "lost" && next !== "closed") ||
    dueLocal === null ||
    overrideHours === null ||
    amount === null ||
    reason === null
  ) {
    return null;
  }
  return { method: method as ContactMethod, outcome, notes, next, dueLocal, overrideHours, amount, reason };
}

function terminalInput(value: unknown): TerminalInput | null {
  const input = record(value);
  if (!input || !keys(input, ["action", "amount", "reason", "confirmed"])) return null;
  const action = text(input.action, 20);
  const amount = text(input.amount, 20);
  const reason = text(input.reason, 200);
  const confirmed = bool(input.confirmed);
  if ((action !== "won" && action !== "lost" && action !== "closed") || amount === null || reason === null || confirmed === null) {
    return null;
  }
  return { action, amount, reason, confirmed };
}

export function parseWorkspaceAction(value: unknown): DemoAction | null {
  const action = record(value);
  if (!action || typeof action.type !== "string") return null;
  switch (action.type) {
    case "save-profile": {
      if (!keys(action, ["type", "businessName"])) return null;
      const businessName = text(action.businessName, 80);
      return businessName === null ? null : { type: "save-profile", businessName };
    }
    case "save-hours": {
      if (!keys(action, ["type", "start", "end", "responseTargetMinutes"])) return null;
      const start = text(action.start, 5);
      const end = text(action.end, 5);
      const responseTargetMinutes = action.responseTargetMinutes;
      if (!start || !end || typeof responseTargetMinutes !== "number") return null;
      return { type: "save-hours", start, end, responseTargetMinutes };
    }
    case "save-form": {
      if (!keys(action, ["type", "configured"])) return null;
      const configured = bool(action.configured);
      return configured === null ? null : { type: "save-form", configured };
    }
    case "set-palette": {
      if (!keys(action, ["type", "palette"])) return null;
      const palette = text(action.palette, 20);
      if (!palette || !(PALETTES as readonly string[]).includes(palette)) return null;
      return { type: "set-palette", palette: palette as PaletteId };
    }
    case "set-rail": {
      if (!keys(action, ["type", "compact"])) return null;
      const compact = bool(action.compact);
      return compact === null ? null : { type: "set-rail", compact };
    }
    case "set-appearance": {
      if (!keys(action, ["type", "mode"])) return null;
      return action.mode === "light" || action.mode === "dark" ? { type: "set-appearance", mode: action.mode } : null;
    }
    case "set-offline":
    case "set-push": {
      if (!keys(action, ["type", "enabled"])) return null;
      const enabled = bool(action.enabled);
      if (enabled === null) return null;
      return action.type === "set-offline" ? { type: "set-offline", enabled } : { type: "set-push", enabled };
    }
    case "set-mailbox": {
      if (!keys(action, ["type", "mailbox"])) return null;
      const mailbox = text(action.mailbox, 200);
      return mailbox === null ? null : { type: "set-mailbox", mailbox };
    }
    case "set-brand": {
      if (!keys(action, ["type", "whiteLabel", "publicLabel"])) return null;
      const whiteLabel = bool(action.whiteLabel);
      const publicLabel = text(action.publicLabel, 80);
      if (whiteLabel === null || publicLabel === null) return null;
      return { type: "set-brand", whiteLabel, publicLabel };
    }
    case "save-prospect": {
      if (!keys(action, ["type", "name", "website", "note"])) return null;
      const name = text(action.name, 120);
      const website = text(action.website, 200);
      const note = text(action.note, 280);
      if (!name || website === null || note === null) return null;
      return { type: "save-prospect", name, website, note };
    }
    case "set-prospect": {
      if (!keys(action, ["type", "id", "status"])) return null;
      const id = text(action.id, 80);
      if (!id || (action.status !== "reviewed" && action.status !== "rejected")) return null;
      return { type: "set-prospect", id, status: action.status };
    }
    case "convert-prospect": {
      if (!keys(action, ["type", "id", "contact", "service"])) return null;
      const id = text(action.id, 80);
      const contact = text(action.contact, 200);
      const service = text(action.service, 160);
      if (!id || !contact || !service) return null;
      return { type: "convert-prospect", id, contact, service };
    }
    case "save-enrichment": {
      if (!keys(action, ["type", "leadId", "company", "city", "website"])) return null;
      const leadId = text(action.leadId, 80);
      const company = text(action.company, 120);
      const city = text(action.city, 80);
      const website = text(action.website, 200);
      if (!leadId || company === null || city === null || website === null) return null;
      return { type: "save-enrichment", leadId, company, city, website };
    }
    case "add-missed-call": {
      if (!keys(action, ["type", "phone"])) return null;
      const phone = text(action.phone, 40);
      return phone ? { type: "add-missed-call", phone } : null;
    }
    case "add-ad-lead": {
      if (!keys(action, ["type", "name", "contact", "platform"])) return null;
      const name = text(action.name, 120);
      const contact = text(action.contact, 200);
      const platform = text(action.platform, 20);
      if (!name || !contact || !platform) return null;
      return { type: "add-ad-lead", name, contact, platform };
    }
    case "save-campaign": {
      if (!keys(action, ["type", "name", "source", "costMinor"])) return null;
      const name = text(action.name, 80);
      const source = text(action.source, 80);
      const costMinor = action.costMinor === null ? null : action.costMinor;
      if (!name || !source || (costMinor !== null && typeof costMinor !== "number")) return null;
      return { type: "save-campaign", name, source, costMinor };
    }
    case "record-consent": {
      if (!keys(action, ["type", "contact", "purpose", "granted"])) return null;
      const contact = text(action.contact, 200);
      const granted = bool(action.granted);
      if (!contact || granted === null || (action.purpose !== "inquiry" && action.purpose !== "marketing")) return null;
      return { type: "record-consent", contact, purpose: action.purpose, granted };
    }
    case "suppress-contact": {
      if (!keys(action, ["type", "contact", "reason"])) return null;
      const contact = text(action.contact, 200);
      const reason = text(action.reason, 200);
      if (!contact || reason === null) return null;
      return { type: "suppress-contact", contact, reason };
    }
    case "save-estimate": {
      if (!keys(action, ["type", "leadId", "laborMinor", "materialsMinor", "note"])) return null;
      const leadId = text(action.leadId, 80);
      const note = text(action.note, 280);
      if (!leadId || note === null || typeof action.laborMinor !== "number" || typeof action.materialsMinor !== "number") return null;
      return { type: "save-estimate", leadId, laborMinor: action.laborMinor, materialsMinor: action.materialsMinor, note };
    }
    case "record-scan": {
      if (!keys(action, ["type", "url", "status", "note"])) return null;
      const url = text(action.url, 300);
      const note = text(action.note, 280);
      if (!url || note === null || (action.status !== "recorded" && action.status !== "blocked")) return null;
      return { type: "record-scan", url, status: action.status, note };
    }
    case "record-discovery": {
      if (!keys(action, ["type", "externalProjectId", "eventType", "summary", "signed"])) return null;
      const externalProjectId = text(action.externalProjectId, 80);
      const eventType = text(action.eventType, 40);
      const summary = text(action.summary, 280);
      const signed = bool(action.signed);
      if (!externalProjectId || !eventType || summary === null || signed === null) return null;
      return { type: "record-discovery", externalProjectId, eventType, summary, signed };
    }
    case "dismiss-onboarding":
      return keys(action, ["type"]) ? { type: "dismiss-onboarding" } : null;
    case "resume-onboarding":
      return keys(action, ["type"]) ? { type: "resume-onboarding" } : null;
    case "add-lead": {
      if (!keys(action, ["type", "input"])) return null;
      const input = leadInput(action.input);
      return input ? { type: "add-lead", input } : null;
    }
    case "edit-lead":
    case "reassign":
    case "record-contact":
    case "reschedule":
    case "set-terminal":
    case "reopen":
    case "set-pipeline":
    case "set-score":
      return versioned(action);
    default:
      return null;
  }
}

function scorePart(value: unknown, max: number): number | null | undefined {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > max) return undefined;
  return value;
}

function versioned(action: Record<string, unknown>): DemoAction | null {
  const leadId = text(action.leadId, 80);
  const expectedVersion = action.expectedVersion;
  if (!leadId || typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion)) return null;
  if (action.type === "reassign") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "ownerId"])) return null;
    const ownerId = text(action.ownerId, 80);
    return ownerId ? { type: "reassign", leadId, expectedVersion, ownerId } : null;
  }
  if (action.type === "edit-lead") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "input"])) return null;
    const input = leadInput(action.input);
    return input ? { type: "edit-lead", leadId, expectedVersion, input } : null;
  }
  if (action.type === "record-contact") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "input"])) return null;
    const input = contactInput(action.input);
    return input ? { type: "record-contact", leadId, expectedVersion, input } : null;
  }
  if (action.type === "reschedule" || action.type === "reopen") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "input"])) return null;
    const input = scheduleInput(action.input);
    if (!input) return null;
    return action.type === "reopen"
      ? { type: "reopen", leadId, expectedVersion, input }
      : { type: "reschedule", leadId, expectedVersion, input };
  }
  if (action.type === "set-pipeline") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "input"])) return null;
    const input = record(action.input);
    if (!input || !keys(input, ["qualification", "stage", "value", "reason"])) return null;
    const qualification = text(input.qualification, 20);
    const stage = text(input.stage, 20);
    const value = text(input.value, 20);
    const reason = text(input.reason, 500);
    if (!qualification || stage === null || value === null || reason === null) return null;
    if (qualification !== "Unreviewed" && qualification !== "Qualified" && qualification !== "Disqualified" && qualification !== "Nurture") return null;
    if (stage !== "" && stage !== "Discovery" && stage !== "Proposal" && stage !== "Negotiation" && stage !== "Won" && stage !== "Lost") return null;
    return { type: "set-pipeline", leadId, expectedVersion, input: { qualification, stage, value, reason } };
  }
  if (action.type === "set-score") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "evidence"])) return null;
    const evidence = record(action.evidence);
    if (!evidence || !keys(evidence, ["service", "budget", "need", "authority", "urgency", "engagement"])) return null;
    const score = {
      service: scorePart(evidence.service, 25),
      budget: scorePart(evidence.budget, 20),
      need: scorePart(evidence.need, 20),
      authority: scorePart(evidence.authority, 15),
      urgency: scorePart(evidence.urgency, 10),
      engagement: scorePart(evidence.engagement, 10),
    };
    if (Object.values(score).some((item) => item === undefined)) return null;
    return { type: "set-score", leadId, expectedVersion, evidence: score as { service: number | null; budget: number | null; need: number | null; authority: number | null; urgency: number | null; engagement: number | null } };
  }
  if (action.type === "set-terminal") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "input"])) return null;
    const input = terminalInput(action.input);
    return input ? { type: "set-terminal", leadId, expectedVersion, input } : null;
  }
  return null;
}
