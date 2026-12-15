# razorpay-edge

**A typed, zero-dependency Razorpay client for every JavaScript runtime.**
Built on `fetch` and Web Crypto, so it runs on the Next.js Edge runtime, Vercel, Cloudflare Workers, Bun, Deno and Node 20+ with no polyfills and no compatibility flags.

[![npm](https://img.shields.io/npm/v/razorpay-edge.svg)](https://www.npmjs.com/package/razorpay-edge)
[![CI](https://github.com/sahilme41-beep/razorpay-edge/actions/workflows/ci.yml/badge.svg)](https://github.com/sahilme41-beep/razorpay-edge/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/razorpay-edge.svg)](./LICENSE)

```ts
import Razorpay from "razorpay-edge";

const rzp = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
const order = await rzp.orders.create({ amount: 50000, receipt: "order_42" }); // ₹500.00
```

## Why

The official [`razorpay`](https://www.npmjs.com/package/razorpay) package is built for Node.js. It depends on axios, and its webhook and payment signature checks call Node's `crypto` module. The Next.js Edge runtime doesn't have that module, and Cloudflare Workers only provide it behind the `nodejs_compat` flag.

`razorpay-edge` uses only Web-standard APIs:

|                                                   | `razorpay` (official) | `razorpay-edge` |
| ------------------------------------------------- | --------------------- | --------------- |
| Runtime dependencies                              | axios                 | none            |
| Signature checks use                              | Node `crypto`         | Web Crypto      |
| Signature checks on Next.js Edge / Vercel Edge    | ✗                     | ✓               |
| Signature checks on Workers without `nodejs_compat` | ✗                   | ✓               |
| Types for incoming webhook events                 | ✗                     | ✓               |
| Built-in timeouts and retries                     | ✗                     | ✓               |

The method names and argument shapes match the official SDK, so moving over is mostly a one-line change ([see below](#migrating-from-razorpay)).

## Install

```bash
npm install razorpay-edge
```

Also `pnpm add razorpay-edge`, `yarn add razorpay-edge`, `bun add razorpay-edge` or `deno add npm:razorpay-edge`.

## Accept a payment, end to end

**1. Create an order on your server.**

```ts
// app/api/razorpay/order/route.ts (Next.js App Router)
import Razorpay from "razorpay-edge";

export const runtime = "edge";
const rzp = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID!, key_secret: process.env.RAZORPAY_KEY_SECRET! });

export async function POST() {
  const order = await rzp.orders.create({ amount: 49900, receipt: `rcpt_${Date.now()}` });
  return Response.json({ orderId: order.id, amount: order.amount });
}
```

**2. Open Razorpay Checkout in the browser with that `orderId`.** Checkout calls your `handler` with `razorpay_order_id`, `razorpay_payment_id` and `razorpay_signature`.

**3. Post the handler's response to your server and verify it.**

```ts
import { verifyCheckoutResponse } from "razorpay-edge";

export async function POST(request: Request) {
  const ok = await verifyCheckoutResponse(await request.json(), process.env.RAZORPAY_KEY_SECRET!);
  return Response.json({ ok }, { status: ok ? 200 : 400 });
}
```

`verifyCheckoutResponse` works for orders, subscriptions and payment links. Use the `order.paid` webhook as the source of truth, since a customer can close the tab before step 3 runs.

## Webhooks

`constructWebhookEvent` checks the `X-Razorpay-Signature` header and returns a typed event. Switch on `event.event` and TypeScript narrows the payload.

```ts
import { constructWebhookEvent, RazorpaySignatureError } from "razorpay-edge";

export async function POST(request: Request) {
  const body = await request.text(); // the raw body, never JSON.stringify(await request.json())

  let event;
  try {
    event = await constructWebhookEvent(body, request.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET!);
  } catch (err) {
    if (err instanceof RazorpaySignatureError) return new Response("bad signature", { status: 400 });
    throw err;
  }

  switch (event.event) {
    case "order.paid":
      await markPaid(event.payload.order.entity.id, event.payload.payment.entity.id);
      break;
    case "payment.failed":
      console.log(event.payload.payment.entity.error_description);
      break;
    case "settlement.processed":
      await recordSettlement(event.payload.settlement.entity.id, event.payload.settlement.entity.utr);
      break;
    case "subscription.charged":
      await extendAccess(event.payload.subscription.entity.id);
      break;
  }
  return new Response("ok");
}
```

Things that commonly go wrong with Razorpay webhooks:

- **Re-serialised body.** Verify the exact bytes you received. `request.text()`, `request.arrayBuffer()`, or Express's `express.raw({ type: "application/json" })`.
- **Wrong secret.** Webhooks are signed with the secret you typed when creating the webhook in the dashboard. Payment signatures from Checkout use your key secret. They are different.
- **Duplicate deliveries.** Razorpay retries, so store the `x-razorpay-event-id` header and skip ids you have already handled.

If you only want a yes/no, `await verifyWebhookSignature(body, signature, secret)` returns a boolean.

## API

The client mirrors the official SDK. Every method returns a Promise and takes an optional last argument of [request options](#timeouts-retries-and-cancelling).

| Resource                  | Methods                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `rzp.orders`              | `create`, `fetch`, `all`, `fetchPayments`, `edit`                                                    |
| `rzp.payments`            | `fetch`, `all`, `capture`, `refund`, `fetchMultipleRefund`, `fetchRefund`, `edit`                    |
| `rzp.refunds`             | `fetch`, `all`, `edit`                                                                               |
| `rzp.customers`           | `create`, `fetch`, `all`, `edit`                                                                     |
| `rzp.plans`               | `create`, `fetch`, `all`                                                                             |
| `rzp.subscriptions`       | `create`, `fetch`, `all`, `update`, `cancel`, `pause`, `resume`, `pendingUpdate`, `cancelScheduledChanges` |
| `rzp.paymentLink`         | `create`, `fetch`, `all`, `edit`, `cancel`, `notifyBy`                                               |

Not covered yet: invoices, items, QR codes, settlements, virtual accounts, Route transfers, disputes, tokens, addons and offers. See the [roadmap](./ROADMAP.md). Until they land, call any endpoint with the same auth, timeouts and errors:

```ts
const items = await rzp.request("GET", "/items", { query: { count: 20 } });
const qr = await rzp.request("POST", "/payments/qr_codes", { body: { type: "upi_qr", usage: "single_use" } });
```

Standalone helpers:

| Export                                           | What it does                                                    |
| ------------------------------------------------ | --------------------------------------------------------------- |
| `constructWebhookEvent(body, signature, secret)` | Verify a webhook and return the typed event, or throw.          |
| `verifyWebhookSignature(body, signature, secret)` | Verify a webhook, returning a boolean.                         |
| `verifyCheckoutResponse(response, keySecret)`    | Verify the object Checkout passes to your `handler`.            |
| `verifyPaymentSignature(params, signature, secret)` | Same parameters as the official `validatePaymentVerification`. |
| `paginate(fetchPage, options)`                   | Iterate over every page of a list endpoint.                     |

### Pagination

```ts
import { paginate } from "razorpay-edge";

const to = Math.floor(Date.now() / 1000);
for await (const payment of paginate((page) => rzp.payments.all({ ...page, to }))) {
  console.log(payment.id, payment.amount);
}
```

Razorpay pages by offset, newest first. Pass a fixed `to` so payments created while you iterate don't shift the pages. `from` and `to` also accept a `Date`.

### Errors

```ts
import { RazorpayError, RazorpayConnectionError, RazorpayTimeoutError } from "razorpay-edge";

try {
  await rzp.payments.capture("pay_123", 50000, "INR");
} catch (err) {
  if (err instanceof RazorpayError) {
    err.statusCode;        // 400
    err.code;              // "BAD_REQUEST_ERROR"
    err.error.description; // "This payment has already been captured"
    err.error.field;       // the offending field, when Razorpay names one
  } else if (err instanceof RazorpayTimeoutError) {
    // took longer than `timeout`
  } else if (err instanceof RazorpayConnectionError) {
    // could not reach Razorpay
  }
}
```

`RazorpayError` has the same `statusCode` and `error` properties as the object the official SDK rejects with, so existing `catch` blocks keep working.

### Timeouts, retries and cancelling

```ts
const rzp = new Razorpay({
  key_id,
  key_secret,
  timeout: 10_000, // ms, default 30 000
  maxRetries: 2,   // default 2
});

await rzp.orders.fetch("order_123", { signal: AbortSignal.timeout(3000), maxRetries: 0 });
```

Only `GET` requests are retried, after a network error, a `429` or a `5xx`, with exponential backoff that respects `Retry-After`. Requests that create or change something (orders, captures, refunds) are never retried, so a flaky network cannot charge or refund twice.

### Other options

| Option                    | Default                       | Purpose                                                   |
| ------------------------- | ----------------------------- | --------------------------------------------------------- |
| `baseUrl`                 | `https://api.razorpay.com/v1` | Point at a proxy or a mock server.                        |
| `fetch`                   | global `fetch`                | Bring your own fetch, for tests or instrumentation.       |
| `headers`                 | none                          | Extra headers on every request.                           |
| `dangerouslyAllowBrowser` | `false`                       | The client refuses to start in a browser, where your key secret would be public. |

## Migrating from `razorpay`

```diff
- import Razorpay from "razorpay";
+ import Razorpay from "razorpay-edge";
```

Then:

1. **Signature checks are async and renamed.** Web Crypto is async, so they return Promises. If they kept their old names, a leftover `if (Razorpay.validateWebhookSignature(...))` without `await` would always pass, because a Promise is truthy, and you would accept forged webhooks. So the old names throw an error that tells you what to use instead:

   | Official (sync)                                   | razorpay-edge (async)                                     |
   | ------------------------------------------------- | --------------------------------------------------------- |
   | `Razorpay.validateWebhookSignature(b, sig, s)`    | `await verifyWebhookSignature(b, sig, s)` or `await constructWebhookEvent(b, sig, s)` |
   | `validatePaymentVerification(params, sig, s)`     | `await verifyPaymentSignature(params, sig, s)` or `await verifyCheckoutResponse(response, s)` |

2. **No callbacks.** Every method returns a Promise. If you passed a callback as the last argument, use `await` or `.then()`.
3. **Resources not covered yet** are reachable with `rzp.request(method, path, { query, body })`.

## Runtime support

CI runs the test suite on Node 22 and 24, and runs the built package on Node 20, Bun, Deno and workerd (the Cloudflare Workers runtime).

| Runtime                         | Status |
| ------------------------------- | ------ |
| Node.js 20+                     | ✓      |
| Next.js (Node and Edge runtimes) | ✓     |
| Vercel Functions and Edge       | ✓      |
| Cloudflare Workers / Pages      | ✓ no `nodejs_compat` needed |
| Bun                             | ✓      |
| Deno 2                          | ✓ no permissions needed beyond `--allow-net` |
| Browsers                        | refused on purpose: your key secret must stay on the server |

The package is ESM. On Node 20.19+ and 22.12+, `require("razorpay-edge")` also works.

## Security

- Signatures are compared with `crypto.subtle.verify`, which runs in constant time.
- Ids are URL-encoded, so an id taken from user input cannot reach another endpoint.
- Your key secret only ever goes into the `Authorization` header; caller headers cannot override it.
- The client refuses to start in a browser.

Found a vulnerability? Please follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## Contributing

Adding a missing resource takes about 15 minutes, and [CONTRIBUTING.md](./CONTRIBUTING.md) walks you through it. Issues labelled [`good first issue`](https://github.com/sahilme41-beep/razorpay-edge/labels/good%20first%20issue) are a good place to start.

## License

[MIT](./LICENSE)

---

This is a community project. It is not made, endorsed or supported by Razorpay. "Razorpay" is a trademark of Razorpay Software Private Limited, used here only to say what this library talks to.
