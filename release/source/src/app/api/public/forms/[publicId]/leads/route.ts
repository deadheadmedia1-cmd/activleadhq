import { ingestPublicLead } from "@/server/public-lead";
import { jsonError, jsonResult } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await context.params;
  if (!/^frm_[a-f0-9]+$/.test(publicId) || publicId.length > 40) {
    return jsonError(404, "unavailable", "This form is not available.");
  }
  const raw = await request.text();
  if (raw.length > 8000) return jsonError(413, "too_large", "That submission is too large.");
  let name = "";
  let contact = "";
  let service = "";
  let description = "";
  let website = "";
  try {
    const body = JSON.parse(raw) as { name?: string; contact?: string; service?: string; description?: string; website?: string };
    name = body.name ?? "";
    contact = body.contact ?? "";
    service = body.service ?? "";
    description = body.description ?? "";
    website = body.website ?? "";
  } catch {
    return jsonError(400, "invalid", "The request could not be read.");
  }
  const status = await ingestPublicLead({ publicId, name, contact, service, description, honeypot: website });
  if (status === "unavailable") return jsonError(404, "unavailable", "This form is not available.");
  if (status === "limited") return jsonError(429, "rate", "Try again later.");
  if (status === "invalid") return jsonError(422, "invalid", "Check the name, contact, and service.");
  return jsonResult(200, { ok: true, message: "Received." });
}
