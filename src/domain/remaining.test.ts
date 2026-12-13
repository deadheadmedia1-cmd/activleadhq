import { describe, expect, it } from "vitest";
import { freshFixtures } from "@/domain/reduce";
import {
  acceptOfflineContact,
  adLeadDraft,
  attentionCount,
  brandHeading,
  enrichmentDraft,
  missedCallDraft,
  prospectDraft,
  prospectTransition,
  summarizePwa,
} from "@/domain/remaining";

const NOW = new Date("2026-12-12T15:00:00.000Z");

describe("remaining features", () => {
  it("counts inquiries that need attention", () => {
    const state = freshFixtures(NOW);
    expect(attentionCount(state, NOW)).toBeGreaterThan(0);
  });

  it("keeps a prospect out of the inquiry list until it is reviewed", () => {
    expect(prospectDraft({ name: "A", website: "", note: "" }).ok).toBe(false);
    expect(prospectDraft({ name: "North Studio", website: "http://127.0.0.1", note: "" }).ok).toBe(false);
    expect(prospectDraft({ name: "North Studio", website: "https://example.com", note: "Known contact" }).ok).toBe(true);
    expect(prospectTransition("pending", "approved").ok).toBe(false);
    expect(prospectTransition("pending", "reviewed").ok).toBe(true);
    expect(prospectTransition("reviewed", "rejected").ok).toBe(true);
  });

  it("describes a public page without executing it", () => {
    const summary = summarizePwa('<link rel="manifest" href="/manifest.webmanifest"><script>navigator.serviceWorker.register("/sw.js")</script>');
    expect(summary.manifest).toBe(true);
    expect(summary.worker).toBe(true);
    expect(summary.note).toContain("was not executed");
  });

  it("records a missed call and a hand-entered ad lead without sending", () => {
    expect(missedCallDraft("555-0100").ok).toBe(true);
    expect(missedCallDraft("ada@example.com").ok).toBe(false);
    const ad = adLeadDraft({ name: "Pat Customer", contact: "pat@example.com", platform: "Meta" });
    expect(ad.ok && ad.description).toContain("not connected");
  });

  it("accepts enrichment the user already knows and a queued contact", () => {
    expect(enrichmentDraft({ company: "", city: "", website: "" }).ok).toBe(false);
    expect(enrichmentDraft({ company: "North Studio", city: "Orlando", website: "" }).ok).toBe(true);
    expect(brandHeading(false, "North Studio")).toBeNull();
    expect(brandHeading(true, "North Studio")).toBe("North Studio");
    const item = {
      idempotencyKey: "contact-1",
      expiresAt: "2026-12-13T15:00:00.000Z",
      leadId: "lead-1",
      expectedVersion: 1,
      method: "Phone" as const,
      outcome: "No answer",
      notes: "",
      dueLocal: "2026-12-14T10:00",
      overrideHours: true,
    };
    expect(acceptOfflineContact(item, NOW, []).ok).toBe(true);
    expect(acceptOfflineContact(item, NOW, ["contact-1"]).ok).toBe(false);
  });
});