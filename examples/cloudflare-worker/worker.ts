// A Cloudflare Worker that creates orders and receives webhooks.
// No nodejs_compat flag or polyfills needed.
//
//   wrangler secret put RAZORPAY_KEY_ID
//   wrangler secret put RAZORPAY_KEY_SECRET
//   wrangler secret put RAZORPAY_WEBHOOK_SECRET
import Razorpay, { RazorpayError, constructWebhookEvent } from "razorpay-edge";

interface Env {
  RAZORPAY_KEY_ID: string;
  RAZORPAY_KEY_SECRET: string;
  RAZORPAY_WEBHOOK_SECRET: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/orders") {
      const rzp = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
      try {
        const order = await rzp.orders.create({ amount: 49900, receipt: crypto.randomUUID().slice(0, 40) });
        return Response.json(order);
      } catch (err) {
        if (err instanceof RazorpayError) return Response.json(err.error, { status: err.statusCode });
        throw err;
      }
    }

    if (request.method === "POST" && url.pathname === "/webhooks/razorpay") {
      const event = await constructWebhookEvent(
        await request.arrayBuffer(),
        request.headers.get("x-razorpay-signature"),
        env.RAZORPAY_WEBHOOK_SECRET,
      ).catch(() => null);
      if (!event) return new Response("bad signature", { status: 400 });

      if (event.event === "payment.captured") {
        console.log("captured", event.payload.payment.entity.id, event.payload.payment.entity.amount);
      }
      return new Response("ok");
    }

    return new Response("not found", { status: 404 });
  },
};
