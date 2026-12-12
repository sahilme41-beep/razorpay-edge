// Entry point for the smoke test inside workerd, the Cloudflare Workers runtime.
import { runChecks } from "./smoke-checks.mjs";

export default {
  async fetch() {
    try {
      await runChecks();
      return new Response(`razorpay-edge smoke test passed on workerd (${navigator.userAgent})`);
    } catch (err) {
      return new Response(String(err?.stack ?? err), { status: 500 });
    }
  },
};
