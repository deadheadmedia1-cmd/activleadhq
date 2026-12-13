import { verifyWebhook } from "@/domain/expansion";
import { appQuery } from "@/server/db";
import { jsonError, jsonResult } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[\w-]{8,80}$/.test(id)) return jsonError(404, "webhook", "That endpoint was not found.");
  const body = await request.text();
  if (body.length > 20000) return jsonError(413, "webhook", "The webhook body is too large.");
  const secretRow = await appQuery<{ webhook_secret: string | null }>("SELECT private.webhook_secret($1) AS webhook_secret", [id]);
  const secret = secretRow.rows[0]?.webhook_secret ?? "";
  const checked = await verifyWebhook({
    body,
    signature: request.headers.get("x-activlead-signature"),
    secret,
    nowSeconds: Math.floor(Date.now() / 1000),
    seenEventIds: [],
  });
  if (!checked.ok) return jsonError(401, "webhook", checked.message);
  const saved = await appQuery<{ accept_webhook_event: string | null }>(
    "SELECT private.accept_webhook_event($1, $2) AS accept_webhook_event",
    [id, checked.eventId],
  );
  if (!saved.rows[0]?.accept_webhook_event) return jsonError(409, "webhook", "This webhook event was already saved.");
  return jsonResult(200, { ok: true, eventId: checked.eventId });
}
