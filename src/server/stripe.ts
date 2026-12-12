import { createHmac, timingSafeEqual } from "node:crypto";

export type BillingStatus = "incomplete" | "trialing" | "active" | "past_due" | "canceled" | "unpaid";

export type BillingUpdate = {
  organizationId: string | null;
  customerId: string | null;
  subscriptionId: string | null;
  status: BillingStatus;
  periodEnd: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STATUSES = new Set<BillingStatus>(["incomplete", "trialing", "active", "past_due", "canceled", "unpaid"]);

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function orgId(metadata: Record<string, unknown> | null): string | null {
  const value = text(metadata?.organization_id);
  return value && UUID.test(value) ? value : null;
}

function statusOf(value: unknown): BillingStatus | null {
  if (value === "incomplete_expired") return "unpaid";
  return typeof value === "string" && STATUSES.has(value as BillingStatus) ? value as BillingStatus : null;
}

export function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSec: number): boolean {
  if (!header || !secret) return false;
  const items = header.split(",").map((item) => item.trim());
  const stamp = items.find((item) => item.startsWith("t="))?.slice(2);
  const signatures = items.filter((item) => item.startsWith("v1=")).map((item) => item.slice(3));
  if (!stamp || !/^\d+$/.test(stamp) || signatures.length === 0) return false;
  if (Math.abs(nowSec - Number(stamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${stamp}.${payload}`).digest("hex");
  const left = Buffer.from(expected);
  return signatures.some((signature) => {
    const right = Buffer.from(signature);
    return left.length === right.length && timingSafeEqual(left, right);
  });
}

export function mapStripeEvent(payload: unknown): { ok: true; eventId: string; type: string; update: BillingUpdate } | { ok: false; message: string } {
  const event = record(payload);
  const data = record(event?.data);
  const object = record(data?.object);
  const eventId = text(event?.id);
  const type = text(event?.type);
  if (!event || !object || !eventId || !type || eventId.length > 120) {
    return { ok: false, message: "The billing notice was not understood." };
  }
  const metadata = record(object.metadata);
  const customerId = text(object.customer);
  const subscriptionId = text(object.subscription) ?? (type.startsWith("customer.subscription") ? text(object.id) : null);
  const period = typeof object.current_period_end === "number" ? new Date(object.current_period_end * 1000).toISOString() : null;

  if (type === "checkout.session.completed") {
    const organizationId = orgId(metadata);
    if (!organizationId) return { ok: false, message: "The billing notice did not name a business." };
    return {
      ok: true,
      eventId,
      type,
      update: { organizationId, customerId, subscriptionId, status: "incomplete", periodEnd: null },
    };
  }

  if (type === "customer.subscription.created" || type === "customer.subscription.updated" || type === "customer.subscription.deleted") {
    const status = type === "customer.subscription.deleted" ? "canceled" : statusOf(object.status);
    if (!status) return { ok: false, message: "The subscription status was not recognized." };
    return {
      ok: true,
      eventId,
      type,
      update: { organizationId: orgId(metadata), customerId, subscriptionId, status, periodEnd: period },
    };
  }

  if (type === "invoice.payment_failed") {
    return {
      ok: true,
      eventId,
      type,
      update: { organizationId: orgId(metadata), customerId, subscriptionId, status: "past_due", periodEnd: null },
    };
  }

  return { ok: false, message: "That billing notice is not applied." };
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID && process.env.STRIPE_WEBHOOK_SECRET);
}

export function billingVerified(): boolean {
  return stripeConfigured() && process.env.BILLING_VERIFIED === "verified";
}
