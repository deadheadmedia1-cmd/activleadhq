import { randomBytes } from "node:crypto";
import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const created = await withUser(token, async (client, session) => {
    if (!session.mfaPassed || session.role !== "owner") return null;
    const id = `wh_${randomBytes(9).toString("hex")}`;
    const secret = randomBytes(24).toString("base64url");
    await client.query(
      "INSERT INTO webhook_endpoint (id, organization_id, secret) SELECT $1, private.current_org(), $2",
      [id, secret],
    );
    return { id, secret };
  });
  if (!created) return jsonError(403, "webhook", "Only an owner can add a webhook.");
  return jsonResult(200, { ok: true, id: created.id, secret: created.secret, message: "Copy the secret now. It is not shown again." });
}
