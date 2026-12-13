import { guardScanUrl } from "@/domain/expansion";
import { isAttention } from "@/domain/queue";
import type { ContactMethod, DemoState, ProspectStatus } from "@/domain/types";
import { METHODS } from "@/domain/types";

function contactProblem(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a phone number or email.";
  if (trimmed.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "Enter a valid email address.";
    return null;
  }
  if (trimmed.replace(/\D/g, "").length < 7) return "Enter a phone number or email.";
  return null;
}

export const OFFLINE_LEAD_KEY = "activlead-offline-queue";
export const OFFLINE_CONTACT_KEY = "activlead-offline-contacts";
export const OFFLINE_SEEN_KEY = "activlead-offline-seen";

export const PROSPECT_STATUSES = ["pending", "reviewed", "approved", "rejected"] as const;
export const AD_PLATFORMS = ["Google", "Meta", "Other"] as const;
export type AdPlatform = (typeof AD_PLATFORMS)[number];

export function attentionCount(state: DemoState, now: Date): number {
  return state.leads.filter((lead) => isAttention(lead, now, state.timezone)).length;
}

export function brandHeading(whiteLabel: boolean, publicLabel: string): string | null {
  const label = publicLabel.trim();
  if (!whiteLabel || label.length < 2 || label.length > 80) return null;
  return label;
}

export function summarizePwa(html: string): { manifest: boolean; worker: boolean; note: string } {
  const sample = html.slice(0, 65536);
  const manifest = /rel\s*=\s*["']?manifest["']?/i.test(sample);
  const worker = /serviceWorker\s*\.\s*register\s*\(/i.test(sample);
  const note = `PWA check. Manifest link: ${manifest ? "yes" : "no"}. Service worker registration: ${worker ? "yes" : "no"}. The page was not executed.`;
  return { manifest, worker, note };
}

export function prospectDraft(input: { name: string; website: string; note: string }):
  | { ok: true; name: string; website: string; note: string }
  | { ok: false; message: string } {
  const name = input.name.trim();
  const website = input.website.trim();
  const note = input.note.trim();
  if (name.length < 2 || name.length > 120) return { ok: false, message: "Enter the business name." };
  if (website) {
    const guarded = guardScanUrl(website);
    if (!guarded.ok) return { ok: false, message: "Enter a public https website, or leave it blank." };
  }
  if (note.length > 280) return { ok: false, message: "Use 280 characters or fewer for the note." };
  return { ok: true, name, website, note };
}

export function prospectTransition(from: ProspectStatus, to: ProspectStatus): { ok: true } | { ok: false; message: string } {
  if (from === "approved" || from === "rejected") return { ok: false, message: "This prospect is already finished." };
  if (to === "approved") return { ok: false, message: "Review the prospect, then convert it to an inquiry." };
  if (from === "pending" && (to === "reviewed" || to === "rejected")) return { ok: true };
  if (from === "reviewed" && to === "rejected") return { ok: true };
  return { ok: false, message: "That prospect status is not available." };
}

export function enrichmentDraft(input: { company: string; city: string; website: string }):
  | { ok: true; company: string; city: string; website: string }
  | { ok: false; message: string } {
  const company = input.company.trim();
  const city = input.city.trim();
  const website = input.website.trim();
  if (!company && !city && !website) return { ok: false, message: "Enter a company, city, or website you already know." };
  if (company.length > 120 || city.length > 80 || website.length > 200) {
    return { ok: false, message: "Shorten the enrichment details." };
  }
  if (website) {
    const guarded = guardScanUrl(website);
    if (!guarded.ok) return { ok: false, message: "Enter a public https website, or leave it blank." };
  }
  return { ok: true, company, city, website };
}

export function missedCallDraft(phone: string): { ok: true; contact: string } | { ok: false; message: string } {
  const error = contactProblem(phone);
  if (error) return { ok: false, message: error };
  if (phone.includes("@")) return { ok: false, message: "Enter the phone number from the missed call." };
  return { ok: true, contact: phone.trim() };
}

export function adLeadDraft(input: { name: string; contact: string; platform: string }):
  | { ok: true; name: string; contact: string; platform: AdPlatform; description: string }
  | { ok: false; message: string } {
  const name = input.name.trim();
  const platform = AD_PLATFORMS.find((item) => item === input.platform);
  if (name.length < 2 || name.length > 120) return { ok: false, message: "Enter the customer name." };
  const contact = contactProblem(input.contact);
  if (contact) return { ok: false, message: contact };
  if (!platform) return { ok: false, message: "Choose an advertising platform." };
  return {
    ok: true,
    name,
    contact: input.contact.trim(),
    platform,
    description: `Recorded by hand from ${platform}. The ad account is not connected.`,
  };
}

export type OfflineContactItem = {
  idempotencyKey: string;
  expiresAt: string;
  leadId: string;
  expectedVersion: number;
  method: ContactMethod;
  outcome: string;
  notes: string;
  dueLocal: string;
  overrideHours: boolean;
};

export function acceptOfflineContact(item: OfflineContactItem, now: Date, seen: string[]): { ok: true } | { ok: false; message: string } {
  if (seen.includes(item.idempotencyKey)) return { ok: false, message: "This offline contact was already saved." };
  if (new Date(item.expiresAt).getTime() <= now.getTime()) return { ok: false, message: "This offline contact expired. Enter it again." };
  if (!item.leadId || !Number.isInteger(item.expectedVersion)) return { ok: false, message: "This offline contact is missing the customer." };
  if (!(METHODS as readonly string[]).includes(item.method)) return { ok: false, message: "Choose a contact method." };
  if (!item.outcome.trim()) return { ok: false, message: "Choose what happened." };
  if (!item.dueLocal) return { ok: false, message: "Enter the follow-up time." };
  return { ok: true };
}
