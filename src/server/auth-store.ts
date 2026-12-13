import type { PoolClient } from "pg";
import { appQuery } from "@/server/db";
import { decoyHash, emailError, hashPassword, passwordError, verifyPassword } from "@/server/passwords";
import { randomToken, sha256 } from "@/server/tokens";
import { presentAuthLink } from "@/server/mail";
import { otpauthUrl, randomSecret, totpMatches } from "@/server/totp";

const SESSION_MS = 12 * 60 * 60 * 1000;

type Failure = { ok: false; status: number; message: string; field?: string };
type PgError = { code?: string; message?: string };

function pgError(error: unknown): PgError {
  return typeof error === "object" && error ? (error as PgError) : {};
}

async function openSession(userId: string, mfaPassed: boolean): Promise<string> {
  const raw = randomToken();
  await appQuery("SELECT private.create_session($1, $2, $3, $4)", [
    userId,
    sha256(raw),
    new Date(Date.now() + SESSION_MS),
    mfaPassed,
  ]);
  return raw;
}

export async function signupAccount(input: {
  email: string;
  password: string;
  name: string;
  business: string;
}): Promise<Failure | { ok: true; verificationPath: string }> {
  const emailProblem = emailError(input.email);
  if (emailProblem) return { ok: false, status: 422, message: emailProblem, field: "email" };
  const passwordProblem = passwordError(input.password);
  if (passwordProblem) return { ok: false, status: 422, message: passwordProblem, field: "password" };
  if (input.name.trim().length < 2 || input.name.trim().length > 80) {
    return { ok: false, status: 422, message: "Enter your name.", field: "name" };
  }
  if (input.business.trim().length < 2 || input.business.trim().length > 80) {
    return { ok: false, status: 422, message: "Enter the business name.", field: "business" };
  }
  try {
    const passwordHash = await hashPassword(input.password);
    const created = await appQuery<{ token: string }>("SELECT token FROM private.signup($1, $2, $3, $4)", [
      input.email,
      passwordHash,
      input.name,
      input.business,
    ]);
    const token = created.rows[0]?.token;
    if (!token) return { ok: false, status: 500, message: "The business was not created." };
    const delivery = await presentAuthLink("verify", `/verify?token=${token}`);
    return { ok: true, verificationPath: delivery.mailed ? "" : delivery.path };
  } catch (error) {
    const databaseError = pgError(error);
    if (databaseError.code === "42501" && (databaseError.message ?? "").includes("pilot_closed")) {
      return { ok: false, status: 403, message: "This private pilot accepts named businesses only." };
    }
    if (databaseError.code === "23505") {
      return { ok: false, status: 409, message: "An account with that email already exists. Sign in instead." };
    }
    throw error;
  }
}

export async function verifyEmail(token: string): Promise<Failure | { ok: true; sessionToken: string; next: "/mfa" | "/app" }> {
  const verified = await appQuery<{ user_id: string; role: string }>("SELECT user_id, role FROM private.consume_verification($1)", [
    sha256(token.trim()),
  ]);
  const row = verified.rows[0];
  if (!row) return { ok: false, status: 400, message: "This verification link is invalid or already used." };
  const sessionToken = await openSession(row.user_id, row.role === "member");
  return { ok: true, sessionToken, next: row.role === "owner" ? "/mfa" : "/app" };
}

export async function signIn(email: string, password: string): Promise<
  Failure | { ok: true; sessionToken: string; next: "/mfa" | "/app" }
> {
  const emailProblem = emailError(email);
  if (emailProblem) return { ok: false, status: 422, message: emailProblem, field: "email" };
  const blocked = await appQuery<{ login_blocked: boolean }>("SELECT private.login_blocked($1) AS login_blocked", [email]);
  if (blocked.rows[0]?.login_blocked) {
    return { ok: false, status: 429, message: "Too many sign-in attempts. Wait and try again." };
  }
  const found = await appQuery<{
    user_id: string;
    password_hash: string;
    email_verified: boolean;
    role: string;
  }>("SELECT user_id, password_hash, email_verified, role FROM private.login_lookup($1)", [email]);
  const row = found.rows[0];
  const hash = row?.password_hash ?? (await decoyHash());
  const match = await verifyPassword(password, hash);
  if (!row || !match) {
    await appQuery("SELECT private.note_login_failure($1)", [email]);
    return { ok: false, status: 401, message: "Email or password is not valid." };
  }
  if (!row.email_verified) {
    return {
      ok: false,
      status: 403,
      message: "Verify your email before signing in. The verification link was shown when the business was created.",
    };
  }
  await appQuery("SELECT private.clear_login_failures($1)", [email]);
  const sessionToken = await openSession(row.user_id, row.role === "member");
  return { ok: true, sessionToken, next: row.role === "owner" ? "/mfa" : "/app" };
}

