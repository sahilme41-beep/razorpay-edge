/**
 * HMAC-SHA256 helpers built only on Web Crypto, so they run unchanged on
 * Node 20+, Bun, Deno, Cloudflare Workers and the Next.js / Vercel Edge runtime.
 */

/** Anything that can hold the raw bytes of a request body. */
export type BinaryLike = string | ArrayBuffer | ArrayBufferView;

const encoder = new TextEncoder();

/** Copies the input into a fresh Uint8Array backed by a plain ArrayBuffer. */
export function toBytes(data: BinaryLike): Uint8Array<ArrayBuffer> {
  if (typeof data === "string") {
    return copy(encoder.encode(data));
  }
  if (ArrayBuffer.isView(data)) {
    return copy(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  }
  return copy(new Uint8Array(data));
}

function copy(src: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(src.byteLength);
  out.set(src);
  return out;
}

function subtle(): SubtleCrypto {
  const s = globalThis.crypto?.subtle;
  if (!s) {
    throw new Error(
      "razorpay-edge: Web Crypto (globalThis.crypto.subtle) is not available in this runtime. Node 20 or newer is required.",
    );
  }
  return s;
}

function importKey(secret: string, usage: "sign" | "verify"): Promise<CryptoKey> {
  if (typeof secret !== "string" || secret.length === 0) {
    throw new TypeError("razorpay-edge: a non-empty secret is required to compute signatures");
  }
  return subtle().importKey("raw", toBytes(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Returns the lowercase hex HMAC-SHA256 of `data` keyed with `secret`. */
export async function hmacSha256Hex(secret: string, data: BinaryLike): Promise<string> {
  const key = await importKey(secret, "sign");
  const mac = new Uint8Array(await subtle().sign("HMAC", key, toBytes(data)));
  let hex = "";
  for (const byte of mac) hex += byte.toString(16).padStart(2, "0");
  return hex;
}

/**
 * Checks a hex HMAC-SHA256 signature in constant time.
 * A missing, malformed or wrong-length signature returns `false`.
 */
export async function verifyHmacSha256Hex(
  secret: string,
  data: BinaryLike,
  signature: string | null | undefined,
): Promise<boolean> {
  const key = await importKey(secret, "verify");
  if (typeof signature !== "string") return false;
  const expected = hexToBytes(signature.trim());
  if (!expected || expected.byteLength !== 32) return false;
  return subtle().verify("HMAC", key, expected, toBytes(data));
}
