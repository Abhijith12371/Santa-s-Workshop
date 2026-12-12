import { z } from "zod";
import { config } from "../config.js";
import { AppError } from "./errors.js";
import { CURRENCIES, type Currency } from "../schemas.js";

/**
 * Live product listings from Google Shopping, through SerpApi.
 * Everything shown comes from the search results as returned: title, store, listed price,
 * image and link. We never invent listings, and only keep ones priced within the budget.
 */

export const productsRequestSchema = z.object({
  query: z.string().trim().min(2, "Search phrase is too short").max(80, "Search phrase is too long"),
  budget: z.coerce.number().positive().max(100_000_000),
  currency: z.enum(CURRENCIES),
});

export interface Listing {
  title: string;
  store: string;
  price: number;
  priceText: string;
  url: string;
  image?: string;
}

export interface ProductsResult {
  query: string;
  currency: Currency;
  listings: Listing[];
  /** How many results came back before the budget filter. */
  totalFound: number;
  fetchedAt: string;
}

const REGION: Record<Currency, { gl: string; hl: string }> = {
  INR: { gl: "in", hl: "en" },
  USD: { gl: "us", hl: "en" },
  EUR: { gl: "de", hl: "en" },
  GBP: { gl: "uk", hl: "en" },
};

// Reject listings whose price text is clearly in a different currency.
const SYMBOLS: Record<Currency, RegExp> = {
  INR: /₹|rs\.?|inr/i,
  USD: /(^|[^a-z])\$|usd/i,
  EUR: /€|eur/i,
  GBP: /£|gbp/i,
};
const OTHER_DOLLARS = /(CA|A|AU|NZ|HK|S|C)\$/;

interface RawResult {
  title?: string;
  source?: string;
  price?: string;
  extracted_price?: number;
  link?: string;
  product_link?: string;
  thumbnail?: string;
}

const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE = 200;
const cache = new Map<string, { at: number; raw: RawResult[] }>();
const inFlight = new Map<string, Promise<RawResult[]>>();

function isHttpsUrl(u: unknown): u is string {
  if (typeof u !== "string") return false;
  try {
    return new URL(u).protocol === "https:";
  } catch {
    return false;
  }
}

/** Turn raw Google Shopping results into safe listings within budget. Exported for tests. */
export function pickListings(raw: RawResult[], budget: number, currency: Currency, max = 4): Listing[] {
  const seen = new Set<string>();
  const out: Listing[] = [];
  for (const r of raw) {
    const price = r.extracted_price;
    const url = isHttpsUrl(r.link) ? r.link : isHttpsUrl(r.product_link) ? r.product_link : null;
    if (!r.title || !url || typeof price !== "number" || !Number.isFinite(price) || price <= 0) continue;
    if (price > budget) continue;
    const priceText = (r.price ?? "").trim();
    if (priceText && (!SYMBOLS[currency].test(priceText) || (currency === "USD" && OTHER_DOLLARS.test(priceText)))) continue;
    const key = `${r.title.toLowerCase()}|${(r.source ?? "").toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      title: r.title.slice(0, 160),
      store: (r.source ?? "Online store").slice(0, 60),
      price,
      priceText: priceText || String(price),
      url,
      image: isHttpsUrl(r.thumbnail) ? r.thumbnail : undefined,
    });
    if (out.length >= max) break;
  }
  return out;
}

async function searchSerpApi(query: string, currency: Currency): Promise<RawResult[]> {
  const { gl, hl } = REGION[currency];
  const params = new URLSearchParams({ engine: "google_shopping", q: query, gl, hl, api_key: config.shopping.apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    let res: Response;
    try {
      res = await fetch(`${config.shopping.baseURL}/search.json?${params}`, { signal: controller.signal });
    } catch {
      if (controller.signal.aborted) throw new AppError(504, "AI_TIMEOUT", "The shop search took too long.", undefined, true);
      throw new AppError(503, "AI_UNAVAILABLE", "Couldn't reach the shop search.", undefined, true);
    }
    const data = (await res.json().catch(() => ({}))) as { error?: string; shopping_results?: RawResult[]; inline_shopping_results?: RawResult[] };
    if (!res.ok || data.error) {
      const msg = String(data.error ?? res.status);
      // "No results" is not a failure.
      if (/hasn't returned any results|no results/i.test(msg)) return [];
      console.warn(`[shopping] SerpApi ${res.status}: ${msg.slice(0, 200)}`);
      if (res.status === 401 || /invalid api key/i.test(msg)) throw new AppError(502, "AI_AUTH_ERROR", "The shop search rejected the API key (check SERPAPI_API_KEY).");
      if (res.status === 429 || /run out of searches|limit/i.test(msg)) throw new AppError(429, "AI_RATE_LIMITED", "The shop search is out of searches for now.", undefined, true);
      throw new AppError(502, "AI_BAD_RESPONSE", "The shop search failed.", undefined, true);
    }
    return [...(data.shopping_results ?? []), ...(data.inline_shopping_results ?? [])];
  } finally {
    clearTimeout(timer);
  }
}

export async function findProducts(query: string, budget: number, currency: Currency): Promise<ProductsResult> {
  if (!config.shopping.enabled) throw new AppError(404, "NOT_FOUND", "Live shop listings are not configured on this server.");
  const q = query.replace(/\s+/g, " ").trim();
  const key = `${currency}|${q.toLowerCase()}`;
  const hit = cache.get(key);
  let raw: RawResult[];
  let at: number;
  if (hit && Date.now() - hit.at < TTL_MS) {
    raw = hit.raw;
    at = hit.at;
  } else {
    let p = inFlight.get(key);
    if (!p) {
      p = searchSerpApi(q, currency).finally(() => inFlight.delete(key));
      inFlight.set(key, p);
    }
    raw = await p;
    at = Date.now();
    cache.set(key, { at, raw });
    while (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
  }
  return { query: q, currency, listings: pickListings(raw, budget, currency), totalFound: raw.length, fetchedAt: new Date(at).toISOString() };
}
