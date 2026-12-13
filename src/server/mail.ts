import { deliveredLink } from "@/domain/expansion";

export function mailConfigured(): boolean {
  return (process.env.MAIL_TRANSPORT_URL ?? "").startsWith("https://");
}

export async function sendAuthLink(kind: "verify" | "invite", path: string): Promise<boolean> {
  if (!mailConfigured()) return false;
  const endpoint = process.env.MAIL_TRANSPORT_URL as string;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, path }),
    signal: AbortSignal.timeout(4000),
  });
  return response.ok;
}

export async function presentAuthLink(kind: "verify" | "invite", path: string): Promise<{ path: string; mailed: boolean }> {
  const sent = await sendAuthLink(kind, path);
  return deliveredLink(path, mailConfigured(), sent);
}
