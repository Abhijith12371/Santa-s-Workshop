import { AnimatePresence, motion } from "framer-motion";
import { BookmarkCheck, BookmarkPlus, Gift as GiftIcon, PenLine, RefreshCcw, Repeat2, Search, Share2, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Confetti } from "../components/art/Confetti";
import { Elf } from "../components/art/Elf";
import { Santa } from "../components/art/Santa";
import type { VerdictPhase } from "../components/three/WorkshopStage";
import { GiftCard, PriceTag, SearchLinks } from "../components/GiftCard";
import { LiveListings } from "../components/LiveListings";
import { shoppingLive } from "../lib/shop";
import { sfx } from "../lib/audio";
import { ELVES, ELF_ORDER } from "../lib/elves";
import { money } from "../lib/format";
import { useSettings } from "../lib/settings";
import { renderShareCard, shareOrDownload } from "../lib/shareCard";
import { prefetchSpeech, speak } from "../lib/speech";
import { useMouth } from "../lib/useMouth";
import type { DebateResult, FeedbackOption, Recipient } from "../types";
import { Modal } from "./DebateStage";

type Phase = VerdictPhase;

interface Props {
  result: DebateResult;
  recipient: Recipient;
  saved: boolean;
  replacing: boolean;
  busy: boolean;
  onPhaseChange?: (p: VerdictPhase) => void;
  unwrapSignal?: number;
  onSave: () => void;
  onRegenerate: (fb: { options: FeedbackOption[]; custom?: string }) => void;
  onReplay: () => void;
  onNewRecipient: () => void;
  onEdit: () => void;
}

