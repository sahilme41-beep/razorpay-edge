// Calls Razorpay's test mode for real, to check the client against the actual API.
//
//   RAZORPAY_KEY_ID=rzp_test_... RAZORPAY_KEY_SECRET=... npm run test:live
//
// It creates one ₹1 test order and one test customer in your test account.
// Live keys (rzp_live_...) are refused.
import Razorpay, { RazorpayError, paginate } from "../dist/index.js";

const { RAZORPAY_KEY_ID: key_id, RAZORPAY_KEY_SECRET: key_secret } = process.env;
if (!key_id?.startsWith("rzp_test_") || !key_secret) {
  console.error("Set RAZORPAY_KEY_ID (a test-mode key, rzp_test_...) and RAZORPAY_KEY_SECRET. Live keys are refused.");
  process.exit(1);
}

const rzp = new Razorpay({ key_id, key_secret, timeout: 15_000 });

async function step(name, fn) {
  try {
    const result = await fn();
    console.log(`ok    ${name}`);
    return result;
  } catch (err) {
    const detail = err instanceof RazorpayError ? `${err.statusCode} ${err.code}: ${err.error.description}` : err.message;
    console.log(`FAIL  ${name}: ${detail}`);
    process.exitCode = 1;
  }
}

const order = await step("orders.create", () =>
  rzp.orders.create({ amount: 100, receipt: `edge_${Date.now()}`, notes: { by: "razorpay-edge live test" } }),
);
if (order) {
  await step("orders.fetch", async () => {
    const fetched = await rzp.orders.fetch(order.id);
    if (fetched.id !== order.id || fetched.amount !== 100 || fetched.currency !== "INR") throw new Error("unexpected order");
  });
  await step("orders.fetchPayments", () => rzp.orders.fetchPayments(order.id));
  await step("orders.edit", () => rzp.orders.edit(order.id, { notes: { edited: "yes" } }));
}
await step("orders.all with a Date filter", () => rzp.orders.all({ count: 5, from: new Date(Date.now() - 86_400_000) }));
await step("paginate payments (up to 5)", async () => {
  for await (const _payment of paginate((page) => rzp.payments.all(page), { limit: 5 }));
});
await step("customers.create (returns existing on repeat)", () =>
  rzp.customers.create({ name: "razorpay-edge test", email: "razorpay-edge-test@example.com", fail_existing: "0" }),
);
await step("customers.all", () => rzp.customers.all({ count: 1 }));
await step("plans.all", () => rzp.plans.all({ count: 1 }));
await step("subscriptions.all", () => rzp.subscriptions.all({ count: 1 }));
await step("paymentLink.all", () => rzp.paymentLink.all());
await step("refunds.all", () => rzp.refunds.all({ count: 1 }));
await step("a bad id gives a RazorpayError", async () => {
  const err = await rzp.orders.fetch("order_doesnotexist123").catch((e) => e);
  if (!(err instanceof RazorpayError)) throw new Error(`expected RazorpayError, got ${err}`);
});

console.log(process.exitCode ? "\nSome checks failed." : "\nAll live checks passed against Razorpay test mode.");
