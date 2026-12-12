import { segment, type HttpClient, type RequestOptions } from "../http.js";
import type { Collection, Customer, CustomerCreateParams, CustomerEditParams, ListParams } from "../types.js";

/** https://razorpay.com/docs/api/customers/ */
export class Customers {
  constructor(private readonly http: HttpClient) {}

  create(params: CustomerCreateParams, options?: RequestOptions): Promise<Customer> {
    return this.http.request("POST", "/customers", { body: params }, options);
  }

  edit(customerId: string, params: CustomerEditParams, options?: RequestOptions): Promise<Customer> {
    return this.http.request("PUT", `/customers/${segment(customerId)}`, { body: params }, options);
  }

  fetch(customerId: string, options?: RequestOptions): Promise<Customer> {
    return this.http.request("GET", `/customers/${segment(customerId)}`, {}, options);
  }

  all(params: ListParams = {}, options?: RequestOptions): Promise<Collection<Customer>> {
    return this.http.request("GET", "/customers", { query: { ...params } }, options);
  }
}
