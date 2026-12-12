import { segment, type HttpClient, type RequestOptions } from "../http.js";
import type {
  Collection,
  Subscription,
  SubscriptionCreateParams,
  SubscriptionListParams,
  SubscriptionUpdateParams,
} from "../types.js";

/** https://razorpay.com/docs/api/payments/subscriptions/ */
export class Subscriptions {
  constructor(private readonly http: HttpClient) {}

  create(params: SubscriptionCreateParams, options?: RequestOptions): Promise<Subscription> {
    return this.http.request("POST", "/subscriptions", { body: params }, options);
  }

  fetch(subscriptionId: string, options?: RequestOptions): Promise<Subscription> {
    return this.http.request("GET", `/subscriptions/${segment(subscriptionId)}`, {}, options);
  }

  all(params: SubscriptionListParams = {}, options?: RequestOptions): Promise<Collection<Subscription>> {
    return this.http.request("GET", "/subscriptions", { query: { ...params } }, options);
  }

  update(subscriptionId: string, params: SubscriptionUpdateParams, options?: RequestOptions): Promise<Subscription> {
    return this.http.request("PATCH", `/subscriptions/${segment(subscriptionId)}`, { body: params }, options);
  }

  /** Cancel now, or at the end of the current billing cycle. */
  cancel(subscriptionId: string, cancelAtCycleEnd = false, options?: RequestOptions): Promise<Subscription> {
    return this.http.request(
      "POST",
      `/subscriptions/${segment(subscriptionId)}/cancel`,
      { body: { cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0 } },
      options,
    );
  }

  pause(subscriptionId: string, params: { pause_at: "now" } = { pause_at: "now" }, options?: RequestOptions): Promise<Subscription> {
    return this.http.request("POST", `/subscriptions/${segment(subscriptionId)}/pause`, { body: params }, options);
  }

  resume(subscriptionId: string, params: { resume_at: "now" } = { resume_at: "now" }, options?: RequestOptions): Promise<Subscription> {
    return this.http.request("POST", `/subscriptions/${segment(subscriptionId)}/resume`, { body: params }, options);
  }

  /** The change scheduled for the end of the cycle, if any. */
  pendingUpdate(subscriptionId: string, options?: RequestOptions): Promise<Subscription> {
    return this.http.request("GET", `/subscriptions/${segment(subscriptionId)}/retrieve_scheduled_changes`, {}, options);
  }

  cancelScheduledChanges(subscriptionId: string, options?: RequestOptions): Promise<Subscription> {
    return this.http.request("POST", `/subscriptions/${segment(subscriptionId)}/cancel_scheduled_changes`, {}, options);
  }
}
