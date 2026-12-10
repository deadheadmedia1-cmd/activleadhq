import { initials } from "@/domain/initials";
import { withUser } from "@/server/db";
import type { BoundSession } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";
import { loadWorkspace } from "@/server/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function viewer(session: BoundSession) {
  return {
    name: session.displayName,
    role: session.role === "owner" ? "Owner" as const : "Member" as const,
    initials: initials(session.displayName),
  };
}

export async function GET(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const result = await withUser(token, async (client, session) => {
    if (!session.emailVerified || !session.mfaPassed) return { ready: false as const };
    const founder = await client.query<{ session_founder: boolean }>("SELECT private.session_founder() AS session_founder");
    return {
      ready: true as const,
      state: await loadWorkspace(client),
      viewer: { ...viewer(session), founder: founder.rows[0]?.session_founder === true },
    };
  });
  if (!result) return jsonError(401, "auth", "Sign in to continue.");
  if (!result.ready) return jsonError(403, "mfa", "Finish sign-in before opening the workspace.");
  return jsonResult(200, { ok: true, state: result.state, viewer: result.viewer });
}
