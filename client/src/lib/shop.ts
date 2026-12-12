import { api, type ProductsResult } from "./api";
import type { Currency } from "../types";

/** Whether the server can fetch live shop listings (set from /api/health). */
let live = false;
export function setShoppingLive(v: boolean) {
  live = v;
}
export function shoppingLive() {
  return live;
}

const cache = new Map<string, Promise<ProductsResult>>();

/** Live listings for a gift, cached per query/budget/currency for this page visit. */
export function fetchListings(query: string, budget: number, currency: Currency): Promise<ProductsResult> {
  const key = `${currency}|${budget}|${query.toLowerCase()}`;
  let p = cache.get(key);
  if (!p) {
    p = api.products(query, budget, currency);
    p.catch(() => cache.delete(key)); // let people retry after an error
    cache.set(key, p);
  }
  return p;
}
