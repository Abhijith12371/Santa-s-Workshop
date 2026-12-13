import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Compass, DoorOpen, Eye, ScrollText, Volume2 } from "lucide-react";
import { useEffect } from "react";
import { sfx } from "../lib/audio";
import { ELVES } from "../lib/elves";
import { useSettings } from "../lib/settings";
import { speak, stopSpeaking } from "../lib/speech";
import type { ElfId } from "../types";

const GREETING: Record<ElfId, string> = {
  practical: "Professor Pip, at your service! I check that every gift is useful, durable, and inside your budget.",
  sentimental: "Holly Heart here! I look for the gift with a story — the one that hugs the heart.",
  chaotic: "JINGLE ZAP! I find the wild, surprising, fun gift that nobody else would ever think of!",
};

interface LandingProps {
  activeElf: ElfId | null;
  exploreMode: boolean;
  onSelectElf: (id: ElfId | null) => void;
  onExploreMode: (explore: boolean) => void;
  onEnter: () => void;
  onNiceList: () => void;
}

export function Landing({
  activeElf,
  exploreMode,
  onSelectElf,
  onExploreMode,
  onEnter,
  onNiceList,
}: LandingProps) {
  const { settings } = useSettings();

  useEffect(() => {
    if (!activeElf) {
      stopSpeaking();
      return;
    }
    sfx.blip(activeElf === "chaotic" ? 1.5 : activeElf === "sentimental" ? 1.2 : 1);
    if (settings.voice) void speak(GREETING[activeElf], activeElf);
  }, [activeElf, settings.voice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeElf) onSelectElf(null);
        else if (exploreMode) onExploreMode(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeElf, exploreMode, onSelectElf, onExploreMode]);

  const elf = activeElf ? ELVES[activeElf] : null;

  return (
    <div className="pointer-events-none relative flex min-h-[calc(100vh-80px)] flex-col justify-between px-4 pb-6 pt-4 sm:px-6">
      {/* Top / Hero section (hidden when exploring freely or focused on an elf) */}
      <AnimatePresence mode="wait">
        {!exploreMode && !activeElf ? (
          <motion.div
            key="hero"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="mx-auto flex max-w-3xl flex-col items-center pt-2 text-center sm:pt-4"
          >
            <p className="mb-2 font-festive text-2xl text-gold-light drop-shadow-md sm:text-3xl">
              The Great Elf Debate
            </p>
            <h1 className="title-glow font-display text-4xl font-black leading-[1.03] text-cream drop-shadow-xl sm:text-6xl">
              Three Elves. <span className="text-gold-light">One Perfect Gift.</span>
            </h1>
            <p className="mt-3 max-w-xl rounded-2xl bg-black/35 px-4 py-2 text-sm text-cream/90 backdrop-blur-sm sm:text-base">
              You&apos;re inside Santa&apos;s workshop. Tell us about someone special, and watch our elves debate their best gift right at this table.
            </p>

            <div className="pointer-events-auto mt-5 flex flex-wrap items-center justify-center gap-3">
              <motion.button
                type="button"
                className="btn-festive px-7 py-3.5 text-lg"
                onClick={() => {
                  sfx.chime();
                  onEnter();
                }}
                animate={
                  settings.reducedMotion
                    ? undefined
                    : {
                        boxShadow: [
                          "0 6px 0 #5e0f14, 0 0 0px rgba(242,201,107,0)",
                          "0 6px 0 #5e0f14, 0 0 28px rgba(242,201,107,.75)",
                          "0 6px 0 #5e0f14, 0 0 0px rgba(242,201,107,0)",
                        ],
                      }
                }
                transition={{ duration: 2.2, repeat: Infinity }}
              >
                <DoorOpen className="h-5 w-5" aria-hidden /> Start a Gift Debate
              </motion.button>
              <button
                type="button"
                className="btn-ghost bg-black/45 px-4 py-3 text-sm backdrop-blur-md"
                onClick={() => onExploreMode(true)}
              >
                <Compass className="h-4 w-4 text-gold-light" aria-hidden /> Explore 3D Room
              </button>
              <button
                type="button"
                className="btn-ghost bg-black/45 px-4 py-3 text-sm backdrop-blur-md"
                onClick={onNiceList}
              >
                <ScrollText className="h-4 w-4 text-gold-light" aria-hidden /> Santa&apos;s Nice List
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="controls"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-between gap-3"
          >
            <button
              type="button"
              className="btn-ghost pointer-events-auto bg-black/55 backdrop-blur-md"
              onClick={() => {
                if (activeElf) onSelectElf(null);
                else onExploreMode(false);
              }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {activeElf ? "Back to the table" : "Show Menu"}
            </button>

            {exploreMode && !activeElf && (
              <button
                type="button"
                className="btn-festive pointer-events-auto !px-5 !py-2.5 text-sm"
                onClick={() => {
                  onExploreMode(false);
                  onEnter();
                }}
              >
                <DoorOpen className="h-4 w-4" aria-hidden /> Start a Gift Debate
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom: either Elf bio card or interactive room hint */}
      <div className="flex flex-col items-center gap-3">
        <AnimatePresence mode="wait">
          {elf && activeElf ? (
            <motion.div
              key={activeElf}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="pointer-events-auto max-w-md rounded-2xl border border-gold/40 bg-cream/95 p-4 text-wood-dark shadow-2xl backdrop-blur-md"
              role="status"
            >
              <p className="font-display text-xl font-black" style={{ color: elf.color }}>
                {elf.name}
              </p>
              <p className="text-xs font-bold uppercase tracking-wider text-wood">{elf.title}</p>
              <p className="mt-2 text-sm leading-relaxed">{GREETING[activeElf]}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-ink !px-3 !py-1.5 text-sm"
                  onClick={() => void speak(GREETING[activeElf], activeElf)}
                >
                  <Volume2 className="h-4 w-4" aria-hidden /> Hear again
                </button>
                <button
                  type="button"
                  className="btn-festive !px-4 !py-1.5 text-sm"
                  onClick={() => {
                    stopSpeaking();
                    onEnter();
                  }}
                >
                  <DoorOpen className="h-4 w-4" aria-hidden /> Ask the elves for a gift
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/15 bg-black/50 px-4 py-1.5 text-xs font-semibold text-cream/90 backdrop-blur-md sm:text-sm"
            >
              <Eye className="h-3.5 w-3.5 text-gold-light" aria-hidden />
              <span>
                Drag to look around · Scroll to zoom · Click an elf, the fireplace, the tree, or the Nice List scroll
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
