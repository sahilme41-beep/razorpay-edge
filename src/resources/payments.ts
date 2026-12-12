import { segment, type HttpClient, type RequestOptions } from "../http.js";
import type {
  Collection,
  ListParams,
  Notes,
  Payment,
  PaymentFetchParams,
  PaymentListParams,
  PaymentRefundParams,
  Refund,
} from "../types.js";

/** https://razorpay.com/docs/api/payments/ */
export class Payments {
  constructor(private readonly http: HttpClient) {}

  all(params: PaymentListParams = {}, options?: RequestOptions): Promise<Collection<Payment>> {
    return this.http.request("GET", "/payments", { query: { ...params } }, options);
  }

  fetch(paymentId: string, params: PaymentFetchParams = {}, options?: RequestOptions): Promise<Payment> {
    return this.http.request("GET", `/payments/${segment(paymentId)}`, { query: { ...params } }, options);
  }

  /** Capture an authorized payment. `amount` must equal the authorized amount. */
  capture(paymentId: string, amount: number, currency?: string, options?: RequestOptions): Promise<Payment> {
    if (!amount) throw new TypeError("razorpay-edge: `amount` is mandatory");
    const body: { amount: number; currency?: string } = { amount };
    if (currency) body.currency = currency;
    return this.http.request("POST", `/payments/${segment(paymentId)}/capture`, { body }, options);
  }

  /** Refund a captured payment, fully (no amount) or partly. */
  refund(paymentId: string, params: PaymentRefundParams = {}, options?: RequestOptions): Promise<Refund> {
    return this.http.request("POST", `/payments/${segment(paymentId)}/refund`, { body: params }, options);
  }

  /** All refunds of one payment. */
  fetchMultipleRefund(paymentId: string, params: ListParams = {}, options?: RequestOptions): Promise<Collection<Refund>> {
    return this.http.request("GET", `/payments/${segment(paymentId)}/refunds`, { query: { ...params } }, options);
  }

  fetchRefund(paymentId: string, refundId: string, options?: RequestOptions): Promise<Refund> {
    return this.http.request("GET", `/payments/${segment(paymentId)}/refunds/${segment(refundId)}`, {}, options);
  }

  /** Only `notes` can be changed on a payment. */
  edit(paymentId: string, params: { notes: Notes }, options?: RequestOptions): Promise<Payment> {
    return this.http.request("PATCH", `/payments/${segment(paymentId)}`, { body: params }, options);
  }
}
