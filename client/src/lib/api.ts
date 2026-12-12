import type { Currency, DebateResult, FeedbackOption, Recipient } from "../types";

/** Only the backend URL is configurable from the frontend — the DeepSeek key lives on the server only. */
export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), init.timeoutMs ?? 240_000);
  const outer = init.signal;
  const onAbort = () => controller.abort(outer?.reason);
  outer?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiError("The workshop sent back something unreadable.", "BAD_RESPONSE", res.status);
    }
    if (!res.ok) {
      const err = (body as { error?: { message?: string; code?: string; details?: unknown } })?.error;
      throw new ApiError(err?.message ?? `Request failed (${res.status})`, err?.code ?? "HTTP_ERROR", res.status, err?.details);
    }
    return body as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (outer?.aborted) throw new ApiError("Cancelled", "CANCELLED", 0);
    if (controller.signal.aborted) throw new ApiError("The elves took too long. Please try again.", "TIMEOUT", 0);
    throw new ApiError("Can't reach Santa's Workshop server. Is the backend running?", "NETWORK", 0);
  } finally {
    clearTimeout(timeout);
    outer?.removeEventListener("abort", onAbort);
  }
}

export interface Health {
  ok: boolean;
  mode: "ai" | "demo";
  model: string | null;
  tts?: "elevenlabs" | "browser";
  shopping?: "live" | "search-links";
}

export interface Listing {
  title: string;
  store: string;
  price: number;
  priceText: string;
  /** Server path that redirects to the store's product page (or a direct store URL). */
  buyUrl: string;
  image?: string;
}

export interface ProductsResult {
  query: string;
  currency: Currency;
  listings: Listing[];
  totalFound: number;
  fetchedAt: string;
}

export const api = {
  health: () => request<Health>("/api/health", { method: "GET", timeoutMs: 8000 }),
  generate: (recipient: Recipient, opts: { demo?: boolean; signal?: AbortSignal } = {}) =>
    request<DebateResult>("/api/generate-debate", {
      method: "POST",
      body: JSON.stringify({ recipient, demo: opts.demo || undefined }),
      signal: opts.signal,
    }),
  regenerate: (
    recipient: Recipient,
    previous: { gifts: { name: string; elf?: string; estimatedPrice?: number }[]; winningGiftName?: string },
    feedback: { options: FeedbackOption[]; custom?: string },
    opts: { demo?: boolean; signal?: AbortSignal } = {},
  ) =>
    request<DebateResult>("/api/regenerate-debate", {
      method: "POST",
      body: JSON.stringify({ recipient, previous, feedback, demo: opts.demo || undefined }),
      signal: opts.signal,
    }),
  products: (query: string, budget: number, currency: Currency) =>
    request<ProductsResult>("/api/products", { method: "POST", body: JSON.stringify({ query, budget, currency }), timeoutMs: 25000 }),
};
