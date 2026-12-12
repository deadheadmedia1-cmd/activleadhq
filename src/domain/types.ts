export const PALETTES = ["cobalt", "teal", "indigo", "violet"] as const;
export type PaletteId = (typeof PALETTES)[number];
export const DEFAULT_PALETTE: PaletteId = "violet";

export const LIFECYCLES = ["New", "Contacted", "Won", "Lost", "Closed"] as const;
export type Lifecycle = (typeof LIFECYCLES)[number];

export const QUALIFICATIONS = ["Unreviewed", "Qualified", "Disqualified", "Nurture"] as const;
export type Qualification = (typeof QUALIFICATIONS)[number];

export const STAGES = ["Discovery", "Proposal", "Negotiation", "Won", "Lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES = ["Discovery", "Proposal", "Negotiation"] as const;
export type OpenStage = (typeof OPEN_STAGES)[number];

export const METHODS = ["Phone", "Text", "Email", "In person", "Other"] as const;
export type ContactMethod = (typeof METHODS)[number];

export const SCOPES = ["today", "last-7-days", "last-30-days", "previous-7-days"] as const;
export type DateScope = (typeof SCOPES)[number];

export const QUEUE_TABS = ["all", "overdue", "today"] as const;
export type QueueTab = (typeof QUEUE_TABS)[number];

export type ActivityKind = "received" | "assigned" | "followup" | "contact" | "status" | "edit";

export type Activity = {
  id: string;
  kind: ActivityKind;
  text: string;
  at: string;
  notes?: string;
  byUser: boolean;
  operationId?: string;
};

export type Lead = {
  id: string;
  name: string;
  service: string;
  source: string;
  contact: string;
  ownerId: string;
  description: string;
  lifecycle: Lifecycle;
  dueAt: string | null;
  createdAt: string;
  firstAttemptAt: string | null;
  firstSuccessAt: string | null;
  wonAt: string | null;
  wonAmountMinor: number | null;
  qualification: Qualification;
  stage: Stage | null;
  opportunityValueMinor: number | null;
  stageReason: string;
  version: number;
  createdByUser: boolean;
  hoursStartAtReceipt: string;
  hoursEndAtReceipt: string;
  events: Activity[];
};

export type Member = {
  id: string;
  name: string;
  role: "Owner" | "Member";
};

export type DemoState = {
  schemaVersion: 1;
  businessName: string;
  timezone: "America/New_York";
  hoursStart: string;
  hoursEnd: string;
  responseTargetMinutes: number;
  profileSaved: boolean;
  hoursSaved: boolean;
  formConfigured: boolean;
  palette: PaletteId;
  railCompact: boolean;
  onboardingDismissed: boolean;
  leads: Lead[];
  members: Member[];
  operationDigests: Record<string, string>;
  publicFormId: string | null;
};

export type ApplyResult =
  | { ok: true; state: DemoState; message: string }
  | { ok: false; state: DemoState; message: string; field?: string };

export const SUCCESS_OUTCOMES = [
  "Spoke with customer",
  "Customer replied",
  "Successful conversation",
] as const;

export function outcomesFor(method: ContactMethod): readonly string[] {
  switch (method) {
    case "Phone":
      return ["Spoke with customer", "No answer", "Left voicemail", "Invalid number"];
    case "Text":
    case "Email":
      return ["Message sent", "Customer replied", "Delivery failed"];
    case "In person":
      return ["Spoke with customer", "Customer unavailable"];
    case "Other":
      return ["Successful conversation", "Attempt only", "No contact"];
  }
}

export function isSuccessOutcome(outcome: string): boolean {
  return (SUCCESS_OUTCOMES as readonly string[]).includes(outcome);
}

export function isTerminal(lifecycle: Lifecycle): boolean {
  return lifecycle === "Won" || lifecycle === "Lost" || lifecycle === "Closed";
}

export function isOpenStage(stage: Stage | null): stage is OpenStage {
  return stage === "Discovery" || stage === "Proposal" || stage === "Negotiation";
}

export function formatDollars(minor: number): string {
  const negative = minor < 0;
  const absolute = Math.abs(minor);
  return `${negative ? "-" : ""}$${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

export const SOURCES = ["Website form", "Manual entry", "Phone", "Referral"] as const;

export const TIMEZONE = "America/New_York" as const;
export const STORAGE_KEY = "activlead-hq-phase-a-v1";
