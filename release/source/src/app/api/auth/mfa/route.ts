import { confirmMfa, mfaChallenge } from "@/server/auth-store";
import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";
import { limited } from "@/server/rate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const result = await withUser(token, async (_client, session) => {
    if (!session.emailVerified) return null;
    return mfaChallenge(session.userId, session.email);
  });
  if (!result) return jsonError(401, "auth", "Sign in to continue.");
  if (result.mode === "challenge") return jsonResult(200, { mode: "challenge" });
  return jsonResult(200, {
    mode: "enroll",
    secret: result.secret,
    otpauth: result.otpauth,
    message: "No mail service is connected. Enter this secret in an authenticator app, then type the 6-digit code.",
  });
}

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const body = (await request.json().catch(() => null)) as { code?: string } | null;
  const result = await withUser(token, async (_client, session) => {
    if (limited(`mfa:${session.userId}`, 8, 10 * 60 * 1000)) {
      return { ok: false as const, status: 429, message: "Too many codes. Wait and try again." };
    }
    return confirmMfa(session.userId, token, body?.code ?? "");
  });
  if (!result) return jsonError(401, "auth", "Sign in to continue.");
  if (!result.ok) {
    return jsonError(result.status, "mfa", result.message, result.field ? { [result.field]: result.message } : undefined);
  }
  return jsonResult(200, { ok: true, next: "/app" });
}
