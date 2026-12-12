import { randomBytes } from "node:crypto";
import { z } from "zod";
import { config } from "../config.js";
import { AppError } from "./errors.js";
import { CURRENCIES, type Currency } from "../schemas.js";

/**
 * Live product listings from Google Shopping, through SerpApi.
 * Everything shown comes from the search results as returned: title, store, listed price,
 * image. We never invent listings, and only keep ones priced within the budget.
 *
 * Buy links go straight to the store: Google Shopping results only link to Google's own
 * product page, so when someone clicks "Buy" the server looks up that product's store offers
 * (SerpApi "immersive product") and redirects to the store's page. Doing this on click, not
 * up front, keeps SerpApi usage to one extra search per purchase click.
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
  /** Path on this server that redirects to the store's product page, or a direct store URL. */
  buyUrl: string;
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

export interface RawResult {
  title?: string;
  source?: string;
  price?: string;
  extracted_price?: number;
  link?: string;
  product_link?: string;
  immersive_product_page_token?: string;
  thumbnail?: string;
}

interface RawStore {
  name?: string;
  link?: string;
  extracted_price?: number;
  price?: string;
}

/** A listing before it gets a public buy link. */
export interface PickedListing extends Omit<Listing, "buyUrl"> {
  /** A direct store URL, when the search result already has one. */
  directUrl?: string;
  /** Token for looking up the product's store offers. */
  token?: string;
  /** Google's product page, used if no store link can be found. */
  fallbackUrl?: string;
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

/** A real shop page: https and not a Google search/shopping page. */
export function isStoreUrl(u: unknown): u is string {
  if (!isHttpsUrl(u)) return false;
  const host = new URL(u).hostname;
  return !/(^|\.)google\.[a-z.]+$/i.test(host);
}

/** Turn raw Google Shopping results into safe listings within budget. Exported for tests. */
export function pickListings(raw: RawResult[], budget: number, currency: Currency, max = 4): PickedListing[] {
  const seen = new Set<string>();
  const out: PickedListing[] = [];
  for (const r of raw) {
    const price = r.extracted_price;
    const directUrl = isStoreUrl(r.link) ? r.link : undefined;
    const token = typeof r.immersive_product_page_token === "string" && r.immersive_product_page_token.length < 4000 ? r.immersive_product_page_token : undefined;
    const fallbackUrl = isHttpsUrl(r.product_link) ? r.product_link : isHttpsUrl(r.link) ? r.link : undefined;
    if (!r.title || (!directUrl && !token && !fallbackUrl)) continue;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0 || price > budget) continue;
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
      image: isHttpsUrl(r.thumbnail) ? r.thumbnail : undefined,
      directUrl,
      token,
      fallbackUrl,
    });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Pick the store page to send the buyer to: the store the listing named if it's in budget,
 * otherwise the cheapest in-budget store, otherwise any store. Exported for tests.
 */
export function chooseStore(stores: RawStore[], preferred: string, budget: number): string | null {
  const valid = stores.filter((s): s is RawStore & { link: string } => isStoreUrl(s.link));
  if (!valid.length) return null;
  const inBudget = valid.filter((s) => typeof s.extracted_price !== "number" || s.extracted_price <= budget);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const want = norm(preferred);
  const named = inBudget.find((s) => want && (norm(s.name ?? "").includes(want) || want.includes(norm(s.name ?? "") || "\u0000")));
  if (named) return named.link;
  const priced = inBudget.filter((s) => typeof s.extracted_price === "number").sort((a, b) => a.extracted_price! - b.extracted_price!);
  return (priced[0] ?? inBudget[0] ?? valid[0]).link;
}

