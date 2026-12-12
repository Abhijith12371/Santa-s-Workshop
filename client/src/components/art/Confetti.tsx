import { useEffect, useRef } from "react";

/** One-shot confetti + golden sparkle burst drawn on a canvas. Re-fires whenever `fire` changes. */
export function Confetti({ fire, origin = { x: 0.5, y: 0.45 } }: { fire: number; origin?: { x: number; y: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!fire) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const colors = ["#b3202a", "#f2c96b", "#2f7a4e", "#ffffff", "#d94a6a", "#7b4bd1", "#4db8ff"];
    const ox = origin.x * w,
      oy = origin.y * h;
    const parts = Array.from({ length: 220 }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      const v = Math.random() * 12 + 4;
      return {
        x: ox,
        y: oy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 6,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 8 + 4,
        color: colors[i % colors.length],
        sparkle: i % 5 === 0,
        life: 1,
      };
    });
    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of parts) {
        if (p.life <= 0) continue;
        alive++;
        p.vy += 0.28;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life -= 0.006;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.sparkle) {
          ctx.fillStyle = "#ffe9a3";
          ctx.shadowColor = "#f2c96b";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            ctx.rotate(Math.PI / 2);
            ctx.lineTo(0, p.size);
            ctx.lineTo(p.size * 0.25, p.size * 0.25);
          }
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }
      if (alive) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fire, origin.x, origin.y]);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[60]" aria-hidden />;
}
