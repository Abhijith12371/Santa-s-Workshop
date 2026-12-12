import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Gift, MessagesSquare, PenLine, Sparkles, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { StringLights, WorkshopWindow } from "../components/art/Decor";
import { Elf } from "../components/art/Elf";
import { Santa } from "../components/art/Santa";
import { sfx } from "../lib/audio";
import { ELVES } from "../lib/elves";
import { useSettings } from "../lib/settings";
import { prefetchSpeech, speak, stopSpeaking, voiceAvailable, type Speaker } from "../lib/speech";
import { useMouth } from "../lib/useMouth";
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
}

/** "Meet the team": Santa and each elf explain their role before the first debate. */
export function Intro({ onDone }: Props) {
  const { settings, update } = useSettings();
  const [idx, setIdx] = useState(0);
  const [lineDone, setLineDone] = useState(false);
  const live = useMouth();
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

  const mouthFor = (s: Speaker) => (live.speaker === s && step.speaker === s ? live.pose : null);
  const accent = step.speaker === "santa" ? "#c8102e" : ELVES[step.speaker as ElfId].color;
  const bubble = step.speaker === "santa" ? "#fff6e8" : ELVES[step.speaker as ElfId].bubble;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-2 pb-10 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-festive text-2xl text-gold-light sm:text-3xl">Meet the Workshop</p>
          <p className="text-sm text-cream/70">Before the debate, here's who's who.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={`btn-ghost ${settings.voice ? "border-gold/60 text-gold-light" : ""}`}
            onClick={() => update({ voice: !settings.voice })}
            aria-pressed={settings.voice}
          >
            {settings.voice ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {settings.voice ? "Voices on" : "Hear them speak"}
          </button>
          <button type="button" className="btn-ghost" onClick={finish}>
            Skip intro <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="wood-wall relative overflow-hidden rounded-[28px] border-4 border-wood-dark shadow-2xl">
        <StringLights className="pointer-events-none absolute inset-x-0 top-0 h-10 w-full" count={18} />
        <WorkshopWindow className="absolute left-1/2 top-5 hidden h-20 w-16 -translate-x-1/2 opacity-70 sm:block" />
        <div className="relative z-10 grid grid-cols-4 items-end gap-1 px-2 pt-10 sm:px-8 sm:pt-16">
          {CAST.map((who) => {
            const active = step.speaker === who;
            const name = who === "santa" ? "Santa" : ELVES[who].name;
            return (
              <button
                key={who}
                type="button"
                onClick={() => go(STEPS.findIndex((s) => s.speaker === who))}
                className="group flex flex-col items-center focus:outline-none"
                aria-label={`Hear ${name}'s introduction`}
              >
                <motion.div
                  animate={{ scale: active ? 1.12 : 0.9, opacity: active ? 1 : 0.55, filter: active ? "saturate(1)" : "saturate(.6)", y: active ? -6 : 0 }}
                  transition={{ type: "spring", stiffness: 140, damping: 15 }}
                >
                  {who === "santa" ? (
                    <Santa size="min(21vw, 20vh, 160px)" mood="jolly" mouth={mouthFor("santa")} />
                  ) : (
                    <Elf
                      elf={who}
                      size="min(21vw, 20vh, 160px)"
                      expression={active ? step.expression : "confident"}
                      reaction={active ? "idle" : "idle"}
                      talking={active && !lineDone && !settings.voice}
                      mouth={mouthFor(who)}
                      title={name}
                    />
                  )}
                </motion.div>
                <span
                  className={`mt-1 rounded-full px-2.5 py-0.5 text-center text-[11px] font-extrabold transition sm:text-sm ${
                    active ? "bg-gold text-wood-dark shadow-glow" : "bg-black/35 text-cream/70 group-hover:text-cream"
                  }`}
                >
                  {name}
                </span>
              </button>
            );
          })}
        </div>
        <div className="wood-plank relative z-0 -mt-4 h-8 border-t-4 border-wood-light sm:h-10" />
      </div>

      {/* Introduction card */}
      <AnimatePresence mode="wait">
        <motion.section
          key={idx}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="parchment relative rounded-3xl p-4 sm:p-6"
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
        <button type="button" className="btn-ghost" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous introduction">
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
            <Sparkles className="h-5 w-5" /> Let's find a gift
          </motion.button>
        ) : (
          <button type="button" className="btn-ghost" onClick={() => go(idx + 1)} aria-label="Next introduction">
            Next <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
