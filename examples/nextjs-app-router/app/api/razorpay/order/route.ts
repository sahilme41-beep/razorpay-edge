// app/api/razorpay/order/route.ts: creates an order for Checkout.
import Razorpay from "razorpay-edge";

export const runtime = "edge"; // also works on the default Node runtime

const rzp = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST(request: Request): Promise<Response> {
  const { amountInRupees } = (await request.json()) as { amountInRupees: number };

  const order = await rzp.orders.create({
    amount: Math.round(amountInRupees * 100), // paise
    receipt: `rcpt_${Date.now()}`,
    notes: { source: "website" },
  });

  // Send these to the browser and open Checkout with them.
  return Response.json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID });
}
