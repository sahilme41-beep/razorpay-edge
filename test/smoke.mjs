// node test/smoke.mjs  |  bun test/smoke.mjs  |  deno run test/smoke.mjs
import { runChecks } from "./smoke-checks.mjs";

await runChecks();
const runtime = globalThis.Deno ? "deno" : globalThis.Bun ? "bun" : `node ${globalThis.process?.version}`;
console.log(`razorpay-edge smoke test passed on ${runtime}`);
