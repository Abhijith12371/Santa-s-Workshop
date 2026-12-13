import { motion } from "framer-motion";
import { AlertTriangle, PenLine, RotateCcw, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Elf } from "./art/Elf";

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
  return (
    <div className="mx-auto flex min-h-[calc(100vh-120px)] max-w-2xl flex-col items-center justify-between px-4 py-8 text-center" role="status" aria-live="polite">
      <div className="rounded-3xl border border-gold/30 bg-black/45 px-6 py-4 backdrop-blur-md">
        <p className="font-festive text-2xl text-gold-light">{regenerating ? "Round two, elves!" : "The workshop is buzzing…"}</p>
        <h2 className="title-glow font-display text-3xl font-black text-cream sm:text-5xl">
          The elves are debating{name ? ` for ${name}` : ""}
        </h2>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-3xl border border-white/15 bg-black/55 px-6 py-5 shadow-2xl backdrop-blur-md">
        <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="min-h-[1.75rem] text-lg font-semibold text-cream">
          {MESSAGES[i % MESSAGES.length]}
        </motion.p>
        <p className="text-sm text-cream/65">{secs}s · good debates take a moment</p>
        <button type="button" onClick={onCancel} className="btn-ghost mt-1">
          <X className="h-4 w-4" /> Cancel
        </button>
      </div>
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
