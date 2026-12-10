import { createAccountDraft } from "@/server/drafts";
import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(422, "draft", "The draft request was not understood.");
  }
  if (typeof body !== "object" || !body) return jsonError(422, "draft", "The draft request was not understood.");
  const result = await withUser(token, async (client, session) => {
    if (!session.mfaPassed) return { ok: false as const, status: 403, message: "Finish sign-in before drafting." };
    return createAccountDraft(client, body as Record<string, unknown>, null);
  });
  if (!result) return jsonError(401, "auth", "Sign in to continue.");
  if (!result.ok) return jsonError(result.status, "draft", result.message);
  return jsonResult(200, {
    ok: true,
    source: result.source,
    subject: result.subject,
    body: result.body,
    notice: result.notice,
  });
}
