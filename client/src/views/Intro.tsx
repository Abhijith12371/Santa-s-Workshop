import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Gift, MessagesSquare, PenLine, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { sfx } from "../lib/audio";
import { ELVES } from "../lib/elves";
import { useSettings } from "../lib/settings";
import { prefetchSpeech, speak, stopSpeaking, voiceAvailable, type Speaker } from "../lib/speech";
import type { ElfId, Expression } from "../types";

interface IntroStep {
  speaker: Speaker;
  name: string;
  role: string;
  line: string;
  expression: Expression;
  looksFor?: string[];
}

const STEPS: IntroStep[] = [
  {
    speaker: "santa",
    name: "Santa Claus",
    role: "The Judge",
    line: "Ho ho ho! Welcome to my workshop! You tell us about someone you want to buy a gift for. My three elves each pitch a different gift, argue about it for three rounds, and then I pick the winner.",
    expression: "happy",
  },
  {
    speaker: "practical",
    name: ELVES.practical.name,
    role: ELVES.practical.title,
    line: "Professor Pip, the Practical Elf. I find gifts they will actually use every single day. Good quality, built to last, and always within your budget.",
    expression: "smug",
    looksFor: ELVES.practical.values,
  },
  {
    speaker: "sentimental",
    name: ELVES.sentimental.name,
    role: ELVES.sentimental.title,
    line: "I'm Holly Heart, the Sentimental Elf! I look for gifts with meaning: something that brings back a memory and shows how well you know them.",
    expression: "love",
    looksFor: ELVES.sentimental.values,
  },
  {
    speaker: "chaotic",
    name: ELVES.chaotic.name,
    role: ELVES.chaotic.title,
    line: "And I'm Jingle Zap, the Chaotic Elf! I bring the surprises. Creative, fun, totally unexpected gifts that nobody else would ever think of!",
    expression: "mischievous",
    looksFor: ELVES.chaotic.values,
  },
  {
    speaker: "santa",
    name: "Santa Claus",
    role: "The Judge",
    line: "I listen to every argument, then pick the one gift that fits best. So, who are we finding a gift for?",
    expression: "happy",
  },
];

const HOW = [
  { icon: PenLine, title: "1. Tell us about them", text: "Interests, personality, budget and currency." },
  { icon: MessagesSquare, title: "2. The elves debate", text: "Three gift ideas, three rounds of friendly arguing." },
  { icon: Gift, title: "3. Santa decides", text: "Unwrap his pick, with estimated price and shop searches." },
];

const CAST: Speaker[] = ["practical", "sentimental", "santa", "chaotic"];

interface Props {
  onDone: () => void;
  onActiveElfChange?: (elf: ElfId | null) => void;
}

