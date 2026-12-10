import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const saved = await withUser(token, async (client, session) => {
    if (!session.mfaPassed) return false;
    await client.query(
      "INSERT INTO audit_event (organization_id, actor_user_id, action) VALUES (private.current_org(), private.current_user_id(), 'ai_draft_copied')",
    );
    return true;
  });
  if (!saved) return jsonError(401, "auth", "Sign in to continue.");
  return jsonResult(200, { ok: true });
}
