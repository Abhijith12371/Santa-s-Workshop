import * as THREE from "three";

/**
 * Procedural PBR textures (albedo + bump/roughness) generated in memory so the
 * 3D workshop looks rich and tactile without extra network asset downloads.
 */

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface WoodTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/** Warm oak floor / wall planks with wood grain, knots, and bevel seams. */
export function createWoodPlankTextures(
  repeatX = 4,
  repeatY = 4,
  baseHue: "floor" | "wall" | "dark" = "floor",
): WoodTextures {
  const size = 512;
  const [c, g] = makeCanvas(size);
  const [bc, bg] = makeCanvas(size);

  const palettes = {
    floor: ["#6d4222", "#784927", "#62391c", "#724524"],
    wall: ["#54321a", "#5c381e", "#4b2c16", "#58351c"],
    dark: ["#3b2210", "#422713", "#341d0d", "#3e2411"],
  }[baseHue];

  const rows = 8;
  const rowH = size / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    g.fillStyle = palettes[r % palettes.length];
    g.fillRect(0, y, size, rowH);

    bg.fillStyle = "#b8b8b8";
    bg.fillRect(0, y, size, rowH);

    // Subtle wood grain streaks
    for (let i = 0; i < 42; i++) {
      const gy = y + ((i * 19 + r * 7) % (rowH - 4)) + 2;
      const alpha = 0.04 + ((i * 13) % 10) * 0.008;
      g.fillStyle = i % 2 === 0 ? `rgba(25, 10, 2, ${alpha})` : `rgba(255, 205, 145, ${alpha * 0.7})`;
      g.fillRect(0, gy, size, 1 + (i % 2));

      bg.fillStyle = i % 2 === 0 ? "rgba(90,90,90,0.22)" : "rgba(220,220,220,0.16)";
      bg.fillRect(0, gy, size, 1);
    }

    // Occasional wood knot
    if (r % 3 === 1) {
      const kx = ((r * 173 + 90) % (size - 80)) + 40;
      const ky = y + rowH * 0.52;
      const grad = g.createRadialGradient(kx, ky, 2, kx, ky, 14);
      grad.addColorStop(0, "rgba(35,16,5,0.55)");
      grad.addColorStop(1, "rgba(35,16,5,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(kx, ky, 16, 7, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Plank horizontal seam
    g.fillStyle = "rgba(18, 8, 2, 0.55)";
    g.fillRect(0, y, size, 3);
    bg.fillStyle = "#222222";
    bg.fillRect(0, y, size, 3);

    // Staggered vertical plank joint
    const jointX = ((r * 197 + 110) % (size - 60)) + 30;
    g.fillRect(jointX, y, 3, rowH);
    bg.fillRect(jointX, y, 3, rowH);
  }

  return {
    map: finalizeTexture(c, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bc, repeatX, repeatY, false),
  };
}

/** Cozy stone/brick hearth texture with mortar bump map. */
export function createStoneTextures(repeatX = 2, repeatY = 2): WoodTextures {
  const size = 512;
  const [c, g] = makeCanvas(size);
  const [bc, bg] = makeCanvas(size);

  // Mortar base
  g.fillStyle = "#4d433b";
  g.fillRect(0, 0, size, size);
  bg.fillStyle = "#333333";
  bg.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const tones = ["#7d6c5d", "#6e5f52", "#8b7868", "#65564a", "#776659"];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset + 4;
      const y = r * rowH + 4;
      const w = colW - 8;
      const h = rowH - 8;

      g.fillStyle = tones[(r * 5 + col + 10) % tones.length];
      g.beginPath();
      g.roundRect(x, y, w, h, 8);
      g.fill();

      // Subtle stone highlight & shadow
      g.fillStyle = "rgba(255,240,220,0.08)";
      g.fillRect(x + 4, y + 3, w - 8, 5);
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(x + 4, y + h - 6, w - 8, 4);

      bg.fillStyle = "#d8d8d8";
      bg.beginPath();
      bg.roundRect(x, y, w, h, 8);
      bg.fill();
    }
  }

  return {
    map: finalizeTexture(c, repeatX, repeatY, true),
    bumpMap: finalizeTexture(bc, repeatX, repeatY, false),
  };
}

/** Woven festive circular rug texture. */
export function createRugTexture(): THREE.CanvasTexture {
  const size = 512;
  const [c, g] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  // Deep cranberry wool base
  g.fillStyle = "#7a141f";
  g.fillRect(0, 0, size, size);

  // Subtle woven noise
  for (let y = 0; y < size; y += 3) {
    g.fillStyle = y % 6 === 0 ? "rgba(255,220,180,0.04)" : "rgba(0,0,0,0.08)";
    g.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 3) {
    g.fillStyle = x % 6 === 0 ? "rgba(255,220,180,0.03)" : "rgba(0,0,0,0.06)";
    g.fillRect(x, 0, 1, size);
  }

  // Ornate concentric rings
  const rings = [
    { r: 236, w: 12, color: "#d6a447" },
    { r: 214, w: 8, color: "#1d4f32" },
    { r: 196, w: 4, color: "#f2c96b" },
    { r: 130, w: 6, color: "#d6a447" },
    { r: 70, w: 4, color: "#f2c96b" },
  ];
  for (const ring of rings) {
    g.strokeStyle = ring.color;
    g.lineWidth = ring.w;
    g.beginPath();
    g.arc(cx, cy, ring.r, 0, Math.PI * 2);
    g.stroke();
  }

  // Festive radial star / snowflake motif
  g.strokeStyle = "rgba(242, 201, 107, 0.35)";
  g.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 74, cy + Math.sin(a) * 74);
    g.lineTo(cx + Math.cos(a) * 190, cy + Math.sin(a) * 190);
    g.stroke();
  }

  return finalizeTexture(c, 1, 1, true);
}

/** Festive wrapping paper pattern for 3D gifts. */
export function createGiftWrapTexture(bgHex: string, accentHex: string): THREE.CanvasTexture {
  const size = 128;
  const [c, g] = makeCanvas(size);
  g.fillStyle = bgHex;
  g.fillRect(0, 0, size, size);

  g.strokeStyle = accentHex;
  g.lineWidth = 5;
  for (let i = -size; i < size * 2; i += 24) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + size, size);
    g.stroke();
  }

  return finalizeTexture(c, 2, 2, true);
}
