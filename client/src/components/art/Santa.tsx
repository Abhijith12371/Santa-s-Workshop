import { motion } from "framer-motion";
import { useId } from "react";
import type { MouthPose } from "../../lib/lipsync";
import { VisemeMouth } from "./VisemeMouth";

interface Props {
  mood?: "jolly" | "thinking" | "laughing";
  talking?: boolean;
  /** Lip-sync pose while Santa speaks. */
  mouth?: MouthPose | null;
  size?: number | string;
  className?: string;
}

export function Santa({ mood = "jolly", talking = false, mouth, size = 240, className }: Props) {
  const id = useId().replace(/:/g, "");
  const g = (n: string) => `${n}-${id}`;
  return (
    <motion.svg
      viewBox="0 0 240 300"
      className={className}
      role="img"
      aria-label="Santa Claus"
      animate={mood === "laughing" ? { y: [0, -6, 0, -4, 0], rotate: [0, 1.5, -1.5, 0] } : { y: [0, -3, 0] }}
      transition={{ duration: mood === "laughing" ? 0.6 : 3, repeat: Infinity }}
      style={{ overflow: "visible", width: size, height: "auto" }}
    >
      <defs>
        <linearGradient id={g("coat")} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#d6333a" />
          <stop offset="100%" stopColor="#8f161d" />
        </linearGradient>
        <radialGradient id={g("face")} cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#ffdcc4" />
          <stop offset="100%" stopColor="#eab296" />
        </radialGradient>
        <radialGradient id={g("beard")} cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#dcdcdc" />
        </radialGradient>
      </defs>
      <ellipse cx="120" cy="292" rx="80" ry="8" fill="rgba(0,0,0,.25)" />
      {/* body */}
      <path d="M40 290 Q30 190 120 168 Q210 190 200 290Z" fill={`url(#${g("coat")})`} />
      <path d="M112 175 h16 v115 h-16z" fill="#f7f3ea" />
      <rect x="40" y="236" width="160" height="18" rx="4" fill="#2a1a12" />
      <rect x="106" y="232" width="28" height="26" rx="3" fill="none" stroke="#f2c96b" strokeWidth="5" />
      {/* arms */}
      <path d="M52 200 Q20 230 36 262" stroke={`url(#${g("coat")})`} strokeWidth="26" strokeLinecap="round" fill="none" />
      <path d="M188 200 Q222 222 206 258" stroke={`url(#${g("coat")})`} strokeWidth="26" strokeLinecap="round" fill="none" />
      <circle cx="36" cy="268" r="13" fill="#2a1a12" />
      <circle cx="206" cy="264" r="13" fill="#2a1a12" />
      <path d="M24 252 h26 M194 248 h26" stroke="#f7f3ea" strokeWidth="9" strokeLinecap="round" />
      {/* beard */}
      <path d="M60 120 Q56 214 120 226 Q184 214 180 120 Q150 150 120 150 Q90 150 60 120Z" fill={`url(#${g("beard")})`} />
      {/* face */}
      <ellipse cx="120" cy="118" rx="48" ry="44" fill={`url(#${g("face")})`} />
      <ellipse cx="92" cy="128" rx="11" ry="7" fill="#f08a8a" opacity=".6" />
      <ellipse cx="148" cy="128" rx="11" ry="7" fill="#f08a8a" opacity=".6" />
      <ellipse cx="120" cy="126" rx="10" ry="8" fill="#f2a58a" />
      {/* eyes */}
      {mood === "laughing" ? (
        <g stroke="#2a1a12" strokeWidth="4" fill="none" strokeLinecap="round">
          <path d="M92 112 Q100 104 108 112" />
          <path d="M132 112 Q140 104 148 112" />
        </g>
      ) : (
        <g fill="#2a1a12">
          <ellipse cx={mood === "thinking" ? 102 : 100} cy={mood === "thinking" ? 108 : 112} rx="5" ry="6" />
          <ellipse cx={mood === "thinking" ? 142 : 140} cy={mood === "thinking" ? 108 : 112} rx="5" ry="6" />
          <circle cx="102" cy="110" r="1.6" fill="#fff" />
          <circle cx="142" cy="110" r="1.6" fill="#fff" />
        </g>
      )}
      {/* brows */}
      <path d="M86 98 Q100 88 112 98" stroke="#f4f4f4" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M128 98 Q140 88 154 98" stroke="#f4f4f4" strokeWidth="7" strokeLinecap="round" fill="none" />
      {/* moustache + mouth */}
      {mouth ? (
        <VisemeMouth pose={mouth} cx={120} cy={151} scale={1.1} dark="#6b1f1a" />
      ) : talking || mood === "laughing" ? (
        <motion.ellipse
          cx="120"
          cy="150"
          rx="10"
          ry="8"
          fill="#6b1f1a"
          animate={{ ry: [4, 9, 5, 8] }}
          transition={{ duration: 0.4, repeat: Infinity }}
        />
      ) : (
        <path d="M108 150 Q120 158 132 150" stroke="#6b1f1a" strokeWidth="4" fill="none" strokeLinecap="round" />
      )}
      <path d="M120 138 Q96 128 78 146 Q98 154 120 144 Q142 154 162 146 Q144 128 120 138Z" fill="#fafafa" />
      {/* glasses on the nose */}
      <g stroke="#c9a14a" strokeWidth="2.5" fill="rgba(255,255,255,.15)">
        <ellipse cx="100" cy="114" rx="13" ry="10" />
        <ellipse cx="140" cy="114" rx="13" ry="10" />
        <path d="M113 113 Q120 109 127 113" fill="none" />
      </g>
      {/* hat */}
      <path d="M66 92 Q80 20 150 14 Q196 22 208 76 Q176 46 160 58 Q150 80 174 92Z" fill={`url(#${g("coat")})`} />
      <rect x="60" y="80" width="122" height="24" rx="12" fill="#f7f3ea" />
      <circle cx="210" cy="82" r="15" fill="#f7f3ea" />
    </motion.svg>
  );
}
