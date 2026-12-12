import type { Currency, SearchLink } from "../schemas.js";

const AMAZON: Record<Currency, string> = {
  INR: "https://www.amazon.in/s?k=",
  USD: "https://www.amazon.com/s?k=",
  EUR: "https://www.amazon.de/s?k=",
  GBP: "https://www.amazon.co.uk/s?k=",
};

const GOOGLE_REGION: Record<Currency, string> = { INR: "in", USD: "us", EUR: "de", GBP: "uk" };

/**
 * Build legitimate *search* URLs for a gift name. These are search result pages,
 * never specific product listings — we never invent products, prices or availability.
 */
export function buildSearchLinks(giftName: string, currency: Currency): SearchLink[] {
  const q = encodeURIComponent(giftName.trim().slice(0, 120));
  return [
    { label: "Google Shopping", url: `https://www.google.com/search?tbm=shop&gl=${GOOGLE_REGION[currency]}&q=${q}` },
    { label: "Amazon", url: `${AMAZON[currency]}${q}` },
    { label: "Etsy (handmade)", url: `https://www.etsy.com/search?q=${q}` },
  ];
}
