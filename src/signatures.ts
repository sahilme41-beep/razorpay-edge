import { verifyHmacSha256Hex } from "./crypto.js";

/** Same parameters as the official SDK's `validatePaymentVerification`. */
export interface PaymentVerificationParams {
  payment_id: string;
  order_id?: string | null;
  subscription_id?: string | null;
  payment_link_id?: string | null;
  payment_link_reference_id?: string | null;
  payment_link_status?: string | null;
}

function present(value: string | null | undefined): value is string {
  return value !== undefined && value !== null && value !== "";
}

function payloadFor(params: PaymentVerificationParams): string {
  const paymentId = params.payment_id;
  if (present(params.order_id)) return `${params.order_id}|${paymentId}`;
  if (present(params.subscription_id)) return `${paymentId}|${params.subscription_id}`;
  if (present(params.payment_link_id)) {
    return `${params.payment_link_id}|${params.payment_link_reference_id ?? ""}|${params.payment_link_status ?? ""}|${paymentId}`;
  }
  throw new TypeError("razorpay-edge: pass order_id, subscription_id or payment_link_id");
}

/**
 * Checks the `razorpay_signature` that Checkout hands your frontend after a
 * payment, for orders, subscriptions and payment links.
 * Takes the same parameters as the official `validatePaymentVerification`,
 * but returns a Promise, so always `await` it.
 *
 * @param secret Your key secret (not the webhook secret).
 */
export function verifyPaymentSignature(
  params: PaymentVerificationParams,
  signature: string | null | undefined,
  secret: string,
): Promise<boolean> {
  if (!secret) throw new TypeError("razorpay-edge: secret is mandatory");
  if (!params || !present(params.payment_id)) throw new TypeError("razorpay-edge: payment_id is mandatory");
  return verifyHmacSha256Hex(secret, payloadFor(params), signature);
}

/** The object Razorpay Checkout passes to your `handler` after a successful payment. */
export interface CheckoutResponse {
  razorpay_payment_id: string;
  razorpay_signature: string;
  razorpay_order_id?: string;
  razorpay_subscription_id?: string;
  razorpay_payment_link_id?: string;
  razorpay_payment_link_reference_id?: string;
  razorpay_payment_link_status?: string;
}

/**
 * Verifies the object Checkout gives your `handler`, as it is. Post it to your
 * server untouched and call this with your key secret.
 *
 * ```ts
 * const ok = await verifyCheckoutResponse(await req.json(), env.RAZORPAY_KEY_SECRET);
 * ```
 */
export function verifyCheckoutResponse(response: CheckoutResponse, keySecret: string): Promise<boolean> {
  if (!response || typeof response !== "object") return Promise.resolve(false);
  if (!present(response.razorpay_payment_id) || !present(response.razorpay_signature)) return Promise.resolve(false);
  if (
    !present(response.razorpay_order_id) &&
    !present(response.razorpay_subscription_id) &&
    !present(response.razorpay_payment_link_id)
  ) {
    return Promise.resolve(false);
  }
  return verifyPaymentSignature(
    {
      payment_id: response.razorpay_payment_id,
      order_id: response.razorpay_order_id,
      subscription_id: response.razorpay_subscription_id,
      payment_link_id: response.razorpay_payment_link_id,
      payment_link_reference_id: response.razorpay_payment_link_reference_id,
      payment_link_status: response.razorpay_payment_link_status,
    },
    response.razorpay_signature,
    keySecret,
  );
}
