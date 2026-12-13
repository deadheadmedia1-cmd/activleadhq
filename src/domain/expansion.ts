import type { DemoState, DiscoveryKind, Lead, ScoreEvidence } from "@/domain/types";
import { EMPTY_SCORE, SOURCES } from "@/domain/types";

export function contactKey(contact: string): string {
  return contact.trim().toLowerCase().replace(/[^a-z0-9@.+]/g, "");
}

export function isSuppressed(state: DemoState, contact: string): boolean {
  const key = contactKey(contact);
  return key.length > 0 && state.suppressions.some((row) => row.contactKey === key);
}

const SCORE_MAX = { service: 25, budget: 20, need: 20, authority: 15, urgency: 10, engagement: 10 } as const;

export function scoreInquiry(evidence: ScoreEvidence): { total: number; missing: string[]; complete: boolean } {
  const missing: string[] = [];
  let total = 0;
  for (const key of Object.keys(SCORE_MAX) as Array<keyof typeof SCORE_MAX>) {
    const value = evidence[key];
    if (value === null) {
      missing.push(key);
      continue;
    }
    total += value;
  }
  return { total, missing, complete: missing.length === 0 };
}

export function scoreInput(value: ScoreEvidence): string | null {
  for (const key of Object.keys(SCORE_MAX) as Array<keyof typeof SCORE_MAX>) {
    const item = value[key];
    if (item === null) continue;
    if (!Number.isInteger(item) || item < 0 || item > SCORE_MAX[key]) {
      return `Enter ${key} from 0 to ${SCORE_MAX[key]}, or leave it blank.`;
    }
  }
  return null;
}

export type CsvRow = { name: string; contact: string; service: string; source: string };

export function previewCsv(text: string, existing: Lead[]): {
  accepted: CsvRow[];
  rejected: Array<{ line: number; message: string }>;
} {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim().length > 0);
  const accepted: CsvRow[] = [];
  const rejected: Array<{ line: number; message: string }> = [];
  const seen = new Set(existing.map((lead) => contactKey(lead.contact)));
  if (lines.length > 201) {
    return { accepted: [], rejected: [{ line: 1, message: "Use 200 data rows or fewer." }] };
  }
  lines.forEach((line, index) => {
    if (index === 0 && /name/i.test(line) && /contact/i.test(line)) return;
    const cells = splitCsv(line);
    const name = (cells[0] ?? "").trim();
    const contact = (cells[1] ?? "").trim();
    const service = (cells[2] ?? "").trim();
    const source = (cells[3] ?? "").trim();
    const lineNo = index + 1;
    if (!name || !contact || !service) {
      rejected.push({ line: lineNo, message: "Name, contact, and service are required." });
      return;
    }
    if (!(SOURCES as readonly string[]).includes(source)) {
      rejected.push({ line: lineNo, message: "Choose a known source." });
      return;
    }
    const key = contactKey(contact);
    if (seen.has(key)) {
      rejected.push({ line: lineNo, message: "This contact is already listed. It was not imported." });
      return;
    }
    seen.add(key);
    accepted.push({ name, contact, service, source });
  });
  return { accepted, rejected };
}

function splitCsv(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else quoted = !quoted;
      continue;
    }
    if (char === "," && !quoted) {
      cells.push(current);
      current = "";
      continue;
    }
    current += char ?? "";
  }
  cells.push(current);
  return cells;
}

