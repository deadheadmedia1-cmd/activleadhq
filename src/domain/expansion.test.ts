import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { freshFixtures } from "@/domain/reduce";
import { deliveredLink, discoveryEvent, guardScanUrl, intakeDecision, previewCsv, quoteTotal, roiFor, scoreInquiry, verifyWebhook } from "@/domain/expansion";
import { EMPTY_SCORE } from "@/domain/types";

const NOW = new Date("2026-12-11T15:00:00.000Z");

describe("expansion", () => {
  it("reports csv duplicates and does not treat them as accepted", () => {
    const state = freshFixtures(NOW);
    const contact = state.leads[0]?.contact ?? "";
    const preview = previewCsv(`name,contact,service,source\nPat,${contact},HVAC,Manual entry\nAda,ada@example.com,HVAC,Nope`, state.leads);
    expect(preview.accepted).toHaveLength(0);
    expect(preview.rejected).toHaveLength(2);
  });

  it("scores missing evidence without a qualification", () => {
    const score = scoreInquiry({ ...EMPTY_SCORE, service: 25 });
    expect(score.total).toBe(25);
    expect(score.missing).toContain("budget");
    expect(score.complete).toBe(false);
  });

  it("rejects a private scan address and a stale webhook", async () => {
    expect(guardScanUrl("http://127.0.0.1/admin").ok).toBe(false);
    expect(guardScanUrl("https://example.com/about").ok).toBe(true);
    const body = '{"id":"evt-1"}';
    const secret = "super-secret-value";
    const stamp = 1_700_000_000;
    const signature = `t=${stamp},v1=${createHmac("sha256", secret).update(`${stamp}.${body}`).digest("hex")}`;
    expect((await verifyWebhook({ body, signature, secret, nowSeconds: stamp + 1000, seenEventIds: [] })).ok).toBe(false);
    expect((await verifyWebhook({ body, signature, secret, nowSeconds: stamp + 10, seenEventIds: [] })).ok).toBe(true);
  });

  it("keeps an estimate off the inquiry and treats an acknowledgment as unsigned", () => {
    const quote = quoteTotal(1000, 250);
    expect(quote.ok && quote.totalMinor).toBe(1250);
    expect(discoveryEvent({ eventType: "acknowledged", externalProjectId: "proj-1", summary: "Received", signed: false }).ok).toBe(false);
    expect(discoveryEvent({ eventType: "scope_signed", externalProjectId: "proj-1", summary: "Signed", signed: false }).ok).toBe(false);
  });

  it("shows a missing campaign cost differently from zero and keeps mail on screen until a send succeeds", () => {
    const state = freshFixtures(NOW);
    state.campaigns = [
      { id: "c1", name: "Spring", source: "Website form", costMinor: 0 },
      { id: "c2", name: "Calls", source: "Phone", costMinor: null },
    ];
    const row = roiFor(state, 0, NOW.getTime() + 1).find((item) => item.source === "Website form");
    expect(row?.costMinor).toBe(0);
    expect(row?.missingCost).toBe(false);
    const missing = roiFor(state, 0, NOW.getTime() + 1).find((item) => item.source === "Phone");
    expect(missing?.missingCost).toBe(true);
    expect(deliveredLink("/verify?token=abc", false, false)).toEqual({ path: "/verify?token=abc", mailed: false });
    expect(deliveredLink("/verify?token=abc", true, true).path).toBe("");
  });

  it("does not create an inquiry from an unmapped mailbox", () => {
    const state = freshFixtures(NOW);
    expect(intakeDecision(state, "owner@example.com", "New job")).toBe("unmapped");
    state.intakeMailbox = "owner@example.com";
    expect(intakeDecision(state, "owner@example.com", "New job")).toBe("create");
  });
});
