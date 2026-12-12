import { motion } from "framer-motion";
import type { MouthPose } from "../../lib/lipsync";

interface Props {
  pose: MouthPose;
  cx: number;
  cy: number;
  /** Overall mouth size multiplier. */
  scale?: number;
  dark?: string;
  tongue?: string;
}

/**
 * A mouth drawn from a viseme (closed for M/B/P, round for O/U/W, wide for E/I, teeth-on-lip for F/V…)
 * and an openness value that follows the voice's loudness.
 */
export function VisemeMouth({ pose, cx, cy, scale = 1, dark = "#5a1f1a", tongue = "#e0656b" }: Props) {
  const { viseme, open } = pose;
  const s = scale;
  const spring = { duration: 0.07, ease: "easeOut" } as const;

  if (viseme === "rest" || viseme === "closed") {
    // Lips together: a slight press for M/B/P, a relaxed smile at rest.
    const d =
      viseme === "closed"
        ? `M${cx - 9 * s} ${cy} Q${cx} ${cy + 1.5 * s} ${cx + 9 * s} ${cy}`
        : `M${cx - 9 * s} ${cy - 1 * s} Q${cx} ${cy + 6 * s} ${cx + 9 * s} ${cy - 1 * s}`;
    return <path d={d} stroke={dark} strokeWidth={3.6 * s} fill="none" strokeLinecap="round" />;
  }

  const shape = {
    open: { rx: 9, ry: 3 + 8 * open },
    wide: { rx: 11.5, ry: 2 + 5 * open },
    round: { rx: 5.5, ry: 3.5 + 5 * open },
    fv: { rx: 9, ry: 2.6 },
    mid: { rx: 8.5, ry: 2 + 5 * open },
  }[viseme];
  const rx = shape.rx * s;
  const ry = shape.ry * s;
  const showTeeth = viseme === "wide" || viseme === "fv" || viseme === "mid";
  const showTongue = ry > 4.5 * s;

  return (
    <g>
      <motion.ellipse cx={cx} cy={cy} fill={dark} initial={false} animate={{ rx, ry }} transition={spring} />
      {showTongue && (
        <motion.ellipse cx={cx} fill={tongue} initial={false} animate={{ rx: rx * 0.6, ry: Math.min(ry * 0.45, 3.4 * s), cy: cy + ry * 0.55 }} transition={spring} />
      )}
      {showTeeth && (
        <motion.rect
          x={cx - rx * 0.72}
          width={rx * 1.44}
          rx={1.2 * s}
          fill="#fdfaf3"
          initial={false}
          animate={{ y: cy - ry + 0.2, height: Math.min(viseme === "fv" ? 2.6 * s : 2.4 * s, ry * 0.9) }}
          transition={spring}
        />
      )}
    </g>
  );
}