export async function verifyWebhook(input: {
  body: string;
  signature: string | null;
  secret: string;
  nowSeconds: number;
  seenEventIds: string[];
}): Promise<{ ok: true; eventId: string } | { ok: false; message: string }> {
  if (!input.secret || input.secret.length < 16) return { ok: false, message: "The webhook secret is not set." };
  if (!input.signature) return { ok: false, message: "The signature is missing." };
  const parts = Object.fromEntries(input.signature.split(",").map((part) => {
    const [key, value] = part.split("=", 2);
    return [key ?? "", value ?? ""];
  }));
  const timestamp = Number(parts.t);
  const digest = parts.v1 ?? "";
  if (!Number.isFinite(timestamp) || Math.abs(input.nowSeconds - timestamp) > 300) {
    return { ok: false, message: "The webhook timestamp is outside the allowed window." };
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(input.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${input.body}`));
  const expected = [...new Uint8Array(signed)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  if (expected.length !== digest.length) return { ok: false, message: "The webhook signature does not match." };
  let diff = 0;
  for (let index = 0; index < expected.length; index += 1) diff |= expected.charCodeAt(index) ^ digest.charCodeAt(index);
  if (diff !== 0) return { ok: false, message: "The webhook signature does not match." };
  let eventId = "";
  try {
    const parsed = JSON.parse(input.body) as { id?: unknown };
    eventId = typeof parsed.id === "string" ? parsed.id : "";
  } catch {
    return { ok: false, message: "The webhook body was not understood." };
  }
  if (!/^[\w-]{3,80}$/.test(eventId)) return { ok: false, message: "The webhook event id is missing." };
  if (input.seenEventIds.includes(eventId)) return { ok: false, message: "This webhook event was already saved." };
  return { ok: true, eventId };
}

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i;

export function guardScanUrl(raw: string): { ok: true; url: URL } | { ok: false; message: string } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, message: "Enter a public http or https address." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, message: "Only http and https addresses can be scanned." };
  }
  if (url.username || url.password) return { ok: false, message: "Remove the username and password from the address." };
  if (PRIVATE_HOST.test(url.hostname) || isPrivateAddress(url.hostname)) {
    return { ok: false, message: "That address is private. Scan a public site." };
  }
  return { ok: true, url };
}

function isPrivateAddress(host: string): boolean {
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const parts = ipv4.slice(1).map(Number);
    if (parts.some((part) => part > 255)) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  const lower = host.toLowerCase();
  return lower === "::1" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80");
}

export function quoteTotal(laborMinor: number, materialsMinor: number): { ok: true; totalMinor: number } | { ok: false; message: string } {
  if (!Number.isInteger(laborMinor) || !Number.isInteger(materialsMinor) || laborMinor < 0 || materialsMinor < 0) {
    return { ok: false, message: "Enter labor and materials as zero or a positive amount." };
  }
  if (laborMinor > 100_000_00 || materialsMinor > 100_000_00) {
    return { ok: false, message: "Use an amount under $100,000.00." };
  }
  return { ok: true, totalMinor: laborMinor + materialsMinor };
}

export function roiFor(state: DemoState, from: number, to: number): Array<{
  source: string;
  costMinor: number | null;
  wonMinor: number;
  missingCost: boolean;
}> {
  const costs = new Map<string, number | null>();
  for (const campaign of state.campaigns) {
    const current = costs.get(campaign.source);
    if (campaign.costMinor === null) {
      if (current === undefined) costs.set(campaign.source, null);
      continue;
    }
    costs.set(campaign.source, (current ?? 0) + campaign.costMinor);
  }
  const won = new Map<string, number>();
  for (const lead of state.leads) {
    const at = lead.wonAt ? new Date(lead.wonAt).getTime() : NaN;
    if (!Number.isFinite(at) || at < from || at >= to || lead.wonAmountMinor === null) continue;
    const source = lead.firstTouchSource || lead.source;
    won.set(source, (won.get(source) ?? 0) + lead.wonAmountMinor);
  }
  const sources = new Set([...costs.keys(), ...won.keys()]);
  return [...sources].map((source) => {
    const costMinor = costs.has(source) ? costs.get(source) ?? null : null;
    return {
      source,
      costMinor: costMinor ?? null,
      wonMinor: won.get(source) ?? 0,
      missingCost: !costs.has(source) || costs.get(source) === null,
    };
  });
}

const DISCOVERY: DiscoveryKind[] = ["requested", "submitted", "updated", "scope_signed"];

export function discoveryEvent(input: { eventType: string; externalProjectId: string; summary: string; signed: boolean }):
  { ok: true; eventType: DiscoveryKind } | { ok: false; message: string } {
  if (input.eventType === "acknowledged") {
    return { ok: false, message: "An acknowledgment is not a signed scope." };
  }
  if (!DISCOVERY.includes(input.eventType as DiscoveryKind)) return { ok: false, message: "Choose a discovery event." };
  if (input.eventType === "scope_signed" && !input.signed) {
    return { ok: false, message: "Scope signed is only saved when a signature exists." };
  }
  if (!/^[\w-]{3,80}$/.test(input.externalProjectId)) return { ok: false, message: "Enter the external project id." };
  if (input.summary.trim().length < 2 || input.summary.trim().length > 280) {
    return { ok: false, message: "Enter a short summary, 280 characters or fewer." };
  }
  return { ok: true, eventType: input.eventType as DiscoveryKind };
}

export function intakeDecision(state: DemoState, from: string, subject: string): "suppressed" | "unmapped" | "review" | "create" {
  if (!state.intakeMailbox || from.trim().toLowerCase() !== state.intakeMailbox.trim().toLowerCase()) return "unmapped";
  if (isSuppressed(state, from)) return "suppressed";
  const key = contactKey(from);
  const matches = state.leads.filter((lead) => contactKey(lead.contact) === key);
  if (matches.length > 1) return "review";
  if (!subject.trim()) return "review";
  return "create";
}

export function pushCopy(): string {
  return "You have inquiries that need attention.";
}

export type OfflineItem = {
  idempotencyKey: string;
  expiresAt: string;
  name: string;
  contact: string;
  service: string;
  source: string;
};

export function acceptOffline(item: OfflineItem, now: Date, seen: string[]): { ok: true } | { ok: false; message: string } {
  if (seen.includes(item.idempotencyKey)) return { ok: false, message: "This offline inquiry was already saved." };
  if (new Date(item.expiresAt).getTime() <= now.getTime()) return { ok: false, message: "This offline inquiry expired. Enter it again." };
  return { ok: true };
}

export function deliveredLink(path: string, configured: boolean, sent: boolean): { path: string; mailed: boolean } {
  if (configured && sent) return { path: "", mailed: true };
  return { path, mailed: false };
}

export { EMPTY_SCORE };
