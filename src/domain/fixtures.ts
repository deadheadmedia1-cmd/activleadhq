import { wallParts, zonedWallTimeToUtc } from "@/domain/time";
import { DEFAULT_PALETTE, EMPTY_SCORE, emptyWorkspaceLists, type DemoState, type Lead } from "@/domain/types";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

function businessMorning(now: Date, daysBack: number): number {
  const target = now.getTime() - daysBack * DAY;
  for (let step = 0; step < 7; step += 1) {
    const parts = wallParts(new Date(target - step * DAY), "America/New_York");
    if (parts.weekday === 0 || parts.weekday === 6) continue;
    const local = `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}T10:00`;
    const parsed = zonedWallTimeToUtc(local, "America/New_York");
    if (!parsed.ok) continue;
    const at = new Date(parsed.iso).getTime();
    if (at + 12 * MINUTE < now.getTime()) return at;
  }
  return target;
}

function event(id: string, kind: Lead["events"][number]["kind"], text: string, at: number): Lead["events"][number] {
  return { id, kind, text, at: new Date(at).toISOString(), byUser: false };
}

export function createFixtures(now: Date): DemoState {
  const base = now.getTime();
  const rows: Array<[string, string, string, number, string]> = [
    ["Johnson Residence", "HVAC repair", "Website form", -25, "(407) 555-0148"],
    ["Smith Property", "Plumbing estimate", "Manual entry", -12, "(407) 555-0149"],
    ["Oakwood Apartments", "System replacement", "Website form", -5, "(407) 555-0150"],
    ["Davis Home", "A/C not cooling", "Manual entry", 40, "(407) 555-0151"],
    ["Rivera Family", "Water heater issue", "Website form", 120, "(407) 555-0152"],
    ["Pinecrest Property", "Maintenance", "Website form", 1440, "(407) 555-0153"],
  ];

  const leads: Lead[] = rows.map((row, index) => {
    const created = base - 60 * MINUTE - index * MINUTE;
    const due = base + row[3] * MINUTE;
    return {
      id: `lead-${index + 1}`,
      name: row[0],
      service: row[1],
      source: row[2],
      contact: row[4],
      ownerId: "member-john",
      description: "",
      lifecycle: "New",
      dueAt: new Date(due).toISOString(),
      createdAt: new Date(created).toISOString(),
      firstAttemptAt: null,
      firstSuccessAt: null,
      wonAt: null,
      wonAmountMinor: null,
      qualification: index === 2 ? "Qualified" : "Unreviewed",
      stage: index === 2 ? "Proposal" : null,
      opportunityValueMinor: index === 2 ? 450000 : null,
      stageReason: "",
      firstTouchSource: row[2],
      score: { ...EMPTY_SCORE },
      version: 1,
      hoursStartAtReceipt: "09:00",
      hoursEndAtReceipt: "17:00",
      createdByUser: false,
      events: [
        event(`evt-${index + 1}-a`, "received", "Lead received", created),
        event(`evt-${index + 1}-b`, "assigned", "Assigned to John Davis", created + 5 * MINUTE),
        event(`evt-${index + 1}-c`, "followup", "Follow-up scheduled", created + 10 * MINUTE),
      ],
    };
  });

  for (let index = 0; index < 8; index += 1) {
    const created = businessMorning(now, 2) - index * MINUTE;
    const success = created + 12 * MINUTE;
    const won = base - DAY;
    leads.push({
      id: `lead-won-${index + 1}`,
      name: `Demo customer ${index + 1}`,
      service: "HVAC maintenance",
      source: "Website form",
      contact: `(407) 555-01${60 + index}`,
      ownerId: "member-john",
      description: "",
      lifecycle: "Won",
      dueAt: null,
      createdAt: new Date(created).toISOString(),
      firstAttemptAt: new Date(success).toISOString(),
      firstSuccessAt: new Date(success).toISOString(),
      wonAt: new Date(won).toISOString(),
      wonAmountMinor: null,
      qualification: "Qualified",
      stage: "Won",
      opportunityValueMinor: null,
      stageReason: "",
      firstTouchSource: "Website form",
      score: { ...EMPTY_SCORE },
      version: 1,
      hoursStartAtReceipt: "09:00",
      hoursEndAtReceipt: "17:00",
      createdByUser: false,
      events: [event(`evt-won-${index + 1}`, "status", "Customer accepted the job", won)],
    });
  }

  return {
    schemaVersion: 1,
    businessName: "Orlando HVAC Services",
    timezone: "America/New_York",
    hoursStart: "09:00",
    hoursEnd: "17:00",
    responseTargetMinutes: 30,
    profileSaved: false,
    hoursSaved: false,
    formConfigured: false,
    palette: DEFAULT_PALETTE,
    ...emptyWorkspaceLists(),
    railCompact: false,
    onboardingDismissed: false,
    leads,
    members: [
      { id: "member-john", name: "John Davis", role: "Owner" },
      { id: "member-alex", name: "Alex Rivera", role: "Member" },
    ],
    operationDigests: {},
    publicFormId: null,
  };
}

export function memberName(state: DemoState, ownerId: string): string {
  return state.members.find((member) => member.id === ownerId)?.name ?? "Unassigned";
}
