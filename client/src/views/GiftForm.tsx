import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus, Sparkles, User, Users, UsersRound, Wand2, X } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Elf } from "../components/art/Elf";
import { sfx } from "../lib/audio";
import { CURRENCY_SYMBOL, money } from "../lib/format";
import type { Currency, Recipient } from "../types";

const POPULAR = [
  ["🎵", "Music"], ["📚", "Reading"], ["🍳", "Cooking"], ["🎮", "Gaming"], ["🏃", "Fitness"], ["✈️", "Travel"],
  ["🎨", "Art"], ["💻", "Tech"], ["🌱", "Gardening"], ["📷", "Photography"], ["🎬", "Movies"], ["👗", "Fashion"],
  ["☕", "Coffee"], ["🍵", "Tea"], ["🐶", "Pets"], ["🥾", "Hiking"], ["🎲", "Board games"], ["🧘", "Yoga"],
  ["🧁", "Baking"], ["🧶", "Crafts"], ["🔭", "Science"], ["⚽", "Football"], ["🏏", "Cricket"], ["✍️", "Writing"],
] as const;

const PERSONALITY = ["Adventurous", "Cozy homebody", "Funny", "Minimalist", "Nerdy", "Romantic", "Sporty", "Artsy", "Practical", "Shy"];
const RELATIONSHIPS = ["Partner", "Mom", "Dad", "Sibling", "Best friend", "Friend", "Child", "Grandparent", "Colleague", "Boss", "Secret Santa"];
const GROUP_KINDS = ["Coworkers", "Team", "Classmates", "Students", "Teachers", "Family", "Cousins", "Friends", "Clients", "Neighbours", "Volunteers"];
const AGE_GROUPS = ["Child (0–12)", "Teen (13–17)", "Young adult (18–25)", "Adult (26–40)", "Adult (41–60)", "Senior (60+)"];
const CURRENCIES: Currency[] = ["INR", "USD", "EUR", "GBP"];

export const EXAMPLE_RECIPIENT: Recipient = {
  name: "Maya",
  relationship: "Best friend",
  ageGroup: "Young adult (18–25)",
  interests: ["Coffee", "Reading", "Music"],
  personality: "Cozy homebody, funny, a little nerdy",
  budget: 3000,
  currency: "INR",
  preferences: "Loves things that feel personal",
  avoid: "Perfume, anything too flashy",
};

export const EXAMPLE_GROUP: Recipient = {
  name: "Design team",
  relationship: "Coworkers",
  ageGroup: "Adult (26–40)",
  interests: ["Coffee", "Board games", "Tech"],
  personality: "Young, creative, love a good laugh",
  budget: 500,
  currency: "INR",
  groupSize: 25,
  preferences: "Something they can use at their desk",
  avoid: "Alcohol, anything too personal",
};

interface Props {
  initial: Recipient | null;
  busy: boolean;
  onSubmit: (r: Recipient) => void;
  onMeetElves?: () => void;
}

type Errors = Partial<Record<"interests" | "budget" | "groupSize" | "general", string>>;

