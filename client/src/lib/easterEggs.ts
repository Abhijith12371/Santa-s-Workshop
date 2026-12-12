import { useEffect, useRef } from "react";

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

/** Konami code → onKonami; typing "hohoho" anywhere (outside inputs) → onHoHo. */
export function useEasterEggs(onKonami: () => void, onHoHo: () => void) {
  const seq = useRef<string[]>([]);
  const typed = useRef("");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      seq.current = [...seq.current, key].slice(-KONAMI.length);
      if (KONAMI.every((k, i) => seq.current[i] === k)) {
        seq.current = [];
        onKonami();
      }
      if (e.key.length === 1) {
        typed.current = (typed.current + e.key.toLowerCase()).slice(-6);
        if (typed.current === "hohoho") {
          typed.current = "";
          onHoHo();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKonami, onHoHo]);
}
