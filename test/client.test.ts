import { afterEach, describe, expect, it, vi } from "vitest";
import Razorpay, { RazorpayConnectionError, RazorpayError, RazorpayTimeoutError, type FetchLike } from "../src/index.js";
import { json, mockFetch } from "./helpers.js";

const keys = { key_id: "rzp_test_abc", key_secret: "secret_xyz" };

function client(fetch: FetchLike, extra: Partial<ConstructorParameters<typeof Razorpay>[0]> = {}) {
  return new Razorpay({ ...keys, fetch, ...extra });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requests", () => {
  it("sends basic auth, a user agent and a JSON body, and defaults currency to INR", async () => {
    const fetch = mockFetch(json({ id: "order_1", entity: "order" }));
    const order = await client(fetch).orders.create({ amount: 50000, receipt: "r1" });

    expect(order.id).toBe("order_1");
    const call = fetch.calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://api.razorpay.com/v1/orders");
    expect(call.headers.authorization).toBe(`Basic ${btoa("rzp_test_abc:secret_xyz")}`);
    expect(call.headers["content-type"]).toBe("application/json");
    expect(call.headers["user-agent"]).toMatch(/^razorpay-edge\//);
    expect(call.body).toEqual({ amount: 50000, receipt: "r1", currency: "INR" });
  });

  it("does not let a caller override the Authorization header", async () => {
    const fetch = mockFetch(json({}));
    await client(fetch, { headers: { Authorization: "Bearer nope" } }).orders.fetch("order_1", {
      headers: { authorization: "Bearer nope" },
    });
    expect(fetch.calls[0]!.headers.authorization).toBe(`Basic ${btoa("rzp_test_abc:secret_xyz")}`);
  });

  it("encodes ids so they cannot change the path", async () => {
    const fetch = mockFetch(json({}));
    await client(fetch).payments.fetch("../orders?x=1");
    expect(fetch.calls[0]!.url).toBe("https://api.razorpay.com/v1/payments/..%2Forders%3Fx%3D1");
  });

  it("rejects an empty id before calling the API", () => {
    const fetch = mockFetch(json({}));
    expect(() => client(fetch).orders.fetch("")).toThrow(TypeError);
    expect(fetch.calls).toHaveLength(0);
  });

  it("builds query strings from dates, arrays and booleans", async () => {
    const fetch = mockFetch(json({ entity: "collection", count: 0, items: [] }));
    await client(fetch).orders.all({
      from: new Date("2026-01-01T00:00:00Z"),
      to: 1767312000,
      count: 50,
      authorized: true,
      "expand[]": ["payments", "transfers"],
    });
    const url = new URL(fetch.calls[0]!.url);
    expect(url.pathname).toBe("/v1/orders");
    expect(url.searchParams.get("from")).toBe("1767225600");
    expect(url.searchParams.get("to")).toBe("1767312000");
    expect(url.searchParams.get("count")).toBe("50");
    expect(url.searchParams.get("authorized")).toBe("1");
    expect(url.searchParams.getAll("expand[]")).toEqual(["payments", "transfers"]);
  });

  it("routes refunds.all with payment_id to the payment's refunds", async () => {
    const fetch = mockFetch(json({ entity: "collection", count: 0, items: [] }));
    await client(fetch).refunds.all({ payment_id: "pay_1", count: 5 });
    expect(fetch.calls[0]!.url).toBe("https://api.razorpay.com/v1/payments/pay_1/refunds?count=5");
  });

  it("sends the official SDK's body for subscription cancel and payment capture", async () => {
    const fetch = mockFetch(json({}));
    const rzp = client(fetch);
    await rzp.subscriptions.cancel("sub_1", true);
    await rzp.payments.capture("pay_1", 1000, "INR");
    expect(fetch.calls[0]!.url).toBe("https://api.razorpay.com/v1/subscriptions/sub_1/cancel");
    expect(fetch.calls[0]!.body).toEqual({ cancel_at_cycle_end: 1 });
    expect(fetch.calls[1]!.body).toEqual({ amount: 1000, currency: "INR" });
  });

  it("reaches any endpoint through request()", async () => {
    const fetch = mockFetch(json({ entity: "collection", count: 0, items: [] }));
    await client(fetch).request("GET", "/items", { query: { count: 20 } });
    expect(fetch.calls[0]!.url).toBe("https://api.razorpay.com/v1/items?count=20");
  });

  it("uses the global fetch when none is passed, called without a foreign `this`", async () => {
    const seen: unknown[] = [];
    vi.stubGlobal("fetch", function (this: unknown) {
      seen.push(this);
      return Promise.resolve(json({ id: "order_9" }));
    });
    const rzp = new Razorpay(keys);
    await expect(rzp.orders.fetch("order_9")).resolves.toMatchObject({ id: "order_9" });
    expect(seen[0]).not.toBe(rzp);
  });
});

