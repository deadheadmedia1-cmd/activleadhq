import { appQuery } from "@/server/db";
import { jsonError, jsonResult } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await context.params;
  if (!/^frm_[a-f0-9]+$/.test(publicId) || publicId.length > 40) {
    return jsonError(404, "unavailable", "This form is not available.");
  }
  const brand = await appQuery<{ form_brand: string | null }>("SELECT private.form_brand($1) AS form_brand", [publicId]);
  return jsonResult(200, { label: brand.rows[0]?.form_brand ?? null });
}
