import { segment, type HttpClient, type RequestOptions } from "../http.js";
import type {
  PaymentLink,
  PaymentLinkCollection,
  PaymentLinkCreateParams,
  PaymentLinkEditParams,
  PaymentLinkListParams,
} from "../types.js";

/** https://razorpay.com/docs/api/payments/payment-links/ */
export class PaymentLinks {
  constructor(private readonly http: HttpClient) {}

  /** Create a payment link. `currency` defaults to INR. */
  create(params: PaymentLinkCreateParams, options?: RequestOptions): Promise<PaymentLink> {
    return this.http.request("POST", "/payment_links", { body: { ...params, currency: params.currency ?? "INR" } }, options);
  }

  fetch(paymentLinkId: string, options?: RequestOptions): Promise<PaymentLink> {
    return this.http.request("GET", `/payment_links/${segment(paymentLinkId)}`, {}, options);
  }

  /** Razorpay returns these under `payment_links`, not `items`. */
  all(params: PaymentLinkListParams = {}, options?: RequestOptions): Promise<PaymentLinkCollection> {
    return this.http.request("GET", "/payment_links", { query: { ...params } }, options);
  }

  edit(paymentLinkId: string, params: PaymentLinkEditParams, options?: RequestOptions): Promise<PaymentLink> {
    return this.http.request("PATCH", `/payment_links/${segment(paymentLinkId)}`, { body: params }, options);
  }

  cancel(paymentLinkId: string, options?: RequestOptions): Promise<PaymentLink> {
    return this.http.request("POST", `/payment_links/${segment(paymentLinkId)}/cancel`, {}, options);
  }

  /** Send the link again by SMS or email. */
  notifyBy(paymentLinkId: string, medium: "sms" | "email", options?: RequestOptions): Promise<{ success: boolean }> {
    return this.http.request("POST", `/payment_links/${segment(paymentLinkId)}/notify_by/${segment(medium)}`, {}, options);
  }
}
