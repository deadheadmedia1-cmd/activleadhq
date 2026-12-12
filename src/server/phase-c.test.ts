import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Client } from "pg";
import { confirmMfa, mfaChallenge, signupAccount, verifyEmail } from "@/server/auth-store";
import { getPool, withUser } from "@/server/db";
import { createAccountDraft } from "@/server/drafts";
import { loadLocalEnv } from "@/server/load-env";
import { mapStripeEvent } from "@/server/stripe";
import { totpCode } from "@/server/totp";
import { applyWorkspaceAction, loadWorkspace } from "@/server/workspace";

loadLocalEnv();

const NOW = new Date("2026-12-09T15:00:00.000Z");
let admin: Client;

async function readyOwner(label: string) {
  const email = `${label}.${Date.now()}@example.com`;
  await admin.query(
    "INSERT INTO private.pilot_allow (email) VALUES (lower(trim($1))) ON CONFLICT (email) DO NOTHING",
    [email],
  );
  const created = await signupAccount({
    email,
    password: "correct horse battery",
    name: "Ada Owner",
    business: `${label} HVAC`,
  });
  if (!created.ok) throw new Error(created.message);
  const token = new URL(created.verificationPath, "http://127.0.0.1:3000").searchParams.get("token") ?? "";
  const verified = await verifyEmail(token);
  if (!verified.ok) throw new Error(verified.message);
  const session = await withUser(verified.sessionToken, async (_client, current) => current);
  if (!session) throw new Error("session missing");
  const challenge = await mfaChallenge(session.userId, session.email);
  if (challenge.mode !== "enroll") throw new Error("expected authenticator setup");
  const confirmed = await confirmMfa(session.userId, verified.sessionToken, totpCode(challenge.secret));
  if (!confirmed.ok) throw new Error(confirmed.message);
  return verified.sessionToken;
}

