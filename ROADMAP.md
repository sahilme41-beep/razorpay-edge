# Roadmap

What's covered today is listed in the [README](./README.md#api). Everything below can already be reached with `rzp.request()`, but a typed method is nicer. Each line is a self-contained task, and most are a good first contribution: [CONTRIBUTING.md](./CONTRIBUTING.md) shows how.

## Resources

- [ ] Items (`/items`): `create`, `fetch`, `all`, `edit`, `delete`
- [ ] Invoices (`/invoices`): `create`, `fetch`, `all`, `edit`, `issue`, `cancel`, `notifyBy`, `delete`
- [ ] QR codes (`/payments/qr_codes`): `create`, `fetch`, `all`, `fetchAllPayments`, `close`
- [ ] Settlements (`/settlements`): `fetch`, `all`, `reports`, instant settlements
- [ ] Virtual accounts / Smart Collect (`/virtual_accounts`)
- [ ] Route: transfers and linked accounts (`/transfers`, `/payments/:id/transfers`)
- [ ] Disputes (`/disputes`): `fetch`, `all`, `accept`, `contest`
- [ ] Customer tokens (`/customers/:id/tokens`)
- [ ] Subscription add-ons (`/subscriptions/:id/addons`, `/addons`)
- [ ] Offers on orders and subscriptions
- [ ] Order `fetchTransferOrder`, payment `fetchCardDetails`, `fetchPaymentDowntime`

## Webhooks

- [ ] Types for `invoice.*`, `dispute.*`, `settlement.processed`, `qr_code.*`, `virtual_account.*`, `transfer.*` events
- [ ] A helper that rejects events older than N minutes (replay protection)

## Developer experience

- [ ] `rzp.orders.iterate()` style helpers on every list endpoint, built on `paginate()`
- [ ] Amount helpers: `toPaise(499.99)` and `formatInr(49999)` that avoid floating-point mistakes
- [ ] Idempotent retries for writes when Razorpay supports an idempotency key
- [ ] Framework recipes: Hono, Remix / React Router, SvelteKit, Astro, Nuxt, Express (raw body)
- [ ] A test-mode mock server for local development, so you can test without network calls
- [ ] OAuth (Razorpay Partners) access tokens as an alternative to key id and secret
- [ ] Docs site
