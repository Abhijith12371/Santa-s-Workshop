import { motion, type TargetAndTransition } from "framer-motion";
import { useId } from "react";
import type { ElfId, Expression } from "../../types";
import type { MouthPose } from "../../lib/lipsync";
import { VisemeMouth } from "./VisemeMouth";

export type Reaction = "idle" | "talk" | "jump" | "shake" | "droop" | "celebrate";

interface Props {
  elf: ElfId;
  expression?: Expression;
  talking?: boolean;
  /** Lip-sync pose while speaking (overrides the generic talking flap). */
  mouth?: MouthPose | null;
  reaction?: Reaction;
  size?: number | string;
  className?: string;
  title?: string;
}

const LOOK: Record<
  ElfId,
  { skin: string; skinShade: string; hat: string; hatShade: string; tunic: string; tunicShade: string; hair: string; cheek: string }
> = {
  practical: { skin: "#f1c9a3", skinShade: "#d9a77f", hat: "#2f7a4e", hatShade: "#1f5134", tunic: "#1f5134", tunicShade: "#143a25", hair: "#6b4226", cheek: "#f0a08a" },
  sentimental: { skin: "#b07a55", skinShade: "#8f5f40", hat: "#d23a5a", hatShade: "#a31f3d", tunic: "#b3202a", tunicShade: "#83141d", hair: "#2b1810", cheek: "#ef7a8c" },
  chaotic: { skin: "#f6d3b3", skinShade: "#e0b08a", hat: "#7b4bd1", hatShade: "#5a2fa8", tunic: "#5f35b0", tunicShade: "#43237f", hair: "#e8702a", cheek: "#f59a7a" },
};

const reactionAnim: Record<Reaction, TargetAndTransition> = {
  idle: { y: [0, -3, 0], rotate: 0, transition: { duration: 3, repeat: Infinity, ease: "easeInOut" } },
  talk: { y: [0, -6, 0, -4, 0], rotate: [0, -2, 1, 0], transition: { duration: 1.1, repeat: Infinity, ease: "easeInOut" } },
  jump: { y: [0, -26, 0, -12, 0], transition: { duration: 0.8, repeat: 1 } },
  shake: { x: [0, -6, 6, -5, 5, 0], transition: { duration: 0.5 } },
  droop: { y: 6, rotate: -4, transition: { duration: 0.6 } },
  celebrate: { y: [0, -34, 0], rotate: [0, -8, 8, 0], transition: { duration: 0.7, repeat: Infinity, repeatDelay: 0.2 } },
};

function Eyes({ expression, elf }: { expression: Expression; elf: ElfId }) {
  const L = 82,
    R = 118,
    Y = 108;
  const dark = "#2a1a12";
  const pupil = (x: number, dx = 0, dy = 0, r = 5.2) => (
    <g key={x}>
      <ellipse cx={x + dx} cy={Y + dy} rx={r * 0.85} ry={r} fill={dark} />
      <circle cx={x + dx + 1.6} cy={Y + dy - 2} r={1.6} fill="#fff" />
    </g>
  );
  switch (expression) {
    case "happy":
    case "laughing":
      return (
        <g stroke={dark} strokeWidth={3.4} fill="none" strokeLinecap="round">
          <path d={`M${L - 7} ${Y + 2} Q${L} ${Y - 7} ${L + 7} ${Y + 2}`} />
          <path d={`M${R - 7} ${Y + 2} Q${R} ${Y - 7} ${R + 7} ${Y + 2}`} />
        </g>
      );
    case "shocked":
      return (
        <g>
          {[L, R].map((x) => (
            <g key={x}>
              <circle cx={x} cy={Y} r={8} fill="#fff" stroke={dark} strokeWidth={1.5} />
              <circle cx={x} cy={Y} r={3} fill={dark} />
            </g>
          ))}
        </g>
      );
    case "love":
      return (
        <g fill="#e0245e">
          {[L, R].map((x) => (
            <path key={x} d={`M${x} ${Y + 6} l-7 -7 a4 4 0 0 1 7 -5 a4 4 0 0 1 7 5 z`} />
          ))}
        </g>
      );
    case "smug":
      return (
        <g>
          {pupil(L, 1, 1)}
          {pupil(R, 1, 1)}
          <path d={`M${L - 7} ${Y - 1} H${L + 7} M${R - 7} ${Y - 1} H${R + 7}`} stroke={LOOK[elf].skinShade} strokeWidth={6} />
          <path d={`M${L - 7} ${Y + 1} H${L + 7} M${R - 7} ${Y + 1} H${R + 7}`} stroke={dark} strokeWidth={2} strokeLinecap="round" />
        </g>
      );
    case "thinking":
      return <g>{[pupil(L, 2, -3), pupil(R, 2, -3)]}</g>;
    case "mischievous":
      return (
        <g>
          {pupil(L, -1, 0)}
          <path d={`M${R - 7} ${Y + 1} Q${R} ${Y - 4} ${R + 7} ${Y + 1}`} stroke={dark} strokeWidth={3.2} fill="none" strokeLinecap="round" />
        </g>
      );
    case "excited":
      return (
        <g>
          {[L, R].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy={Y} rx={5.5} ry={6.5} fill={dark} />
              <path d={`M${x + 1.5} ${Y - 5} l1.2 2.6 2.6 1.2 -2.6 1.2 -1.2 2.6 -1.2 -2.6 -2.6 -1.2 2.6 -1.2z`} fill="#fff" />
            </g>
          ))}
        </g>
      );
    case "sad":
      return (
        <g>
          {pupil(L, 0, 2, 4.6)}
          {pupil(R, 0, 2, 4.6)}
          <path d={`M${R + 6} ${Y + 6} q2 6 0 9 q-3 -2 0 -9`} fill="#7cc4f2" />
        </g>
      );
    default:
      return <g>{[pupil(L), pupil(R)]}</g>;
  }
}

