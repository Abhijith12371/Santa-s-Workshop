import { motion } from "framer-motion";
import { useId, useState } from "react";

/* ----------------------------- Christmas tree ----------------------------- */
export function Tree({ className, onStarClick }: { className?: string; onStarClick?: () => void }) {
  const id = useId().replace(/:/g, "");
  const ornaments = [
    [100, 92, "#b3202a"],
    [78, 128, "#d9a441"],
    [124, 136, "#2bb3a3"],
    [96, 166, "#d94a6a"],
    [64, 186, "#f2c96b"],
    [138, 190, "#b3202a"],
    [110, 212, "#7b4bd1"],
    [80, 224, "#d9a441"],
  ] as const;
  return (
    <svg viewBox="0 0 200 280" className={className} aria-hidden>
      <defs>
        <linearGradient id={`t-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#1a5a37" />
          <stop offset="1" stopColor="#0e3420" />
        </linearGradient>
      </defs>
      <rect x="88" y="240" width="24" height="30" fill="#5a3418" />
      <path d="M84 262 h32 l6 16 h-44z" fill="#b3202a" />
      {[
        "M100 30 L150 110 L50 110Z",
        "M100 70 L165 165 L35 165Z",
        "M100 120 L180 240 L20 240Z",
      ].map((d) => (
        <path key={d} d={d} fill={`url(#t-${id})`} stroke="#0a2617" strokeWidth="2" strokeLinejoin="round" />
      ))}
      <path d="M52 108 Q100 128 148 104 M40 162 Q100 186 160 160 M28 236 Q100 258 172 232" stroke="#f2c96b" strokeWidth="2" fill="none" strokeDasharray="1 7" strokeLinecap="round" />
      {ornaments.map(([x, y, c], i) => (
        <circle key={i} cx={x} cy={y} r="7" fill={c} className="animate-twinkle" style={{ animationDelay: `${i * 0.2}s`, transformOrigin: `${x}px ${y}px` }} />
      ))}
      <motion.path
        d="M100 6 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2z"
        fill="#f2c96b"
        stroke="#a8761f"
        strokeWidth="1.5"
        style={{ originX: 0.5, originY: 0.5, cursor: onStarClick ? "pointer" : undefined, filter: "drop-shadow(0 0 8px #f2c96b)" }}
        animate={{ rotate: [0, 8, -8, 0], scale: [1, 1.08, 1] }}
        transition={{ duration: 3, repeat: Infinity }}
        onClick={onStarClick}
      />
    </svg>
  );
}

/* ----------------------------- String lights ----------------------------- */
export function StringLights({ count = 18, className }: { count?: number; className?: string }) {
  const colors = ["#ff4d4d", "#ffd23f", "#4dd77a", "#4db8ff", "#ff7ad9"];
  return (
    <svg viewBox={`0 0 ${count * 40} 50`} preserveAspectRatio="none" className={className} aria-hidden>
      <path d={`M0 8 ${Array.from({ length: count }, (_, i) => `Q${i * 40 + 20} 30 ${(i + 1) * 40} 8`).join(" ")}`} stroke="#1a2a1a" strokeWidth="2" fill="none" />
      {Array.from({ length: count }, (_, i) => {
        const x = i * 40 + 20;
        const c = colors[i % colors.length];
        return (
          <g key={i}>
            <rect x={x - 3} y={16} width="6" height="6" rx="1" fill="#2a3a2a" />
            <ellipse
              cx={x}
              cy={30}
              rx="6"
              ry="9"
              fill={c}
              className="animate-twinkle"
              style={{ animationDelay: `${(i % 5) * 0.32}s`, filter: `drop-shadow(0 0 6px ${c})`, transformOrigin: `${x}px 30px` }}
            />
          </g>
        );
      })}
    </svg>
  );
}

