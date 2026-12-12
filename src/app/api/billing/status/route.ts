import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";
import { billingVerified, stripeConfigured } from "@/server/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const status = await withUser(token, async (client, session) => {
    if (!session.mfaPassed) return null;
    const row = await client.query<{ status: string; provider_customer_id: string | null }>(
      "SELECT status, provider_customer_id FROM entitlement WHERE organization_id = private.current_org()",
    );
    return row.rows[0] ?? { status: "local", provider_customer_id: null };
  });
  if (!status) return jsonError(401, "auth", "Sign in to continue.");
  return jsonResult(200, {
    ok: true,
    status: status.status,
    configured: stripeConfigured(),
    verified: billingVerified(),
    hasCustomer: Boolean(status.provider_customer_id),
  });
}
