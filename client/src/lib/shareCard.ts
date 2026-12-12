import type { DebateResult, Recipient } from "../types";
import { ELVES } from "./elves";
import { money } from "./format";

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Draws a 1080×1350 shareable recommendation card and returns it as a PNG blob. */
export async function renderShareCard(result: DebateResult, recipient: Recipient): Promise<Blob> {
  await document.fonts?.ready;
  const W = 1080,
    H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const gift = result.gifts.find((g) => g.id === result.verdict.winningGiftId)!;
  const elf = ELVES[gift.elf];

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#123724");
  bg.addColorStop(1, "#0a1712");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // snow
  ctx.fillStyle = "rgba(255,255,255,.7)";
  for (let i = 0; i < 160; i++) {
    ctx.beginPath();
    ctx.arc((i * 137.5) % W, (i * 89.3) % H, (i % 4) + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  // lights
  const colors = ["#ff4d4d", "#ffd23f", "#4dd77a", "#4db8ff", "#ff7ad9"];
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.shadowColor = colors[i % colors.length];
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.ellipse(30 + i * 60, 40 + Math.sin(i) * 8, 10, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // Parchment panel
  const px = 70,
    py = 120,
    pw = W - 140,
    ph = H - 220;
  ctx.fillStyle = "#efdcb3";
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 40);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,80,30,.45)";
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(px + 18, py + 18, pw - 36, ph - 36, 28);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = "center";
  ctx.fillStyle = "#b3202a";
  ctx.font = "700 46px 'Mountains of Christmas', serif";
  ctx.fillText("Santa's Pick", W / 2, py + 100);
  ctx.fillStyle = "#3a2412";
  ctx.font = "600 34px Nunito, sans-serif";
  ctx.fillText(`for ${recipient.name ?? "someone special"}`, W / 2, py + 150);

  // gift icon
  const gx = W / 2,
    gy = py + 290;
  ctx.fillStyle = "#b3202a";
  ctx.fillRect(gx - 90, gy - 60, 180, 130);
  ctx.fillStyle = "#d23a3a";
  ctx.fillRect(gx - 104, gy - 90, 208, 40);
  ctx.fillStyle = "#f2c96b";
  ctx.fillRect(gx - 14, gy - 90, 28, 160);
  ctx.beginPath();
  ctx.ellipse(gx - 36, gy - 104, 38, 20, -0.4, 0, Math.PI * 2);
  ctx.ellipse(gx + 36, gy - 104, 38, 20, 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2a1a0c";
  ctx.font = "900 64px Fraunces, Georgia, serif";
  let y = py + 470;
  for (const l of wrap(ctx, gift.name, pw - 120).slice(0, 3)) {
    ctx.fillText(l, W / 2, y);
    y += 74;
  }
  ctx.fillStyle = "#1f5134";
  ctx.font = "800 40px Nunito, sans-serif";
  ctx.fillText(
    recipient.groupSize
      ? `Est. ${money(gift.estimatedPrice, gift.currency)} each × ${recipient.groupSize} = ${money(gift.estimatedPrice * recipient.groupSize, gift.currency)}`
      : `Estimated ${money(gift.estimatedPrice, gift.currency)}`,
    W / 2,
    y + 10,
  );
  ctx.fillStyle = elf.color;
  ctx.font = "800 32px Nunito, sans-serif";
  ctx.fillText(`Championed by ${elf.name}, ${elf.title}`, W / 2, y + 66);

  ctx.fillStyle = "#4a2e16";
  ctx.font = "italic 600 30px Fraunces, Georgia, serif";
  let qy = y + 140;
  for (const l of wrap(ctx, `“${result.verdict.santaAnnouncement}”`, pw - 160).slice(0, 4)) {
    ctx.fillText(l, W / 2, qy);
    qy += 42;
  }

  ctx.fillStyle = "#6b3f22";
  ctx.font = "700 26px Nunito, sans-serif";
  ctx.fillText("Three Elves. One Perfect Gift. — Santa's Workshop", W / 2, py + ph - 50);
  ctx.font = "600 20px Nunito, sans-serif";
  ctx.fillText("Prices are AI estimates", W / 2, py + ph - 20);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))), "image/png"));
}

export async function shareOrDownload(blob: Blob, filename: string, text: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: "Santa's Pick", text });
      return "shared";
    } catch {
      /* user cancelled → fall back to download */
    }
  }
  downloadBlob(blob, filename);
  return "downloaded";
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
