import { AnimatePresence, motion } from "framer-motion";
import { ChevronsRight, FastForward, Gauge, History, Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Elf, type Reaction } from "../components/art/Elf";
import { StringLights, WorkshopWindow } from "../components/art/Decor";
import { GiftCard } from "../components/GiftCard";
import { sfx } from "../lib/audio";
import { ELVES, ELF_ORDER, ROUND_INFO } from "../lib/elves";
import { money } from "../lib/format";
import { useSettings } from "../lib/settings";
import { pauseSpeaking, prefetchSpeech, resumeSpeaking, setSpeechRate, speak, stopSpeaking } from "../lib/speech";
import { useMouth } from "../lib/useMouth";
import type { DebateLine, DebateResult, ElfId, Expression, Recipient } from "../types";

type Step = { kind: "round"; round: 1 | 2 | 3 } | { kind: "line"; line: DebateLine; index: number };

const EMOTE: Partial<Record<Expression, string>> = {
  angry: "💢",
  shocked: "😱",
  sad: "💧",
  laughing: "😂",
  love: "💖",
  excited: "⚡",
  smug: "😏",
  thinking: "🤔",
  mischievous: "😈",
};

function listenerState(elf: ElfId, line: DebateLine | null): { expression: Expression; reaction: Reaction } {
  if (!line) return { expression: "confident", reaction: "idle" };
  if (line.target === elf) {
    const hurt: Record<ElfId, Expression> = { practical: "shocked", sentimental: "sad", chaotic: "angry" };
    return { expression: hurt[elf], reaction: "shake" };
  }
  if (line.round === 1) return { expression: elf === "chaotic" ? "mischievous" : "thinking", reaction: "idle" };
  const bystander: Record<ElfId, Expression> = { practical: "thinking", sentimental: "shocked", chaotic: "laughing" };
  return { expression: bystander[elf], reaction: "idle" };
}

interface Props {
  result: DebateResult;
  recipient: Recipient;
  onFinish: () => void;
  onExit: () => void;
}

