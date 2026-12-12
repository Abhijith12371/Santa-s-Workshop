import { AnimatePresence, motion } from "framer-motion";
import { BookmarkCheck, BookmarkPlus, Gift as GiftIcon, PenLine, RefreshCcw, Repeat2, Search, Share2, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Confetti } from "../components/art/Confetti";
import { Elf } from "../components/art/Elf";
import { StringLights } from "../components/art/Decor";
import { Santa } from "../components/art/Santa";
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

type Phase = "entrance" | "box" | "opening" | "revealed";

interface Props {
  result: DebateResult;
  recipient: Recipient;
  saved: boolean;
  replacing: boolean;
  busy: boolean;
  onSave: () => void;
  onRegenerate: (fb: { options: FeedbackOption[]; custom?: string }) => void;
  onReplay: () => void;
  onNewRecipient: () => void;
  onEdit: () => void;
}

export function Verdict({ result, recipient, saved, replacing, busy, onSave, onRegenerate, onReplay, onNewRecipient, onEdit }: Props) {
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
    sfx.hohoho();
    if (settings.voice) {
      void speak("Ho ho ho! I have listened to every word. Let's see what I've picked!", "santa");
      prefetchSpeech(result.verdict.santaAnnouncement, "santa");
    }
    const t = window.setTimeout(() => setPhase("box"), settings.reducedMotion ? 600 : 2600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.id]);

  const unwrap = () => {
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
  };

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
    <div className="relative mx-auto max-w-6xl px-3 pb-16 sm:px-6">
      <Confetti fire={confetti} />

      {/* ---------- Santa's stage ---------- */}
      <section className="wood-wall relative overflow-hidden rounded-[28px] border-4 border-wood-dark px-4 pb-8 pt-12 shadow-2xl" aria-label="Santa's final verdict">
        <StringLights className="pointer-events-none absolute inset-x-0 top-0 h-9 w-full" count={16} />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_80%,rgba(242,201,107,.25),transparent_60%)]" />

        <div className="relative flex flex-col items-center gap-6 md:flex-row md:items-end md:justify-center md:gap-10">
          <motion.div
            initial={settings.reducedMotion ? { opacity: 0 } : { x: "-60vw", rotate: -10, opacity: 0 }}
            animate={{ x: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 50, damping: 12 }}
            className="relative"
          >
            <Santa size="min(46vw, 230px)" mood={phase === "revealed" ? "laughing" : phase === "entrance" ? "jolly" : "thinking"} talking={phase === "entrance" && !settings.voice} mouth={santaMouth} />
            <AnimatePresence mode="wait">
              <motion.div
                key={phase === "revealed" ? "rev" : phase === "entrance" ? "ent" : "box"}
                initial={{ opacity: 0, scale: 0.8, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="absolute -top-6 left-1/2 w-56 -translate-x-1/2 -translate-y-full rounded-2xl bg-[#fff6e8] px-4 py-2 text-center text-sm font-bold text-wood-dark shadow-xl md:left-[85%]"
              >
                {phase === "entrance" && "Ho ho ho! I've heard every argument…"}
                {(phase === "box" || phase === "opening") && "I've made my decision. Go on — unwrap it!"}
                {phase === "revealed" && result.verdict.santaAnnouncement}
              </motion.div>
            </AnimatePresence>
          </motion.div>

          {/* Mystery box */}
          <div className="relative flex flex-col items-center">
            <MysteryBox phase={phase} reduced={settings.reducedMotion} />
            <AnimatePresence>
              {phase === "box" && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  onClick={unwrap}
                  className="btn-festive btn-gold mt-4 px-8 py-3.5 text-xl"
                  autoFocus
                >
                  <GiftIcon className="h-6 w-6" aria-hidden /> Unwrap Santa&apos;s Pick
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>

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

function MysteryBox({ phase, reduced }: { phase: Phase; reduced: boolean }) {
  const opening = phase === "opening";
  const open = phase === "revealed";
  return (
    <div className="relative h-56 w-56 sm:h-64 sm:w-64" aria-hidden>
      {/* golden sparkles */}
      {!reduced &&
        Array.from({ length: 14 }).map((_, i) => (
          <motion.span
            key={i}
            className="absolute text-gold-light"
            style={{ left: `${10 + ((i * 53) % 80)}%`, top: `${5 + ((i * 37) % 80)}%`, fontSize: 10 + (i % 3) * 6 }}
            animate={{ opacity: [0, 1, 0], scale: [0.4, 1.2, 0.4], rotate: [0, 90] }}
            transition={{ duration: 1.6 + (i % 4) * 0.3, repeat: Infinity, delay: i * 0.17 }}
          >
            ✦
          </motion.span>
        ))}
      {open && <motion.div className="absolute inset-0 rounded-full bg-gold-light/60 blur-3xl" initial={{ scale: 0.2, opacity: 1 }} animate={{ scale: 1.6, opacity: 0.4 }} transition={{ duration: 1 }} />}
      <motion.svg
        viewBox="0 0 200 200"
        className="relative h-full w-full"
        animate={opening && !reduced ? { rotate: [0, -6, 6, -8, 8, -4, 4, 0], scale: [1, 1.05, 1, 1.08, 1] } : phase === "box" && !reduced ? { y: [0, -6, 0] } : {}}
        transition={opening ? { duration: 1.2 } : { duration: 2, repeat: Infinity }}
      >
        <defs>
          <linearGradient id="mb-box" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#d23a3a" />
            <stop offset="1" stopColor="#7f141c" />
          </linearGradient>
          <linearGradient id="mb-rib" x1="0" x2="1">
            <stop offset="0" stopColor="#f6d27a" />
            <stop offset=".5" stopColor="#fff1c1" />
            <stop offset="1" stopColor="#c98f2a" />
          </linearGradient>
        </defs>
        <ellipse cx="100" cy="190" rx="70" ry="8" fill="rgba(0,0,0,.35)" />
        <rect x="35" y="90" width="130" height="98" rx="6" fill="url(#mb-box)" />
        <rect x="90" y="90" width="20" height="98" fill="url(#mb-rib)" />
        {/* polka dots */}
        {[
          [55, 115],
          [140, 120],
          [60, 165],
          [138, 168],
        ].map(([x, y]) => (
          <circle key={`${x}`} cx={x} cy={y} r="6" fill="#f2c96b" opacity=".7" />
        ))}
        {open && <text x="100" y="140" textAnchor="middle" fontSize="44">🎁</text>}
        <motion.g
          animate={open ? { y: -120, x: 60, rotate: 35, opacity: 0 } : { y: 0, x: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          style={{ originX: "100px", originY: "80px" }}
        >
          <rect x="27" y="68" width="146" height="28" rx="6" fill="url(#mb-box)" style={{ filter: "brightness(1.15)" }} />
          <rect x="90" y="68" width="20" height="28" fill="url(#mb-rib)" />
          <path d="M100 68 q-40 -40 -50 -12 q4 16 50 12 q40 -40 50 -12 q-4 16 -50 12" fill="url(#mb-rib)" stroke="#a8761f" strokeWidth="1.5" />
          <text x="135" y="58" fontSize="22" fill="#fff" fontFamily="Mountains of Christmas" transform="rotate(12 135 58)">?</text>
        </motion.g>
      </motion.svg>
    </div>
  );
}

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
