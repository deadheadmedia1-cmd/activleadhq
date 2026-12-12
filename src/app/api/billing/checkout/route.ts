import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";
import { billingVerified } from "@/server/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const prepared = await withUser(token, async (_client, session) => {
    if (session.role !== "owner") return { ok: false as const, status: 403, message: "Only an owner can change the plan." };
    return { ok: true as const, organizationId: session.organizationId };
  });
  if (!prepared) return jsonError(401, "auth", "Sign in to continue.");
  if (!prepared.ok) return jsonError(prepared.status, "forbidden", prepared.message);
  if (!billingVerified()) {
    return jsonError(503, "billing_unverified", "Paid onboarding is deferred until billing is verified. Opening this page does not grant access.");
  }
  const origin = (process.env.APP_ORIGIN ?? "http://127.0.0.1:3000").trim();
  const price = process.env.STRIPE_PRICE_ID ?? "";
  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/billing/return`,
    cancel_url: `${origin}/app/settings`,
    client_reference_id: prepared.organizationId,
    "metadata[organization_id]": prepared.organizationId,
    "subscription_data[metadata][organization_id]": prepared.organizationId,
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const payload = (await response.json().catch(() => null)) as { url?: string } | null;
  if (!response.ok || !payload?.url) return jsonError(502, "billing", "Stripe did not open checkout. The plan was not changed.");
  await withUser(token, async (client) => {
    await client.query(
      "INSERT INTO audit_event (organization_id, actor_user_id, action) VALUES (private.current_org(), private.current_user_id(), 'checkout_started')",
    );
  });
  return jsonResult(200, { ok: true, url: payload.url });
}
