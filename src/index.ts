import { Razorpay } from "./client.js";

export { Razorpay };
export default Razorpay;

export type { ClientOptions, FetchLike, HttpMethod, RequestOptions } from "./http.js";
export {
  RazorpayConnectionError,
  RazorpayError,
  RazorpaySignatureError,
  RazorpayTimeoutError,
  type RazorpayErrorDetail,
} from "./errors.js";
export {
  constructWebhookEvent,
  verifyWebhookSignature,
  type OrderPaidWebhookEvent,
  type PaymentLinkWebhookEvent,
  type PaymentWebhookEvent,
  type RazorpayWebhookEvent,
  type RazorpayWebhookEventName,
  type RefundWebhookEvent,
  type SettlementWebhookEvent,
  type SubscriptionWebhookEvent,
} from "./webhooks.js";
export {
  verifyPaymentSignature,
  verifyCheckoutResponse,
  type CheckoutResponse,
  type PaymentVerificationParams,
} from "./signatures.js";
export { paginate, type PaginateOptions } from "./paginate.js";
export type { BinaryLike } from "./crypto.js";
export { VERSION } from "./version.js";
export type * from "./types.js";

export type { Customers } from "./resources/customers.js";
export type { Orders } from "./resources/orders.js";
export type { PaymentLinks } from "./resources/paymentLinks.js";
export type { Payments } from "./resources/payments.js";
export type { Plans } from "./resources/plans.js";
export type { Refunds } from "./resources/refunds.js";
export type { Subscriptions } from "./resources/subscriptions.js";
