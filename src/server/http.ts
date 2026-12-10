import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionCookieOptions } from "@/server/session-cookie";

export function requestId(): string {
  return crypto.randomUUID();
}

export function jsonResult(status: number, body: Record<string, unknown>, id = requestId()): Response {
  return Response.json(
    { ...body, requestId: id },
    { status, headers: { "cache-control": "private, no-store", "x-request-id": id } },
  );
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>,
): Response {
  return jsonResult(status, {
    code,
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
  });
}

export function rejectCrossSite(request: Request): Response | null {
  if (request.headers.get("x-activlead-request") !== "1") {
    return jsonError(403, "csrf", "This action was blocked.");
  }
  const expected = (process.env.APP_ORIGIN ?? "http://127.0.0.1:3000").trim();
  const origin = request.headers.get("origin")?.trim();
  if (origin) return origin === expected ? null : jsonError(403, "csrf", "This action was blocked.");
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  return jsonError(403, "csrf", "This action was blocked.");
}

export async function readCookie(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export async function writeSessionCookie(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