export function DebateStage({ result, recipient, onFinish, onExit }: Props) {
  const { settings, update } = useSettings();
  const speed = settings.debateSpeed;

  const steps = useMemo<Step[]>(() => {
    const out: Step[] = [];
    let idx = 0;
    for (const round of [1, 2, 3] as const) {
      out.push({ kind: "round", round });
      for (const line of result.debate.filter((l) => l.round === round)) out.push({ kind: "line", line, index: idx++ });
    }
    return out;
  }, [result]);

  const [stepIdx, setStepIdx] = useState(0);
  const [chars, setChars] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speechDone, setSpeechDone] = useState(true);
  // With voices on, the text is revealed in step with the voice; `freeTyping` falls back to the plain typewriter.
  const [freeTyping, setFreeTyping] = useState(true);
  const progressSeenRef = useRef(false);
  const live = useMouth();
  const [showLog, setShowLog] = useState(false);
  const [openGift, setOpenGift] = useState<string | null>(null);
  const finishedRef = useRef(false);

  const step = steps[stepIdx];
  const line = step?.kind === "line" ? step.line : null;
  const round = step ? (step.kind === "round" ? step.round : step.line.round) : 3;
  const typingDone = !line || chars >= line.dialogue.length;
  const giftsByElf = useMemo(() => Object.fromEntries(result.gifts.map((g) => [g.elf, g])), [result.gifts]);
  const pitchedGift = line && line.round === 1 ? giftsByElf[line.speaker] : null;

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    stopSpeaking();
    onFinish();
  }, [onFinish]);

  const next = useCallback(() => {
    stopSpeaking();
    setStepIdx((i) => {
      if (i + 1 >= steps.length) {
        window.setTimeout(finish, 0);
        return i;
      }
      return i + 1;
    });
    setChars(0);
  }, [steps.length, finish]);

  // Start-of-step effects: sounds + speech.
  useEffect(() => {
    if (!step) return;
    if (step.kind === "round") {
      sfx.drum();
      return;
    }
    sfx.pop();
    progressSeenRef.current = false;
    if (settings.voice) {
      setSpeechDone(false);
      setFreeTyping(false);
      let cancelled = false;
      // If the voice hasn't started after a few seconds, don't keep the text waiting.
      const slow = window.setTimeout(() => !progressSeenRef.current && setFreeTyping(true), 4000);
      void speak(step.line.dialogue, step.line.speaker).then(() => {
        if (cancelled) return;
        setSpeechDone(true);
        if (progressSeenRef.current) setChars(step.line.dialogue.length);
        else setFreeTyping(true); // no voice actually played → type it out normally
      });
      return () => {
        cancelled = true;
        window.clearTimeout(slow);
      };
    }
    setFreeTyping(true);
    setSpeechDone(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx]);

  // Prefetch the next couple of voiced lines so ElevenLabs audio is ready when they start.
  useEffect(() => {
    if (!settings.voice) return;
    steps
      .slice(stepIdx, stepIdx + 4)
      .filter((s): s is Extract<Step, { kind: "line" }> => s.kind === "line")
      .slice(0, 2)
      .forEach((s) => prefetchSpeech(s.line.dialogue, s.line.speaker));
  }, [stepIdx, steps, settings.voice]);

  // Reveal the text in step with the voice (ElevenLabs timings / browser word boundaries).
  const liveProgress = line && live.speaker === line.speaker ? live.progress : null;
  useEffect(() => {
    if (!line || liveProgress == null) return;
    progressSeenRef.current = true;
    const target = Math.min(line.dialogue.length, Math.ceil(liveProgress * line.dialogue.length));
    setChars((c) => Math.max(c, target));
  }, [line, liveProgress]);

  // Debate speed also speeds up the voices.
  useEffect(() => setSpeechRate(speed), [speed]);

  // Pause/resume speech.
  useEffect(() => {
    if (paused) pauseSpeaking();
    else resumeSpeaking();
  }, [paused]);

  // Typewriter.
  useEffect(() => {
    if (!line || paused || typingDone || !freeTyping) return;
    const t = window.setInterval(() => {
      setChars((c) => {
        const n = Math.min(line.dialogue.length, c + Math.ceil(speed * 1.5));
        if (!settings.voice && n % 6 === 0) sfx.blip(line.speaker === "chaotic" ? 1.6 : line.speaker === "sentimental" ? 1.3 : 1);
        return n;
      });
    }, 34);
    return () => window.clearInterval(t);
  }, [line, paused, typingDone, speed, settings.voice, freeTyping]);

  // Auto-advance after holding.
  useEffect(() => {
    if (!step || paused) return;
    if (step.kind === "round") {
      const t = window.setTimeout(next, 2000 / speed);
      return () => window.clearTimeout(t);
    }
    if (!typingDone || !speechDone) return;
    const hold = (1300 + step.line.dialogue.length * 22) / speed;
    const t = window.setTimeout(next, hold);
    return () => window.clearTimeout(t);
  }, [step, paused, typingDone, speechDone, speed, next]);

  const skipLine = useCallback(() => {
    if (line && !typingDone) setChars(line.dialogue.length);
    else next();
  }, [line, typingDone, next]);

  // Keyboard controls.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        if ((e.target as HTMLElement)?.tagName === "BUTTON" && e.key === "Enter") return;
        e.preventDefault();
        skipLine();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skipLine]);

  useEffect(() => () => stopSpeaking(), []);

  const speakerIdx = line ? ELF_ORDER.indexOf(line.speaker) : 1;
  const camera = settings.reducedMotion || !line ? { x: "0%", scale: 1 } : { x: `${(1 - speakerIdx) * 5}%`, scale: 1.06 };
  const spoken = steps.slice(0, stepIdx + 1).filter((s): s is Extract<Step, { kind: "line" }> => s.kind === "line");
  const progress = (stepIdx + (typingDone ? 1 : chars / Math.max(1, line?.dialogue.length ?? 1))) / steps.length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-2 pb-10 sm:px-4">
      {/* Round indicator + controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ol className="flex items-center gap-1.5" aria-label="Debate rounds">
          {([1, 2, 3] as const).map((r) => (
            <li key={r} className="flex items-center gap-1.5">
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider transition sm:text-sm ${
                  r === round ? "bg-gold text-wood-dark shadow-glow" : r < round ? "bg-holly text-cream" : "bg-black/30 text-cream/50"
                }`}
                aria-current={r === round ? "step" : undefined}
              >
                {ROUND_INFO[r].title}
                <span className="hidden md:inline"> · {ROUND_INFO[r].subtitle}</span>
              </span>
              {r < 3 && <span className="h-0.5 w-3 bg-cream/20" />}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-1.5">
          {result.mode === "demo" && <span className="rounded-full bg-gold px-2.5 py-1 text-[11px] font-extrabold uppercase text-wood-dark">Demo debate</span>}
          <button type="button" className="btn-ghost" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume debate" : "Pause debate"}>
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            <span className="hidden sm:inline">{paused ? "Resume" : "Pause"}</span>
          </button>
          <button type="button" className="btn-ghost" onClick={skipLine} aria-label="Skip to next line">
            <ChevronsRight className="h-4 w-4" />
            <span className="hidden sm:inline">Next</span>
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => update({ debateSpeed: speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1 })}
            aria-label={`Playback speed ${speed}x`}
          >
            <Gauge className="h-4 w-4" /> {speed}×
          </button>
          <button type="button" className="btn-ghost" onClick={() => setShowLog(true)} aria-label="Show debate transcript">
            <History className="h-4 w-4" />
          </button>
          <button type="button" className="btn-ghost border-gold/60 text-gold-light" onClick={finish}>
            <FastForward className="h-4 w-4" /> Skip to Santa
          </button>
        </div>
      </div>

      {/* progress */}
      <div className="h-1.5 overflow-hidden rounded-full bg-black/30" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Debate progress">
        <motion.div className="h-full bg-gradient-to-r from-cranberry via-gold to-holly-light" animate={{ width: `${progress * 100}%` }} />
      </div>

      {/* STAGE */}
      <div className="wood-wall relative overflow-hidden rounded-[28px] border-4 border-wood-dark shadow-2xl">
        <StringLights className="pointer-events-none absolute inset-x-0 top-0 z-10 h-9 w-full" count={16} />
        <WorkshopWindow className="absolute left-1/2 top-8 h-24 w-20 -translate-x-1/2 opacity-90 sm:h-28 sm:w-24" />
        {/* Fireplace glow */}
        <div className="pointer-events-none absolute -bottom-10 left-1/2 h-40 w-3/4 -translate-x-1/2 rounded-full bg-ember/25 blur-3xl animate-flicker" />

        {/* Spotlight on the speaker */}
        <AnimatePresence>
          {line && (
            <motion.div
              key={line.speaker}
              className="pointer-events-none absolute top-0 z-0 h-full w-1/3"
              style={{ left: `${speakerIdx * 33.33}%`, background: "radial-gradient(ellipse at 50% 70%, rgba(255,230,160,.35), transparent 65%)" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
          )}
        </AnimatePresence>

        <motion.div className="relative z-[1] pt-20 sm:pt-16" animate={camera} transition={{ type: "spring", stiffness: 60, damping: 18 }}>
          <div className="grid grid-cols-3 items-end px-1 sm:px-10">
            {ELF_ORDER.map((id) => {
              const isSpeaker = line?.speaker === id;
              const ls = listenerState(id, line);
              const emote = line && !isSpeaker && line.target === id ? EMOTE[ls.expression] : isSpeaker ? EMOTE[line!.expression] : undefined;
              return (
                <div key={id} className="relative flex flex-col items-center">
                  <AnimatePresence>
                    {emote && (
                      <motion.span
                        key={`${stepIdx}-${id}`}
                        className="absolute -top-2 right-[12%] z-10 text-2xl sm:text-3xl"
                        initial={{ opacity: 0, y: 10, scale: 0.4 }}
                        animate={{ opacity: 1, y: -8, scale: 1 }}
                        exit={{ opacity: 0 }}
                        aria-hidden
                      >
                        {emote}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <motion.div animate={{ scale: isSpeaker ? 1.1 : 0.94, opacity: line && !isSpeaker ? 0.85 : 1, filter: line && !isSpeaker ? "saturate(.8)" : "saturate(1)" }} transition={{ type: "spring", stiffness: 120, damping: 14 }}>
                    <Elf
                      elf={id}
                      size="min(26vw, 25vh, 190px)"
                      talking={isSpeaker && !typingDone && !paused && !(line && live.speaker === line.speaker)}
                      mouth={isSpeaker && line && live.speaker === line.speaker ? live.pose : null}
                      expression={isSpeaker ? line!.expression : ls.expression}
                      reaction={isSpeaker ? (typingDone ? "jump" : "idle") : ls.reaction}
                      title={ELVES[id].name}
                    />
                  </motion.div>
                </div>
              );
            })}
          </div>

          {/* Table */}
          <div className="relative -mt-14 px-2 sm:-mt-20 sm:px-6">
            <div className="wood-plank relative h-20 rounded-t-[40px] border-t-4 border-wood-light shadow-[0_-6px_20px_rgba(0,0,0,.35)] sm:h-24">
              <div className="absolute inset-x-0 top-2 grid grid-cols-3 px-1 sm:px-10">
                {ELF_ORDER.map((id) => {
                  const g = giftsByElf[id];
                  const revealed = spoken.some((s) => s.line.round === 1 && s.line.speaker === id) || round > 1;
                  const isSpeaker = line?.speaker === id;
                  return (
                    <div key={id} className="flex flex-col items-center">
                      <div
                        className={`mb-1 rounded-full px-2 py-0.5 font-display text-[11px] font-bold sm:text-sm ${isSpeaker ? "bg-gold text-wood-dark" : "bg-black/40 text-cream"}`}
                      >
                        {ELVES[id].name}
                      </div>
                      {g && revealed ? (
                        <motion.button
                          type="button"
                          initial={{ y: -20, opacity: 0, rotate: -10 }}
                          animate={{ y: 0, opacity: 1, rotate: 0 }}
                          onClick={() => setOpenGift(g.id)}
                          className="max-w-[95%] truncate rounded-lg border border-gold/50 bg-cream/90 px-2 py-0.5 text-[10px] font-bold text-wood-dark shadow hover:bg-white sm:text-xs"
                          title={`See details: ${g.name}`}
                        >
                          🎁 {g.name}
                        </motion.button>
                      ) : (
                        <span className="text-[10px] text-cream/50 sm:text-xs">🎁 ???</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Round banner overlay */}
        <AnimatePresence>
          {step?.kind === "round" && (
            <motion.div
              key={`round-${step.round}`}
              className="absolute inset-0 z-20 grid place-items-center bg-black/45 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={next}
            >
              <motion.div initial={{ scale: 0.6, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 1.3, opacity: 0 }} transition={{ type: "spring", stiffness: 140, damping: 12 }} className="text-center">
                <p className="font-festive text-3xl text-gold-light sm:text-5xl">{ROUND_INFO[step.round].title}</p>
                <p className="title-glow font-display text-4xl font-black text-cream sm:text-6xl">{ROUND_INFO[step.round].subtitle}</p>
                {step.round === 1 && (
                  <p className="mt-3 text-cream/80">
                    {recipient.groupSize
                      ? `For ${recipient.name ?? "the group"} (${recipient.groupSize} people) · ${money(result.budget, result.currency)} each`
                      : `For ${recipient.name ?? "your giftee"} · budget ${money(result.budget, result.currency)}`}
                  </p>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {paused && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-black/40">
            <button type="button" onClick={() => setPaused(false)} className="btn-festive btn-gold">
              <Play className="h-5 w-5" /> Resume the debate
            </button>
          </div>
        )}
      </div>

      {/* Dialogue box */}
      <div className={`grid gap-3 ${pitchedGift ? "lg:grid-cols-[1.4fr_1fr]" : ""}`}>
        <div className="parchment parchment-edge relative min-h-[150px] rounded-3xl px-5 pb-5 pt-7 sm:px-7" onClick={skipLine} role="presentation">
          <AnimatePresence mode="wait">
            {line ? (
              <motion.div key={stepIdx} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <div
                  className="absolute -top-4 left-5 flex items-center gap-2 rounded-full px-4 py-1 font-display text-sm font-bold text-cream shadow-lg"
                  style={{ background: ELVES[line.speaker].color }}
                >
                  {ELVES[line.speaker].name}
                  {line.target && <span className="font-body text-xs font-semibold opacity-85">→ {ELVES[line.target].name}</span>}
                </div>
                <p className="font-body text-lg font-semibold leading-relaxed text-wood-dark sm:text-xl">
                  {line.dialogue.slice(0, chars)}
                  {!typingDone && <span className="ml-0.5 inline-block h-5 w-2 animate-pulse bg-wood-dark/70 align-middle" />}
                </p>
                {typingDone && (
                  <motion.span className="absolute bottom-3 right-5 text-xs font-bold text-wood" animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1 }}>
                    Next ▸
                  </motion.span>
                )}
              </motion.div>
            ) : (
              <motion.p key="round" className="text-center font-display text-xl font-bold text-wood-dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                The elves are taking their seats…
              </motion.p>
            )}
          </AnimatePresence>
          {/* Screen-reader friendly: announce full lines once typed */}
          <p className="sr-only" aria-live="polite">
            {line && typingDone ? `${ELVES[line.speaker].name}: ${line.dialogue}` : ""}
          </p>
        </div>
        <AnimatePresence>
          {pitchedGift && (
            <motion.div key={pitchedGift.id} initial={{ opacity: 0, x: 30, rotate: 2 }} animate={{ opacity: 1, x: 0, rotate: 0 }} exit={{ opacity: 0, x: -20 }}>
              <GiftCard gift={pitchedGift} compact />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <p className="text-center text-xs text-cream/50">Space = pause · → = next line · click the 🎁 on the table to inspect a gift</p>

      {/* Gift detail modal */}
      <Modal open={!!openGift} onClose={() => setOpenGift(null)} label="Gift details">
        {openGift && <GiftCard gift={result.gifts.find((g) => g.id === openGift)!} budget={recipient.budget} groupSize={recipient.groupSize} />}
      </Modal>

      {/* Transcript drawer */}
      <Modal open={showLog} onClose={() => setShowLog(false)} label="Debate so far">
        <div className="parchment max-h-[70vh] overflow-y-auto rounded-3xl p-5">
          <h3 className="mb-3 font-display text-2xl font-black text-wood-dark">The debate so far</h3>
          <ol className="space-y-2">
            {spoken.map((s) => (
              <li key={s.index} className="rounded-xl bg-white/40 p-3 text-sm text-wood-dark">
                <span className="font-bold" style={{ color: ELVES[s.line.speaker].color }}>
                  R{s.line.round} · {ELVES[s.line.speaker].name}:
                </span>{" "}
                {s.line.dialogue}
              </li>
            ))}
          </ol>
        </div>
      </Modal>

      <div className="flex justify-center">
        <button type="button" className="text-sm text-cream/60 underline-offset-4 hover:underline" onClick={onExit}>
          Leave the workshop and edit the request
        </button>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="relative w-full max-w-lg focus:outline-none"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={onClose} className="absolute -right-2 -top-2 z-10 grid h-9 w-9 place-items-center rounded-full bg-cranberry text-cream shadow-lg" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
