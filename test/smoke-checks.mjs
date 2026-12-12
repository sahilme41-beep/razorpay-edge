// Checks run against the built package (dist/) on every runtime in CI.
// No test framework and no Node APIs, so it runs on Node, Bun, Deno and workerd.
import Razorpay, { RazorpayError, constructWebhookEvent, verifyWebhookSignature, verifyCheckoutResponse } from "../dist/index.js";

function assert(cond, msg) {
  if (!cond) throw new Error(`smoke: ${msg}`);
}

async function sign(secret, data) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function runChecks() {
  // RFC 4231 test case 2: HMAC-SHA256(key="Jefe", data="what do ya want for nothing?")
  const rfc = "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843";
  assert(await verifyWebhookSignature("what do ya want for nothing?", rfc, "Jefe"), "RFC 4231 vector should verify");
  assert(!(await verifyWebhookSignature("what do ya want for nothing!", rfc, "Jefe")), "tampered body should fail");

  const body = '{"entity":"event","event":"order.paid"}';
  const event = await constructWebhookEvent(new TextEncoder().encode(body), await sign("whsec", body), "whsec");
  assert(event.event === "order.paid", "webhook event should parse");

  const checkout = { razorpay_order_id: "order_1", razorpay_payment_id: "pay_1", razorpay_signature: await sign("ks", "order_1|pay_1") };
  assert(await verifyCheckoutResponse(checkout, "ks"), "checkout response should verify");

  const calls = [];
  const rzp = new Razorpay({
    key_id: "rzp_test_1",
    key_secret: "s",
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (url.endsWith("/orders/missing")) {
        return new Response(JSON.stringify({ error: { code: "BAD_REQUEST_ERROR", description: "not found" } }), { status: 400 });
      }
      return new Response(JSON.stringify({ id: "order_1", entity: "order", amount: 100 }), { status: 200 });
    },
  });
  const order = await rzp.orders.create({ amount: 100 });
  assert(order.id === "order_1", "orders.create should return the order");
  assert(JSON.parse(calls[0].init.body).currency === "INR", "currency should default to INR");
  assert(calls[0].init.headers.get("authorization") === `Basic ${btoa("rzp_test_1:s")}`, "basic auth header");
  const err = await rzp.orders.fetch("missing").catch((e) => e);
  assert(err instanceof RazorpayError && err.statusCode === 400, "errors should be RazorpayError");
}