export function GiftForm({ initial, busy, onSubmit, onMeetElves }: Props) {
  const fid = useId();
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    relationship: initial?.relationship ?? "",
    ageGroup: initial?.ageGroup ?? "",
    interests: initial?.interests ?? ([] as string[]),
    personality: initial?.personality ?? "",
    budget: initial?.budget ? String(initial.budget) : "",
    currency: (initial?.currency ?? "INR") as Currency,
    preferences: initial?.preferences ?? "",
    avoid: initial?.avoid ?? "",
    groupSize: initial?.groupSize ? String(initial.groupSize) : "",
  });
  const [mode, setMode] = useState<"person" | "group">(initial?.groupSize ? "group" : "person");
  const [budgetMode, setBudgetMode] = useState<"each" | "total">("each");
  const isGroup = mode === "group";
  const size = Number(form.groupSize) || 0;
  const amount = Number(form.budget.replace(/,/g, "")) || 0;
  // The server always gets a per-person budget.
  const perPerson = isGroup && budgetMode === "total" && size > 0 ? floorMoney(amount / size, form.currency) : amount;
  const [custom, setCustom] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const toggleInterest = (i: string) => {
    sfx.blip(1.4);
    setErrors((e) => ({ ...e, interests: undefined }));
    set("interests", form.interests.includes(i) ? form.interests.filter((x) => x !== i) : [...form.interests, i].slice(0, 15));
  };

  const addCustom = () => {
    const v = custom.trim().slice(0, 50);
    if (!v) return;
    if (!form.interests.some((x) => x.toLowerCase() === v.toLowerCase())) set("interests", [...form.interests, v].slice(0, 15));
    setCustom("");
    setErrors((e) => ({ ...e, interests: undefined }));
  };

  const validate = (): Recipient | null => {
    const errs: Errors = {};
    const pending = custom.trim();
    const interests = pending && !form.interests.includes(pending) ? [...form.interests, pending] : form.interests;
    if (!interests.length) errs.interests = "Pick or type at least one interest — the elves need something to argue about!";
    if (isGroup) {
      if (!form.groupSize.trim()) errs.groupSize = "How many people are in the group?";
      else if (!Number.isInteger(size) || size < 2) errs.groupSize = "A group needs at least 2 people.";
      else if (size > 200) errs.groupSize = "Groups can have at most 200 people.";
    }
    const budget = perPerson;
    if (!form.budget.trim()) errs.budget = "Please set a maximum budget.";
    else if (!Number.isFinite(amount)) errs.budget = "Budget must be a number.";
    else if (amount <= 0) errs.budget = "Budget must be greater than zero.";
    else if (amount > 100_000_000) errs.budget = "That's more than Santa's whole sleigh is worth!";
    else if (budget <= 0 && !errs.groupSize) errs.budget = "That total is too small to split across the group.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      sfx.blip(0.6);
      return null;
    }
    const trimOrUndef = (s: string) => s.trim() || undefined;
    return {
      name: trimOrUndef(form.name),
      relationship: trimOrUndef(form.relationship),
      ageGroup: trimOrUndef(form.ageGroup),
      interests,
      personality: trimOrUndef(form.personality),
      budget,
      currency: form.currency,
      groupSize: isGroup ? size : undefined,
      preferences: trimOrUndef(form.preferences),
      avoid: trimOrUndef(form.avoid),
    };
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const r = validate();
    if (r) onSubmit(r);
  };

  const fillExample = () => {
    const ex = isGroup ? EXAMPLE_GROUP : EXAMPLE_RECIPIENT;
    setForm({ ...ex, budget: String(ex.budget), name: ex.name!, relationship: ex.relationship!, ageGroup: ex.ageGroup!, personality: ex.personality!, preferences: ex.preferences!, avoid: ex.avoid!, groupSize: ex.groupSize ? String(ex.groupSize) : "" });
    setBudgetMode("each");
    setErrors({});
  };

  const switchMode = (m: "person" | "group") => {
    if (m === mode) return;
    sfx.blip(m === "group" ? 1.3 : 1);
    setMode(m);
    setErrors({});
    // Relationship suggestions differ between modes, so start that field fresh.
    set("relationship", "");
  };

  const customInterests = form.interests.filter((i) => !POPULAR.some(([, p]) => p === i));

  return (
    <div className="relative mx-auto max-w-5xl px-3 pb-16 pt-4 sm:px-6">
      {/* Peeking elves */}
      <div className="pointer-events-none absolute -left-2 top-24 hidden -rotate-6 xl:block">
        <Elf elf="practical" size={140} expression="thinking" />
      </div>
      <div className="pointer-events-none absolute -right-4 top-64 hidden rotate-6 xl:block">
        <Elf elf="chaotic" size={140} expression="mischievous" />
      </div>

      <motion.form
        onSubmit={submit}
        noValidate
        initial={{ opacity: 0, y: 30, rotateX: 8 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ type: "spring", stiffness: 80, damping: 16 }}
        className="parchment parchment-edge relative rounded-[28px] px-5 py-8 sm:px-10"
        aria-labelledby={`${fid}-title`}
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b-2 border-dashed border-wood/25 pb-5">
          <div>
            <p className="font-festive text-xl text-cranberry">Official Gift Request Scroll</p>
            <h2 id={`${fid}-title`} className="font-display text-3xl font-black text-wood-dark sm:text-4xl">
              Who are we gifting this year?
            </h2>
            <p className="mt-1 text-sm text-wood">
              Only <strong>interests</strong> and <strong>budget</strong> are required. The more you share, the louder the elves argue.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onMeetElves && (
              <button type="button" onClick={onMeetElves} className="btn-ink">
                <Users className="h-4 w-4" aria-hidden /> Meet the elves
              </button>
            )}
            <button type="button" onClick={fillExample} className="btn-ink">
              <Wand2 className="h-4 w-4" aria-hidden /> Fill an example
            </button>
          </div>
        </div>

        <div className="mb-6" role="radiogroup" aria-label="Who is the gift for?">
          <p className="field-label">Who&apos;s it for?</p>
          <div className="inline-flex rounded-full border-2 border-wood/25 bg-white/40 p-1">
            {(
              [
                ["person", "One person", User],
                ["group", "A group", UsersRound],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => switchMode(m)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-extrabold transition ${
                  mode === m ? "bg-cranberry text-cream shadow-md" : "text-wood-dark hover:bg-wood/10"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </button>
            ))}
          </div>
          {isGroup && <p className="mt-1.5 text-xs text-wood">Everyone in the group gets the same gift: perfect for teams, classes and big families.</p>}
        </div>

        <div className={`grid gap-5 ${isGroup ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
          <div>
            <label className="field-label" htmlFor={`${fid}-name`}>{isGroup ? "Group name" : "Recipient's name"}</label>
            <input id={`${fid}-name`} className="field-input" maxLength={60} placeholder={isGroup ? "e.g. Design team" : "e.g. Maya"} value={form.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" />
          </div>
          {isGroup && (
            <div>
              <label className="field-label" htmlFor={`${fid}-size`}>
                Group size <span className="text-cranberry">*</span>
              </label>
              <input
                id={`${fid}-size`}
                className="field-input"
                inputMode="numeric"
                placeholder="e.g. 25"
                value={form.groupSize}
                aria-invalid={!!errors.groupSize}
                aria-describedby={errors.groupSize ? `${fid}-size-err` : undefined}
                onChange={(e) => {
                  set("groupSize", e.target.value.replace(/\D/g, "").slice(0, 3));
                  setErrors((er) => ({ ...er, groupSize: undefined }));
                }}
              />
              {errors.groupSize && (
                <p id={`${fid}-size-err`} role="alert" className="mt-2 text-sm font-bold text-cranberry">
                  {errors.groupSize}
                </p>
              )}
            </div>
          )}
          <div>
            <label className="field-label" htmlFor={`${fid}-rel`}>{isGroup ? "They are" : "Relationship"}</label>
            <input id={`${fid}-rel`} className="field-input" list={`${fid}-rels`} maxLength={60} placeholder={isGroup ? "e.g. Coworkers" : "e.g. Best friend"} value={form.relationship} onChange={(e) => set("relationship", e.target.value)} />
            <datalist id={`${fid}-rels`}>
              {(isGroup ? GROUP_KINDS : RELATIONSHIPS).map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="field-label" htmlFor={`${fid}-age`}>Age group</label>
            <select id={`${fid}-age`} className="field-input" value={form.ageGroup} onChange={(e) => set("ageGroup", e.target.value)}>
              <option value="">{isGroup ? "Mixed / skip" : "Not sure / skip"}</option>
              {AGE_GROUPS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="mt-6" aria-describedby={errors.interests ? `${fid}-int-err` : undefined}>
          <legend className="field-label">
            {isGroup ? "Shared interests" : "Interests & hobbies"} <span className="text-cranberry">*</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {POPULAR.map(([emoji, label]) => {
              const on = form.interests.includes(label);
              return (
                <motion.button
                  key={label}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  aria-pressed={on}
                  onClick={() => toggleInterest(label)}
                  className={`chip ${on ? "border-cranberry bg-cranberry text-cream shadow-md" : "border-wood/25 bg-white/40 text-wood-dark hover:border-cranberry/60"}`}
                >
                  <span aria-hidden>{emoji}</span> {label}
                  {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                </motion.button>
              );
            })}
            <AnimatePresence>
              {customInterests.map((i) => (
                <motion.button
                  key={i}
                  type="button"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  onClick={() => toggleInterest(i)}
                  className="chip border-holly bg-holly text-cream"
                  aria-label={`Remove ${i}`}
                >
                  ✨ {i} <X className="h-3.5 w-3.5" aria-hidden />
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
          <div className="mt-3 flex max-w-md gap-2">
            <label htmlFor={`${fid}-custom`} className="sr-only">Add a custom interest</label>
            <input
              id={`${fid}-custom`}
              className="field-input"
              placeholder="Add your own… (e.g. vintage trains)"
              maxLength={50}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom();
                }
              }}
            />
            <button type="button" onClick={addCustom} className="btn-ink shrink-0" disabled={!custom.trim()}>
              <Plus className="h-4 w-4" aria-hidden /> Add
            </button>
          </div>
          {errors.interests && (
            <p id={`${fid}-int-err`} role="alert" className="mt-2 text-sm font-bold text-cranberry">
              {errors.interests}
            </p>
          )}
        </fieldset>

        <div className="mt-6 grid gap-5 md:grid-cols-[1fr_1.2fr]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="field-label" htmlFor={`${fid}-budget`}>
                Maximum budget{isGroup ? (budgetMode === "each" ? " per person" : " in total") : ""} <span className="text-cranberry">*</span>
              </label>
              {isGroup && (
                <div className="mb-1.5 inline-flex rounded-full bg-wood/10 p-0.5 text-xs font-bold" role="radiogroup" aria-label="Budget is">
                  {(
                    [
                      ["each", "Per person"],
                      ["total", "Total"],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={budgetMode === m}
                      onClick={() => {
                        if (m === budgetMode) return;
                        // Keep the same amount of money: convert between per-person and total.
                        if (size >= 2 && amount > 0) {
                          const v = m === "total" ? amount * size : floorMoney(amount / size, form.currency);
                          set("budget", String(Math.round(v * 100) / 100));
                        }
                        setBudgetMode(m);
                      }}
                      className={`rounded-full px-2.5 py-0.5 ${budgetMode === m ? "bg-wood-dark text-cream" : "text-wood-dark"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <label htmlFor={`${fid}-cur`} className="sr-only">Currency</label>
              <select id={`${fid}-cur`} className="field-input !w-28 shrink-0" value={form.currency} onChange={(e) => set("currency", e.target.value as Currency)}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_SYMBOL[c]} {c}
                  </option>
                ))}
              </select>
              <input
                id={`${fid}-budget`}
                className="field-input"
                inputMode="decimal"
                placeholder={form.currency === "INR" ? "e.g. 2500" : "e.g. 50"}
                value={form.budget}
                aria-invalid={!!errors.budget}
                aria-describedby={errors.budget ? `${fid}-bud-err` : undefined}
                onChange={(e) => {
                  set("budget", e.target.value.replace(/[^\d.,]/g, ""));
                  setErrors((er) => ({ ...er, budget: undefined }));
                }}
              />
            </div>
            {errors.budget && (
              <p id={`${fid}-bud-err`} role="alert" className="mt-2 text-sm font-bold text-cranberry">
                {errors.budget}
              </p>
            )}
            {isGroup && size >= 2 && amount > 0 ? (
              <p className="mt-1.5 text-xs font-bold text-holly" aria-live="polite">
                {budgetMode === "each"
                  ? `= ${money(amount * size, form.currency)} in total for ${size} people`
                  : `= up to ${money(perPerson, form.currency)} per person for ${size} people`}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-wood">Tiny budget? The elves will go handmade. 🧶</p>
            )}
          </div>
          <div>
            <label className="field-label" htmlFor={`${fid}-pers`}>{isGroup ? "What they're like" : "Personality"}</label>
            <input id={`${fid}-pers`} className="field-input" maxLength={300} placeholder={isGroup ? "e.g. Young, techy, love a laugh" : "e.g. Cozy, funny, a bit of a nerd"} value={form.personality} onChange={(e) => set("personality", e.target.value)} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PERSONALITY.map((p) => (
                <button
                  key={p}
                  type="button"
                  className="rounded-full bg-wood/10 px-2.5 py-0.5 text-xs font-bold text-wood-dark hover:bg-wood/20"
                  onClick={() => {
                    const cur = form.personality.trim();
                    if (cur.toLowerCase().includes(p.toLowerCase())) return;
                    set("personality", (cur ? `${cur}, ${p.toLowerCase()}` : p).slice(0, 300));
                  }}
                >
                  + {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div>
            <label className="field-label" htmlFor={`${fid}-pref`}>Gift preferences</label>
            <textarea id={`${fid}-pref`} rows={2} maxLength={300} className="field-input resize-none" placeholder="e.g. Experiences over things, eco-friendly…" value={form.preferences} onChange={(e) => set("preferences", e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor={`${fid}-avoid`}>Things to avoid</label>
            <textarea id={`${fid}-avoid`} rows={2} maxLength={300} className="field-input resize-none" placeholder="e.g. Chocolate (allergy), clothes…" value={form.avoid} onChange={(e) => set("avoid", e.target.value)} />
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-2">
          <button type="submit" className="btn-festive btn-green px-10 py-4 text-xl" disabled={busy}>
            <Sparkles className="h-6 w-6" aria-hidden />
            {busy ? "Summoning…" : "Summon the Elves"}
          </button>
          <p className="text-xs text-wood">Gift prices are AI estimates — always check the shop before buying.</p>
        </div>
      </motion.form>
    </div>
  );
}

/** Split a total budget per person without going over (whole rupees for INR, cents otherwise). */
function floorMoney(v: number, currency: Currency) {
  return currency === "INR" ? Math.floor(v) : Math.floor(v * 100) / 100;
}
