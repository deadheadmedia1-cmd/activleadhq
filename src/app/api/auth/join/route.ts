import { acceptInvite } from "@/server/auth-store";
import { jsonError, jsonResult, rejectCrossSite, writeSessionCookie } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const body = (await request.json().catch(() => null)) as { token?: string; password?: string } | null;
  if (!body) return jsonError(400, "invalid", "The request could not be read.");
  const result = await acceptInvite(body.token ?? "", body.password ?? "");
  if (!result.ok) {
    return jsonError(result.status, "join", result.message, result.field ? { [result.field]: result.message } : undefined);
  }
  await writeSessionCookie(result.sessionToken);
  return jsonResult(200, { ok: true, next: "/app" });
}
