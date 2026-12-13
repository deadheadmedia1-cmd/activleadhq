import { createFixtures } from "@/domain/fixtures";
import type { DemoState } from "@/domain/types";
import { EMPTY_SCORE, PALETTES, emptyWorkspaceLists } from "@/domain/types";

export function parseStoredState(raw: string | null, now: Date): { state: DemoState; warning?: string } {
  if (!raw) return { state: createFixtures(now) };
  try {
    const parsed = JSON.parse(raw) as DemoState;
    if (!isDemoState(parsed)) {
      return { state: createFixtures(now), warning: "Saved demo data was unreadable. Fictional starter data was restored." };
    }
    if (typeof parsed.publicFormId !== "string") parsed.publicFormId = null;
    const lists = emptyWorkspaceLists();
    if (parsed.appearanceMode !== "dark" && parsed.appearanceMode !== "light") parsed.appearanceMode = lists.appearanceMode;
    if (!Array.isArray(parsed.campaigns)) parsed.campaigns = [];
    if (!Array.isArray(parsed.consents)) parsed.consents = [];
    if (!Array.isArray(parsed.suppressions)) parsed.suppressions = [];
    if (!Array.isArray(parsed.estimates)) parsed.estimates = [];
    if (!Array.isArray(parsed.scans)) parsed.scans = [];
    if (!Array.isArray(parsed.discoveries)) parsed.discoveries = [];
    if (!Array.isArray(parsed.prospects)) parsed.prospects = [];
    if (!Array.isArray(parsed.enrichments)) parsed.enrichments = [];
    if (typeof parsed.offlineCapture !== "boolean") parsed.offlineCapture = false;
    if (typeof parsed.pushOptIn !== "boolean") parsed.pushOptIn = false;
    if (typeof parsed.whiteLabel !== "boolean") parsed.whiteLabel = false;
    if (typeof parsed.publicLabel !== "string") parsed.publicLabel = "";
    if (typeof parsed.intakeMailbox !== "string") parsed.intakeMailbox = "";
    for (const lead of parsed.leads) {
      if (!lead.hoursStartAtReceipt) lead.hoursStartAtReceipt = "09:00";
      if (!lead.hoursEndAtReceipt) lead.hoursEndAtReceipt = "17:00";
      if (!lead.qualification) lead.qualification = "Unreviewed";
      if (lead.stage === undefined) lead.stage = null;
      if (lead.opportunityValueMinor === undefined) lead.opportunityValueMinor = null;
      if (typeof lead.stageReason !== "string") lead.stageReason = "";
      if (!lead.firstTouchSource) lead.firstTouchSource = lead.source;
      if (!lead.score) lead.score = { ...EMPTY_SCORE };
    }
    return { state: parsed };
  } catch {
    return { state: createFixtures(now), warning: "Saved demo data was unreadable. Fictional starter data was restored." };
  }
}

function isDemoState(value: DemoState): boolean {
  return (
    value?.schemaVersion === 1 &&
    typeof value.businessName === "string" &&
    value.timezone === "America/New_York" &&
    PALETTES.includes(value.palette) &&
    Array.isArray(value.leads) &&
    Array.isArray(value.members) &&
    value.operationDigests !== null &&
    typeof value.operationDigests === "object"
  );
}
