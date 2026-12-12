// app/api/razorpay/webhook/route.ts: receives Razorpay webhooks.
import { constructWebhookEvent, RazorpaySignatureError } from "razorpay-edge";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  // Read the raw text. Do not call request.json() first: re-serialised JSON
  // has different bytes and the signature would not match.
  const body = await request.text();

  let event;
  try {
    event = await constructWebhookEvent(body, request.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET!);
  } catch (err) {
    if (err instanceof RazorpaySignatureError) return new Response("bad signature", { status: 400 });
    throw err;
  }

  // Razorpay may deliver the same event more than once: skip ids you have seen.
  const eventId = request.headers.get("x-razorpay-event-id");

  switch (event.event) {
    case "order.paid": {
      const { order, payment } = event.payload;
      console.log(`order ${order.entity.id} paid by ${payment.entity.id} (${eventId})`);
      break;
    }
    case "payment.failed":
      console.log(`payment failed: ${event.payload.payment.entity.error_description}`);
      break;
    case "subscription.charged":
      console.log(`subscription ${event.payload.subscription.entity.id} renewed`);
      break;
    case "refund.processed":
      console.log(`refund ${event.payload.refund.entity.id} processed`);
      break;
    default:
      // Events this package has no types for yet still arrive here.
      break;
  }

  return new Response("ok");
}
