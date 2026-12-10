import { signupAccount } from "@/server/auth-store";
import { jsonError, jsonResult, rejectCrossSite } from "@/server/http";
import { limited } from "@/server/rate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;
  if (limited("signup", 30, 10 * 60 * 1000)) {
    return jsonError(429, "rate", "Too many new accounts. Wait and try again.");
  }
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    name?: string;
    business?: string;
  } | null;
  if (!body) return jsonError(400, "invalid", "The request could not be read.");
  const result = await signupAccount({
    email: body.email ?? "",
    password: body.password ?? "",
    name: body.name ?? "",
    business: body.business ?? "",
  });
  if (!result.ok) {
    return jsonError(result.status, "signup", result.message, result.field ? { [result.field]: result.message } : undefined);
  }
  return jsonResult(200, {
    ok: true,
    message: "Email delivery is not connected. Open the verification link below to finish creating the business.",
    verificationPath: result.verificationPath,
  });
}
