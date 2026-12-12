import { RazorpayConnectionError, RazorpayError, RazorpayTimeoutError, type RazorpayErrorDetail } from "./errors.js";
import { VERSION } from "./version.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Any function with the shape of the global `fetch`. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface ClientOptions {
  /** Your key id, e.g. `rzp_test_...`. Same name as the official SDK. */
  key_id: string;
  /** Your key secret. Keep it on the server. */
  key_secret: string;
  /** Defaults to `https://api.razorpay.com/v1`. */
  baseUrl?: string;
  /** A custom fetch, for tests or proxies. Defaults to the global fetch. */
  fetch?: FetchLike;
  /** Milliseconds before a request is abandoned. Defaults to 30 000. */
  timeout?: number;
  /**
   * How many times to retry a GET request after a network error, a 429 or a
   * 5xx. Defaults to 2. Requests that create or change something are never
   * retried, so a payment or refund cannot be made twice.
   */
  maxRetries?: number;
  /** Extra headers sent with every request. */
  headers?: Record<string, string>;
  /**
   * The client refuses to start in a browser, because your key secret would
   * be visible to anyone. Set this only if you know why you need it.
   */
  dangerouslyAllowBrowser?: boolean;
}

export interface RequestOptions {
  /** Abort the request from outside. */
  signal?: AbortSignal;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
  /** Overrides the client's `timeout` for this request. */
  timeout?: number;
  /** Overrides the client's `maxRetries` for this request (GET only). */
  maxRetries?: number;
}

export interface RequestInput {
  query?: Record<string, unknown> | undefined;
  body?: unknown;
}

const DEFAULT_BASE_URL = "https://api.razorpay.com/v1";
const MAX_RETRY_DELAY_MS = 8_000;

/** Encodes a path segment so an id taken from user input cannot change the URL. */
export function segment(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError("razorpay-edge: an id is required");
  }
  return encodeURIComponent(value);
}

/** Turns a Date into Unix seconds and leaves numbers alone. */
export function toUnixSeconds(value: unknown): unknown {
  return value instanceof Date ? Math.floor(value.getTime() / 1000) : value;
}

