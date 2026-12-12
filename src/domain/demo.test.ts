import { describe, expect, it } from "vitest";
import { generateDraft } from "@/domain/draft";
import { createFixtures } from "@/domain/fixtures";
import { buildReport } from "@/domain/metrics";
import { onboardingTasks } from "@/domain/onboarding";
import { PALETTE_TOKENS, STATUS_COLORS, contrastRatio } from "@/domain/palette";
import { filterLeads } from "@/domain/queue";
import { applyDemo, freshFixtures } from "@/domain/reduce";
import type { ContactInput, LeadInput, Meta } from "@/domain/reduce";
import { businessMinutes, nextWorkingSlot, zonedWallTimeToUtc } from "@/domain/time";
import type { DemoState } from "@/domain/types";

const NOW = new Date("2026-12-09T15:00:00.000Z");

function meta(operationId = "op-1"): Meta {
  let n = 0;
  return { now: NOW, operationId, nextId: () => `new-${operationId}-${n++}` };
}

function state(): DemoState {
  return freshFixtures(NOW);
}

function futureLocal(): string {
  return "2026-12-10T11:00";
}

const contactBase: ContactInput = {
  method: "Phone",
  outcome: "No answer",
  notes: "",
  next: "schedule",
  dueLocal: futureLocal(),
  overrideHours: false,
  amount: "",
  reason: "",
};

describe("fixtures and metrics", () => {
  it("reconciles the starter dashboard for the last 7 days", () => {
    const report = buildReport(state(), "last-7-days", NOW);
    expect(report.newInquiries).toBe(14);
    expect(report.needsAttention).toBe(5);
    expect(report.overdue).toBe(3);
    expect(report.medianSuccessMinutes).toBe(12);
    expect(report.reached).toBe(8);
    expect(report.unresolved).toBe(6);
    expect(report.won).toBe(8);
    expect(report.wonValueMinor).toBeNull();
  });

  it("keeps needs attention when the period has no inquiries", () => {
    const report = buildReport(state(), "previous-7-days", NOW);
    expect(report.newInquiries).toBe(0);
    expect(report.won).toBe(0);
    expect(report.medianSuccessMinutes).toBeNull();
    expect(report.reached).toBe(0);
    expect(report.needsAttention).toBe(5);
  });

  it("separates today's cohort from older won inquiries", () => {
    const report = buildReport(state(), "today", NOW);
    expect(report.newInquiries).toBe(6);
    expect(report.won).toBe(0);
    expect(report.medianSuccessMinutes).toBeNull();
    expect(report.needsAttention).toBe(5);
  });

  it("orders the follow-up queue with Johnson first", () => {
    const rows = filterLeads(state(), { mode: "followups", tab: "all", search: "", ownerId: "", source: "", service: "", lifecycle: "", dueFrom: "", dueTo: "" }, NOW);
    expect(rows.map((lead) => lead.name).slice(0, 3)).toEqual([
      "Johnson Residence",
      "Smith Property",
      "Oakwood Apartments",
    ]);
    expect(rows).toHaveLength(6);
  });
});

