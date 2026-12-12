import { motion } from "framer-motion";
import { AlertTriangle, PenLine, RotateCcw, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Elf } from "./art/Elf";
import { ELF_ORDER } from "../lib/elves";
import type { Expression } from "../types";

const MESSAGES = [
  "Professor Pip is sharpening pencils…",
  "Holly Heart is already teary-eyed…",
  "Jingle Zap set something on fire (it's fine)…",
  "Checking the budget twice…",
  "Arguing about wrapping paper colours…",
  "Consulting the Big Book of Gifts…",
  "Pip has drafted a 14-point rebuttal…",
  "Santa is warming up by the fire…",
  "Measuring the sleigh's cargo space…",
  "Holly wrote a poem. Nobody asked.",
];

const EXPR: Expression[][] = [
  ["thinking", "love", "mischievous"],
  ["smug", "sad", "laughing"],
  ["angry", "excited", "excited"],
  ["confident", "happy", "shocked"],
];

export function LoadingWorkshop({ name, onCancel, regenerating }: { name?: string; onCancel: () => void; regenerating?: boolean }) {
  const [i, setI] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), 2400);
    const s = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => {
      clearInterval(t);
      clearInterval(s);
    };
  }, []);
  const exprs = EXPR[i % EXPR.length];
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-10 text-center" role="status" aria-live="polite">
      <p className="font-festive text-2xl text-gold-light">{regenerating ? "Round two, elves!" : "The doors are closed…"}</p>
      <h2 className="title-glow font-display text-3xl font-black text-cream sm:text-5xl">
        The elves are debating{name ? ` for ${name}` : ""}
      </h2>
      <div className="wood-wall relative mt-8 w-full overflow-hidden rounded-[28px] border-4 border-wood-dark px-4 pb-0 pt-10">
        <div className="flex items-end justify-center gap-2 sm:gap-8">
          {ELF_ORDER.map((id, k) => (
            <motion.div key={id} animate={{ y: [0, -18, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: k * 0.25 }}>
              <Elf elf={id} size="min(24vw, 150px)" expression={exprs[k]} talking={(i + k) % 3 === 0} />
            </motion.div>
          ))}
        </div>
        <div className="wood-plank -mx-4 h-10" />
        {/* flying papers */}
        {Array.from({ length: 6 }).map((_, k) => (
          <motion.span
            key={k}
            className="absolute text-xl"
            style={{ left: `${15 + k * 14}%`, top: "40%" }}
            animate={{ y: [-10, -90, -10], rotate: [0, 180, 360], opacity: [0, 1, 0] }}
            transition={{ duration: 2 + k * 0.3, repeat: Infinity, delay: k * 0.4 }}
            aria-hidden
          >
            {["📜", "💬", "🎁", "❗", "💢", "✨"][k]}
          </motion.span>
        ))}
      </div>
      <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6 min-h-[1.75rem] text-lg font-semibold text-cream/85">
        {MESSAGES[i % MESSAGES.length]}
      </motion.p>
      <p className="mt-1 text-sm text-cream/50">{secs}s · good debates take a moment</p>
      <button type="button" onClick={onCancel} className="btn-ghost mt-6">
        <X className="h-4 w-4" /> Cancel
      </button>
    </div>
  );
}

export function ErrorScreen({
  message,
  code,
  onRetry,
  onEdit,
  onDemo,
}: {
  message: string;
  code?: string;
  onRetry: () => void;
  onEdit: () => void;
  onDemo?: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-10" role="alert">
      <div className="parchment parchment-edge flex w-full flex-col items-center rounded-[28px] px-6 py-8 text-center">
        <Elf elf="practical" size={150} expression="shocked" reaction="shake" />
        <h2 className="mt-2 flex items-center gap-2 font-display text-2xl font-black text-cranberry">
          <AlertTriangle className="h-6 w-6" aria-hidden /> The workshop hit a snag
        </h2>
        <p className="mt-2 text-wood-dark">{message}</p>
        {code && <p className="mt-1 font-mono text-xs text-wood">code: {code}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn-festive btn-green text-base" onClick={onRetry} autoFocus>
            <RotateCcw className="h-5 w-5" /> Try again
          </button>
          <button type="button" className="btn-ink" onClick={onEdit}>
            <PenLine className="h-4 w-4" /> Edit request
          </button>
          {onDemo && (
            <button type="button" className="btn-ink" onClick={onDemo}>
              <Sparkles className="h-4 w-4" /> Use demo mode instead
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
