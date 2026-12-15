# Roadmap

What's covered today is listed in the [README](./README.md#api). Everything below can already be reached with `rzp.request()`, but a typed method is nicer. Each line is a self-contained task, and most are a good first contribution: [CONTRIBUTING.md](./CONTRIBUTING.md) shows how. Items with an issue link have the exact endpoints written out; comment on the issue to claim it.

## Resources

- [ ] Items (`/items`): `create`, `fetch`, `all`, `edit`, `delete` ([#1](https://github.com/sahilme41-beep/razorpay-edge/issues/1))
- [ ] Invoices (`/invoices`): `create`, `fetch`, `all`, `edit`, `issue`, `cancel`, `notifyBy`, `delete` ([#11](https://github.com/sahilme41-beep/razorpay-edge/issues/11))
- [ ] QR codes (`/payments/qr_codes`): `create`, `fetch`, `all`, `fetchAllPayments`, `close` ([#2](https://github.com/sahilme41-beep/razorpay-edge/issues/2))
- [ ] Settlements (`/settlements`): `fetch`, `all`, `reports`, instant settlements ([#12](https://github.com/sahilme41-beep/razorpay-edge/issues/12))
- [ ] Virtual accounts / Smart Collect (`/virtual_accounts`) ([#14](https://github.com/sahilme41-beep/razorpay-edge/issues/14))
- [ ] Route: transfers and linked accounts (`/transfers`, `/payments/:id/transfers`) ([#13](https://github.com/sahilme41-beep/razorpay-edge/issues/13))
- [ ] Disputes (`/disputes`): `fetch`, `all`, `accept`, `contest` ([#3](https://github.com/sahilme41-beep/razorpay-edge/issues/3))
- [ ] Customer tokens (`/customers/:id/tokens`) ([#5](https://github.com/sahilme41-beep/razorpay-edge/issues/5))
- [ ] Subscription add-ons (`/subscriptions/:id/addons`, `/addons`) ([#4](https://github.com/sahilme41-beep/razorpay-edge/issues/4))
- [ ] Offers on orders and subscriptions
- [ ] Order `fetchTransferOrder`, payment `fetchCardDetails`, `fetchPaymentDowntime` ([#6](https://github.com/sahilme41-beep/razorpay-edge/issues/6))

## Webhooks

- [x] Type for [`settlement.processed`](https://razorpay.com/docs/webhooks/settlements/)
- [ ] Types for `invoice.*`, `dispute.*`, `qr_code.*`, `virtual_account.*`, `transfer.*` events ([#7](https://github.com/sahilme41-beep/razorpay-edge/issues/7))
- [ ] A helper that rejects events older than N minutes (replay protection) ([#15](https://github.com/sahilme41-beep/razorpay-edge/issues/15))

## Developer experience

- [ ] `rzp.orders.iterate()` style helpers on every list endpoint, built on `paginate()`
- [ ] Amount helpers: `toSubunits(499.99, "INR")` and `formatAmount(49999, "INR")` that avoid floating-point mistakes ([#8](https://github.com/sahilme41-beep/razorpay-edge/issues/8))
- [ ] Idempotent retries for writes when Razorpay supports an idempotency key
- [ ] Framework recipes: Hono, Remix / React Router, SvelteKit, Astro, Nuxt, Express (raw body) ([#10](https://github.com/sahilme41-beep/razorpay-edge/issues/10), [#9](https://github.com/sahilme41-beep/razorpay-edge/issues/9))
- [ ] A test-mode mock server for local development, so you can test without network calls
- [ ] OAuth (Razorpay Partners) access tokens as an alternative to key id and secret
- [ ] Docs site
