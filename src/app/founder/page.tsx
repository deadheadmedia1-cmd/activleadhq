import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { withUser } from "@/server/db";
import { readCookie } from "@/server/http";

export const dynamic = "force-dynamic";

type Overview = {
  businesses: number;
  onboarding_complete: number;
  core_flow_complete: number;
  ai_requests: number;
  ai_denied: number;
  paying: number;
  past_due: number;
  canceled: number;
};

type Account = {
  organization_id: string;
  business_name: string;
  member_count: number;
  onboarding_complete: boolean;
  subscription_status: string;
  ai_requests: number;
};

export default async function FounderPage() {
  const token = await readCookie();
  if (!token) redirect("/signin");
  const data = await withUser(token, async (client, session) => {
    if (!session.mfaPassed) return "signin" as const;
    try {
      const overview = await client.query<Overview>("SELECT * FROM private.founder_overview()");
      const accounts = await client.query<Account>("SELECT * FROM private.founder_accounts()");
      return { overview: overview.rows[0], accounts: accounts.rows };
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? String((error as { code: string }).code) : "";
      if (code === "42501") return "forbidden" as const;
      throw error;
    }
  });
  if (!data || data === "signin") redirect("/signin");
  if (data === "forbidden") notFound();
  const overview = data.overview;
  return (
    <main id="content" className="landing">
      <h1>Founder overview</h1>
      <p>Counts only. Customer names, phone numbers, email addresses, and notes are not shown. Each visit is recorded.</p>
      <p>Support for this computer is the founder. No mail is sent from this page.</p>
      <p>Paying pilots: {overview?.paying ?? 0}. Broad expansion waits for 3 paying pilots.</p>
      <ul>
        <li>Businesses: {overview?.businesses ?? 0}</li>
        <li>Onboarding complete: {overview?.onboarding_complete ?? 0}</li>
        <li>Core flow complete: {overview?.core_flow_complete ?? 0}</li>
        <li>Draft requests: {overview?.ai_requests ?? 0}</li>
        <li>Drafts denied or blocked: {overview?.ai_denied ?? 0}</li>
        <li>Past due: {overview?.past_due ?? 0}</li>
        <li>Canceled: {overview?.canceled ?? 0}</li>
      </ul>
      <ul>
        {data.accounts.map((account) => (
          <li key={account.organization_id}>
            {account.business_name}: {account.member_count} people, plan {account.subscription_status}, onboarding {account.onboarding_complete ? "complete" : "open"}, drafts {account.ai_requests}
          </li>
        ))}
      </ul>
      <p><Link href="/app/settings">Back to settings</Link></p>
    </main>
  );
}
