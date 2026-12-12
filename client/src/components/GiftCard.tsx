import { ExternalLink } from "lucide-react";
import { ELVES } from "../lib/elves";
import { money } from "../lib/format";
import { shoppingLive } from "../lib/shop";
import { LiveListings } from "./LiveListings";
import type { Gift } from "../types";

const SCORE_LABELS: [keyof Gift["scores"], string][] = [
  ["practicality", "Practicality"],
  ["sentimentalValue", "Sentimental"],
  ["creativity", "Creativity"],
  ["budgetFit", "Budget fit"],
];

export function PriceTag({ value, currency, className = "" }: { value: number; currency: Gift["currency"]; className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-1 rounded-full bg-holly px-3 py-1 font-display font-bold text-cream ${className}`}>
      <span className="text-[10px] font-body font-extrabold uppercase tracking-wider opacity-80">est.</span>
      {money(value, currency)}
    </span>
  );
}

export function SearchLinks({ links }: { links: Gift["searchLinks"] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => (
        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="btn-ink !py-1.5 text-xs">
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Search {l.label}
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ))}
    </div>
  );
}

export function GiftCard({ gift, compact = false, budget, groupSize }: { gift: Gift; compact?: boolean; budget?: number; groupSize?: number }) {
  const elf = ELVES[gift.elf];
  return (
    <article className="parchment parchment-edge relative h-full rounded-3xl p-5" aria-label={`${gift.name}, proposed by ${elf.name}`}>
      <div className="mb-2 flex items-start justify-between gap-3">
        <span className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-cream" style={{ background: elf.color }}>
          {elf.name}&apos;s pick
        </span>
        <div className="flex flex-col items-end gap-0.5">
          <PriceTag value={gift.estimatedPrice} currency={gift.currency} />
          {groupSize && (
            <span className="text-[11px] font-bold text-wood">
              each · × {groupSize} = {money(gift.estimatedPrice * groupSize, gift.currency)}
            </span>
          )}
        </div>
      </div>
      <h3 className="font-display text-xl font-black leading-tight text-wood-dark sm:text-2xl">{gift.name}</h3>
      <p className="mt-1.5 text-sm text-wood-dark/90">{gift.description}</p>
      {!compact && (
        <p className="mt-2 text-sm italic text-wood">
          <strong className="not-italic">Why: </strong>
          {gift.reason}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
        {SCORE_LABELS.map(([k, label]) => (
          <div key={k}>
            <dt className="flex justify-between text-[11px] font-bold uppercase tracking-wide text-wood">
              {label} <span>{gift.scores[k]}/10</span>
            </dt>
            <dd className="h-1.5 overflow-hidden rounded-full bg-wood/15">
              <div className="h-full rounded-full" style={{ width: `${gift.scores[k] * 10}%`, background: elf.color }} />
            </dd>
          </div>
        ))}
      </dl>
      {!compact && (
        <div className="mt-4 space-y-3">
          {budget && shoppingLive() && <LiveListings query={gift.searchQuery || gift.name} budget={budget} currency={gift.currency} groupSize={groupSize} />}
          <SearchLinks links={gift.searchLinks} />
          <p className="mt-2 text-[11px] text-wood">Prices are AI estimates. Links open shop searches, not verified listings.</p>
        </div>
      )}
    </article>
  );
}
