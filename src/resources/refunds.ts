import { segment, type HttpClient, type RequestOptions } from "../http.js";
import type { Collection, Notes, Refund, RefundListParams } from "../types.js";

/** https://razorpay.com/docs/api/refunds/ */
export class Refunds {
  constructor(private readonly http: HttpClient) {}

  /** All refunds, or only those of `payment_id` when you pass it. */
  all(params: RefundListParams = {}, options?: RequestOptions): Promise<Collection<Refund>> {
    const { payment_id, ...query } = params;
    const path = payment_id ? `/payments/${segment(payment_id)}/refunds` : "/refunds";
    return this.http.request("GET", path, { query }, options);
  }

  fetch(refundId: string, params: { payment_id?: string } = {}, options?: RequestOptions): Promise<Refund> {
    const path = params.payment_id
      ? `/payments/${segment(params.payment_id)}/refunds/${segment(refundId)}`
      : `/refunds/${segment(refundId)}`;
    return this.http.request("GET", path, {}, options);
  }

  /** Only `notes` can be changed on a refund. */
  edit(refundId: string, params: { notes: Notes }, options?: RequestOptions): Promise<Refund> {
    return this.http.request("PATCH", `/refunds/${segment(refundId)}`, { body: params }, options);
  }
}
