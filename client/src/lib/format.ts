import type { Currency } from "../types";

const LOCALE: Record<Currency, string> = { INR: "en-IN", USD: "en-US", EUR: "de-DE", GBP: "en-GB" };

export function money(value: number, currency: Currency): string {
  try {
    return new Intl.NumberFormat(LOCALE[currency], {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "INR" ? 0 : 2,
      minimumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

export const CURRENCY_SYMBOL: Record<Currency, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };

/** Total cost of a saved gift (unit price × quantity for group gifts). */
export function lineTotal(i: { estimatedPrice: number; quantity?: number }) {
  return i.estimatedPrice * (i.quantity ?? 1);
}

export function recipientLabel(name?: string, relationship?: string) {
  if (name && relationship) return `${name} (${relationship})`;
  return name || relationship || "Someone special";
}

export function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
