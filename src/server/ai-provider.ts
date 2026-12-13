import type { DraftPacket } from "@/domain/draft-policy";

export function aiConfigured(): boolean {
  return Boolean(process.env.AI_PROVIDER_URL && process.env.AI_PROVIDER_KEY);
}

export async function completeDraft(packet: DraftPacket): Promise<string> {
  if (!aiConfigured()) throw new Error("unset");
  const response = await fetch(process.env.AI_PROVIDER_URL as string, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.AI_PROVIDER_KEY}`,
    },
    body: JSON.stringify({
      businessName: packet.businessName,
      customerFirstName: packet.customerFirstName,
      service: packet.service,
      purpose: packet.purpose,
      tone: packet.tone,
      length: packet.length,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("provider");
  const payload = (await response.json()) as { text?: unknown };
  if (typeof payload.text !== "string") throw new Error("provider");
  return payload.text;
}
