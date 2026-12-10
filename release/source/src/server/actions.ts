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
      return versioned(action);
    default:
      return null;
  }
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
  if (action.type === "set-terminal") {
    if (!keys(action, ["type", "leadId", "expectedVersion", "input"])) return null;
    const input = terminalInput(action.input);
    return input ? { type: "set-terminal", leadId, expectedVersion, input } : null;
  }
  return null;
}
