/**
 * Lip sync: map the sound being spoken to a mouth shape ("viseme").
 * ElevenLabs gives us exact per-character timings; for browser speech and the
 * silent typewriter we estimate which character is being said.
 */

export type Viseme = "rest" | "closed" | "open" | "wide" | "round" | "fv" | "mid";

export interface MouthPose {
  viseme: Viseme;
  /** 0 (closed) … 1 (wide open) */
  open: number;
}

export const REST: MouthPose = { viseme: "rest", open: 0 };

const BASE_OPEN: Record<Viseme, number> = { rest: 0, closed: 0, open: 0.95, wide: 0.55, round: 0.7, fv: 0.2, mid: 0.45 };

/** Viseme for the sound at text[i], looking at neighbours for digraphs (th, sh, ch, oo, ee). */
export function visemeAt(text: string, i: number): Viseme {
  const c = (text[i] ?? "").toLowerCase();
  const next = (text[i + 1] ?? "").toLowerCase();
  const prev = (text[i - 1] ?? "").toLowerCase();
  if (!c || !/[\p{L}\p{N}]/u.test(c)) return "rest";
  if (/[0-9]/.test(c)) return "mid";
  if ("mbp".includes(c)) return "closed";
  if ("fv".includes(c)) return "fv";
  if (c === "h" && "tsc".includes(prev)) return prev === "t" ? "mid" : "round"; // th / sh, ch
  if ((c === "s" || c === "c") && next === "h") return "round";
  if ("ouwq".includes(c)) return "round";
  if (c === "a") return "open";
  if ("eiy".includes(c)) return "wide";
  // Accented vowels and other scripts: treat as open-ish vowels.
  if (/[àáâäãåæ]/.test(c)) return "open";
  if (/[èéêëìíîï]/.test(c)) return "wide";
  if (/[òóôöõøùúûü]/.test(c)) return "round";
  if (!/[a-z]/.test(c)) return "mid";
  return "mid";
}

export function poseFor(viseme: Viseme, loudness: number | null): MouthPose {
  const base = BASE_OPEN[viseme];
  if (viseme === "closed" || viseme === "rest") return { viseme, open: 0 };
  // Loudness (0..1) from the audio scales the jaw; without it use the viseme's natural opening.
  const open = loudness == null ? base : Math.min(1, base * (0.45 + 0.9 * loudness));
  return { viseme, open };
}

/** Index of the character being spoken at time t (seconds), using ElevenLabs alignment. */
export function charIndexAt(starts: number[], ends: number[], t: number): number {
  // Binary search for the last start <= t.
  let lo = 0;
  let hi = starts.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (ans === -1) return -1;
  // In a pause between characters → no sound.
  if (t > ends[ans] + 0.06) return -1;
  return ans;
}
