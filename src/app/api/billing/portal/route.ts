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
  const customer = await withUser(token, async (client, session) => {
    if (session.role !== "owner") return { ok: false as const, status: 403, message: "Only an owner can open the billing portal." };
    const row = await client.query<{ provider_customer_id: string | null }>(
      "SELECT provider_customer_id FROM entitlement WHERE organization_id = private.current_org()",
    );
    return { ok: true as const, customerId: row.rows[0]?.provider_customer_id ?? null };
  });
  if (!customer) return jsonError(401, "auth", "Sign in to continue.");
  if (!customer.ok) return jsonError(customer.status, "forbidden", customer.message);
  if (!customer.customerId) return jsonError(409, "billing", "Stripe has not confirmed a customer for this business yet.");
  if (!billingVerified()) return jsonError(503, "billing_unverified", "Paid onboarding is deferred until billing is verified.");
  const origin = (process.env.APP_ORIGIN ?? "http://127.0.0.1:3000").trim();
  const body = new URLSearchParams({
    customer: customer.customerId,
    return_url: `${origin}/app/settings`,
  });
  const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const payload = (await response.json().catch(() => null)) as { url?: string } | null;
  if (!response.ok || !payload?.url) return jsonError(502, "billing", "Stripe did not open the billing portal.");
  return jsonResult(200, { ok: true, url: payload.url });
}
