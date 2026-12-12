import { describe, expect, it } from "vitest";
import Razorpay, { paginate, type Collection } from "../src/index.js";
import { json } from "./helpers.js";

function source(total: number) {
  const calls: { count: number; skip: number }[] = [];
  const fetchPage = async (page: { count: number; skip: number }): Promise<Collection<number>> => {
    calls.push(page);
    const items = Array.from({ length: Math.max(0, Math.min(page.count, total - page.skip)) }, (_, i) => page.skip + i);
    return { entity: "collection", count: items.length, items };
  };
  return { calls, fetchPage };
}

async function collect<T>(it: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const x of it) out.push(x);
  return out;
}

describe("paginate", () => {
  it("walks every page", async () => {
    const { calls, fetchPage } = source(250);
    const all = await collect(paginate(fetchPage));
    expect(all).toHaveLength(250);
    expect(all[249]).toBe(249);
    expect(calls).toEqual([
      { count: 100, skip: 0 },
      { count: 100, skip: 100 },
      { count: 100, skip: 200 },
    ]);
  });

  it("makes one extra call when the total is an exact multiple of the page size", async () => {
    const { calls, fetchPage } = source(200);
    expect(await collect(paginate(fetchPage))).toHaveLength(200);
    expect(calls).toHaveLength(3);
  });

  it("stops at the limit without fetching more", async () => {
    const { calls, fetchPage } = source(1000);
    expect(await collect(paginate(fetchPage, { pageSize: 10, limit: 25 }))).toHaveLength(25);
    expect(calls).toHaveLength(3);
  });

  it("clamps the page size to Razorpay's 1..100", async () => {
    const { calls, fetchPage } = source(5);
    await collect(paginate(fetchPage, { pageSize: 1000 }));
    expect(calls[0]!.count).toBe(100);
  });

  it("works with a real resource method", async () => {
    let n = 0;
    const rzp = new Razorpay({
      key_id: "k",
      key_secret: "s",
      fetch: async (url) => {
        const skip = Number(new URL(url).searchParams.get("skip"));
        n++;
        const items = skip === 0 ? [{ id: "pay_1" }, { id: "pay_2" }] : [{ id: "pay_3" }];
        return json({ entity: "collection", count: items.length, items });
      },
    });
    const ids: string[] = [];
    for await (const p of paginate((page) => rzp.payments.all({ ...page, to: 1767225600 }), { pageSize: 2 })) {
      ids.push(p.id);
    }
    expect(ids).toEqual(["pay_1", "pay_2", "pay_3"]);
    expect(n).toBe(2);
  });
});
