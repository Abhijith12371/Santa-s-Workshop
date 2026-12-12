import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { Settings } from "../types";
import { music, sfx } from "./audio";
import { stopSpeaking } from "./speech";
import { useLocalStorage } from "./storage";

const prefersReduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const DEFAULTS: Settings = { sound: true, music: false, voice: false, reducedMotion: !!prefersReduced, debateSpeed: 1 };

const Ctx = createContext<{ settings: Settings; update: (p: Partial<Settings>) => void } | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useLocalStorage<Settings>("settings", DEFAULTS);
  // Music never autoplays on load (browsers block it) — it starts on the first user gesture if enabled.
  useEffect(() => {
    sfx.enabled = settings.sound;
  }, [settings.sound]);

  useEffect(() => {
    if (!settings.music) {
      music.stop();
      return;
    }
    const start = () => music.start();
    window.addEventListener("pointerdown", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
  }, [settings.music]);

  useEffect(() => {
    if (!settings.voice) stopSpeaking();
  }, [settings.voice]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", settings.reducedMotion);
  }, [settings.reducedMotion]);

  const update = (p: Partial<Settings>) => {
    setSettings((s) => ({ ...DEFAULTS, ...s, ...p }));
    if (p.music === true) music.start();
  };
  return <Ctx.Provider value={{ settings: { ...DEFAULTS, ...settings }, update }}>{children}</Ctx.Provider>;
}

export function useSettings() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSettings outside provider");
  return c;
}