async function serpApi<T>(params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams({ ...params, api_key: config.shopping.apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    let res: Response;
    try {
      res = await fetch(`${config.shopping.baseURL}/search.json?${qs}`, { signal: controller.signal });
    } catch {
      if (controller.signal.aborted) throw new AppError(504, "AI_TIMEOUT", "The shop search took too long.", undefined, true);
      throw new AppError(503, "AI_UNAVAILABLE", "Couldn't reach the shop search.", undefined, true);
    }
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok || data.error) {
      const msg = String(data.error ?? res.status);
      // "No results" is not a failure.
      if (/hasn't returned any results|no results/i.test(msg)) return {} as T;
      console.warn(`[shopping] SerpApi ${res.status}: ${msg.slice(0, 200)}`);
      if (res.status === 401 || /invalid api key/i.test(msg)) throw new AppError(502, "AI_AUTH_ERROR", "The shop search rejected the API key (check SERPAPI_API_KEY).");
      if (res.status === 429 || /run out of searches|limit/i.test(msg)) throw new AppError(429, "AI_RATE_LIMITED", "The shop search is out of searches for now.", undefined, true);
      throw new AppError(502, "AI_BAD_RESPONSE", "The shop search failed.", undefined, true);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function searchShopping(query: string, currency: Currency): Promise<RawResult[]> {
  const { gl, hl } = REGION[currency];
  const data = await serpApi<{ shopping_results?: RawResult[]; inline_shopping_results?: RawResult[] }>({ engine: "google_shopping", q: query, gl, hl });
  return [...(data.shopping_results ?? []), ...(data.inline_shopping_results ?? [])];
}

/* ---------------- Buy links ---------------- */

interface Offer {
  token?: string;
  store: string;
  budget: number;
  fallbackUrl?: string;
  at: number;
}
const MAX_OFFERS = 2000;
const offers = new Map<string, Offer>();
const storeCache = new Map<string, { at: number; url: string | null }>();

function registerOffer(o: Omit<Offer, "at">): string {
  const id = randomBytes(9).toString("base64url");
  offers.set(id, { ...o, at: Date.now() });
  while (offers.size > MAX_OFFERS) offers.delete(offers.keys().next().value!);
  return id;
}

export const buyIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,32}$/);

/**
 * The store page for a buy link: the product's store offer, or Google's product page if
 * no store link is available. Null when the link has expired (server restarted / old page).
 */
export async function resolveBuyLink(id: string): Promise<string | null> {
  const offer = offers.get(id);
  if (!offer || Date.now() - offer.at > TTL_MS) return null;
  if (!offer.token) return offer.fallbackUrl ?? null;
  const key = `${offer.token}|${offer.store}|${offer.budget}`;
  const hit = storeCache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.url ?? offer.fallbackUrl ?? null;
  try {
    const data = await serpApi<{ product_results?: { stores?: RawStore[] } }>({ engine: "google_immersive_product", page_token: offer.token });
    const url = chooseStore(data.product_results?.stores ?? [], offer.store, offer.budget);
    storeCache.set(key, { at: Date.now(), url });
    while (storeCache.size > MAX_CACHE) storeCache.delete(storeCache.keys().next().value!);
    return url ?? offer.fallbackUrl ?? null;
  } catch (e) {
    console.warn("[shopping] store lookup failed, using Google's product page:", e instanceof Error ? e.message : e);
    return offer.fallbackUrl ?? null;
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
      p = searchShopping(q, currency).finally(() => inFlight.delete(key));
      inFlight.set(key, p);
    }
    raw = await p;
    at = Date.now();
    cache.set(key, { at, raw });
    while (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
  }
  const listings: Listing[] = pickListings(raw, budget, currency).map(({ directUrl, token, fallbackUrl, ...l }) => ({
    ...l,
    buyUrl: directUrl ?? `/api/buy/${registerOffer({ token, store: l.store, budget, fallbackUrl })}?q=${encodeURIComponent(l.title.slice(0, 100))}&c=${currency}`,
  }));
  return { query: q, currency, listings, totalFound: raw.length, fetchedAt: new Date(at).toISOString() };
}

/** Where to send someone whose buy link expired: a Google Shopping search for the product. */
export function expiredLinkFallback(title: string, currency: Currency) {
  return `https://www.google.com/search?tbm=shop&gl=${REGION[currency].gl}&q=${encodeURIComponent(title.slice(0, 100))}`;
}
