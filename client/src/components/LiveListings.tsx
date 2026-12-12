import { motion } from "framer-motion";
import { ExternalLink, Loader2, RefreshCw, ShoppingBag, Store } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { API_BASE, type Listing, type ProductsResult } from "../lib/api";
import { money } from "../lib/format";
import { fetchListings } from "../lib/shop";
import type { Currency } from "../types";

interface Props {
  query: string;
  budget: number;
  currency: Currency;
  /** Load immediately (Santa's pick) instead of waiting for a click. */
  auto?: boolean;
  recipientName?: string;
  /** Group gift: show the total for this many units. */
  groupSize?: number;
}

type State = { kind: "idle" } | { kind: "loading" } | { kind: "done"; data: ProductsResult } | { kind: "error"; message: string };

/** Real listings from Google Shopping (via the server), filtered to the budget. */
export function LiveListings({ query, budget, currency, auto = false, recipientName, groupSize }: Props) {
  const [state, setState] = useState<State>({ kind: auto ? "loading" : "idle" });

  const load = useCallback(() => {
    setState({ kind: "loading" });
    fetchListings(query, budget, currency)
      .then((data) => setState({ kind: "done", data }))
      .catch((e: unknown) => setState({ kind: "error", message: e instanceof Error ? e.message : "The shop search failed." }));
  }, [query, budget, currency]);

  useEffect(() => {
    if (auto) load();
  }, [auto, load]);

  if (state.kind === "idle") {
    return (
      <button type="button" className="btn-ink !py-1.5 text-xs" onClick={load}>
        <ShoppingBag className="h-3.5 w-3.5" aria-hidden /> Find it in stores (live prices)
      </button>
    );
  }

  return (
    <section aria-label="Live shop listings" aria-busy={state.kind === "loading"}>
      <h4 className="mb-2 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-wood-dark">
        <ShoppingBag className="h-4 w-4 text-cranberry" aria-hidden />
        Buy it now{recipientName ? ` for ${recipientName}` : ""}
        <span className="rounded-full bg-holly/15 px-2 py-0.5 text-[10px] font-extrabold text-holly">
          within {money(budget, currency)}
          {groupSize ? ` each · ${groupSize} needed` : ""}
        </span>
      </h4>

      {state.kind === "loading" && (
        <div className="grid gap-2 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="flex animate-pulse gap-3 rounded-2xl bg-white/50 p-3">
              <div className="h-16 w-16 shrink-0 rounded-xl bg-wood/15" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-4/5 rounded bg-wood/15" />
                <div className="h-3 w-1/2 rounded bg-wood/15" />
              </div>
            </div>
          ))}
          <p className="col-span-full flex items-center gap-2 text-xs text-wood">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking real shops for “{query}”…
          </p>
        </div>
      )}

      {state.kind === "error" && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/50 p-3 text-sm text-wood-dark">
          Couldn&apos;t load live listings: {state.message}
          <button type="button" className="btn-ink !py-1 text-xs" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Try again
          </button>
        </div>
      )}

      {state.kind === "done" && state.data.listings.length === 0 && (
        <p className="rounded-2xl bg-white/50 p-3 text-sm text-wood-dark">
          {state.data.totalFound
            ? `Shops have “${state.data.query}”, but nothing listed within ${money(budget, currency)} right now. Try the searches below or ask the elves for something cheaper.`
            : `No shop listings found for “${state.data.query}”. It may be a handmade or DIY idea — try the searches below.`}
        </p>
      )}

      {state.kind === "done" && state.data.listings.length > 0 && (
        <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {state.data.listings.map((l, i) => (
              <ListingCard key={l.buyUrl} listing={l} currency={currency} index={i} groupSize={groupSize} />
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-wood">
            Real listings found via Google Shopping, checked {timeAgo(state.data.fetchedAt)}. &ldquo;Buy&rdquo; opens the store&apos;s own product page.
            {groupSize ? ` Set the quantity to ${groupSize} there, and check stock and any bulk pricing before paying.` : " Prices and stock can change, so check them there before paying."}
          </p>
        </>
      )}
    </section>
  );
}

function ListingCard({ listing: l, currency, index, groupSize }: { listing: Listing; currency: Currency; index: number; groupSize?: number }) {
  return (
    <motion.li initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}>
      <a
        href={l.buyUrl.startsWith("/") ? `${API_BASE}${l.buyUrl}` : l.buyUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="group flex h-full gap-3 rounded-2xl border border-wood/15 bg-white/70 p-3 transition hover:border-cranberry/50 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cranberry"
      >
        {l.image ? (
          <img src={l.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain" />
        ) : (
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-wood/10">
            <ShoppingBag className="h-6 w-6 text-wood/50" aria-hidden />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="line-clamp-2 text-sm font-bold leading-snug text-wood-dark">{l.title}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-wood">
            <Store className="h-3 w-3 shrink-0" aria-hidden />
            <span className="truncate">{l.store}</span>
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-1">
            <span className="flex flex-col leading-tight">
              <span className="font-display text-base font-black text-holly">
                {money(l.price, currency)}
                {groupSize ? <span className="text-[11px] font-bold text-wood"> each</span> : null}
              </span>
              {groupSize ? (
                <span className="text-[11px] font-bold text-wood-dark">
                  × {groupSize} = {money(l.price * groupSize, currency)}
                </span>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-cranberry px-2.5 py-1 text-xs font-bold text-cream group-hover:bg-cranberry/90">
              Buy <ExternalLink className="h-3 w-3" aria-hidden />
              <span className="sr-only">{l.title} at {l.store} (opens the store in a new tab)</span>
            </span>
          </div>
        </div>
      </a>
    </motion.li>
  );
}

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  return `${Math.round(mins / 60)} h ago`;
}
