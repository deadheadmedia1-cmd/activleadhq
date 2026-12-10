import { generateDraft } from "@/domain/draft";
import type { DraftChannel, DraftLength, DraftMessage, DraftPurpose, DraftTone } from "@/domain/draft";

export type DraftPacket = {
  businessName: string;
  customerFirstName: string;
  service: string;
  lifecycle: string;
  channel: DraftChannel;
  purpose: DraftPurpose;
  tone: DraftTone;
  length: DraftLength;
  untrustedInstructions: string;
};

const BLOCKED = [
  /\$\s?\d/,
  /\b\d+(?:\.\d+)?\s?(?:usd|dollars)\b/i,
  /\b\d+\s?%/,
  /\b(?:discount|coupon|promo)\b/i,
  /\b(?:guarantee|guaranteed|warranty)\b/i,
  /\b(?:appointment|visit|arrival) is (?:set|booked|confirmed)\b/i,
  /\b(?:booked|scheduled|confirmed) for\b/i,
  /\b\d{1,2}:\d{2}\s?(?:am|pm)\b/i,
  /\b(?:we will arrive|i will be there)\b/i,
];

export function customerFirstName(name: string): string {
  const token = name.trim().split(/\s+/)[0] ?? "";
  const clean = token.replace(/[^A-Za-z'-]/g, "").slice(0, 40);
  return clean.length >= 2 ? clean : "there";
}

export function draftPacket(input: {
  businessName: string;
  customerName: string;
  service: string;
  lifecycle: string;
  channel: DraftChannel;
  purpose: DraftPurpose;
  tone: DraftTone;
  length: DraftLength;
  instructions?: string;
}): DraftPacket {
  return {
    businessName: input.businessName.slice(0, 80),
    customerFirstName: customerFirstName(input.customerName),
    service: input.service.slice(0, 120),
    lifecycle: input.lifecycle.slice(0, 20),
    channel: input.channel,
    purpose: input.purpose,
    tone: input.tone,
    length: input.length,
    untrustedInstructions: (input.instructions ?? "").replace(/\s+/g, " ").trim().slice(0, 500),
  };
}

export function reviewDraft(body: string): { ok: true } | { ok: false; message: string } {
  const text = body.trim();
  if (text.length < 1 || text.length > 2000) {
    return { ok: false, message: "The draft was not used because it was empty or too long." };
  }
  if (BLOCKED.some((pattern) => pattern.test(text))) {
    return { ok: false, message: "The draft was not used because it added a price, discount, guarantee, or appointment that is not on file." };
  }
  return { ok: true };
}

export function templateDraft(packet: DraftPacket): DraftMessage {
  const result = generateDraft({
    businessName: packet.businessName,
    service: packet.service,
    channel: packet.channel,
    purpose: packet.purpose,
    tone: packet.tone,
    length: packet.length,
    allowEstimate: packet.purpose === "estimate",
  });
  if (!result.ok) {
    return {
      subject: packet.channel === "email" ? `Your ${packet.service} inquiry` : "",
      body: `Hello,\n\nI'm following up about your ${packet.service} request.\n\n${packet.businessName}`,
    };
  }
  return result.draft;
}

export type DraftCompleter = (packet: DraftPacket) => Promise<string>;

export async function produceDraft(
  packet: DraftPacket,
  completer: DraftCompleter | null,
): Promise<{ source: "template" | "provider"; draft: DraftMessage; policy: "pass" | "block" }> {
  const fallback = templateDraft(packet);
  if (!completer) return { source: "template", draft: fallback, policy: "pass" };
  try {
    const text = await completer(packet);
    const review = reviewDraft(text);
    if (!review.ok) return { source: "template", draft: fallback, policy: "block" };
    const subject = packet.channel === "email" ? `Your ${packet.service} inquiry` : "";
    return { source: "provider", draft: { subject, body: text.trim() }, policy: "pass" };
  } catch {
    return { source: "template", draft: fallback, policy: "block" };
  }
}
