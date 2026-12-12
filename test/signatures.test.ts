import RazorpayOfficial from "razorpay";
import utils from "razorpay/dist/utils/razorpay-utils.js";
import { describe, expect, it } from "vitest";
import { Razorpay, verifyPaymentSignature, verifyCheckoutResponse } from "../src/index.js";
import { hmacSha256Hex } from "../src/crypto.js";
import { randomHex } from "./helpers.js";

const keySecret = "key_secret_test";

describe("verifyPaymentSignature", () => {
  const cases = [
    { name: "order", params: { order_id: "order_A1", payment_id: "pay_B2" }, payload: "order_A1|pay_B2" },
    { name: "subscription", params: { subscription_id: "sub_C3", payment_id: "pay_B2" }, payload: "pay_B2|sub_C3" },
    {
      name: "payment link",
      params: {
        payment_link_id: "plink_D4",
        payment_link_reference_id: "ref_42",
        payment_link_status: "paid",
        payment_id: "pay_B2",
      },
      payload: "plink_D4|ref_42|paid|pay_B2",
    },
  ];

  for (const c of cases) {
    it(`agrees with the official SDK for a ${c.name}`, async () => {
      const good = await hmacSha256Hex(keySecret, c.payload);
      const bad = randomHex(32);
      for (const sig of [good, bad]) {
        const ours = await verifyPaymentSignature(c.params, sig, keySecret);
        expect(ours).toBe(utils.validatePaymentVerification(c.params, sig, keySecret));
      }
      expect(await verifyPaymentSignature(c.params, good, keySecret)).toBe(true);
      expect(RazorpayOfficial.validateWebhookSignature(c.payload, good, keySecret)).toBe(true);
    });
  }

  it("throws without an id to check against", () => {
    expect(() => verifyPaymentSignature({ payment_id: "pay_1" }, "ab", keySecret)).toThrow(TypeError);
  });

  it("throws without a secret", () => {
    expect(() => verifyPaymentSignature({ payment_id: "pay_1", order_id: "order_1" }, "ab", "")).toThrow(TypeError);
  });
});

describe("verifyCheckoutResponse", () => {
  it("accepts the handler response of a real order payment", async () => {
    const razorpay_signature = await hmacSha256Hex(keySecret, "order_X|pay_Y");
    const response = { razorpay_order_id: "order_X", razorpay_payment_id: "pay_Y", razorpay_signature };
    expect(await verifyCheckoutResponse(response, keySecret)).toBe(true);
  });

  it("accepts a subscription response", async () => {
    const razorpay_signature = await hmacSha256Hex(keySecret, "pay_Y|sub_Z");
    const response = { razorpay_subscription_id: "sub_Z", razorpay_payment_id: "pay_Y", razorpay_signature };
    expect(await verifyCheckoutResponse(response, keySecret)).toBe(true);
  });

  it("rejects a response whose payment id was swapped", async () => {
    const razorpay_signature = await hmacSha256Hex(keySecret, "order_X|pay_Y");
    const response = { razorpay_order_id: "order_X", razorpay_payment_id: "pay_OTHER", razorpay_signature };
    expect(await verifyCheckoutResponse(response, keySecret)).toBe(false);
  });

  it("rejects incomplete or junk input without throwing", async () => {
    expect(await verifyCheckoutResponse({ razorpay_payment_id: "pay_Y", razorpay_signature: "ab" }, keySecret)).toBe(false);
    expect(await verifyCheckoutResponse(null as never, keySecret)).toBe(false);
    expect(await verifyCheckoutResponse({} as never, keySecret)).toBe(false);
  });
});

describe("migration safety", () => {
  it("makes the official SDK's synchronous helper names throw instead of returning a truthy Promise", () => {
    expect(() => Razorpay.validateWebhookSignature("{}", "ab", "s")).toThrow(/verifyWebhookSignature/);
    expect(() => Razorpay.validatePaymentVerification({ order_id: "o", payment_id: "p" }, "ab", "s")).toThrow(
      /verifyPaymentSignature/,
    );
  });
});
