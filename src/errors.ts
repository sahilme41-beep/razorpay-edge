/** The `error` object Razorpay returns in the body of a failed request. */
export interface RazorpayErrorDetail {
  code: string;
  description: string;
  field?: string | null;
  source?: string | null;
  step?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Thrown when Razorpay answers with a non-2xx status.
 *
 * It carries `statusCode` and `error` exactly like the rejection value of the
 * official `razorpay` package, so existing `catch` blocks keep working, and it
 * is also a real `Error` with a stack trace.
 */
export class RazorpayError extends Error {
  override readonly name = "RazorpayError";
  readonly statusCode: number;
  readonly error: RazorpayErrorDetail;

  constructor(statusCode: number, error: RazorpayErrorDetail) {
    super(`${error.code}: ${error.description}`);
    this.statusCode = statusCode;
    this.error = error;
  }

  /** Shortcut for `error.code`, e.g. `BAD_REQUEST_ERROR`. */
  get code(): string {
    return this.error.code;
  }
}

/** Thrown when Razorpay could not be reached at all (DNS, TLS, reset connection...). */
export class RazorpayConnectionError extends Error {
  override readonly name: string = "RazorpayConnectionError";
}

/** Thrown when a request took longer than the configured `timeout`. */
export class RazorpayTimeoutError extends RazorpayConnectionError {
  override readonly name = "RazorpayTimeoutError";
}

/** Thrown by `constructWebhookEvent` when the signature is missing or does not match. */
export class RazorpaySignatureError extends Error {
  override readonly name = "RazorpaySignatureError";
}