/* ----------------------------- Fireplace (interactive) ----------------------------- */
export function Fireplace({ className }: { className?: string }) {
  const [stoked, setStoked] = useState(0);
  const boost = 1 + Math.min(stoked, 4) * 0.18;
  return (
    <button
      type="button"
      onClick={() => setStoked((s) => (s >= 4 ? 0 : s + 1))}
      className={`group relative block focus:outline-none focus-visible:ring-4 focus-visible:ring-gold rounded-lg ${className ?? ""}`}
      aria-label="Stoke the fireplace"
      title="Click to stoke the fire!"
    >
      <svg viewBox="0 0 220 180" className="w-full h-full" aria-hidden>
        <rect x="0" y="0" width="220" height="30" rx="4" fill="#5a3418" />
        <rect x="-6" y="0" width="232" height="14" rx="4" fill="#7a4a26" />
        {/* stockings */}
        {[40, 110, 180].map((x, i) => (
          <g key={x} className="animate-sway" style={{ transformOrigin: `${x}px 14px`, animationDelay: `${i * 0.6}s` }}>
            <path d={`M${x - 8} 14 v26 q0 10 10 10 h10 q6 0 6 -6 q0 -6 -6 -6 h-6 v-24z`} fill={["#b3202a", "#1f5134", "#7b4bd1"][i]} />
            <rect x={x - 10} y="12" width="20" height="8" rx="2" fill="#f7ebd3" />
          </g>
        ))}
        <rect x="10" y="30" width="200" height="150" fill="#8b3a2a" />
        {Array.from({ length: 6 }).map((_, r) =>
          Array.from({ length: 5 }).map((__, c) => (
            <rect key={`${r}-${c}`} x={10 + c * 40 + (r % 2 ? 20 : 0) - 20} y={30 + r * 25} width="38" height="23" fill="#9c4632" stroke="#6e2a1c" strokeWidth="1.5" />
          )),
        )}
        <path d="M40 180 V96 Q110 40 180 96 V180Z" fill="#1a0c06" />
        <g style={{ transformOrigin: "110px 170px", transform: `scale(${boost})`, transition: "transform .4s" }}>
          <motion.path d="M80 170 Q78 120 110 100 Q104 130 126 120 Q144 140 140 170Z" fill="#f28c28" animate={{ d: ["M80 170 Q78 120 110 100 Q104 130 126 120 Q144 140 140 170Z", "M80 170 Q84 126 104 96 Q112 128 130 116 Q146 144 140 170Z", "M80 170 Q78 120 110 100 Q104 130 126 120 Q144 140 140 170Z"] }} transition={{ duration: 1.2, repeat: Infinity }} />
          <motion.path d="M92 170 Q94 136 112 124 Q110 144 124 140 Q132 154 128 170Z" fill="#ffd23f" animate={{ scaleY: [1, 1.15, 0.95, 1] }} transition={{ duration: 0.8, repeat: Infinity }} style={{ originY: 1 }} />
        </g>
        <rect x="70" y="164" width="80" height="10" rx="5" fill="#5a3418" transform="rotate(-6 110 169)" />
        <rect x="70" y="164" width="80" height="10" rx="5" fill="#6b3f22" transform="rotate(6 110 169)" />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 -bottom-6 h-16 rounded-full bg-ember/40 blur-2xl animate-flicker" style={{ opacity: 0.5 + stoked * 0.12 }} />
    </button>
  );
}

/* ----------------------------- Wrapped present ----------------------------- */
export function Present({ color = "#b3202a", ribbon = "#f2c96b", className }: { color?: string; ribbon?: string; className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden>
      <rect x="8" y="30" width="64" height="46" rx="4" fill={color} />
      <rect x="4" y="22" width="72" height="14" rx="3" fill={color} style={{ filter: "brightness(1.15)" }} />
      <rect x="35" y="22" width="10" height="54" fill={ribbon} />
      <path d="M40 22 q-18 -18 -22 -6 q2 8 22 6 q18 -18 22 -6 q-2 8 -22 6" fill={ribbon} />
    </svg>
  );
}

/* ----------------------------- Reindeer ----------------------------- */
export function Reindeer({ className, nose = true }: { className?: string; nose?: boolean }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <path d="M30 70 Q30 50 60 50 H104 Q122 50 122 66 V74 Q122 84 108 84 H48 Q30 84 30 70Z" fill="#8a5a34" />
      {[44, 58, 96, 110].map((x, i) => (
        <motion.rect key={x} x={x} y="80" width="7" height="30" rx="3" fill="#6b4226" animate={{ rotate: i % 2 ? [20, -20, 20] : [-20, 20, -20] }} transition={{ duration: 0.5, repeat: Infinity }} style={{ originX: 0.5, originY: 0 }} />
      ))}
      <path d="M116 56 Q126 28 138 32 Q152 36 148 50 Q144 60 128 62Z" fill="#8a5a34" />
      <path d="M126 32 Q118 12 108 8 M124 24 Q116 18 112 22 M134 30 Q140 8 152 4 M138 20 Q146 18 150 22" stroke="#5a3418" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="138" cy="42" r="3" fill="#2a1a12" />
      <circle cx="150" cy="50" r="6" fill={nose ? "#ff3b3b" : "#3a2414"} style={nose ? { filter: "drop-shadow(0 0 6px #ff3b3b)" } : undefined} />
      <path d="M30 62 Q20 56 22 50" stroke="#f7ebd3" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M64 50 V84 M74 50 V84" stroke="#b3202a" strokeWidth="5" />
      <circle cx="69" cy="62" r="5" fill="#f2c96b" />
    </svg>
  );
}

/* ----------------------------- Window with night sky ----------------------------- */
export function WorkshopWindow({ className }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-t-full border-[10px] border-wood-dark bg-gradient-to-b from-[#0b1f3a] to-[#20416b] shadow-inner ${className ?? ""}`}>
      <div className="absolute inset-0">
        {Array.from({ length: 14 }).map((_, i) => (
          <span key={i} className="absolute h-1 w-1 rounded-full bg-white animate-twinkle" style={{ left: `${(i * 37) % 95}%`, top: `${(i * 23) % 60}%`, animationDelay: `${i * 0.3}s` }} />
        ))}
        <div className="absolute right-[15%] top-[12%] h-8 w-8 rounded-full bg-[#fdf3c8] shadow-[0_0_30px_#fdf3c8]" />
        <div className="absolute bottom-0 inset-x-0 h-1/4 bg-gradient-to-t from-white to-[#dfe8f2] rounded-t-[40%]" />
      </div>
      <div className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 bg-wood-dark" />
      <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 bg-wood-dark" />
    </div>
  );
}
