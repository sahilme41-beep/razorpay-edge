import { HttpClient, type ClientOptions, type HttpMethod, type RequestOptions } from "./http.js";
import { Customers } from "./resources/customers.js";
import { Orders } from "./resources/orders.js";
import { PaymentLinks } from "./resources/paymentLinks.js";
import { Payments } from "./resources/payments.js";
import { Plans } from "./resources/plans.js";
import { Refunds } from "./resources/refunds.js";
import { Subscriptions } from "./resources/subscriptions.js";

function renamed(oldName: string, newName: string): never {
  // The official helpers are synchronous. Ours must be async (Web Crypto), and
  // `if (helper(...))` without `await` would always pass, because a Promise is
  // truthy. So the old names fail loudly instead of returning a Promise.
  throw new TypeError(
    `razorpay-edge: Razorpay.${oldName}() is not available because signature checks are async here. ` +
      `Use \`await ${newName}(...)\` imported from "razorpay-edge".`,
  );
}

/**
 * A Razorpay API client that needs nothing but `fetch` and Web Crypto.
 *
 * ```ts
 * import Razorpay from "razorpay-edge";
 * const rzp = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
 * const order = await rzp.orders.create({ amount: 50000, receipt: "order_42" });
 * ```
 */
export class Razorpay {
  /**
   * @deprecated Throws on purpose. Use `await verifyWebhookSignature(body, signature, secret)`
   * or `constructWebhookEvent(...)`. The official helper is synchronous; this one could not
   * be, and a forgotten `await` would accept every webhook.
   */
  static validateWebhookSignature(..._args: unknown[]): never {
    return renamed("validateWebhookSignature", "verifyWebhookSignature");
  }

  /**
   * @deprecated Throws on purpose. Use `await verifyPaymentSignature(params, signature, secret)`
   * or `verifyCheckoutResponse(...)`.
   */
  static validatePaymentVerification(..._args: unknown[]): never {
    return renamed("validatePaymentVerification", "verifyPaymentSignature");
  }

  readonly orders: Orders;
  readonly payments: Payments;
  readonly refunds: Refunds;
  readonly customers: Customers;
  readonly plans: Plans;
  readonly subscriptions: Subscriptions;
  /** Named `paymentLink` like the official SDK. */
  readonly paymentLink: PaymentLinks;

  readonly #http: HttpClient;

  constructor(options: ClientOptions) {
    this.#http = new HttpClient(options);
    this.orders = new Orders(this.#http);
    this.payments = new Payments(this.#http);
    this.refunds = new Refunds(this.#http);
    this.customers = new Customers(this.#http);
    this.plans = new Plans(this.#http);
    this.subscriptions = new Subscriptions(this.#http);
    this.paymentLink = new PaymentLinks(this.#http);
  }

  /**
   * Call any Razorpay endpoint this package has no method for yet, with the
   * same auth, timeouts, retries and errors.
   *
   * ```ts
   * const items = await rzp.request("GET", "/items", { query: { count: 20 } });
   * ```
   */
  request<T = unknown>(
    method: HttpMethod,
    path: string,
    input: { query?: Record<string, unknown>; body?: unknown } = {},
    options?: RequestOptions,
  ): Promise<T> {
    return this.#http.request<T>(method, path, input, options);
  }
}
