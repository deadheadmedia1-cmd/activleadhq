import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { mapStripeEvent, verifyStripeSignature } from "@/server/stripe";

const secret = "whsec_local_test";
const now = 1_700_000_000;

function sign(payload: string, stamp = now): string {
  const digest = createHmac("sha256", secret).update(`${stamp}.${payload}`).digest("hex");
  return `t=${stamp},v1=${digest}`;
}

describe("stripe notices", () => {
  it("rejects a stale or altered signature", () => {
    const payload = JSON.stringify({ id: "evt_1", type: "invoice.payment_failed" });
    expect(verifyStripeSignature(payload, sign(payload), secret, now)).toBe(true);
    expect(verifyStripeSignature(payload, sign(payload, now - 301), secret, now)).toBe(false);
    expect(verifyStripeSignature(`${payload} `, sign(payload), secret, now)).toBe(false);
    expect(verifyStripeSignature(payload, sign(payload), "other", now)).toBe(false);
  });

  it("does not treat a paid checkout return as an active plan", () => {
    const mapped = mapStripeEvent({
      id: "evt_checkout",
      type: "checkout.session.completed",
      data: {
        object: {
          payment_status: "paid",
          status: "complete",
          customer: "cus_1",
          subscription: "sub_1",
          metadata: { organization_id: "11111111-1111-4111-8111-111111111111" },
        },
      },
    });
    expect(mapped.ok).toBe(true);
    if (mapped.ok) expect(mapped.update.status).toBe("incomplete");
  });
});
