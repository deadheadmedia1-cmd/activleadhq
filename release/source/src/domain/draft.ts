export type DraftChannel = "text" | "email";
export type DraftPurpose = "initial" | "follow-up" | "estimate" | "final";
export type DraftTone = "professional" | "friendly" | "direct";
export type DraftLength = "concise" | "detailed";

export type DraftInput = {
  businessName: string;
  service: string;
  channel: DraftChannel;
  purpose: DraftPurpose;
  tone: DraftTone;
  length: DraftLength;
  allowEstimate: boolean;
};

export type DraftMessage = { subject: string; body: string };

export function generateDraft(input: DraftInput): { ok: true; draft: DraftMessage } | { ok: false; message: string } {
  if (input.purpose === "estimate" && !input.allowEstimate) {
    return { ok: false, message: "Choose a purpose that matches this inquiry. No estimate is on file." };
  }

  const greeting = input.tone === "friendly" ? "Hi there," : "Hello,";
  const core =
    input.purpose === "initial"
      ? `Thank you for contacting ${input.businessName} about your ${input.service} request. When is a convenient time to talk?`
      : input.purpose === "estimate"
        ? `I'm checking in regarding your ${input.service} inquiry. Do you have any questions or need more information?`
        : input.purpose === "final"
          ? `We're checking in once more about your ${input.service} request. If you still need help, please let us know.`
          : `I'm following up about your ${input.service} request. Are you still looking for assistance?`;
  const extra = input.length === "detailed" ? " Please feel free to share any additional details about your needs." : "";
  const body = `${greeting}\n\n${core}${extra}\n\n${input.businessName}`;
  const subject = input.channel === "email" ? `Your ${input.service} inquiry` : "";
  return { ok: true, draft: { subject, body } };
}

export function allowsEstimate(service: string): boolean {
  return /estimate/i.test(service);
}

export function defaultPurpose(lifecycle: string, service: string): DraftPurpose {
  if (allowsEstimate(service)) return "estimate";
  if (lifecycle === "New") return "initial";
  if (lifecycle === "Lost" || lifecycle === "Closed") return "final";
  return "follow-up";
}