describe("contact workflow", () => {
  it("keeps a no-answer lead New and records an attempt only", () => {
    const result = applyDemo(state(), { type: "record-contact", leadId: "lead-1", expectedVersion: 1, input: contactBase }, meta());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const lead = result.state.leads.find((item) => item.id === "lead-1");
    expect(lead?.lifecycle).toBe("New");
    expect(lead?.firstAttemptAt).toBe(NOW.toISOString());
    expect(lead?.firstSuccessAt).toBeNull();
    expect(lead?.events.some((event) => event.kind === "contact" && event.byUser)).toBe(true);
  });

  it("records a successful contact once and keeps it when a later attempt fails", () => {
    const first = applyDemo(
      state(),
      { type: "record-contact", leadId: "lead-4", expectedVersion: 1, input: { ...contactBase, outcome: "Spoke with customer" } },
      meta("op-success"),
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const saved = first.state.leads.find((lead) => lead.id === "lead-4");
    const second = applyDemo(
      first.state,
      {
        type: "record-contact",
        leadId: "lead-4",
        expectedVersion: saved?.version ?? 0,
        input: { ...contactBase, outcome: "No answer", dueLocal: "2026-12-11T11:00" },
      },
      meta("op-later"),
    );
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const lead = second.state.leads.find((item) => item.id === "lead-4");
    expect(lead?.lifecycle).toBe("Contacted");
    expect(lead?.firstSuccessAt).toBe(NOW.toISOString());
  });

  it("does not apply the same save twice and rejects a conflicting replay", () => {
    const action = { type: "record-contact" as const, leadId: "lead-1", expectedVersion: 1, input: contactBase };
    const once = applyDemo(state(), action, meta("same"));
    const twice = applyDemo(once.state, action, meta("same"));
    expect(twice.ok).toBe(true);
    if (!once.ok || !twice.ok) return;
    const events = twice.state.leads.find((lead) => lead.id === "lead-1")?.events.filter((event) => event.kind === "contact");
    expect(events).toHaveLength(1);
    const conflict = applyDemo(once.state, { ...action, input: { ...contactBase, notes: "changed" } }, meta("same"));
    expect(conflict.ok).toBe(false);
  });

  it("rejects a stale version and a missing outcome", () => {
    const stale = applyDemo(state(), { type: "record-contact", leadId: "lead-1", expectedVersion: 9, input: contactBase }, meta("stale"));
    expect(stale.ok).toBe(false);
    const missing = applyDemo(
      state(),
      { type: "record-contact", leadId: "lead-1", expectedVersion: 1, input: { ...contactBase, outcome: "" } },
      meta("missing"),
    );
    expect(missing.ok).toBe(false);
    if (missing.ok) return;
    expect(missing.field).toBe("outcome");
  });

  it("clears the follow-up when the inquiry is won from a contact", () => {
    const result = applyDemo(
      state(),
      {
        type: "record-contact",
        leadId: "lead-1",
        expectedVersion: 1,
        input: { ...contactBase, outcome: "No answer", next: "won", amount: "150.25" },
      },
      meta("won"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const lead = result.state.leads.find((item) => item.id === "lead-1");
    expect(lead?.lifecycle).toBe("Won");
    expect(lead?.dueAt).toBeNull();
    expect(lead?.firstSuccessAt).toBeNull();
    expect(lead?.wonAmountMinor).toBe(15025);
  });
});

describe("scheduling and drafts", () => {
  it("converts an Orlando wall time and rejects impossible clock changes", () => {
    const parsed = zonedWallTimeToUtc("2026-12-10T11:02", "America/New_York");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.iso).toBe("2026-12-10T16:02:00.000Z");
    expect(zonedWallTimeToUtc("2026-03-08T02:30", "America/New_York").ok).toBe(false);
    expect(zonedWallTimeToUtc("2026-11-01T01:30", "America/New_York").ok).toBe(false);
  });

  it("suggests the next working hour", () => {
    const slot = nextWorkingSlot(NOW, "America/New_York");
    expect(slot).toBe("2026-12-09T16:00:00.000Z");
  });

  it("requires confirmation outside business hours and replaces the previous follow-up", () => {
    const blocked = applyDemo(
      state(),
      { type: "reschedule", leadId: "lead-1", expectedVersion: 1, input: { dueLocal: "2026-12-12T18:00", overrideHours: false } },
      meta("late"),
    );
    expect(blocked.ok).toBe(false);
    const saved = applyDemo(
      state(),
      { type: "reschedule", leadId: "lead-1", expectedVersion: 1, input: { dueLocal: futureLocal(), overrideHours: false } },
      meta("move"),
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.state.leads.find((lead) => lead.id === "lead-1")?.dueAt).toBe("2026-12-10T16:00:00.000Z");
  });

  it("builds a template without prices and blocks an estimate purpose when none exists", () => {
    const draft = generateDraft({
      businessName: "Orlando HVAC Services",
      service: "HVAC repair",
      channel: "text",
      purpose: "follow-up",
      tone: "professional",
      length: "concise",
      allowEstimate: false,
    });
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    expect(draft.draft.body.toLowerCase()).not.toContain("discount");
    expect(draft.draft.body).not.toMatch(/\$\d/);
    const estimate = generateDraft({
      businessName: "Orlando HVAC Services",
      service: "HVAC repair",
      channel: "email",
      purpose: "estimate",
      tone: "direct",
      length: "detailed",
      allowEstimate: false,
    });
    expect(estimate.ok).toBe(false);
  });

  it("does not move existing follow-ups when hours change", () => {
    const before = state().leads.find((lead) => lead.id === "lead-1")?.dueAt;
    const result = applyDemo(state(), { type: "save-hours", start: "08:00", end: "16:00", responseTargetMinutes: 45 }, meta());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.leads.find((lead) => lead.id === "lead-1")?.dueAt).toBe(before);
    expect(result.state.hoursSaved).toBe(true);
  });
});

describe("onboarding and appearance", () => {
  it("starts at zero and completes tasks only from saved records", () => {
    expect(onboardingTasks(state()).filter((task) => task.done)).toHaveLength(0);
    const dismissed = applyDemo(state(), { type: "dismiss-onboarding" }, meta());
    expect(dismissed.ok).toBe(true);
    if (!dismissed.ok) return;
    expect(onboardingTasks(dismissed.state).filter((task) => task.done)).toHaveLength(0);
    const profile = applyDemo(dismissed.state, { type: "save-profile", businessName: "Orlando HVAC Services" }, meta());
    expect(profile.ok).toBe(true);
    if (!profile.ok) return;
    expect(onboardingTasks(profile.state).find((task) => task.id === "profile")?.done).toBe(true);
  });

  it("rejects a duplicate customer", () => {
    const input: LeadInput = {
      name: "Johnson Residence",
      contact: "(407) 555-0148",
      service: "HVAC repair",
      source: "Phone",
      description: "",
      ownerId: "member-john",
      dueLocal: futureLocal(),
      overrideHours: false,
    };
    const result = applyDemo(state(), { type: "add-lead", input }, meta("dup"));
    expect(result.ok).toBe(false);
  });

  it("meets contrast for text on each palette and for status pairs", () => {
    for (const tokens of Object.values(PALETTE_TOKENS)) {
      expect(contrastRatio(tokens.accentForeground, tokens.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.text, tokens.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.mutedOnSurface, tokens.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.mutedOnCanvas, tokens.canvas)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.accent, tokens.surface)).toBeGreaterThanOrEqual(3);
    }
    expect(contrastRatio(STATUS_COLORS.successFg, STATUS_COLORS.successBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(STATUS_COLORS.pendingFg, STATUS_COLORS.pendingBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(STATUS_COLORS.overdueFg, STATUS_COLORS.overdueBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(STATUS_COLORS.scheduledFg, STATUS_COLORS.scheduledBg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("business minutes", () => {
  it("counts weekday hours and keeps the snapshot from receipt", () => {
    const start = zonedWallTimeToUtc("2026-12-11T16:30", "America/New_York");
    const end = zonedWallTimeToUtc("2026-12-14T09:30", "America/New_York");
    expect(start.ok && end.ok).toBe(true);
    if (!start.ok || !end.ok) return;
    expect(businessMinutes(start.iso, end.iso, "America/New_York", "09:00", "17:00")).toBe(60);
    expect(businessMinutes(start.iso, end.iso, "America/New_York", "10:00", "16:00")).toBe(0);
  });
});

describe("storage shape", () => {
  it("creates fourteen fictional leads", () => {
    expect(createFixtures(NOW).leads).toHaveLength(14);
  });
});

describe("pipeline", () => {
  it("saves qualification and an open stage, and requires a disqualification reason", () => {
    const lead = state().leads[0];
    if (!lead) throw new Error("missing lead");
    const saved = applyDemo(state(), {
      type: "set-pipeline",
      leadId: lead.id,
      expectedVersion: lead.version,
      input: { qualification: "Qualified", stage: "Discovery", value: "1200", reason: "" },
    }, meta("pipe"));
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const row = saved.state.leads.find((item) => item.id === lead.id);
    expect(row?.qualification).toBe("Qualified");
    expect(row?.stage).toBe("Discovery");
    expect(row?.opportunityValueMinor).toBe(120000);
    const refused = applyDemo(saved.state, {
      type: "set-pipeline",
      leadId: lead.id,
      expectedVersion: row?.version ?? 0,
      input: { qualification: "Disqualified", stage: "", value: "", reason: "" },
    }, meta("pipe-2"));
    expect(refused.ok).toBe(false);
  });
});