function Brows({ expression, color }: { expression: Expression; color: string }) {
  const map: Partial<Record<Expression, [string, string]>> = {
    angry: ["M72 92 L90 99", "M128 92 L110 99"],
    sad: ["M72 98 L90 92", "M128 98 L110 92"],
    thinking: ["M72 94 Q81 88 90 94", "M110 90 Q119 86 128 92"],
    shocked: ["M72 88 Q81 82 90 88", "M110 88 Q119 82 128 88"],
    smug: ["M72 96 Q81 92 90 96", "M110 93 Q119 89 128 95"],
    mischievous: ["M72 92 L90 96", "M110 96 L128 90"],
  };
  const [l, r] = map[expression] ?? ["M73 95 Q81 90 89 95", "M111 95 Q119 90 127 95"];
  return (
    <g stroke={color} strokeWidth={3.6} strokeLinecap="round" fill="none">
      <path d={l} />
      <path d={r} />
    </g>
  );
}

function Mouth({ expression, talking, pose }: { expression: Expression; talking: boolean; pose?: MouthPose | null }) {
  const dark = "#5a1f1a";
  if (pose) return <VisemeMouth pose={pose} cx={100} cy={134} dark={dark} />;
  if (talking) {
    return (
      <motion.g
        style={{ originX: 0.5, originY: 0.5 }}
        animate={{ scaleY: [0.35, 1, 0.5, 0.9, 0.3] }}
        transition={{ duration: 0.45, repeat: Infinity }}
      >
        <ellipse cx={100} cy={134} rx={9} ry={7} fill={dark} />
        <ellipse cx={100} cy={138} rx={5} ry={2.6} fill="#e0656b" />
      </motion.g>
    );
  }
  switch (expression) {
    case "laughing":
    case "excited":
      return (
        <g>
          <path d="M86 128 Q100 150 114 128 Z" fill={dark} />
          <path d="M92 140 Q100 146 108 140 Q100 136 92 140" fill="#e0656b" />
          <path d="M87 128 H113" stroke="#fff" strokeWidth={3} />
        </g>
      );
    case "shocked":
      return <ellipse cx={100} cy={136} rx={6} ry={8} fill={dark} />;
    case "sad":
      return <path d="M89 139 Q100 129 111 139" stroke={dark} strokeWidth={3.4} fill="none" strokeLinecap="round" />;
    case "angry":
      return <path d="M89 137 Q100 131 111 137" stroke={dark} strokeWidth={3.4} fill="none" strokeLinecap="round" />;
    case "smug":
    case "mischievous":
      return <path d="M90 134 Q104 140 113 128" stroke={dark} strokeWidth={3.4} fill="none" strokeLinecap="round" />;
    case "thinking":
      return <path d="M93 136 Q100 134 108 137" stroke={dark} strokeWidth={3.2} fill="none" strokeLinecap="round" />;
    case "love":
    case "happy":
    case "confident":
    default:
      return <path d="M88 130 Q100 144 112 130" stroke={dark} strokeWidth={3.6} fill="none" strokeLinecap="round" />;
  }
}