export function buildQuery(query: Record<string, unknown> | undefined): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(query)) {
    const value = toUnixSeconds(raw);
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      const arrayKey = key.endsWith("[]") ? key : `${key}[]`;
      for (const item of value) params.append(arrayKey, String(item));
    } else if (typeof value === "boolean") {
      params.append(key, value ? "1" : "0");
    } else if (typeof value === "object") {
      for (const [sub, subValue] of Object.entries(value as Record<string, unknown>)) {
        if (subValue !== undefined && subValue !== null) params.append(`${key}[${sub}]`, String(subValue));
      }
    } else {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBrowser(): boolean {
  const g = globalThis as { window?: unknown; document?: unknown };
  return typeof g.window !== "undefined" && typeof g.document !== "undefined";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(attempt: number, retryAfter: string | null): number {
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
  }
  const base = Math.min(500 * 2 ** attempt, MAX_RETRY_DELAY_MS);
  return base / 2 + Math.random() * (base / 2);
}

interface RawResponse {
  status: number;
  headers: Headers;
  text: string;
}

/** The transport every resource goes through. */
export class HttpClient {
  readonly baseUrl: string;
  private readonly authorization: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeout: number;
  private readonly maxRetries: number;
  private readonly headers: Record<string, string>;

  constructor(options: ClientOptions) {
    if (!options || typeof options !== "object") {
      throw new TypeError("razorpay-edge: pass { key_id, key_secret }");
    }
    if (!options.key_id) throw new TypeError("razorpay-edge: `key_id` is mandatory");
    if (!options.key_secret) throw new TypeError("razorpay-edge: `key_secret` is mandatory");
    if (!options.dangerouslyAllowBrowser && isBrowser()) {
      throw new Error(
        "razorpay-edge: refusing to run in a browser, where your key_secret would be public. " +
          "Call Razorpay from your server, edge function or worker instead.",
      );
    }

    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.authorization = `Basic ${btoa(`${options.key_id}:${options.key_secret}`)}`;
    // Call the global fetch at request time, never as a method of this object:
    // Cloudflare Workers throw "Illegal invocation" when fetch is called with a foreign `this`.
    const custom = options.fetch;
    this.fetchImpl = custom ? (input, init) => custom(input, init) : (input, init) => globalThis.fetch(input, init);
    this.timeout = options.timeout ?? 30_000;
    this.maxRetries = Math.max(0, options.maxRetries ?? 2);
    this.headers = { ...options.headers };
  }

  async request<T>(method: HttpMethod, path: string, input: RequestInput = {}, options: RequestOptions = {}): Promise<T> {
    const url = `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}${buildQuery(input.query)}`;
    // Headers is case-insensitive, so "authorization" from a caller replaces
    // rather than joins ours.
    const headers = new Headers({ Accept: "application/json", "User-Agent": `razorpay-edge/${VERSION}` });
    for (const extra of [this.headers, options.headers]) {
      for (const [name, value] of Object.entries(extra ?? {})) headers.set(name, value);
    }
    headers.set("Authorization", this.authorization);
    let body: string | undefined;
    if (input.body !== undefined) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(input.body);
    }

    const maxRetries = method === "GET" ? Math.max(0, options.maxRetries ?? this.maxRetries) : 0;
    const timeout = options.timeout ?? this.timeout;

    for (let attempt = 0; ; attempt++) {
      let res: RawResponse;
      try {
        res = await this.send(url, { method, headers, body }, timeout, options.signal);
      } catch (err) {
        if (options.signal?.aborted) throw err;
        if (attempt < maxRetries) {
          await sleep(retryDelay(attempt, null));
          continue;
        }
        if (err instanceof RazorpayConnectionError) throw err;
        const reason = err instanceof Error ? err.message : String(err);
        throw new RazorpayConnectionError(`razorpay-edge: ${method} ${path} failed: ${reason}`, { cause: err });
      }

      if (res.status >= 200 && res.status < 300) {
        return parseSuccess<T>(res);
      }
      if (attempt < maxRetries && (res.status === 429 || res.status >= 500)) {
        await sleep(retryDelay(attempt, res.headers.get("retry-after")));
        continue;
      }
      throw toRazorpayError(res);
    }
  }

  private async send(url: string, init: RequestInit, timeout: number, signal: AbortSignal | undefined): Promise<RawResponse> {
    const controller = new AbortController();
    const forwardAbort = () => controller.abort(signal?.reason);
    if (signal) {
      if (signal.aborted) controller.abort(signal.reason);
      else signal.addEventListener("abort", forwardAbort, { once: true });
    }
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeout);

    try {
      // The body is read inside the timer too, so a stalled body cannot hang forever.
      const response = await this.fetchImpl(url, { ...init, signal: controller.signal });
      const text = await response.text();
      return { status: response.status, headers: response.headers, text };
    } catch (err) {
      if (timedOut) {
        throw new RazorpayTimeoutError(`razorpay-edge: request timed out after ${timeout} ms`, { cause: err });
      }
      throw err;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

function parseSuccess<T>(res: RawResponse): T {
  if (res.text === "") return undefined as T;
  const parsed = parseJson(res.text);
  if (!parsed.ok) {
    throw new RazorpayError(res.status, {
      code: "INVALID_RESPONSE",
      description: "Razorpay answered with a body that is not JSON",
    });
  }
  return parsed.value as T;
}

function toRazorpayError(res: RawResponse): RazorpayError {
  const parsed = parseJson(res.text);
  if (parsed.ok && isRecord(parsed.value) && isRecord(parsed.value.error)) {
    const detail = parsed.value.error;
    return new RazorpayError(res.status, {
      ...detail,
      code: typeof detail.code === "string" ? detail.code : `HTTP_${res.status}`,
      description: typeof detail.description === "string" ? detail.description : `Request failed with status ${res.status}`,
    } as RazorpayErrorDetail);
  }
  return new RazorpayError(res.status, {
    code: `HTTP_${res.status}`,
    description: res.text.slice(0, 300) || `Request failed with status ${res.status}`,
  });
}
