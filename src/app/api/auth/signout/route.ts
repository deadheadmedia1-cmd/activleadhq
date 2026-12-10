import { signOut } from "@/server/auth-store";
import { clearSessionCookie, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (token) await signOut(token);
  await clearSessionCookie();
  return jsonResult(200, { ok: true });
}
