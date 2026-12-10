import { withUser } from "@/server/db";
import { clearSessionCookie, jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PgError = { code?: string };

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  let body: { businessName?: unknown };
  try {
    body = (await request.json()) as { businessName?: unknown };
  } catch {
    return jsonError(422, "delete", "Type the business name to confirm.");
  }
  if (typeof body.businessName !== "string") return jsonError(422, "delete", "Type the business name to confirm.");
  try {
    const removed = await withUser(token, async (client, session) => {
      if (session.role !== "owner" || !session.mfaPassed) return false;
      await client.query("SELECT private.delete_current_organization($1)", [body.businessName]);
      return true;
    });
    if (!removed) return jsonError(403, "forbidden", "Only an owner can delete this business.");
  } catch (error) {
    const code = typeof error === "object" && error ? (error as PgError).code : "";
    if (code === "22023") return jsonError(422, "delete", "That name does not match this business. Nothing was deleted.");
    if (code === "42501") return jsonError(403, "forbidden", "Only an owner can delete this business.");
    return jsonError(400, "delete", "The business was not deleted.");
  }
  await clearSessionCookie();
  return jsonResult(200, { ok: true, message: "This business was deleted from the local database." });
}