/** "Meet the team": Santa and each elf explain their role before the first debate. */
export function Intro({ onDone, onActiveElfChange }: Props) {
  const { settings, update } = useSettings();
  const [idx, setIdx] = useState(0);
  const [lineDone, setLineDone] = useState(false);
  const step = STEPS[idx];
  const last = idx === STEPS.length - 1;
  const doneRef = useRef(false);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    stopSpeaking();
    sfx.chime();
    onDone();
  }, [onDone]);

  const go = useCallback((to: number) => {
    stopSpeaking();
    setIdx(Math.max(0, Math.min(STEPS.length - 1, to)));
  }, []);

  // Sync 3D camera focus with whoever is introducing themselves
  useEffect(() => {
    onActiveElfChange?.(step.speaker === "santa" ? null : step.speaker);
  }, [step.speaker, onActiveElfChange]);

  // Speak each introduction; move on automatically when it's done.
  useEffect(() => {
    setLineDone(false);
    if (step.speaker === "santa") sfx.hohoho();
    else sfx.pop();
    let cancelled = false;
    let timer = 0;
    const advance = () => {
      if (cancelled) return;
      setLineDone(true);
      if (!last) timer = window.setTimeout(() => !cancelled && setIdx((i) => Math.min(STEPS.length - 1, i + 1)), settings.voice ? 900 : 600);
    };
    if (settings.voice && voiceAvailable()) {
      const nxt = STEPS[idx + 1];
      if (nxt) prefetchSpeech(nxt.line, nxt.speaker);
      void speak(step.line, step.speaker).then(advance);
    } else {
      // Silent mode: give people time to read.
      timer = window.setTimeout(advance, 2600 + step.line.length * 38);
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, settings.voice]);

  useEffect(() => () => stopSpeaking(), []);

  // Keyboard: ← / → to move, Esc to skip.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(idx + 1);
      else if (e.key === "ArrowLeft") go(idx - 1);
      else if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, go, finish]);

  const accent = step.speaker === "santa" ? "#c8102e" : ELVES[step.speaker as ElfId].color;
  const bubble = step.speaker === "santa" ? "#fff6e8" : ELVES[step.speaker as ElfId].bubble;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-88px)] max-w-5xl flex-col justify-between gap-3 px-2 pb-6 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="rounded-2xl bg-black/45 px-4 py-2 backdrop-blur-md">
          <p className="font-festive text-2xl text-gold-light sm:text-3xl">Meet the Workshop</p>
          <p className="text-xs text-cream/75 sm:text-sm">Before the debate, here&apos;s who&apos;s who at the table.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={`btn-ghost bg-black/45 backdrop-blur-md ${settings.voice ? "border-gold/60 text-gold-light" : ""}`}
            onClick={() => update({ voice: !settings.voice })}
            aria-pressed={settings.voice}
          >
            {settings.voice ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {settings.voice ? "Voices on" : "Hear them speak"}
          </button>
          <button type="button" className="btn-ghost bg-black/45 backdrop-blur-md" onClick={finish}>
            Skip intro <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom: Cast pills + introduction card, leaving the 3D elves visible in the center */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {CAST.map((who) => {
            const active = step.speaker === who;
            const name = who === "santa" ? "🎅 Santa" : ELVES[who].name;
            return (
              <button
                key={who}
                type="button"
                onClick={() => go(STEPS.findIndex((s) => s.speaker === who))}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition backdrop-blur-md sm:text-sm ${
                  active ? "bg-gold text-wood-dark shadow-glow" : "bg-black/50 text-cream/80 hover:bg-black/70 hover:text-cream"
                }`}
                aria-label={`Hear ${name}'s introduction`}
              >
                {name}
              </button>
            );
          })}
        </div>

        {/* Introduction card */}
        <AnimatePresence mode="wait">
          <motion.section
            key={idx}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="parchment relative rounded-3xl p-4 shadow-2xl sm:p-6"
            style={{ background: bubble }}
            aria-live="polite"
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-display text-xl font-bold sm:text-2xl" style={{ color: accent }}>
                {step.name}
              </h2>
              <span className="rounded-full px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-cream" style={{ background: accent }}>
                {step.role}
              </span>
            </div>
            <p className="mt-2 font-body text-base leading-relaxed text-wood-dark sm:text-lg">{step.line}</p>
            {step.looksFor && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-wood-dark/60">Looks for:</span>
                {step.looksFor.map((v) => (
                  <span key={v} className="rounded-full border px-2.5 py-0.5 text-xs font-bold" style={{ borderColor: accent, color: accent }}>
                    {v}
                  </span>
                ))}
              </div>
            )}
            {last && (
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {HOW.map(({ icon: Icon, title, text }) => (
                  <div key={title} className="flex gap-2 rounded-2xl bg-white/60 p-3">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-cranberry" />
                    <div>
                      <p className="font-bold text-wood-dark">{title}</p>
                      <p className="text-sm text-wood-dark/75">{text}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        </AnimatePresence>

        {/* Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="btn-ghost bg-black/50 backdrop-blur-md" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous introduction">
            <ChevronLeft className="h-4 w-4" /> Back
          </button>
          <ol className="flex gap-1.5" aria-label="Introductions">
            {STEPS.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  className={`h-2.5 rounded-full transition-all ${i === idx ? "w-7 bg-gold" : i < idx ? "w-2.5 bg-gold/60" : "w-2.5 bg-cream/25"}`}
                  aria-label={`Introduction ${i + 1}: ${s.name}`}
                  aria-current={i === idx ? "step" : undefined}
                />
              </li>
            ))}
          </ol>
          {last ? (
            <motion.button
              type="button"
              className="btn-festive"
              onClick={finish}
              animate={lineDone ? { scale: [1, 1.06, 1] } : undefined}
              transition={{ duration: 1.2, repeat: Infinity }}
            >
              <Sparkles className="h-5 w-5" /> Let&apos;s find a gift
            </motion.button>
          ) : (
            <button type="button" className="btn-ghost bg-black/50 backdrop-blur-md" onClick={() => go(idx + 1)} aria-label="Next introduction">
              Next <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
