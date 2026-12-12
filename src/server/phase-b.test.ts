import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Client } from "pg";
import { inviteTeammate } from "@/server/auth-store";
import { acceptInvite, signupAccount, verifyEmail } from "@/server/auth-store";
import { getPool, withUser } from "@/server/db";
import { loadLocalEnv } from "@/server/load-env";
import { ingestPublicLead } from "@/server/public-lead";
import { confirmMfa, mfaChallenge } from "@/server/auth-store";
import { totpCode } from "@/server/totp";
import { applyWorkspaceAction, loadWorkspace } from "@/server/workspace";

loadLocalEnv();

const NOW = new Date("2026-12-09T15:00:00.000Z");
let admin: Client;

async function allowPilot(email: string) {
  await admin.query(
    "INSERT INTO private.pilot_allow (email) VALUES (lower(trim($1))) ON CONFLICT (email) DO NOTHING",
    [email],
  );
}

async function readyOwner(label: string) {
  const email = `${label}.${Date.now()}@example.com`;
  await allowPilot(email);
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

describe("phase B tenancy", () => {
  beforeAll(async () => {
    if (!process.env.DATABASE_ADMIN_URL || !process.env.DATABASE_URL) {
      throw new Error("Run npm run db:up before the Phase B tests.");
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

  it("keeps the app role from bypassing tenant isolation", async () => {
    const role = await admin.query<{ rolsuper: boolean; rolbypassrls: boolean }>(
      "SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'activlead_app'",
    );
    expect(role.rows[0]?.rolsuper).toBe(false);
    expect(role.rows[0]?.rolbypassrls).toBe(false);
    await expect(getPool().query("SELECT email FROM app_user")).rejects.toThrow(/permission denied/i);
    await expect(getPool().query("SELECT email FROM private.pilot_allow")).rejects.toThrow(/permission denied/i);

    const tokenA = await readyOwner("alpha");
    const tokenB = await readyOwner("beta");
    const added = await withUser(tokenA, async (client, session) => {
      const state = await loadWorkspace(client);
      return applyWorkspaceAction(client, session, {
        type: "add-lead",
        input: {
          name: "Pat Customer",
          contact: "(407) 555-0199",
          service: "HVAC repair",
          source: "Phone",
          description: "",
          ownerId: state.members[0]?.id ?? "",
          dueLocal: "2027-01-04T11:02",
          overrideHours: false,
        },
      }, "op-add", "req-add", NOW);
    });
    expect(added?.ok).toBe(true);
    expect(added?.state.leads[0]?.dueAt).toBe("2027-01-04T16:02:00.000Z");

    const seenByB = await withUser(tokenB, async (client) => (await client.query("SELECT id FROM lead")).rows.length);
    expect(seenByB).toBe(0);
    const unseen = await getPool().query("SELECT id FROM lead");
    expect(unseen.rows).toHaveLength(0);

    const other = await admin.query<{ id: string }>("SELECT id FROM organization WHERE name = 'beta HVAC'");
    expect(other.rows[0]?.id).toBeTruthy();
    await expect(withUser(tokenA, async (client) => client.query(
      `INSERT INTO lead (
         id, organization_id, name, service, source, contact, contact_key, description, lifecycle,
         created_at, version, created_by_user, hours_start_at_receipt, hours_end_at_receipt
       ) VALUES (gen_random_uuid(), $1, 'Other', 'Repair', 'Phone', '555', '555', '', 'New', now(), 1, true, '09:00', '17:00')`,
      [other.rows[0]?.id],
    ))).rejects.toThrow(/row-level security/i);
  });

  it("keeps an existing follow-up when hours change and ignores a repeated save", async () => {
    const token = await readyOwner("hours");
    const first = await withUser(token, async (client, session) => {
      const state = await loadWorkspace(client);
      return applyWorkspaceAction(client, session, {
        type: "add-lead",
        input: {
          name: "Pat Customer",
          contact: "pat@example.com",
          service: "HVAC repair",
          source: "Phone",
          description: "",
          ownerId: state.members[0]?.id ?? "",
          dueLocal: "2027-01-04T11:02",
          overrideHours: false,
        },
      }, "op-hours-add", "req-hours", NOW);
    });
    const lead = first?.state.leads[0];
    expect(lead?.dueAt).toBe("2027-01-04T16:02:00.000Z");
    expect(lead?.hoursStartAtReceipt).toBe("09:00");
    const changed = await withUser(token, async (client, session) =>
      applyWorkspaceAction(client, session, {
        type: "save-hours",
        start: "10:00",
        end: "16:00",
        responseTargetMinutes: 45,
      }, "op-hours", "req-hours-2", NOW),
    );
    expect(changed?.state.hoursStart).toBe("10:00");
    expect(changed?.state.leads[0]?.dueAt).toBe("2027-01-04T16:02:00.000Z");
    expect(changed?.state.leads[0]?.hoursStartAtReceipt).toBe("09:00");

    const contact = {
      type: "record-contact" as const,
      leadId: lead?.id ?? "",
      expectedVersion: lead?.version ?? 0,
      input: {
        method: "Phone" as const,
        outcome: "No answer",
        notes: "",
        next: "schedule" as const,
        dueLocal: "2027-01-05T11:00",
        overrideHours: false,
        amount: "",
        reason: "",
      },
    };
    const once = await withUser(token, async (client, session) =>
      applyWorkspaceAction(client, session, contact, "op-contact", "req-contact", NOW),
    );
    const twice = await withUser(token, async (client, session) =>
      applyWorkspaceAction(client, session, contact, "op-contact", "req-contact-2", NOW),
    );
    expect(once?.ok).toBe(true);
    expect(twice?.message).toBe("Already saved.");
    const contacts = twice?.state.leads[0]?.events.filter((event) => event.kind === "contact") ?? [];
    expect(contacts).toHaveLength(1);
    expect(twice?.state.leads[0]?.lifecycle).toBe("New");
  });

  it("creates a business only for an email on the pilot list", async () => {
    const email = `closed.${Date.now()}@example.com`;
    const account = {
      email,
      password: "correct horse battery",
      name: "Ada Owner",
      business: "Closed HVAC",
    };
    const refused = await signupAccount(account);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.status).toBe(403);
    const missing = await admin.query("SELECT id FROM app_user WHERE email = $1", [email]);
    expect(missing.rowCount).toBe(0);

    await allowPilot(email);
    const created = await signupAccount(account);
    expect(created.ok).toBe(true);
    const saved = await admin.query("SELECT id FROM app_user WHERE email = $1", [email]);
    expect(saved.rowCount).toBe(1);
  });

  it("blocks a member from business settings and stores one public inquiry", async () => {
    const token = await readyOwner("team");
    const invited = await withUser(token, async (client) => inviteTeammate(client, "Sam Member", `sam.${Date.now()}@example.com`));
    if (!invited || !invited.ok) throw new Error(invited && "message" in invited ? invited.message : "invite failed");
    const joinToken = new URL(invited.joinPath, "http://127.0.0.1:3000").searchParams.get("token") ?? "";
    const member = await acceptInvite(joinToken, "member horse battery");
    if (!member.ok) throw new Error(member.message);
    const denied = await withUser(member.sessionToken, async (client, session) =>
      applyWorkspaceAction(client, session, { type: "save-profile", businessName: "Renamed" }, "op-profile", "req-profile", NOW),
    );
    expect(denied?.status).toBe(403);
    expect(denied?.state.businessName).not.toBe("Renamed");

    const configured = await withUser(token, async (client, session) =>
      applyWorkspaceAction(client, session, { type: "save-form", configured: true }, "op-form", "req-form", NOW),
    );
    const publicId = configured?.state.publicFormId ?? "";
    expect(await ingestPublicLead({
      publicId,
      name: "Form Customer",
      contact: "(407) 555-0177",
      service: "Maintenance",
      description: "",
      honeypot: "",
    })).toBe("accepted");
    expect(await ingestPublicLead({
      publicId,
      name: "Form Customer",
      contact: "(407) 555-0177",
      service: "Maintenance",
      description: "",
      honeypot: "",
    })).toBe("duplicate");
    const leads = await withUser(token, async (client) => (await client.query("SELECT created_by_user FROM lead WHERE name = 'Form Customer'")).rows);
    expect(leads).toHaveLength(1);
    expect(leads?.[0]?.created_by_user).toBe(false);
  });
});
