import { toBytes, verifyHmacSha256Hex, type BinaryLike } from "./crypto.js";
import { RazorpaySignatureError } from "./errors.js";
import type { Order, Payment, PaymentLink, Refund, Settlement, Subscription } from "./types.js";

interface Wrapped<T> {
  entity: T;
}

interface BaseEvent<Name extends string, Payload> {
  entity: "event";
  account_id: string;
  event: Name;
  contains: string[];
  payload: Payload;
  created_at: number;
}

export type PaymentWebhookEvent = BaseEvent<
  "payment.authorized" | "payment.captured" | "payment.failed",
  { payment: Wrapped<Payment> }
>;

export type OrderPaidWebhookEvent = BaseEvent<"order.paid", { payment: Wrapped<Payment>; order: Wrapped<Order> }>;

export type RefundWebhookEvent = BaseEvent<
  "refund.created" | "refund.processed" | "refund.failed" | "refund.speed_changed",
  { refund: Wrapped<Refund>; payment?: Wrapped<Payment> }
>;

export type SubscriptionWebhookEvent = BaseEvent<
  | "subscription.authenticated"
  | "subscription.activated"
  | "subscription.charged"
  | "subscription.completed"
  | "subscription.updated"
  | "subscription.pending"
  | "subscription.halted"
  | "subscription.cancelled"
  | "subscription.paused"
  | "subscription.resumed",
  { subscription: Wrapped<Subscription>; payment?: Wrapped<Payment> }
>;

export type PaymentLinkWebhookEvent = BaseEvent<
  "payment_link.paid" | "payment_link.partially_paid" | "payment_link.expired" | "payment_link.cancelled",
  { payment_link: Wrapped<PaymentLink>; payment?: Wrapped<Payment>; order?: Wrapped<Order> }
>;

export type SettlementWebhookEvent = BaseEvent<"settlement.processed", { settlement: Wrapped<Settlement> }>;

/**
 * Every webhook event this package has types for. Switch on `event.event` and
 * TypeScript narrows `event.payload` for you. Razorpay sends other events too
 * (disputes, invoices...): keep a `default` branch for them.
 */
export type RazorpayWebhookEvent =
  | PaymentWebhookEvent
  | OrderPaidWebhookEvent
  | RefundWebhookEvent
  | SubscriptionWebhookEvent
  | PaymentLinkWebhookEvent
  | SettlementWebhookEvent;

export type RazorpayWebhookEventName = RazorpayWebhookEvent["event"];

/**
 * Checks the `X-Razorpay-Signature` header of a webhook.
 *
 * Pass the raw body exactly as received (`await request.text()` or the bytes),
 * not `JSON.stringify(await request.json())`: re-serialising changes the bytes.
 * Unlike the official SDK this returns a Promise, because Web Crypto is async,
 * so always `await` it: an un-awaited Promise is truthy.
 *
 * @param body      Raw request body.
 * @param signature Value of the `X-Razorpay-Signature` header. `null` gives `false`.
 * @param secret    The webhook secret you set in the Razorpay dashboard (not your key secret).
 */
export function verifyWebhookSignature(
  body: BinaryLike,
  signature: string | null | undefined,
  secret: string,
): Promise<boolean> {
  return verifyHmacSha256Hex(secret, body, signature);
}

/**
 * Verifies a webhook and returns its parsed, typed event.
 * Throws `RazorpaySignatureError` when the signature is missing or wrong.
 *
 * ```ts
 * const event = await constructWebhookEvent(await req.text(), req.headers.get("x-razorpay-signature"), secret);
 * if (event.event === "payment.captured") event.payload.payment.entity.amount;
 * ```
 */
export async function constructWebhookEvent(
  body: BinaryLike,
  signature: string | null | undefined,
  secret: string,
): Promise<RazorpayWebhookEvent> {
  if (!signature) {
    throw new RazorpaySignatureError("razorpay-edge: the X-Razorpay-Signature header is missing");
  }
  if (!(await verifyHmacSha256Hex(secret, body, signature))) {
    throw new RazorpaySignatureError(
      "razorpay-edge: webhook signature does not match. Check that you pass the raw body and the webhook secret, not the key secret.",
    );
  }
  const text = typeof body === "string" ? body : new TextDecoder().decode(toBytes(body));
  return JSON.parse(text) as RazorpayWebhookEvent;
}