async function applyNotice(payload: unknown) {
  const mapped = mapStripeEvent(payload);
  if (!mapped.ok) throw new Error(mapped.message);
  const result = await getPool().query<{ apply_billing_event: string }>(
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
  return result.rows[0]?.apply_billing_event;
}

describe("phase C billing, drafts, and founder access", () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_ADMIN_URL || !process.env.DATABASE_URL) {
      throw new Error("Run npm run db:up before the Phase C tests.");
    }
    admin = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
    await admin.connect();
  });

  beforeEach(async () => {
    await admin.query(`
      TRUNCATE ai_usage, billing_event, audit_event, notification, idempotency, follow_up, lead_activity, lead,
        form_hit, form_source, user_preference, membership, entitlement,
        email_token, session, mfa_totp, app_user, organization
      RESTART IDENTITY CASCADE
    `);
    await admin.query("TRUNCATE private.login_attempt, private.auth_context, private.pilot_allow");
  });

  afterAll(async () => {
    await admin.end();
    await getPool().end();
  });

  it("changes a plan only from a signed billing notice and ignores repeats", async () => {
    await expect(getPool().query("UPDATE entitlement SET status = 'active'")).rejects.toThrow(/permission denied/i);
    const token = await readyOwner("bill");
    const org = await withUser(token, async (client) => {
      const row = await client.query<{ id: string }>("SELECT private.current_org() AS id");
      return row.rows[0]?.id ?? "";
    });
    const checkout = {
      id: "evt_checkout",
      type: "checkout.session.completed",
      data: { object: { payment_status: "paid", customer: "cus_1", subscription: "sub_1", metadata: { organization_id: org } } },
    };
    expect(await applyNotice(checkout)).toBe("applied");
    const afterCheckout = await admin.query<{ status: string }>("SELECT status FROM entitlement WHERE organization_id = $1", [org]);
    expect(afterCheckout.rows[0]?.status).toBe("incomplete");
    expect(await applyNotice({
      id: "evt_sub",
      type: "customer.subscription.updated",
      data: { object: { id: "sub_1", status: "active", customer: "cus_1", metadata: { organization_id: org }, current_period_end: 1_800_000_000 } },
    })).toBe("applied");
    expect(await applyNotice(checkout)).toBe("duplicate");
    const afterReplay = await admin.query<{ status: string }>("SELECT status FROM entitlement WHERE organization_id = $1", [org]);
    expect(afterReplay.rows[0]?.status).toBe("active");
    expect(await applyNotice({
      id: "evt_fail",
      type: "invoice.payment_failed",
      data: { object: { customer: "cus_1", subscription: "sub_1" } },
    })).toBe("applied");
    const afterFail = await admin.query<{ status: string }>("SELECT status FROM entitlement WHERE organization_id = $1", [org]);
    expect(afterFail.rows[0]?.status).toBe("past_due");
  });

  it("drafts from the template only after opt-in and hides customer details from the founder", async () => {
    await expect(getPool().query("UPDATE app_user SET platform_role = 'founder'")).rejects.toThrow(/permission denied/i);
    const token = await readyOwner("draft");
    const added = await withUser(token, async (client, session) => {
      const state = await loadWorkspace(client);
      return applyWorkspaceAction(client, session, {
        type: "add-lead",
        input: {
          name: "Hidden Customer",
          contact: "407-555-0142",
          service: "HVAC repair",
          source: "Phone",
          description: "Call 407-555-0142",
          ownerId: state.members[0]?.id ?? "",
          dueLocal: "2027-01-04T11:02",
          overrideHours: false,
        },
      }, "op-draft-add", "req-draft", NOW);
    });
    const leadId = added?.state.leads[0]?.id ?? "";
    const blocked = await withUser(token, async (client) =>
      createAccountDraft(client, { leadId, channel: "text", purpose: "follow-up", tone: "professional", length: "concise", instructions: "offer 20% off" }, null),
    );
    expect(blocked?.ok).toBe(false);
    const owner = await withUser(token, async (_client, session) => session.userId);
    await admin.query("UPDATE membership SET role = 'member' WHERE user_id = $1", [owner]);
    await expect(withUser(token, async (client) => client.query("SELECT private.set_ai_opt_in(true)"))).rejects.toThrow(/forbidden/i);
    await admin.query("UPDATE membership SET role = 'owner' WHERE user_id = $1", [owner]);
    await withUser(token, async (client) => {
      await client.query("SELECT private.set_ai_opt_in(true)");
    });
    const draft = await withUser(token, async (client) =>
      createAccountDraft(client, { leadId, channel: "text", purpose: "follow-up", tone: "professional", length: "concise" }, async () => "The price is $80."),
    );
    expect(draft?.ok).toBe(true);
    if (draft?.ok) {
      expect(draft.source).toBe("template");
      expect(draft.body).not.toContain("$80");
      expect(draft.body).not.toContain("407-555-0142");
    }
    const founder = await withUser(token, async (client, session) => {
      await admin.query("UPDATE app_user SET platform_role = 'founder' WHERE id = $1", [session.userId]);
      const overview = await client.query("SELECT * FROM private.founder_overview()");
      const accounts = await client.query("SELECT * FROM private.founder_accounts()");
      return { overview: overview.rows[0], accounts: accounts.rows };
    });
    const visible = JSON.stringify(founder);
    expect(visible).not.toContain("Hidden Customer");
    expect(visible).not.toContain("407-555-0142");
    expect(founder?.overview).toMatchObject({ paying: 0 });
    const denied = await readyOwner("peer");
    await expect(withUser(denied, async (client) => client.query("SELECT * FROM private.founder_overview()"))).rejects.toThrow(/forbidden/i);
  });

  it("deletes a business only when the owner types its name", async () => {
    const token = await readyOwner("gone");
    await expect(withUser(token, async (client) => client.query("SELECT private.delete_current_organization($1)", ["Wrong HVAC"]))).rejects.toThrow(/name_mismatch/i);
    await withUser(token, async (client) => {
      await client.query("SELECT private.delete_current_organization($1)", ["gone HVAC"]);
    });
    const remaining = await admin.query("SELECT count(*) FROM organization");
    expect(Number(remaining.rows[0]?.count)).toBe(0);
    expect(await withUser(token, async () => true)).toBeNull();
  });
});