export async function signOut(rawToken: string): Promise<void> {
  await appQuery("SELECT private.delete_session($1)", [sha256(rawToken)]);
}

export async function mfaChallenge(
  userId: string,
  email: string,
): Promise<{ mode: "enroll"; secret: string; otpauth: string } | { mode: "challenge" }> {
  const existing = await appQuery<{ secret: string; confirmed: boolean }>("SELECT secret, confirmed FROM private.mfa_status($1)", [
    userId,
  ]);
  const row = existing.rows[0];
  if (row?.confirmed) return { mode: "challenge" };
  const secret = row?.secret ?? (await saveNewSecret(userId));
  return { mode: "enroll", secret, otpauth: otpauthUrl(email, secret) };
}

async function saveNewSecret(userId: string): Promise<string> {
  const secret = randomSecret();
  const saved = await appQuery<{ save_mfa_secret: string }>("SELECT private.save_mfa_secret($1, $2) AS save_mfa_secret", [
    userId,
    secret,
  ]);
  return saved.rows[0]?.save_mfa_secret ?? secret;
}

export async function confirmMfa(userId: string, rawToken: string, code: string): Promise<Failure | { ok: true }> {
  const existing = await appQuery<{ secret: string; confirmed: boolean }>("SELECT secret, confirmed FROM private.mfa_status($1)", [
    userId,
  ]);
  const secret = existing.rows[0]?.secret;
  if (!secret || !totpMatches(secret, code)) {
    return { ok: false, status: 422, message: "That code is not valid.", field: "code" };
  }
  await appQuery("SELECT private.confirm_mfa($1)", [userId]);
  const passed = await appQuery<{ pass_mfa: boolean }>("SELECT private.pass_mfa($1) AS pass_mfa", [sha256(rawToken)]);
  if (!passed.rows[0]?.pass_mfa) return { ok: false, status: 401, message: "Sign in again, then enter the code." };
  return { ok: true };
}

export async function inviteTeammate(
  client: PoolClient,
  name: string,
  email: string,
): Promise<Failure | { ok: true; joinPath: string }> {
  const emailProblem = emailError(email);
  if (emailProblem) return { ok: false, status: 422, message: emailProblem, field: "email" };
  if (name.trim().length < 2 || name.trim().length > 80) {
    return { ok: false, status: 422, message: "Enter the person's name.", field: "name" };
  }
  const created = await client.query<{ token: string }>("SELECT token FROM private.invite_member($1, $2)", [name, email]);
  const token = created.rows[0]?.token;
  if (!token) return { ok: false, status: 403, message: "Only an owner can invite someone." };
  const delivery = await presentAuthLink("invite", `/join?token=${token}`);
  return { ok: true, joinPath: delivery.mailed ? "" : delivery.path };
}

export function inviteFailure(error: unknown): Failure | null {
  const pg = pgError(error);
  if (pg.message?.includes("seat_cap")) {
    return { ok: false, status: 409, message: "This local account already includes two people." };
  }
  if (pg.code === "42501" || pg.message?.includes("forbidden")) {
    return { ok: false, status: 403, message: "Only an owner can invite someone." };
  }
  if (pg.code === "23505") return { ok: false, status: 409, message: "That email already has an account." };
  return null;
}

export async function acceptInvite(token: string, password: string): Promise<Failure | { ok: true; sessionToken: string }> {
  const passwordProblem = passwordError(password);
  if (passwordProblem) return { ok: false, status: 422, message: passwordProblem, field: "password" };
  const passwordHash = await hashPassword(password);
  const accepted = await appQuery<{ user_id: string }>("SELECT invited_user_id AS user_id FROM private.accept_invite($1, $2)", [
    sha256(token.trim()),
    passwordHash,
  ]);
  const userId = accepted.rows[0]?.user_id;
  if (!userId) return { ok: false, status: 400, message: "This invitation link is invalid or already used." };
  return { ok: true, sessionToken: await openSession(userId, true) };
}
