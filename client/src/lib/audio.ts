/**
 * All sound is synthesised with the Web Audio API — no audio files to load or license.
 * The background tune is "Jingle Bells" (James Lord Pierpont, 1857 — public domain), played as a music box.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function getAudioContext(): AudioContext | null {
  return audio();
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, opts: { type?: OscillatorType; vol?: number; dest?: AudioNode } = {}) {
  const ac = audio();
  if (!ac || !master) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.value = freq;
  const vol = opts.vol ?? 0.2;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(opts.dest ?? master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

/** Bell = fundamental + inharmonic partials. */
function bell(freq: number, start: number, dur = 1.2, vol = 0.12, dest?: AudioNode) {
  tone(freq, start, dur, { vol, dest });
  tone(freq * 2.76, start, dur * 0.5, { vol: vol * 0.35, dest });
  tone(freq * 5.4, start, dur * 0.25, { vol: vol * 0.15, dest });
}

export const sfx = {
  enabled: true,
  pop() {
    const ac = audio();
    if (!ac || !this.enabled) return;
    const t = ac.currentTime;
    tone(660, t, 0.08, { type: "triangle", vol: 0.12 });
    tone(990, t + 0.04, 0.08, { type: "triangle", vol: 0.08 });
  },
  blip(pitch = 1) {
    const ac = audio();
    if (!ac || !this.enabled) return;
    tone(520 * pitch + Math.random() * 60, ac.currentTime, 0.05, { type: "square", vol: 0.025 });
  },
  chime() {
    const ac = audio();
    if (!ac || !this.enabled) return;
    const t = ac.currentTime;
    [1046.5, 1318.5, 1568].forEach((f, i) => bell(f, t + i * 0.09, 1.4, 0.09));
  },
  sparkle() {
    const ac = audio();
    if (!ac || !this.enabled) return;
    const t = ac.currentTime;
    for (let i = 0; i < 10; i++) bell(1500 + Math.random() * 1800, t + i * 0.05, 0.6, 0.05);
  },
  fanfare() {
    const ac = audio();
    if (!ac || !this.enabled) return;
    const t = ac.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.12, 0.24, 0.36, 0.6, 0.72];
    notes.forEach((f, i) => {
      tone(f, t + times[i], 0.35, { type: "triangle", vol: 0.14 });
      tone(f / 2, t + times[i], 0.35, { type: "sine", vol: 0.08 });
    });
  },
  drum() {
    const ac = audio();
    if (!ac || !this.enabled || !master) return;
    const t = ac.currentTime;
    for (let i = 0; i < 14; i++) {
      const s = t + i * 0.07;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(140, s);
      osc.frequency.exponentialRampToValueAtTime(60, s + 0.08);
      g.gain.setValueAtTime(0.18 * (0.4 + i / 20), s);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.1);
      osc.connect(g).connect(master);
      osc.start(s);
      osc.stop(s + 0.12);
    }
  },
  /** A deep "ho-ho-ho" synthesised from formant-ish voiced bursts. */
  hohoho() {
    const ac = audio();
    if (!ac || !this.enabled || !master) return;
    const t = ac.currentTime;
    [0, 0.32, 0.64].forEach((off, i) => {
      const s = t + off;
      const osc = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const g = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150 - i * 8, s);
      osc.frequency.exponentialRampToValueAtTime(95 - i * 6, s + 0.26);
      filter.type = "bandpass";
      filter.frequency.value = 520;
      filter.Q.value = 3;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.45, s + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.28);
      osc.connect(filter).connect(g).connect(master!);
      osc.start(s);
      osc.stop(s + 0.3);
    });
  },
};

/* ---------------- Background music box ---------------- */

const N: Record<string, number> = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
};
// [note, beats]
const JINGLE: [string, number][] = [
  ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2],
  ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4],
];
const BASS = ["C4", "C4", "F4", "C4", "C4", "G4", "C4", "G4", "C4", "C4", "F4", "C4", "C4", "G4", "G4", "C4"];

let musicTimer: number | null = null;
let musicGain: GainNode | null = null;

export const music = {
  get playing() {
    return musicTimer !== null;
  },
  start() {
    const ac = audio();
    if (!ac || !master || musicTimer !== null) return;
    musicGain = ac.createGain();
    musicGain.gain.value = 0.35;
    musicGain.connect(master);
    const beat = 0.34;
    const loopBeats = JINGLE.reduce((s, [, b]) => s + b, 0);
    const scheduleLoop = (startAt: number) => {
      let t = startAt;
      for (const [n, b] of JINGLE) {
        bell(N[n], t, Math.max(0.5, b * beat * 1.6), 0.07, musicGain!);
        t += b * beat;
      }
      BASS.forEach((n, i) => tone(N[n] / 2, startAt + i * 4 * beat, 4 * beat, { vol: 0.05, dest: musicGain! }));
    };
    let next = ac.currentTime + 0.1;
    scheduleLoop(next);
    next += loopBeats * beat + beat * 4;
    musicTimer = window.setInterval(() => {
      if (!ctx) return;
      if (next - ctx.currentTime < 2) {
        scheduleLoop(next);
        next += loopBeats * beat + beat * 4;
      }
    }, 500);
  },
  stop() {
    if (musicTimer !== null) window.clearInterval(musicTimer);
    musicTimer = null;
    if (musicGain && ctx) {
      musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      const g = musicGain;
      setTimeout(() => g.disconnect(), 600);
    }
    musicGain = null;
  },
};
