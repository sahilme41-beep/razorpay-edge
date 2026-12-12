import { segment, type HttpClient, type RequestOptions } from "../http.js";
import type { Collection, ListParams, Plan, PlanCreateParams } from "../types.js";

/** https://razorpay.com/docs/api/payments/subscriptions/ (plans) */
export class Plans {
  constructor(private readonly http: HttpClient) {}

  create(params: PlanCreateParams, options?: RequestOptions): Promise<Plan> {
    return this.http.request("POST", "/plans", { body: params }, options);
  }

  fetch(planId: string, options?: RequestOptions): Promise<Plan> {
    return this.http.request("GET", `/plans/${segment(planId)}`, {}, options);
  }

  all(params: ListParams = {}, options?: RequestOptions): Promise<Collection<Plan>> {
    return this.http.request("GET", "/plans", { query: { ...params } }, options);
  }
}
