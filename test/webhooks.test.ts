import RazorpayOfficial from "razorpay";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  Razorpay,
  RazorpaySignatureError,
  constructWebhookEvent,
  verifyWebhookSignature,
  type Payment,
  type RazorpayWebhookEvent,
  type Settlement,
  type SettlementWebhookEvent,
} from "../src/index.js";
import { hmacSha256Hex } from "../src/crypto.js";
import { randomHex } from "./helpers.js";

const secret = "whsec_test_secret";
const event = {
  entity: "event",
  account_id: "acc_123",
  event: "payment.captured",
  contains: ["payment"],
  payload: { payment: { entity: { id: "pay_1", entity: "payment", amount: 50000, currency: "INR", status: "captured" } } },
  created_at: 1767225600,
};
const body = JSON.stringify(event);

describe("verifyWebhookSignature", () => {
  it("agrees with the official SDK on 200 random bodies, secrets and signatures", async () => {
    for (let i = 0; i < 200; i++) {
      const s = randomHex(8 + (i % 24));
      const b = JSON.stringify({ i, data: randomHex(i % 64), emoji: "₹ 🎉", nested: { a: [1, 2, 3] } });
      const good = await hmacSha256Hex(s, b);
      const bad = i % 2 ? randomHex(32) : good.slice(0, -1) + (good.endsWith("0") ? "1" : "0");
      for (const sig of [good, bad]) {
        expect(await verifyWebhookSignature(b, sig, s)).toBe(RazorpayOfficial.validateWebhookSignature(b, sig, s));
      }
    }
  });

  it("accepts the body as a string, Uint8Array, ArrayBuffer or Buffer", async () => {
    const sig = await hmacSha256Hex(secret, body);
    const bytes = new TextEncoder().encode(body);
    expect(await verifyWebhookSignature(body, sig, secret)).toBe(true);
    expect(await verifyWebhookSignature(bytes, sig, secret)).toBe(true);
    expect(await verifyWebhookSignature(bytes.buffer, sig, secret)).toBe(true);
    expect(await verifyWebhookSignature(Buffer.from(body), sig, secret)).toBe(true);
  });

  it("matches the official SDK on a fixed vector", async () => {
    const sig = await hmacSha256Hex(secret, body);
    expect(RazorpayOfficial.validateWebhookSignature(body, sig, secret)).toBe(true);
  });

  it("returns false for a missing, malformed or wrong-length signature", async () => {
    expect(await verifyWebhookSignature(body, null, secret)).toBe(false);
    expect(await verifyWebhookSignature(body, undefined, secret)).toBe(false);
    expect(await verifyWebhookSignature(body, "", secret)).toBe(false);
    expect(await verifyWebhookSignature(body, "zz".repeat(32), secret)).toBe(false);
    expect(await verifyWebhookSignature(body, "ab", secret)).toBe(false);
  });

  it("returns false when the body was re-serialised", async () => {
    const sig = await hmacSha256Hex(secret, body);
    const reserialised = JSON.stringify(JSON.parse(body), null, 2);
    expect(await verifyWebhookSignature(reserialised, sig, secret)).toBe(false);
  });

  it("throws when the secret is empty", async () => {
    await expect(verifyWebhookSignature(body, "ab".repeat(32), "")).rejects.toThrow(TypeError);
  });
});

describe("constructWebhookEvent", () => {
  it("returns the parsed event and narrows its payload by name", async () => {
    const sig = await hmacSha256Hex(secret, body);
    const parsed = await constructWebhookEvent(body, sig, secret);
    expectTypeOf(parsed).toEqualTypeOf<RazorpayWebhookEvent>();

    if (parsed.event === "payment.captured") {
      expectTypeOf(parsed.payload.payment.entity).toEqualTypeOf<Payment>();
      expect(parsed.payload.payment.entity.amount).toBe(50000);
    } else {
      throw new Error("expected payment.captured");
    }
  });

  it("narrows settlement.processed to its settlement entity", async () => {
    const settlement = {
      entity: "event",
      account_id: "acc_test",
      event: "settlement.processed",
      contains: ["settlement"],
      payload: {
        settlement: {
          entity: {
            id: "setl_test",
            entity: "settlement",
            amount: 1524,
            status: "processed",
            fees: 12,
            tax: 2,
            utr: "TEST12345",
            created_at: 1767225600,
          },
        },
      },
      created_at: 1767225660,
    } satisfies SettlementWebhookEvent;
    const raw = JSON.stringify(settlement);
    const parsed = await constructWebhookEvent(raw, await hmacSha256Hex(secret, raw), secret);

    if (parsed.event !== "settlement.processed") throw new Error("expected settlement.processed");
    expectTypeOf(parsed).toEqualTypeOf<SettlementWebhookEvent>();
    expectTypeOf(parsed.payload.settlement.entity).toEqualTypeOf<Settlement>();
    expect(parsed.payload.settlement.entity).toEqual(settlement.payload.settlement.entity);
  });

  it("parses a byte body too", async () => {
    const sig = await hmacSha256Hex(secret, body);
    const parsed = await constructWebhookEvent(new TextEncoder().encode(body), sig, secret);
    expect(parsed.account_id).toBe("acc_123");
  });

  it("throws RazorpaySignatureError for a missing or wrong signature", async () => {
    await expect(constructWebhookEvent(body, null, secret)).rejects.toBeInstanceOf(RazorpaySignatureError);
    await expect(constructWebhookEvent(body, randomHex(32), secret)).rejects.toBeInstanceOf(RazorpaySignatureError);
  });
});
