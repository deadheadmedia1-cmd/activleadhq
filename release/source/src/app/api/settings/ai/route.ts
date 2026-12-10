import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TONES = new Set(["professional", "friendly", "direct"]);
const LENGTHS = new Set(["concise", "detailed"]);

export async function GET(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const settings = await withUser(token, async (client, session) => {
    if (!session.mfaPassed) return null;
    const row = await client.query<{ ai_opt_in: boolean; ai_tone: string; ai_length: string }>(
      `SELECT o.ai_opt_in, p.ai_tone, p.ai_length
         FROM organization o
         JOIN user_preference p ON p.organization_id = o.id AND p.user_id = private.current_user_id()
        WHERE o.id = private.current_org()`,
    );
    return row.rows[0] ?? null;
  });
  if (!settings) return jsonError(401, "auth", "Sign in to continue.");
  return jsonResult(200, { ok: true, optIn: settings.ai_opt_in, tone: settings.ai_tone, length: settings.ai_length });
}

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  let body: { optIn?: unknown; tone?: unknown; length?: unknown };
  try {
    body = (await request.json()) as { optIn?: unknown; tone?: unknown; length?: unknown };
  } catch {
    return jsonError(422, "settings", "Those settings were not understood.");
  }
  const saved = await withUser(token, async (client, session) => {
    if (!session.mfaPassed) return { ok: false as const, status: 403, message: "Finish sign-in first." };
    if (typeof body.optIn === "boolean") {
      if (session.role !== "owner") return { ok: false as const, status: 403, message: "Only an owner can turn AI drafts on or off." };
      await client.query("SELECT private.set_ai_opt_in($1)", [body.optIn]);
    }
    if (body.tone !== undefined || body.length !== undefined) {
      if (!TONES.has(String(body.tone)) || !LENGTHS.has(String(body.length))) {
        return { ok: false as const, status: 422, message: "Choose a tone and a length." };
      }
      await client.query(
        `UPDATE user_preference
            SET ai_tone = $1, ai_length = $2
          WHERE organization_id = private.current_org() AND user_id = private.current_user_id()`,
        [body.tone, body.length],
      );
    }
    return { ok: true as const };
  });
  if (!saved) return jsonError(401, "auth", "Sign in to continue.");
  if (!saved.ok) return jsonError(saved.status, "settings", saved.message);
  return jsonResult(200, { ok: true, message: "Saved." });
}
