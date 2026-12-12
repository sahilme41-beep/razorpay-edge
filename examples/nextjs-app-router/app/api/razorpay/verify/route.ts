// app/api/razorpay/verify/route.ts: the browser posts Checkout's handler response here.
import { verifyCheckoutResponse, type CheckoutResponse } from "razorpay-edge";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  const response = (await request.json()) as CheckoutResponse;

  if (!(await verifyCheckoutResponse(response, process.env.RAZORPAY_KEY_SECRET!))) {
    return Response.json({ ok: false }, { status: 400 });
  }

  // The signature is genuine: mark the order paid in your database here.
  // Still rely on the order.paid webhook as the source of truth, since the
  // customer can close the tab before this request is sent.
  return Response.json({ ok: true, paymentId: response.razorpay_payment_id });
}