export function Verdict({ result, recipient, saved, replacing, busy, onPhaseChange, unwrapSignal = 0, onSave, onRegenerate, onReplay, onNewRecipient, onEdit }: Props) {
  const { settings } = useSettings();
  const [phase, setPhase] = useState<Phase>("entrance");
  const live = useMouth();
  const santaMouth = live.speaker === "santa" ? live.pose : null;
  const [confetti, setConfetti] = useState(0);
  const [askOpen, setAskOpen] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const winner = useMemo(() => result.gifts.find((g) => g.id === result.verdict.winningGiftId)!, [result]);
  const runnersUp = result.gifts.filter((g) => g.id !== winner.id);
  const group = recipient.groupSize;
  const who = recipient.name ?? (group ? "the group" : "your giftee");

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  useEffect(() => {
    sfx.hohoho();
    if (settings.voice) {
      void speak("Ho ho ho! I have listened to every word. Let's see what I've picked!", "santa");
      prefetchSpeech(result.verdict.santaAnnouncement, "santa");
    }
    const t = window.setTimeout(() => setPhase("box"), settings.reducedMotion ? 600 : 2600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.id]);

  const unwrap = useCallback(() => {
    if (phase !== "box") return;
    setPhase("opening");
    sfx.drum();
    window.setTimeout(
      () => {
        setPhase("revealed");
        setConfetti((c) => c + 1);
        sfx.sparkle();
        sfx.fanfare();
        if (settings.voice) void speak(result.verdict.santaAnnouncement, "santa");
      },
      settings.reducedMotion ? 200 : 1300,
    );
  }, [phase, settings.reducedMotion, settings.voice, result.verdict.santaAnnouncement]);

  useEffect(() => {
    if (unwrapSignal > 0 && phase === "box") unwrap();
  }, [unwrapSignal, phase, unwrap]);

  const share = async () => {
    try {
      const blob = await renderShareCard(result, recipient);
      const how = await shareOrDownload(blob, `santas-pick-${(recipient.name ?? "gift").toLowerCase().replace(/\W+/g, "-")}.png`, `Santa picked "${winner.name}" for ${who}!`);
      setShareMsg(how === "shared" ? "Shared!" : "Card downloaded!");
    } catch {
      setShareMsg("Couldn't create the card in this browser.");
    }
    window.setTimeout(() => setShareMsg(null), 3000);
  };

  return (
    // Until the reveal, empty parts of this page let clicks through to the 3D gift box behind it.
    <div className={`relative mx-auto max-w-6xl px-3 pb-16 sm:px-6 ${phase === "revealed" ? "pointer-events-auto" : "pointer-events-none"}`}>
      <Confetti fire={confetti} />

      {/* ---------- Santa's stage (transparent over the 3D table & 3D gift box) ---------- */}
      <section
        className={`relative px-4 pb-6 pt-4 ${phase === "revealed" ? "rounded-[28px] border border-gold/25 bg-black/45 shadow-2xl backdrop-blur-md" : "flex min-h-[70vh] flex-col items-center justify-between"}`}
        aria-label="Santa's final verdict"
      >
        <div className="relative flex flex-col items-center gap-4 md:flex-row md:items-end md:justify-center md:gap-8">
          <motion.div
            initial={settings.reducedMotion ? { opacity: 0 } : { y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 60, damping: 14 }}
            className="relative"
          >
            <Santa size={phase === "revealed" ? "min(34vw, 170px)" : "min(38vw, 185px)"} mood={phase === "revealed" ? "laughing" : phase === "entrance" ? "jolly" : "thinking"} talking={phase === "entrance" && !settings.voice} mouth={santaMouth} />
          </motion.div>

          <AnimatePresence mode="wait">
            <motion.div
              key={phase === "revealed" ? "rev" : phase === "entrance" ? "ent" : "box"}
              initial={{ opacity: 0, scale: 0.9, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="max-w-md rounded-2xl border border-gold/40 bg-[#fff6e8]/95 px-5 py-3 text-center text-sm font-bold text-wood-dark shadow-xl sm:text-base"
            >
              {phase === "entrance" && "Ho ho ho! I've heard every argument…"}
              {(phase === "box" || phase === "opening") && "I've made my decision. Click the gift box on the table — or unwrap it below!"}
              {phase === "revealed" && result.verdict.santaAnnouncement}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Unwrap CTA at bottom when box is ready on the 3D table */}
        <AnimatePresence>
          {phase === "box" && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="pointer-events-auto flex flex-col items-center gap-2 pb-4"
            >
              <button
                type="button"
                onClick={unwrap}
                className="btn-festive btn-gold px-8 py-3.5 text-xl shadow-2xl"
                autoFocus
              >
                <GiftIcon className="h-6 w-6" aria-hidden /> Unwrap Santa&apos;s Pick
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Elves react */}
        <AnimatePresence>
          {phase === "revealed" && (
            <motion.div className="relative mt-8 grid grid-cols-3 gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
              {ELF_ORDER.map((id) => {
                const won = id === winner.elf;
                const text = won ? result.verdict.winnerCelebration : result.verdict.loserReactions[id] ?? "Hmph.";
                return (
                  <div key={id} className="flex flex-col items-center">
                    <motion.div
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.6 + ELF_ORDER.indexOf(id) * 0.15 }}
                      className={`mb-2 max-w-[95%] rounded-2xl px-3 py-2 text-center text-xs font-bold shadow-lg sm:text-sm ${won ? "bg-gold text-wood-dark" : "bg-cream/90 text-wood-dark"}`}
                    >
                      {won && <span className="mr-1">🏆</span>}
                      {text}
                    </motion.div>
                    <Elf elf={id} size="min(24vw, 150px)" expression={won ? "excited" : id === "sentimental" ? "sad" : id === "chaotic" ? "angry" : "shocked"} reaction={won ? "celebrate" : "droop"} />
                    <span className={`mt-1 rounded-full px-2 py-0.5 font-display text-xs font-bold ${won ? "bg-gold text-wood-dark" : "bg-black/40 text-cream"}`}>{ELVES[id].name}</span>
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* ---------- Results ---------- */}
      <AnimatePresence>
        {phase === "revealed" && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-6 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
            <section className="parchment parchment-edge rounded-[28px] p-6 sm:p-8" aria-labelledby="winner-title">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-cranberry px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-cream">🎅 Santa&apos;s pick</span>
                <span className="rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-cream" style={{ background: ELVES[winner.elf].color }}>
                  Winner: {ELVES[winner.elf].name}
                </span>
                {result.mode === "demo" && <span className="rounded-full bg-gold px-3 py-1 text-xs font-extrabold uppercase text-wood-dark">Demo result</span>}
              </div>
              <h2 id="winner-title" className="mt-3 font-display text-3xl font-black leading-tight text-wood-dark sm:text-5xl">
                {winner.name}
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <PriceTag value={winner.estimatedPrice} currency={winner.currency} className="text-lg" />
                {group && (
                  <span className="font-display text-lg font-bold text-wood-dark">
                    each × {group} = {money(winner.estimatedPrice * group, winner.currency)}
                  </span>
                )}
                <span className="text-sm font-semibold text-wood">
                  {group ? "Left for the group: " : "Remaining budget: "}
                  <strong className="text-holly">{money(result.verdict.remainingBudget * (group ?? 1), result.currency)}</strong> of {money(result.budget * (group ?? 1), result.currency)}
                </span>
              </div>
              <p className="mt-4 text-base text-wood-dark">{winner.description}</p>

              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-white/45 p-4">
                  <h3 className="font-display text-lg font-bold text-cranberry">Santa&apos;s reasoning</h3>
                  <p className="mt-1 text-wood-dark">{result.verdict.reason}</p>
                </div>
                <div className="rounded-2xl bg-white/45 p-4">
                  <h3 className="font-display text-lg font-bold text-holly">Why it&apos;s perfect for {who}</h3>
                  <p className="mt-1 text-wood-dark">{result.verdict.matchReason}</p>
                </div>
              </div>

              {shoppingLive() && (
                <div className="mt-5">
                  <LiveListings query={winner.searchQuery || winner.name} budget={recipient.budget} currency={winner.currency} recipientName={recipient.name} groupSize={group} auto />
                </div>
              )}

              <div className="mt-5">
                <h3 className="mb-2 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-wood-dark">
                  <Search className="h-4 w-4" aria-hidden /> {shoppingLive() ? "Or search more shops" : "Search for this gift"}
                </h3>
                <SearchLinks links={winner.searchLinks} />
                <p className="mt-2 text-[11px] text-wood">Santa&apos;s price is an AI estimate. These links open shop search results; we never invent listings, reviews or stock.</p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" className="btn-festive btn-green text-base" onClick={onSave} disabled={saved}>
                  {saved ? <BookmarkCheck className="h-5 w-5" /> : <BookmarkPlus className="h-5 w-5" />}
                  {saved ? (replacing ? "Replaced in Nice List" : "Saved to Nice List") : replacing ? "Replace in Nice List" : "Save to Nice List"}
                </button>
                <button type="button" className="btn-festive text-base" onClick={() => setAskOpen(true)} disabled={busy}>
                  <RefreshCcw className="h-5 w-5" /> Ask the Elves Again
                </button>
                <button type="button" className="btn-ink" onClick={share}>
                  <Share2 className="h-4 w-4" /> Share card
                </button>
                {shareMsg && <span className="self-center text-sm font-bold text-holly" role="status">{shareMsg}</span>}
              </div>
            </section>

            <aside className="flex flex-col gap-4" aria-label="Other recommendations">
              <h3 className="font-display text-2xl font-black text-cream">Runner-ups from the debate</h3>
              {runnersUp.map((g) => (
                <GiftCard key={g.id} gift={g} budget={recipient.budget} groupSize={group} />
              ))}
              {result.alternatives.length > 0 && (
                <div className="parchment rounded-3xl p-5">
                  <h3 className="font-display text-lg font-black text-wood-dark">Bonus ideas from the workshop</h3>
                  <ul className="mt-2 space-y-3">
                    {result.alternatives.map((a) => (
                      <li key={a.name} className="rounded-xl bg-white/40 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-wood-dark">{a.name}</span>
                          <PriceTag value={a.estimatedPrice} currency={a.currency} className="shrink-0 text-xs" />
                        </div>
                        <p className="mt-1 text-sm text-wood">{a.description}</p>
                        <a href={a.searchLinks[0]?.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-bold text-cranberry underline">
                          Search this idea ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-ghost" onClick={onReplay}>
                  <Repeat2 className="h-4 w-4" /> Replay debate
                </button>
                <button type="button" className="btn-ghost" onClick={onEdit}>
                  <PenLine className="h-4 w-4" /> Edit request
                </button>
                <button type="button" className="btn-ghost" onClick={onNewRecipient}>
                  <Sparkles className="h-4 w-4" /> New recipient
                </button>
              </div>
            </aside>
          </motion.div>
        )}
      </AnimatePresence>

      <AskAgainModal
        open={askOpen}
        busy={busy}
        onClose={() => setAskOpen(false)}
        onSubmit={(fb) => {
          setAskOpen(false);
          onRegenerate(fb);
        }}
      />
    </div>
  );
}

/* ---------------------------------------------------------------------- */

const FEEDBACK: { id: FeedbackOption; label: string; emoji: string }[] = [
  { id: "cheaper", label: "Make it cheaper", emoji: "🪙" },
  { id: "more_creative", label: "More creative", emoji: "🎨" },
  { id: "more_personal", label: "More personal", emoji: "💌" },
  { id: "more_practical", label: "More practical", emoji: "🧰" },
  { id: "experience", label: "Suggest an experience", emoji: "🎟️" },
  { id: "surprise", label: "Surprise me", emoji: "🎲" },
];

function AskAgainModal({ open, busy, onClose, onSubmit }: { open: boolean; busy: boolean; onClose: () => void; onSubmit: (fb: { options: FeedbackOption[]; custom?: string }) => void }) {
  const [options, setOptions] = useState<FeedbackOption[]>([]);
  const [custom, setCustom] = useState("");
  const valid = options.length > 0 || custom.trim().length > 0;
  return (
    <Modal open={open} onClose={onClose} label="Ask the elves again">
      <form
        className="parchment parchment-edge rounded-3xl p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !busy) onSubmit({ options, custom: custom.trim() || undefined });
        }}
      >
        <h3 className="font-display text-2xl font-black text-wood-dark">Send it back to the elves</h3>
        <p className="mt-1 text-sm text-wood">They&apos;ll remember every idea so far and won&apos;t repeat them.</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Feedback options">
          {FEEDBACK.map((f) => {
            const on = options.includes(f.id);
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => setOptions((o) => (on ? o.filter((x) => x !== f.id) : [...o, f.id]))}
                className={`chip ${on ? "border-cranberry bg-cranberry text-cream" : "border-wood/25 bg-white/40 text-wood-dark hover:border-cranberry/60"}`}
              >
                <span aria-hidden>{f.emoji}</span> {f.label}
              </button>
            );
          })}
        </div>
        <label className="field-label mt-4" htmlFor="ask-custom">
          Anything else? (optional)
        </label>
        <textarea id="ask-custom" className="field-input resize-none" rows={3} maxLength={300} placeholder="e.g. She already has a coffee grinder. Something for her new apartment?" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <button type="submit" className="btn-festive btn-green mt-5 w-full" disabled={!valid || busy}>
          <RefreshCcw className="h-5 w-5" /> Start a new debate
        </button>
      </form>
    </Modal>
  );
}
