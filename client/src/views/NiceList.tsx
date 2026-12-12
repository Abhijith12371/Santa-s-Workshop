import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ClipboardCopy, Download, FileJson, Printer, RefreshCcw, Sparkles, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Elf } from "../components/art/Elf";
import { PriceTag, SearchLinks } from "../components/GiftCard";
import { ELVES } from "../lib/elves";
import { CURRENCY_SYMBOL, lineTotal, money } from "../lib/format";
import { downloadBlob } from "../lib/shareCard";
import type { Currency, SavedGift } from "../types";

interface Props {
  items: SavedGift[];
  budget: { amount: number; currency: Currency };
  onBudget: (b: { amount: number; currency: Currency }) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onReplace: (item: SavedGift) => void;
  onStart: () => void;
  busy: boolean;
}

function csvEscape(v: string | number | boolean) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function NiceList({ items, budget, onBudget, onToggle, onDelete, onReplace, onStart, busy }: Props) {
  const [budgetInput, setBudgetInput] = useState(budget.amount ? String(budget.amount) : "");
  const [budgetErr, setBudgetErr] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    const same = items.filter((i) => i.currency === budget.currency);
    const planned = same.reduce((s, i) => s + lineTotal(i), 0);
    const purchased = same.filter((i) => i.purchased).reduce((s, i) => s + lineTotal(i), 0);
    const other = items.filter((i) => i.currency !== budget.currency);
    return { planned, purchased, remaining: budget.amount - planned, other, done: items.filter((i) => i.purchased).length };
  }, [items, budget]);

  const groups = useMemo(() => {
    const m = new Map<string, SavedGift[]>();
    for (const i of items) m.set(i.recipientLabel, [...(m.get(i.recipientLabel) ?? []), i]);
    return [...m.entries()];
  }, [items]);

  const saveBudget = (raw: string, currency = budget.currency) => {
    const n = Number(raw.replace(/,/g, ""));
    if (raw.trim() === "") {
      setBudgetErr(null);
      onBudget({ amount: 0, currency });
      return;
    }
    if (!Number.isFinite(n) || n < 0) {
      setBudgetErr("Enter a positive number.");
      return;
    }
    setBudgetErr(null);
    onBudget({ amount: n, currency });
  };

  const asText = () =>
    [
      "🎅 Santa's Nice List",
      budget.amount ? `Christmas budget: ${money(budget.amount, budget.currency)} · Planned: ${money(stats.planned, budget.currency)} · Remaining: ${money(stats.remaining, budget.currency)}` : "",
      "",
      ...groups.flatMap(([who, list]) => [
        `${who}:`,
        ...list.map((i) => `  ${i.purchased ? "[x]" : "[ ]"} ${i.giftName} — est. ${money(i.estimatedPrice, i.currency)}${i.quantity ? ` × ${i.quantity} = ${money(lineTotal(i), i.currency)}` : ""} (picked by ${ELVES[i.elf].name})`),
      ]),
      "",
      "Prices are AI estimates.",
    ]
      .filter((l, idx, arr) => l !== "" || arr[idx - 1] !== "")
      .join("\n");

  const exportCsv = () => {
    const header = ["Recipient", "Gift", "Estimated price", "Quantity", "Estimated total", "Currency", "Purchased", "Elf", "Santa's reason", "Saved at"];
    const rows = items.map((i) => [i.recipientLabel, i.giftName, i.estimatedPrice, i.quantity ?? 1, lineTotal(i), i.currency, i.purchased ? "yes" : "no", ELVES[i.elf].name, i.santaReason, i.savedAt]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
    downloadBlob(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), "santas-nice-list.csv");
  };
  const exportJson = () => downloadBlob(new Blob([JSON.stringify({ budget, items }, null, 2)], { type: "application/json" }), "santas-nice-list.json");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  const pct = budget.amount > 0 ? Math.min(100, (stats.planned / budget.amount) * 100) : 0;
  const over = budget.amount > 0 && stats.planned > budget.amount;

  return (
    <div className="mx-auto max-w-5xl px-3 pb-16 pt-2 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-festive text-2xl text-gold-light">Checked twice, saved locally</p>
          <h2 className="title-glow font-display text-4xl font-black text-cream sm:text-5xl">Santa&apos;s Nice List</h2>
        </div>
        {items.length > 0 && (
          <div className="no-print flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={exportCsv}>
              <Download className="h-4 w-4" /> CSV
            </button>
            <button type="button" className="btn-ghost" onClick={exportJson}>
              <FileJson className="h-4 w-4" /> JSON
            </button>
            <button type="button" className="btn-ghost" onClick={copy}>
              <ClipboardCopy className="h-4 w-4" /> {copied ? "Copied!" : "Copy"}
            </button>
            <button type="button" className="btn-ghost" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
            </button>
          </div>
        )}
      </div>

      {/* Budget panel */}
      <section className="parchment parchment-edge mb-6 grid gap-5 rounded-[28px] p-5 sm:p-7 md:grid-cols-[1fr_1.6fr]" aria-label="Christmas budget">
        <div>
          <label className="field-label" htmlFor="xmas-budget">Overall Christmas budget</label>
          <div className="flex gap-2">
            <select
              aria-label="Budget currency"
              className="field-input !w-28"
              value={budget.currency}
              onChange={(e) => saveBudget(budgetInput, e.target.value as Currency)}
            >
              {(["INR", "USD", "EUR", "GBP"] as Currency[]).map((c) => (
                <option key={c} value={c}>
                  {CURRENCY_SYMBOL[c]} {c}
                </option>
              ))}
            </select>
            <input
              id="xmas-budget"
              className="field-input"
              inputMode="decimal"
              placeholder="e.g. 20000"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value.replace(/[^\d.,]/g, ""))}
              onBlur={() => saveBudget(budgetInput)}
              onKeyDown={(e) => e.key === "Enter" && saveBudget(budgetInput)}
              aria-invalid={!!budgetErr}
            />
          </div>
          {budgetErr && <p role="alert" className="mt-1 text-sm font-bold text-cranberry">{budgetErr}</p>}
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            ["Estimated spend", money(stats.planned, budget.currency), "text-wood-dark"],
            ["Purchased", money(stats.purchased, budget.currency), "text-holly"],
            ["Remaining", budget.amount ? money(stats.remaining, budget.currency) : "—", over ? "text-cranberry" : "text-holly"],
          ].map(([label, value, cls]) => (
            <div key={label} className="rounded-2xl bg-white/45 p-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-wood">{label}</p>
              <p className={`font-display text-lg font-black sm:text-2xl ${cls}`}>{value}</p>
            </div>
          ))}
          <div className="col-span-3">
            <div className="h-3 overflow-hidden rounded-full bg-wood/15" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Budget used">
              <motion.div className={`h-full ${over ? "bg-cranberry" : "bg-gradient-to-r from-holly to-gold"}`} animate={{ width: `${budget.amount ? pct : 0}%` }} />
            </div>
            <p className="mt-1 text-xs text-wood">
              {stats.done}/{items.length} gifts purchased
              {over && " · ⚠ Over budget!"}
              {stats.other.length > 0 && ` · ${stats.other.length} gift(s) in other currencies not counted`}
            </p>
          </div>
        </div>
      </section>

      {items.length === 0 ? (
        <div className="parchment parchment-edge flex flex-col items-center rounded-[28px] px-6 py-12 text-center">
          <Elf elf="sentimental" size={160} expression="sad" />
          <h3 className="mt-3 font-display text-2xl font-black text-wood-dark">The Nice List is empty</h3>
          <p className="mt-1 max-w-md text-wood">Run a debate and save Santa&apos;s pick — it&apos;ll be stored right here in your browser.</p>
          <button type="button" className="btn-festive btn-green mt-6" onClick={onStart}>
            <Sparkles className="h-5 w-5" /> Find a gift
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(([who, list]) => (
            <section key={who} aria-label={`Gifts for ${who}`}>
              <h3 className="mb-2 font-display text-xl font-bold text-gold-light">🎄 {who}</h3>
              <ul className="space-y-3">
                <AnimatePresence initial={false}>
                  {list.map((i) => (
                    <motion.li key={i.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -40 }} className={`parchment rounded-2xl p-4 ${i.purchased ? "opacity-80" : ""}`}>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex cursor-pointer items-center gap-2">
                          <input type="checkbox" checked={i.purchased} onChange={() => onToggle(i.id)} className="h-5 w-5 accent-holly" />
                          <span className="sr-only">Mark {i.giftName} as purchased</span>
                        </label>
                        <div className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-0">
                          <p className={`font-display text-lg font-bold text-wood-dark ${i.purchased ? "line-through decoration-2" : ""}`}>{i.giftName}</p>
                          <p className="text-xs text-wood">
                            Picked by <span style={{ color: ELVES[i.elf].color }} className="font-bold">{ELVES[i.elf].name}</span> · saved {new Date(i.savedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="ml-8 flex flex-col items-start gap-0.5 sm:ml-0 sm:items-end">
                          <PriceTag value={i.estimatedPrice} currency={i.currency} className="text-sm" />
                          {i.quantity && (
                            <span className="text-xs font-bold text-wood">
                              × {i.quantity} = {money(lineTotal(i), i.currency)}
                            </span>
                          )}
                        </div>
                        <div className="no-print ml-auto flex items-center gap-1 sm:ml-0">
                          <button type="button" className="btn-ink !px-2.5 !py-1.5" onClick={() => setExpanded(expanded === i.id ? null : i.id)} aria-expanded={expanded === i.id} aria-label="View details">
                            <ChevronDown className={`h-4 w-4 transition ${expanded === i.id ? "rotate-180" : ""}`} />
                          </button>
                          <button type="button" className="btn-ink !px-2.5 !py-1.5" onClick={() => onReplace(i)} disabled={busy} title="Ask the elves for a replacement">
                            <RefreshCcw className="h-4 w-4" />
                            <span className="hidden sm:inline">Replace</span>
                          </button>
                          {confirmDel === i.id ? (
                            <span className="flex items-center gap-1 text-xs font-bold text-cranberry">
                              Delete?
                              <button type="button" className="rounded-full bg-cranberry px-2 py-1 text-cream" onClick={() => onDelete(i.id)}>Yes</button>
                              <button type="button" className="rounded-full bg-wood/20 px-2 py-1 text-wood-dark" onClick={() => setConfirmDel(null)}>No</button>
                            </span>
                          ) : (
                            <button type="button" className="btn-ink !px-2.5 !py-1.5 hover:!bg-cranberry hover:!text-cream" onClick={() => setConfirmDel(i.id)} aria-label={`Delete ${i.giftName}`}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <AnimatePresence>
                        {expanded === i.id && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                            <div className="mt-3 space-y-2 border-t border-dashed border-wood/30 pt-3 text-sm text-wood-dark">
                              <p>{i.description}</p>
                              <p>
                                <strong>Santa said: </strong>
                                {i.santaReason}
                              </p>
                              <p className="text-xs text-wood">
                                Interests: {i.recipient.interests.join(", ")} · Budget {money(i.recipient.budget, i.recipient.currency)}
                              </p>
                              <SearchLinks links={i.searchLinks} />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          <p className="text-center text-xs text-cream/50">Saved in this browser&apos;s LocalStorage · prices are AI estimates</p>
        </div>
      )}
    </div>
  );
}
