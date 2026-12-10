import { appQuery } from "@/server/db";
import { jsonError, jsonResult } from "@/server/http";
import { mapStripeEvent, verifyStripeSignature } from "@/server/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PgError = { code?: string };

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return jsonError(503, "billing_unconfigured", "Stripe is not configured on this computer.");
  const payload = await request.text();
  if (payload.length > 100_000) return jsonError(413, "billing", "The billing notice was too large.");
  const fresh = verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret, Math.floor(Date.now() / 1000));
  if (!fresh) return jsonError(400, "signature", "The billing notice was rejected.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload) as unknown;
  } catch {
    return jsonError(400, "signature", "The billing notice was rejected.");
  }
  const mapped = mapStripeEvent(parsed);
  if (!mapped.ok) return jsonError(422, "billing", mapped.message);
  try {
    const applied = await appQuery<{ apply_billing_event: string }>(
      "SELECT private.apply_billing_event($1, $2, $3, $4, $5, $6, $7) AS apply_billing_event",
      [
        mapped.eventId,
        mapped.type,
        mapped.update.organizationId,
        mapped.update.customerId,
        mapped.update.subscriptionId,
        mapped.update.status,
        mapped.update.periodEnd,
      ],
    );
    return jsonResult(200, { ok: true, result: applied.rows[0]?.apply_billing_event ?? "applied" });
  } catch (error) {
    const code = typeof error === "object" && error ? (error as PgError).code : "";
    if (code === "P0002") return jsonError(422, "billing", "The billing notice did not match a business.");
    return jsonError(400, "billing", "The billing notice was not applied.");
  }
}