/** Hand-drawn SVG elves. Each has a distinct silhouette, palette, prop and personality. */
export function Elf({ elf, expression = "confident", talking = false, mouth, reaction = "idle", size = 180, className, title }: Props) {
  const uid = useId().replace(/:/g, "");
  const c = LOOK[elf];
  const g = (n: string) => `${n}-${uid}`;

  return (
    <motion.svg
      viewBox="0 0 200 260"
      className={className}
      role="img"
      aria-label={title ?? elf}
      animate={reactionAnim[talking ? "talk" : reaction]}
      style={{ overflow: "visible", width: size, height: "auto" }}
    >
      <defs>
        <radialGradient id={g("face")} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor={c.skin} />
          <stop offset="100%" stopColor={c.skinShade} />
        </radialGradient>
        <linearGradient id={g("tunic")} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={c.tunic} />
          <stop offset="100%" stopColor={c.tunicShade} />
        </linearGradient>
        <linearGradient id={g("hat")} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor={c.hat} />
          <stop offset="100%" stopColor={c.hatShade} />
        </linearGradient>
        {elf === "chaotic" && (
          <pattern id={g("stripes")} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="16" height="16" fill={c.hat} />
            <rect width="7" height="16" fill="#2bb3a3" />
          </pattern>
        )}
      </defs>

      {/* shadow */}
      <ellipse cx="100" cy="252" rx="46" ry="7" fill="rgba(0,0,0,.25)" />

      {/* legs + curly shoes */}
      <g>
        <rect x="80" y="212" width="14" height="30" rx="5" fill={elf === "chaotic" ? "#2bb3a3" : "#c9312f"} />
        <rect x="106" y="212" width="14" height="30" rx="5" fill={elf === "practical" ? "#e9d9b5" : "#f4f0e6"} />
        <path d="M76 242 q-16 2 -16 -10 q6 6 20 2 z" fill="#3f2212" />
        <path d="M124 242 q16 2 16 -10 q-6 6 -20 2 z" fill="#3f2212" />
        <rect x="74" y="236" width="22" height="10" rx="5" fill="#4a2a16" />
        <rect x="104" y="236" width="22" height="10" rx="5" fill="#4a2a16" />
      </g>

      {/* body / tunic */}
      <path d="M62 222 Q60 170 100 158 Q140 170 138 222 Q120 230 100 228 Q80 230 62 222 Z" fill={`url(#${g("tunic")})`} />
      {/* tunic zig-zag hem */}
      <path d="M62 218 l8 10 8 -10 8 10 7 -10 7 10 8 -10 8 10 8 -10 8 10 6 -10" fill="none" stroke="#d9a441" strokeWidth="3" strokeLinejoin="round" />
      {/* belt */}
      <rect x="64" y="196" width="72" height="9" rx="3" fill="#2a1a12" />
      <rect x="93" y="194" width="14" height="13" rx="2" fill="none" stroke="#f2c96b" strokeWidth="3" />

      {/* character-specific torso details */}
      {elf === "practical" && (
        <g>
          <path d="M84 160 L100 176 L116 160" fill="#f7ebd3" />
          <path d="M92 168 l8 4 8 -4 -8 -4 z M100 172 v0" fill="#b3202a" />
          {[180, 188].map((y) => (
            <circle key={y} cx="100" cy={y} r="2.6" fill="#f2c96b" />
          ))}
          {/* pocket with pencil */}
          <rect x="112" y="175" width="14" height="12" rx="2" fill={c.tunicShade} />
          <rect x="118" y="166" width="3" height="14" fill="#f2c14e" />
          <path d="M118 166 l1.5 -4 1.5 4z" fill="#3a2a1a" />
        </g>
      )}
      {elf === "sentimental" && (
        <g>
          {/* scarf */}
          <path d="M70 162 Q100 178 130 162 Q132 172 128 176 Q100 188 72 176 Q68 170 70 162Z" fill="#f48fb1" />
          <path d="M112 174 q6 18 -2 30 l10 -2 q6 -14 2 -28z" fill="#ec6f9a" />
          {[78, 92, 106, 120].map((x) => (
            <circle key={x} cx={x} cy={171} r="2" fill="#fff" opacity=".8" />
          ))}
          {/* heart brooch */}
          <path d="M100 189 l-6 -6 a3.5 3.5 0 0 1 6 -4 a3.5 3.5 0 0 1 6 4z" fill="#ffd1dc" />
        </g>
      )}
      {elf === "chaotic" && (
        <g>
          <path d="M96 166 l-8 18 h10 l-6 16 16 -22 h-10 l6 -12z" fill="#ffd23f" stroke="#c48a00" strokeWidth="1" />
          {/* mismatched patches */}
          <rect x="70" y="178" width="11" height="10" rx="2" fill="#2bb3a3" transform="rotate(-12 75 183)" />
          <path d="M72 181 h7 M72 185 h7" stroke="#fff" strokeWidth="1" strokeDasharray="2 1.5" transform="rotate(-12 75 183)" />
        </g>
      )}

      {/* arms */}
      <path d="M66 176 Q46 190 52 210" stroke={`url(#${g("tunic")})`} strokeWidth="15" strokeLinecap="round" fill="none" />
      <circle cx="52" cy="212" r="8" fill={c.skin} />
      <path d="M134 176 Q154 186 150 204" stroke={`url(#${g("tunic")})`} strokeWidth="15" strokeLinecap="round" fill="none" />
      <circle cx="150" cy="206" r="8" fill={c.skin} />

      {/* props */}
      {elf === "practical" && (
        <g transform="rotate(10 156 196)">
          <rect x="140" y="170" width="34" height="44" rx="3" fill="#8f5a33" />
          <rect x="144" y="176" width="26" height="34" rx="1.5" fill="#fbf4e2" />
          <rect x="151" y="167" width="12" height="7" rx="2" fill="#c0c0c0" />
          {[183, 191, 199, 207].map((y, i) => (
            <g key={y}>
              <path d={`M147 ${y - 2} l2 2 4 -4`} stroke={i < 3 ? "#2f7a4e" : "#ccc"} strokeWidth="1.6" fill="none" />
              <rect x="155" y={y - 3} width={12 - (i % 2) * 4} height="2" fill="#9a8a70" />
            </g>
          ))}
          <circle cx="150" cy="208" r="8" fill={c.skin} />
        </g>
      )}
      {elf === "sentimental" && (
        <g>
          <line x1="150" y1="200" x2="150" y2="186" stroke="#d9a441" strokeWidth="1.5" />
          <motion.path
            d="M150 196 l-14 -14 a8 8 0 0 1 14 -10 a8 8 0 0 1 14 10z"
            fill="#e0245e"
            stroke="#fff"
            strokeWidth="1.5"
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            style={{ originX: 0.5, originY: 0.5 }}
          />
          <circle cx="150" cy="206" r="8" fill={c.skin} />
        </g>
      )}
      {elf === "chaotic" && (
        <g>
          <line x1="150" y1="206" x2="166" y2="168" stroke="#7a7a7a" strokeWidth="2.4" />
          <motion.g
            animate={{ rotate: [0, 30, -20, 0], scale: [1, 1.25, 0.9, 1] }}
            transition={{ duration: 0.6, repeat: Infinity }}
            style={{ originX: 0.5, originY: 0.5 }}
          >
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i / 8) * Math.PI * 2;
              return (
                <line
                  key={i}
                  x1={166}
                  y1={166}
                  x2={166 + Math.cos(a) * 12}
                  y2={166 + Math.sin(a) * 12}
                  stroke={i % 2 ? "#ffd23f" : "#ff8a3d"}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              );
            })}
            <circle cx="166" cy="166" r="3" fill="#fff6b0" />
          </motion.g>
          <circle cx="150" cy="206" r="8" fill={c.skin} />
        </g>
      )}

      {/* neck */}
      <rect x="92" y="146" width="16" height="16" rx="6" fill={c.skinShade} />

      {/* ears */}
      <path d="M58 104 Q30 84 26 70 Q46 80 62 96 Z" fill={c.skin} stroke={c.skinShade} strokeWidth="2" />
      <path d="M142 104 Q170 84 174 70 Q154 80 138 96 Z" fill={c.skin} stroke={c.skinShade} strokeWidth="2" />
      <path d="M54 98 Q40 86 36 80" stroke={c.cheek} strokeWidth="2.5" fill="none" opacity=".7" />
      <path d="M146 98 Q160 86 164 80" stroke={c.cheek} strokeWidth="2.5" fill="none" opacity=".7" />

      {/* hair behind face */}
      {elf === "sentimental" && (
        <g fill={c.hair}>
          <path d="M56 100 Q52 140 62 150 Q70 128 66 100Z" />
          <path d="M144 100 Q148 140 138 150 Q130 128 134 100Z" />
          <circle cx="60" cy="152" r="7" />
          <circle cx="140" cy="152" r="7" />
          <rect x="54" y="140" width="12" height="5" rx="2" fill="#f48fb1" />
          <rect x="134" y="140" width="12" height="5" rx="2" fill="#f48fb1" />
        </g>
      )}

      {/* head */}
      <ellipse cx="100" cy="112" rx="44" ry="42" fill={`url(#${g("face")})`} />
      {/* cheeks */}
      <ellipse cx="74" cy="126" rx="8" ry="5" fill={c.cheek} opacity=".55" />
      <ellipse cx="126" cy="126" rx="8" ry="5" fill={c.cheek} opacity=".55" />
      {elf === "chaotic" &&
        [
          [70, 120],
          [75, 124],
          [66, 125],
          [128, 120],
          [133, 124],
          [124, 125],
        ].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.3" fill="#c7724a" />)}
      {/* nose */}
      <ellipse cx="100" cy="121" rx="6" ry="5" fill={c.skinShade} />
      <ellipse cx="98" cy="119" rx="2" ry="1.4" fill="#fff" opacity=".5" />

      <Brows expression={expression} color={c.hair} />
      <Eyes expression={expression} elf={elf} />
      <Mouth expression={expression} talking={talking} pose={mouth} />

      {/* glasses */}
      {elf === "practical" && (
        <g fill="rgba(200,230,255,.18)" stroke="#3a2a1a" strokeWidth="2.6">
          <circle cx="82" cy="108" r="12" />
          <circle cx="118" cy="108" r="12" />
          <path d="M94 107 Q100 103 106 107" fill="none" />
          <path d="M70 105 L58 100 M130 105 L142 100" fill="none" />
        </g>
      )}

      {/* hair fringe + hats */}
      {elf === "practical" && (
        <g>
          <path d="M58 96 Q70 70 104 72 Q136 74 142 96 Q120 84 96 90 Q76 92 58 96Z" fill={c.hair} />
          <path d="M60 84 Q100 50 140 84 Q120 74 100 74 Q78 74 60 84Z" fill="#d9a441" />
          <path d="M62 80 Q82 20 136 18 Q118 40 138 80 Q100 66 62 80Z" fill={`url(#${g("hat")})`} />
          <path d="M136 18 Q152 24 158 40" stroke={c.hatShade} strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="160" cy="44" r="9" fill="#f7ebd3" />
        </g>
      )}
      {elf === "sentimental" && (
        <g>
          <path d="M58 98 Q62 72 100 70 Q138 72 142 98 Q130 86 112 86 Q100 96 88 86 Q70 86 58 98Z" fill={c.hair} />
          <path d="M56 86 Q100 58 144 86 Q144 96 140 96 Q100 76 60 96 Q56 96 56 86Z" fill="#fff6f0" />
          <path d="M62 82 Q70 24 110 14 Q100 40 136 80 Q100 66 62 82Z" fill={`url(#${g("hat")})`} />
          <path d="M110 14 Q90 6 72 16" stroke={c.hatShade} strokeWidth="9" strokeLinecap="round" fill="none" />
          <path d="M70 30 l-9 -9 a5.5 5.5 0 0 1 9 -6.5 a5.5 5.5 0 0 1 9 6.5z" fill="#f48fb1" stroke="#fff" strokeWidth="1.5" />
          {/* holly sprig */}
          <ellipse cx="124" cy="76" rx="8" ry="4" fill="#2f7a4e" transform="rotate(-30 124 76)" />
          <ellipse cx="134" cy="78" rx="8" ry="4" fill="#2f7a4e" transform="rotate(20 134 78)" />
          <circle cx="129" cy="76" r="3" fill="#e0245e" />
        </g>
      )}
      {elf === "chaotic" && (
        <g>
          {/* messy spiky hair */}
          <path
            d="M54 100 L48 80 L64 86 L60 64 L78 78 L82 56 L96 74 L104 52 L112 74 L126 56 L126 80 L144 66 L138 88 L154 86 L144 102 Q120 82 100 86 Q76 82 54 100Z"
            fill={c.hair}
          />
          <g transform="rotate(-14 100 70)">
            <path d="M66 78 Q78 30 120 6 Q112 40 136 74 Q100 62 66 78Z" fill={`url(#${g("stripes")})`} />
            <path d="M62 80 Q100 64 140 76 L140 86 Q100 72 62 90Z" fill="#ffd23f" />
          </g>
          <motion.g
            animate={{ rotate: [0, 18, -14, 0] }}
            transition={{ duration: 1.4, repeat: Infinity }}
            style={{ originX: 0, originY: 0 }}
          >
            <path d="M112 4 Q138 -10 150 14" stroke={c.hat} strokeWidth="8" strokeLinecap="round" fill="none" />
            <circle cx="152" cy="20" r="8" fill="#f2c14e" stroke="#a8761f" strokeWidth="1.5" />
            <path d="M148 22 h8" stroke="#a8761f" strokeWidth="1.5" />
          </motion.g>
        </g>
      )}
    </motion.svg>
  );
}
