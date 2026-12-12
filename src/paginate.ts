import type { Collection } from "./types.js";

export interface PaginateOptions {
  /** Items per request, 1 to 100. Defaults to 100, Razorpay's maximum. */
  pageSize?: number;
  /** Stop after this many items in total. */
  limit?: number;
}

/**
 * Walks every page of a list endpoint for you.
 *
 * ```ts
 * for await (const payment of paginate((page) => rzp.payments.all({ ...page, from, to }))) {
 *   console.log(payment.id);
 * }
 * ```
 *
 * Razorpay pages by offset, newest first. Pass a fixed `to` so that entities
 * created while you iterate do not shift the pages and show up twice.
 */
export async function* paginate<T>(
  fetchPage: (page: { count: number; skip: number }) => Promise<Collection<T>>,
  options: PaginateOptions = {},
): AsyncGenerator<T, void, undefined> {
  const pageSize = Math.min(Math.max(Math.floor(options.pageSize ?? 100), 1), 100);
  const limit = options.limit ?? Number.POSITIVE_INFINITY;
  let skip = 0;
  let yielded = 0;

  while (yielded < limit) {
    const page = await fetchPage({ count: pageSize, skip });
    const items = page?.items ?? [];
    for (const item of items) {
      if (yielded >= limit) return;
      yield item;
      yielded++;
    }
    if (items.length < pageSize) return;
    skip += items.length;
  }
}
