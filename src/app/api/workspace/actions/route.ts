import { parseWorkspaceAction } from "@/server/actions";
import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite, requestId } from "@/server/http";
import { applyWorkspaceAction } from "@/server/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const key = request.headers.get("idempotency-key") ?? "";
  if (!/^[\w-]{8,80}$/.test(key)) return jsonError(400, "idempotency", "Retry this save.");
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
  const action = parseWorkspaceAction(body?.action);
  if (!action) return jsonError(422, "invalid", "That action is not available.");
  const id = requestId();
  const result = await withUser(token, async (client, session) => {
    if (!session.emailVerified || !session.mfaPassed) return { ready: false as const };
    return { ready: true as const, applied: await applyWorkspaceAction(client, session, action, key, id) };
  });
  if (!result) return jsonError(401, "auth", "Sign in to continue.");
  if (!result.ready) return jsonError(403, "mfa", "Finish sign-in before opening the workspace.");
  const applied = result.applied;
  return jsonResult(applied.status, {
    ok: applied.ok,
    code: applied.ok ? "saved" : applied.status === 403 ? "forbidden" : "invalid",
    message: applied.message,
    state: applied.state,
    ...(applied.field ? { fieldErrors: { [applied.field]: applied.message } } : {}),
  }, id);
}
