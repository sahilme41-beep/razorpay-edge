// Runs the smoke checks inside workerd through Miniflare.
//   npm i --no-save miniflare && node test/workerd.mjs
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = (dir) =>
  readdirSync(join(root, dir), { recursive: true })
    .filter((f) => String(f).endsWith(".js") || String(f).endsWith(".mjs"))
    .map((f) => ({ type: "ESModule", path: join(root, dir, String(f)) }));

const mf = new Miniflare({
  workers: [
    {
      name: "razorpay-edge-smoke",
      modulesRoot: root,
      modules: [
        { type: "ESModule", path: join(root, "test/workerd-worker.mjs") },
        { type: "ESModule", path: join(root, "test/smoke-checks.mjs") },
        ...files("dist"),
      ],
      compatibilityDate: "2025-09-01",
    },
  ],
});

try {
  const res = await mf.dispatchFetch("http://localhost/");
  const text = await res.text();
  console.log(text);
  if (!res.ok) process.exitCode = 1;
} finally {
  await mf.dispose();
}
