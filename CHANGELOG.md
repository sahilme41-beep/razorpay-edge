# Changelog

## Unreleased

- Added `Settlement` and `SettlementWebhookEvent` types for `settlement.processed` webhooks.

## 0.1.0

First release.

- `Razorpay` client with orders, payments, refunds, customers, plans, subscriptions and payment links, using the official SDK's method names.
- `rzp.request()` for any endpoint without a method yet.
- `constructWebhookEvent` and `verifyWebhookSignature`, with typed events for payments, orders, refunds, subscriptions and payment links.
- `verifyCheckoutResponse` and `verifyPaymentSignature` for Checkout's `razorpay_signature`.
- `paginate()` for list endpoints.
- Timeouts, retries for `GET` only, `AbortSignal` support, and typed errors.
- Runs on Node 20+, Bun, Deno, Cloudflare Workers and the Next.js Edge runtime, with no dependencies.
