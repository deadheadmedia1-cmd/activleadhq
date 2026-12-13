import { intakeDecision } from "@/domain/expansion";
import { withUser } from "@/server/db";
import { jsonError, jsonResult, readCookie, rejectCrossSite } from "@/server/http";
import { applyWorkspaceAction } from "@/server/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  const token = await readCookie();
  if (!token) return jsonError(401, "auth", "Sign in to continue.");
  const body = (await request.json().catch(() => null)) as { from?: unknown; subject?: unknown } | null;
  const from = typeof body?.from === "string" ? body.from : "";
  const subject = typeof body?.subject === "string" ? body.subject : "";
  const result = await withUser(token, async (client, session) => {
    if (!session.mfaPassed || session.role !== "owner") return { ok: false as const, status: 403, message: "Only an owner can import mail." };
    const { loadWorkspace } = await import("@/server/workspace");
    const state = await loadWorkspace(client);
    const decision = intakeDecision(state, from, subject);
    if (decision !== "create") return { ok: true as const, status: 200, decision, message: decision === "suppressed" ? "This sender is suppressed." : decision === "unmapped" ? "That mailbox is not the saved intake mailbox." : "This message needs review. It was not added." };
    const applied = await applyWorkspaceAction(client, session, {
      type: "add-lead",
      input: {
        name: from,
        contact: from,
        service: subject.slice(0, 120),
        source: "Email",
        description: "",
        ownerId: state.members.find((member) => member.role === "Owner")?.id ?? state.members[0]?.id ?? "",
        dueLocal: "2027-06-15T10:00",
        overrideHours: true,
      },
    }, `intake-${Date.now()}`, `intake-${Date.now()}`);
    return { ok: applied.ok, status: applied.status, decision, message: applied.message };
  });
  if (!result) return jsonError(401, "auth", "Sign in to continue.");
  if (!result.ok) return jsonError(result.status, "intake", result.message);
  return jsonResult(result.status, { ok: true, decision: result.decision, message: result.message });
}
