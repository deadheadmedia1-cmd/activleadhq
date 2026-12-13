import { lookup } from "node:dns/promises";
import { guardScanUrl } from "@/domain/expansion";
import { summarizePwa } from "@/domain/remaining";
import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateAddress(address: string): boolean {
  return guardScanUrl(`http://${address}`).ok === false;
}

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const body = (await request.json().catch(() => null)) as { url?: unknown; kind?: unknown } | null;
  const pwa = body?.kind === "pwa";
  const guarded = guardScanUrl(typeof body?.url === "string" ? body.url : "");
  if (!guarded.ok) return jsonResult(200, { ok: true, status: "blocked", note: guarded.message, url: typeof body?.url === "string" ? body.url : "" });
  const session = await withUser(token, async (_client, current) => current);
  if (!session?.mfaPassed) return jsonError(403, "auth", "Finish sign-in before scanning.");
  if (session.role !== "owner") return jsonError(403, "auth", "Only an owner can scan a site.");
  try {
    const resolved = await lookup(guarded.url.hostname);
    if (privateAddress(resolved.address)) {
      return jsonResult(200, { ok: true, status: "blocked", note: "That name points at a private address.", url: guarded.url.toString() });
    }
    const response = await fetch(guarded.url, { redirect: "manual", signal: AbortSignal.timeout(4000) });
    if (response.status >= 300 && response.status < 400) {
      return jsonResult(200, { ok: true, status: "blocked", note: "Redirects are not followed.", url: guarded.url.toString() });
    }
    const bytes = Buffer.from(await response.arrayBuffer()).subarray(0, 65536);
    const note = pwa ? summarizePwa(bytes.toString("utf8")).note : `Fetched ${bytes.length} bytes. The page was not executed.`;
    return jsonResult(200, {
      ok: true,
      status: "recorded",
      note,
      url: guarded.url.toString(),
    });
  } catch {
    return jsonResult(200, { ok: true, status: "blocked", note: "The scan did not complete.", url: guarded.url.toString() });
  }
}
