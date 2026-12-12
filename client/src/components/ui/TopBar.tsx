import { AnimatePresence, motion } from "framer-motion";
import { Gift, Home, Music, Music2, Settings2, Sparkles, Volume2, VolumeX, Mic, MicOff, Accessibility } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSettings } from "../../lib/settings";
import { speechSupported, type VoiceProvider } from "../../lib/speech";

function useCountdown() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  let target = new Date(now.getFullYear(), 11, 25);
  const endOfChristmas = new Date(now.getFullYear(), 11, 26);
  if (now >= endOfChristmas) target = new Date(now.getFullYear() + 1, 11, 25);
  const diff = Math.max(0, target.getTime() - now.getTime());
  const isChristmas = now >= new Date(now.getFullYear(), 11, 25) && now < endOfChristmas;
  return {
    isChristmas,
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff / 3_600_000) % 24),
    mins: Math.floor((diff / 60_000) % 60),
    secs: Math.floor((diff / 1000) % 60),
  };
}

function Digit({ value, label }: { value: number; label: string }) {
  const v = String(value).padStart(2, "0");
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-7 w-9 overflow-hidden rounded-md bg-black/40 text-center font-display text-lg font-bold leading-7 text-gold-light shadow-inner">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={v} initial={{ y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 18, opacity: 0 }} transition={{ duration: 0.25 }} className="absolute inset-0">
            {v}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="mt-0.5 text-[10px] uppercase tracking-widest text-cream/60">{label}</span>
    </div>
  );
}

export function Countdown() {
  const c = useCountdown();
  if (c.isChristmas)
    return <div className="font-festive text-xl text-gold-light">🎄 Merry Christmas! 🎄</div>;
  return (
    <div className="flex items-end gap-1.5" aria-label={`${c.days} days until Christmas`} role="timer">
      <Digit value={c.days} label="days" />
      <Digit value={c.hours} label="hrs" />
      <Digit value={c.mins} label="min" />
      <Digit value={c.secs} label="sec" />
    </div>
  );
}

interface Props {
  onHome: () => void;
  onNiceList: () => void;
  niceCount: number;
  demoMode: boolean | null;
  voiceProvider: VoiceProvider;
}

export function TopBar({ onHome, onNiceList, niceCount, demoMode, voiceProvider }: Props) {
  const { settings, update } = useSettings();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const Toggle = ({ on, onClick, icon, label }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string }) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold text-wood-dark hover:bg-wood/10"
    >
      <span className="flex items-center gap-2">
        {icon}
        {label}
      </span>
      <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-holly" : "bg-wood/30"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );

  return (
    <header className="no-print relative z-40 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <button type="button" onClick={onHome} className="flex items-center gap-2 rounded-full pr-3 text-left" aria-label="Back to the workshop entrance">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-cranberry shadow-lg ring-2 ring-gold/60">
          <Home className="h-5 w-5 text-cream" aria-hidden />
        </span>
        <span className="hidden font-festive text-2xl leading-none text-gold-light sm:block">Santa&apos;s Workshop</span>
      </button>

      <div className="order-3 flex w-full justify-center sm:order-none sm:w-auto">
        <Countdown />
      </div>

      <div className="flex items-center gap-2">
        {demoMode && (
          <span className="hidden items-center gap-1 rounded-full bg-gold px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-wood-dark md:inline-flex" title="No DeepSeek API key on the server — debates use built-in templates.">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Demo mode
          </span>
        )}
        <button type="button" className="btn-ghost" onClick={onNiceList}>
          <Gift className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Nice List</span>
          {niceCount > 0 && <span className="rounded-full bg-cranberry px-1.5 text-xs">{niceCount}</span>}
        </button>
        <button
          type="button"
          className="btn-ghost !px-2.5"
          onClick={() => update({ music: !settings.music })}
          aria-label={settings.music ? "Mute music" : "Play Christmas music"}
          title={settings.music ? "Mute music" : "Play music"}
        >
          {settings.music ? <Music className="h-4 w-4" /> : <Music2 className="h-4 w-4 opacity-50" />}
        </button>
        <div className="relative" ref={menuRef}>
          <button type="button" className="btn-ghost !px-2.5" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label="Sound and motion settings">
            <Settings2 className="h-4 w-4" />
          </button>
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                className="parchment parchment-edge absolute right-0 mt-2 w-64 rounded-2xl p-2"
                role="menu"
              >
                <Toggle on={settings.sound} onClick={() => update({ sound: !settings.sound })} icon={settings.sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} label="Sound effects" />
                <Toggle on={settings.music} onClick={() => update({ music: !settings.music })} icon={<Music className="h-4 w-4" />} label="Background music" />
                {(voiceProvider === "elevenlabs" || speechSupported) && (
                  <Toggle
                    on={settings.voice}
                    onClick={() => update({ voice: !settings.voice })}
                    icon={settings.voice ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    label={voiceProvider === "elevenlabs" ? "Elf voices (ElevenLabs)" : "Elf voices (browser)"}
                  />
                )}
                <Toggle on={settings.reducedMotion} onClick={() => update({ reducedMotion: !settings.reducedMotion })} icon={<Accessibility className="h-4 w-4" />} label="Reduce motion" />
                <p className="px-3 pb-1 pt-2 text-[11px] leading-snug text-wood">Tip: try the Konami code, or click the tree star 5 times…</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
