import { segment, type HttpClient, type RequestOptions } from "../http.js";
import type { Collection, Notes, Order, OrderCreateParams, OrderListParams, Payment } from "../types.js";

/** https://razorpay.com/docs/api/orders/ */
export class Orders {
  constructor(private readonly http: HttpClient) {}

  /** Create an order. `currency` defaults to INR. */
  create(params: OrderCreateParams, options?: RequestOptions): Promise<Order> {
    return this.http.request("POST", "/orders", { body: { ...params, currency: params.currency ?? "INR" } }, options);
  }

  fetch(orderId: string, options?: RequestOptions): Promise<Order> {
    return this.http.request("GET", `/orders/${segment(orderId)}`, {}, options);
  }

  all(params: OrderListParams = {}, options?: RequestOptions): Promise<Collection<Order>> {
    return this.http.request("GET", "/orders", { query: { ...params } }, options);
  }

  fetchPayments(orderId: string, options?: RequestOptions): Promise<Collection<Payment>> {
    return this.http.request("GET", `/orders/${segment(orderId)}/payments`, {}, options);
  }

  /** Only `notes` can be changed on an order. */
  edit(orderId: string, params: { notes: Notes }, options?: RequestOptions): Promise<Order> {
    return this.http.request("PATCH", `/orders/${segment(orderId)}`, { body: params }, options);
  }
}
