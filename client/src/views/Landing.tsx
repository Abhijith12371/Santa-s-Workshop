import { AnimatePresence, motion } from "framer-motion";
import { DoorOpen, ScrollText } from "lucide-react";
import { useState } from "react";
import { Elf } from "../components/art/Elf";
import { Fireplace, Present, Reindeer, StringLights, Tree, WorkshopWindow } from "../components/art/Decor";
import { Santa } from "../components/art/Santa";
import { sfx } from "../lib/audio";
import { ELVES, ELF_ORDER } from "../lib/elves";
import { speak } from "../lib/speech";
import { useSettings } from "../lib/settings";
import type { ElfId, Expression } from "../types";

const GREET: Record<ElfId, { line: string; expr: Expression }> = {
  practical: { line: "Professor Pip, at your service. I have a checklist for this.", expr: "smug" },
  sentimental: { line: "Holly Heart here! Every gift should hug the heart.", expr: "love" },
  chaotic: { line: "JINGLE ZAP! Let's make Christmas WEIRD again!", expr: "mischievous" },
};

export function Landing({ onEnter, onNiceList, onStar }: { onEnter: () => void; onNiceList: () => void; onStar: () => void }) {
  const { settings } = useSettings();
  const [poked, setPoked] = useState<ElfId | "santa" | null>(null);

  const poke = (who: ElfId | "santa") => {
    setPoked(who);
    if (who === "santa") sfx.hohoho();
    else sfx.pop();
    if (settings.voice) void speak(who === "santa" ? "Ho ho ho! Welcome to my workshop!" : GREET[who].line, who);
    window.setTimeout(() => setPoked((p) => (p === who ? null : p)), 2800);
  };

  return (
    <div className="relative min-h-[calc(100vh-72px)] overflow-hidden">
      <StringLights className="pointer-events-none absolute inset-x-0 -top-1 h-12 w-full" count={22} />

      {/* Flying reindeer across the sky */}
      {!settings.reducedMotion && (
        <motion.div
          className="pointer-events-none absolute top-16 z-0 w-28 opacity-80"
          initial={{ x: "-20vw", y: 0 }}
          animate={{ x: "120vw", y: [0, -20, 10, -10, 0] }}
          transition={{ duration: 16, repeat: Infinity, repeatDelay: 10, ease: "linear" }}
        >
          <Reindeer />
        </motion.div>
      )}

      <WorkshopWindow className="absolute left-[4%] top-20 hidden h-56 w-44 lg:block" />
      <div className="absolute right-[3%] top-24 hidden w-56 lg:block xl:w-64">
        <Tree onStarClick={onStar} />
      </div>
      <div className="absolute left-[3%] top-[330px] hidden w-44 xl:block">
        <Fireplace />
      </div>

      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 pt-10 text-center sm:pt-14">
        <motion.p
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3 font-festive text-2xl text-gold-light sm:text-3xl"
        >
          The Great Elf Debate
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 90, damping: 14, delay: 0.1 }}
          className="title-glow font-display text-5xl font-black leading-[1.02] text-cream sm:text-7xl"
        >
          Three Elves.
          <br />
          <span className="text-gold-light">One Perfect Gift.</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="mt-5 max-w-xl text-lg text-cream/85 sm:text-xl"
        >
          Tell us about someone special, and let Santa&apos;s most opinionated elves find their perfect Christmas gift.
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <motion.button
            type="button"
            className="btn-festive px-9 py-4 text-xl"
            onClick={() => {
              sfx.chime();
              onEnter();
            }}
            animate={settings.reducedMotion ? undefined : { boxShadow: ["0 6px 0 #5e0f14, 0 0 0px rgba(242,201,107,0)", "0 6px 0 #5e0f14, 0 0 34px rgba(242,201,107,.75)", "0 6px 0 #5e0f14, 0 0 0px rgba(242,201,107,0)"] }}
            transition={{ duration: 2.2, repeat: Infinity }}
          >
            <DoorOpen className="h-6 w-6" aria-hidden /> Enter the Workshop
          </motion.button>
          <button type="button" className="btn-ghost px-5 py-3 text-base" onClick={onNiceList}>
            <ScrollText className="h-5 w-5" aria-hidden /> Santa&apos;s Nice List
          </button>
        </motion.div>
      </div>

      {/* The cast on a wooden shelf */}
      <div className="relative z-10 mx-auto mt-10 max-w-5xl px-2 pb-6">
        <div className="relative z-10 flex items-end justify-center gap-1 sm:gap-6">
          {ELF_ORDER.slice(0, 2).map((id, i) => (
            <CastMember key={id} id={id} delay={0.6 + i * 0.15} poked={poked === id} onPoke={() => poke(id)} />
          ))}
          <motion.button
            type="button"
            onClick={() => poke("santa")}
            className="relative -mx-2 rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-gold"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.9, type: "spring" }}
            aria-label="Say hello to Santa"
          >
            <Santa size="min(34vw, 230px)" mood={poked === "santa" ? "laughing" : "jolly"} />
            <AnimatePresence>
              {poked === "santa" && <Bubble text="Ho ho ho! Welcome to my workshop!" color="#fff6e8" />}
            </AnimatePresence>
          </motion.button>
          <CastMember id="chaotic" delay={1.05} poked={poked === "chaotic"} onPoke={() => poke("chaotic")} />
        </div>
        <div className="wood-plank relative -mt-4 h-8 rounded-md shadow-[0_12px_30px_rgba(0,0,0,.5)]" />
        <div className="pointer-events-none absolute -bottom-2 left-4 flex gap-1 sm:left-16">
          <Present className="w-12 sm:w-16" />
          <Present className="w-9 sm:w-12" color="#1f5134" ribbon="#f7ebd3" />
        </div>
        <div className="pointer-events-none absolute -bottom-2 right-4 flex gap-1 sm:right-16">
          <Present className="w-10 sm:w-14" color="#7b4bd1" />
          <Present className="w-12 sm:w-16" color="#d9a441" ribbon="#b3202a" />
        </div>
        <p className="mt-6 text-center text-sm text-cream/60">Psst… click the elves to say hello.</p>
      </div>
    </div>
  );
}

function CastMember({ id, delay, poked, onPoke }: { id: ElfId; delay: number; poked: boolean; onPoke: () => void }) {
  const p = ELVES[id];
  return (
    <motion.button
      type="button"
      onClick={onPoke}
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay, type: "spring" }}
      className="group relative flex flex-col items-center rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-gold"
      aria-label={`Meet ${p.name}, ${p.title}`}
    >
      <Elf elf={id} size="min(24vw, 170px)" expression={poked ? GREET[id].expr : "confident"} reaction={poked ? "jump" : "idle"} talking={poked} />
      <span className="mt-1 rounded-full bg-black/40 px-3 py-0.5 font-display text-xs font-bold text-cream sm:text-sm" style={{ boxShadow: `inset 0 -2px 0 ${p.color}` }}>
        {p.name}
      </span>
      <AnimatePresence>{poked && <Bubble text={GREET[id].line} color={p.bubble} />}</AnimatePresence>
    </motion.button>
  );
}

function Bubble({ text, color }: { text: string; color: string }) {
  return (
    <motion.span
      initial={{ opacity: 0, y: 10, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="absolute -top-4 left-1/2 z-20 w-48 -translate-x-1/2 -translate-y-full rounded-2xl px-3 py-2 text-sm font-bold text-wood-dark shadow-xl"
      style={{ background: color }}
    >
      {text}
      <span className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45" style={{ background: color }} />
    </motion.span>
  );
}