describe("errors", () => {
  it("throws a RazorpayError shaped like the official SDK's rejection", async () => {
    const body = { error: { code: "BAD_REQUEST_ERROR", description: "The amount must be at least INR 1.00", field: "amount" } };
    const fetch = mockFetch(json(body, 400));
    const err = await client(fetch).orders.create({ amount: 1 }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(RazorpayError);
    expect(err).toBeInstanceOf(Error);
    const e = err as RazorpayError;
    expect(e.statusCode).toBe(400);
    expect(e.code).toBe("BAD_REQUEST_ERROR");
    expect(e.error.field).toBe("amount");
    expect(e.message).toBe("BAD_REQUEST_ERROR: The amount must be at least INR 1.00");
  });

  it("handles an error body that is not JSON", async () => {
    const fetch = mockFetch(new Response("<html>Bad Gateway</html>", { status: 502 }));
    const err = (await client(fetch, { maxRetries: 0 }).orders.fetch("order_1").catch((e: unknown) => e)) as RazorpayError;
    expect(err).toBeInstanceOf(RazorpayError);
    expect(err.statusCode).toBe(502);
    expect(err.code).toBe("HTTP_502");
  });

  it("flags a 200 that is not JSON", async () => {
    const fetch = mockFetch(new Response("oops", { status: 200 }));
    await expect(client(fetch).orders.fetch("order_1")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});

describe("retries and timeouts", () => {
  it("retries a GET after a 503 and returns the later success", async () => {
    const fetch = mockFetch(json({ error: { code: "SERVER_ERROR", description: "down" } }, 503, { "retry-after": "0" }), json({ id: "order_1" }));
    const order = await client(fetch).orders.fetch("order_1");
    expect(order.id).toBe("order_1");
    expect(fetch.calls).toHaveLength(2);
  });

  it("never retries a POST, so nothing is created twice", async () => {
    const fetch = mockFetch(json({ error: { code: "SERVER_ERROR", description: "down" } }, 503, { "retry-after": "0" }), json({ id: "order_1" }));
    await expect(client(fetch).orders.create({ amount: 100 })).rejects.toBeInstanceOf(RazorpayError);
    expect(fetch.calls).toHaveLength(1);
  });

  it("does not retry a 400", async () => {
    const fetch = mockFetch(json({ error: { code: "BAD_REQUEST_ERROR", description: "bad" } }, 400), json({}));
    await expect(client(fetch).orders.fetch("order_1")).rejects.toBeInstanceOf(RazorpayError);
    expect(fetch.calls).toHaveLength(1);
  });

  it("wraps network failures in RazorpayConnectionError after the retries run out", async () => {
    const fetch = mockFetch(new TypeError("fetch failed"));
    const err = await client(fetch, { maxRetries: 1 }).orders.fetch("order_1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RazorpayConnectionError);
    expect((err as Error).message).toContain("fetch failed");
    expect(fetch.calls).toHaveLength(2);
  });

  it("times out a request that hangs", async () => {
    const hanging: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const err = await client(hanging, { timeout: 20, maxRetries: 0 }).orders.fetch("order_1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RazorpayTimeoutError);
    expect(err).toBeInstanceOf(RazorpayConnectionError);
  });

  it("stops at once when the caller aborts", async () => {
    const hanging: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const controller = new AbortController();
    const pending = client(hanging, { maxRetries: 3 }).orders.fetch("order_1", { signal: controller.signal });
    controller.abort();
    const err = await pending.catch((e: unknown) => e);
    expect((err as Error).name).toBe("AbortError");
  });
});

describe("construction", () => {
  it("requires both keys", () => {
    expect(() => new Razorpay({ key_id: "", key_secret: "x" })).toThrow(/key_id/);
    expect(() => new Razorpay({ key_id: "x", key_secret: "" })).toThrow(/key_secret/);
  });

  it("refuses to run in a browser unless told to", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", {});
    expect(() => new Razorpay(keys)).toThrow(/browser/);
    expect(() => new Razorpay({ ...keys, dangerouslyAllowBrowser: true })).not.toThrow();
  });

  it("accepts a custom base URL", async () => {
    const fetch = mockFetch(json({}));
    await client(fetch, { baseUrl: "https://proxy.example.com/rzp/" }).plans.fetch("plan_1");
    expect(fetch.calls[0]!.url).toBe("https://proxy.example.com/rzp/plans/plan_1");
  });
});
