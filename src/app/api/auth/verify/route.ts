import { verifyEmail } from "@/server/auth-store";
import { jsonError, jsonResult, rejectCrossSite, writeSessionCookie } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const result = await verifyEmail(body?.token ?? "");
  if (!result.ok) return jsonError(result.status, "verify", result.message);
  await writeSessionCookie(result.sessionToken);
  return jsonResult(200, { ok: true, next: result.next });
}
