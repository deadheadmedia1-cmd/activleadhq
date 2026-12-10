import Link from "next/link";
import { redirect } from "next/navigation";
import { withUser } from "@/server/db";
import { readCookie } from "@/server/http";

export const dynamic = "force-dynamic";

export default async function BillingReturnPage() {
  const token = await readCookie();
  if (!token) redirect("/signin");
  const status = await withUser(token, async (client, session) => {
    if (!session.mfaPassed) return null;
    const row = await client.query<{ status: string }>(
      "SELECT status FROM entitlement WHERE organization_id = private.current_org()",
    );
    return row.rows[0]?.status ?? "local";
  });
  if (!status) redirect("/signin");
  return (
    <main id="content" className="landing">
      <h1>Billing</h1>
      <p>This page does not change the plan. Stripe confirms a plan only through a signed notice.</p>
      <p>Current plan record: {status}.</p>
      <p><Link href="/app/settings">Back to settings</Link></p>
    </main>
  );
}
