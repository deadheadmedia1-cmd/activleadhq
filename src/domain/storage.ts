import { createFixtures } from "@/domain/fixtures";
import type { DemoState } from "@/domain/types";
import { PALETTES } from "@/domain/types";

export function parseStoredState(raw: string | null, now: Date): { state: DemoState; warning?: string } {
  if (!raw) return { state: createFixtures(now) };
  try {
    const parsed = JSON.parse(raw) as DemoState;
    if (!isDemoState(parsed)) {
      return { state: createFixtures(now), warning: "Saved demo data was unreadable. Fictional starter data was restored." };
    }
    if (typeof parsed.publicFormId !== "string") parsed.publicFormId = null;
    for (const lead of parsed.leads) {
      if (!lead.hoursStartAtReceipt) lead.hoursStartAtReceipt = "09:00";
      if (!lead.hoursEndAtReceipt) lead.hoursEndAtReceipt = "17:00";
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
