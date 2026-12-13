import { inviteFailure, inviteTeammate } from "@/server/auth-store";
import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const body = (await request.json().catch(() => null)) as { name?: string; email?: string } | null;
  if (!body) return jsonError(400, "invalid", "The request could not be read.");
  try {
    const result = await withUser(token, async (client, session) => {
      if (!session.mfaPassed || !session.emailVerified) {
        return { ok: false as const, status: 403, message: "Finish sign-in before inviting someone." };
      }
      if (session.role !== "owner") return { ok: false as const, status: 403, message: "Only an owner can invite someone." };
      return inviteTeammate(client, body.name ?? "", body.email ?? "");
    });
    if (!result) return jsonError(401, "auth", "Sign in to continue.");
    if (!result.ok) {
      return jsonError(result.status, "invite", result.message, result.field ? { [result.field]: result.message } : undefined);
    }
    return jsonResult(200, {
      ok: true,
      message: result.joinPath ? "Email is not connected, so the invitation link is shown here. It was not sent." : "The invitation email was sent. The link is not shown here.",
      joinPath: result.joinPath,
    });
  } catch (error) {
    const mapped = inviteFailure(error);
    if (mapped) return jsonError(mapped.status, "invite", mapped.message);
    throw error;
  }
}
