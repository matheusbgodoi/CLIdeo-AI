/**
 * Story props: the glowing paper notes (comments), the orange origami birds they fold into (the DMs), the phone,
 * terracotta pots, the tea cup. Notes and birds carry no text — a heart or a speech bubble with dots is the icon.
 */
import {
  Ctx, Poly, path, smooth, cel, ink, ellipse, transform, morph, glow, rgba, mix, TAU, heartPath, clump,
  shapes, drawClump, Leafage, GREENS, BRAND, Rand,
} from "../../../lib/anime";

const INK = "#3b2216";

export type NoteKind = "heart" | "bubble";

/** A paper note: cream slip with a folded corner and an icon, glowing softly. `size` = width in px. */
export function drawNote(ctx: Ctx, x: number, y: number, size: number, rot: number, kind: NoteKind, glowK = 1, alpha = 1): void {
  if (alpha <= 0.01) return;
  const w = size;
  const h = size * 0.74;
  if (glowK > 0) glow(ctx, x, y, size * 1.25, "#ffd27a", 0.4 * glowK * alpha);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  const fold = w * 0.22;
  const body: Poly = [[-w / 2, -h / 2], [w / 2 - fold, -h / 2], [w / 2, -h / 2 + fold], [w / 2, h / 2], [-w / 2, h / 2]];
  const bp = path(body);
  cel(ctx, bp, { base: "#fbf3e3", shade: "#e3cdb6", shadeDepth: Math.max(1.5, w * 0.08), light: -0.8 - rot });
  ctx.fillStyle = "#dcc3a7";
  ctx.beginPath();
  ctx.moveTo(w / 2 - fold, -h / 2);
  ctx.lineTo(w / 2 - fold, -h / 2 + fold);
  ctx.lineTo(w / 2, -h / 2 + fold);
  ctx.closePath();
  ctx.fill();
  const lw = Math.max(1, w * 0.035);
  ink(ctx, body, { width: lw, color: INK, vary: 0.1, step: Math.max(1, w / 18), seed: "note" });
  if (kind === "heart") {
    ctx.fillStyle = "#f2606f";
    ctx.fill(heartPath(-w * 0.04, h * 0.04, w * 0.3));
  } else {
    // speech bubble with three dots
    const bw = w * 0.5;
    const bh = h * 0.42;
    ctx.fillStyle = BRAND.orange;
    ctx.beginPath();
    ctx.roundRect(-bw / 2 - w * 0.03, -bh / 2, bw, bh, bh * 0.45);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-bw * 0.25, bh / 2 - 1);
    ctx.lineTo(-bw * 0.42, bh / 2 + h * 0.13);
    ctx.lineTo(-bw * 0.02, bh / 2 - 1);
    ctx.fill();
    ctx.fillStyle = "#fff6ea";
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.arc(k * bw * 0.22 - w * 0.03, 0, Math.max(0.8, bh * 0.12), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Origami bird silhouette parts in unit space (facing +x, body centre at 0,0). */
function birdParts(flap: number) {
  const up = Math.cos(flap);
  const body: Poly = [[-0.36, 0.02], [-0.02, -0.12], [0.3, -0.01], [0.02, 0.12]];
  const neck: Poly = [[0.16, -0.05], [0.56, -0.38], [0.7, -0.33], [0.62, -0.3], [0.28, 0.02]];
  const tail: Poly = [[-0.22, -0.02], [-0.66, -0.3], [-0.52, -0.02]];
  const tipY = -0.62 * up;
  const nearWing: Poly = [[-0.16, -0.06], [0.16, -0.06], [0.06 - up * 0.05, tipY]];
  const farWing: Poly = [[-0.12, -0.08], [0.12, -0.08], [-0.02, tipY * 0.82 - 0.05]];
  return { body, neck, tail, nearWing, farWing };
}

/** An orange origami bird. `size` ≈ wingspan-ish px; `flap` in radians; `dirX` 1 = facing right. */
export function drawBird(ctx: Ctx, x: number, y: number, size: number, flap: number, dirX: 1 | -1, glowK = 1, alpha = 1, bank = 0): void {
  if (alpha <= 0.01) return;
  if (glowK > 0) glow(ctx, x, y, size * 1.1, "#ffb066", 0.42 * glowK * alpha);
  const b = birdParts(flap);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(bank);
  ctx.scale(size * dirX, size);
  const lw = Math.max(0.9, size * 0.03) / size;
  const piece = (poly: Poly, base: string, crease?: string) => {
    ctx.fillStyle = base;
    ctx.fill(path(poly));
    if (crease) {
      ctx.strokeStyle = crease;
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      ctx.lineTo((poly[1][0] + poly[2][0]) / 2, (poly[1][1] + poly[2][1]) / 2);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.stroke(path(poly));
  };
  piece(b.farWing, BRAND.orangeDeep);
  piece(b.tail, "#c95a26");
  piece(b.body, BRAND.orange, "#b94b2b");
  piece(b.neck, "#f4934f");
  piece(b.nearWing, BRAND.orangeLight, "#c95a26");
  // lit edge on the near wing
  ctx.strokeStyle = rgba("#ffe0b0", 0.9);
  ctx.lineWidth = lw * 1.4;
  ctx.beginPath();
  ctx.moveTo(b.nearWing[1][0], b.nearWing[1][1]);
  ctx.lineTo(b.nearWing[2][0], b.nearWing[2][1]);
  ctx.stroke();
  ctx.restore();
}

/** The fold: a note morphing into a bird. k 0 = note, 1 = bird. */
export function drawFolding(ctx: Ctx, x: number, y: number, size: number, k: number, rot: number, kind: NoteKind): void {
  if (k <= 0) return drawNote(ctx, x, y, size, rot, kind);
  if (k >= 1) return drawBird(ctx, x, y, size * 1.15, 0, 1);
  const w = size;
  const h = size * 0.74;
  const note: Poly = [[-w / 2, -h / 2], [0, -h / 2], [w / 2, -h / 2], [w / 2, 0], [w / 2, h / 2], [0, h / 2], [-w / 2, h / 2], [-w / 2, 0]];
  const s = size * 1.15;
  const bird: Poly = [[-0.66 * s, -0.3 * s], [0.0, -0.62 * s], [0.7 * s, -0.33 * s], [0.3 * s, -0.01 * s], [0.02 * s, 0.12 * s], [-0.36 * s, 0.02 * s], [-0.52 * s, -0.02 * s], [-0.3 * s, -0.1 * s]];
  const kk = k * k * (3 - 2 * k);
  const shape = transform(morph(note, bird, kk), { rot: rot * (1 - kk) });
  glow(ctx, x, y, size * (1.2 + kk * 0.6), "#ffcf8a", 0.55);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = mix("#fbf3e3", BRAND.orange, kk);
  ctx.fill(path(shape));
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.lineJoin = "round";
  ctx.stroke(path(shape));
  // a crease running through the paper while it folds
  ctx.strokeStyle = rgba("#b94b2b", 0.7 * Math.sin(Math.PI * k));
  ctx.beginPath();
  ctx.moveTo(shape[0][0], shape[0][1]);
  ctx.lineTo(shape[4][0], shape[4][1]);
  ctx.stroke();
  ctx.restore();
}

/** A phone lying on a surface, seen from above at an angle; it can buzz and light up. */
export function drawPhone(ctx: Ctx, x: number, y: number, w: number, rot: number, lit: number, buzz: number): void {
  const h = w * 0.5;
  const jx = buzz > 0 ? Math.sin(buzz * 90) * w * 0.03 : 0;
  ctx.save();
  ctx.translate(x + jx, y);
  ctx.rotate(rot);
  ctx.transform(1, 0, -0.35, 1, 0, 0);
  ctx.fillStyle = rgba("#3a2618", 0.35);
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 4, -h / 2 + 6, w, h, h * 0.18);
  ctx.fill();
  ctx.fillStyle = "#2b2a33";
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.18);
  ctx.fill();
  const sc = mix("#1d1c24", "#ffe1a6", lit);
  ctx.fillStyle = sc;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + w * 0.05, -h / 2 + h * 0.1, w * 0.9, h * 0.8, h * 0.12);
  ctx.fill();
  if (lit > 0.05) {
    // notification rows (abstract bars, no text)
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = rgba(i === 0 ? BRAND.orange : "#c9a27e", lit);
      ctx.beginPath();
      ctx.roundRect(-w * 0.38, -h * 0.28 + i * h * 0.2, w * (0.62 - i * 0.12), h * 0.11, h * 0.05);
      ctx.fill();
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, w * 0.025);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, h * 0.18);
  ctx.stroke();
  ctx.restore();
  if (lit > 0.05) glow(ctx, x, y, w * 1.1, "#ffd9a0", 0.45 * lit);
}

const POT = { base: "#c4643d", shade: "#8e3e2c", rim: "#e8935e", soil: "#4a3022" };

/** A terracotta pot with a plant: `w` = rim width px, pot bottom-centre at (x, y). */
export function drawPot(ctx: Ctx, x: number, y: number, w: number, plantKey: string | null, light = -0.75, palette: Leafage = GREENS, tilt = 0): void {
  const h = w * 0.82;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (plantKey) {
    const pw = Math.round(w * 1.7);
    const ph = Math.round(w * 1.5);
    const c = clump({ key: `pot-${plantKey}`, w: pw, h: ph, spheres: shapes.bush(pw / 2, ph - 4, pw * 0.85, ph * 0.9, `pot-${plantKey}`, 5), palette, leaf: Math.max(7, w * 0.16), flowers: Math.round(w / 12), light });
    drawClump(ctx, c, 0, -h - ph / 2 + w * 0.12);
  }
  const body: Poly = [[-w * 0.42, -h * 0.82], [w * 0.42, -h * 0.82], [w * 0.32, 0], [-w * 0.32, 0]];
  cel(ctx, path(body), { base: POT.base, shade: POT.shade, shadeDepth: w * 0.14, rim: POT.rim, rimWidth: w * 0.04, light });
  ink(ctx, body, { width: Math.max(1.2, w * 0.03), color: INK, seed: "pot", step: Math.max(2, w / 20) });
  const rim: Poly = [[-w / 2, -h], [w / 2, -h], [w / 2, -h * 0.8], [-w / 2, -h * 0.8]];
  cel(ctx, path(rim), { base: "#d27047", shade: POT.shade, shadeDepth: w * 0.12, rim: POT.rim, rimWidth: w * 0.04, light });
  ink(ctx, rim, { width: Math.max(1.2, w * 0.03), color: INK, seed: "potrim", step: Math.max(2, w / 20) });
  ctx.restore();
}

/** An empty pot being filled: soil level 0..1 shown at the rim. */
export function drawPotSoil(ctx: Ctx, x: number, y: number, w: number, light = -0.75): void {
  drawPot(ctx, x, y, w, null, light);
  ctx.fillStyle = POT.soil;
  ctx.beginPath();
  ctx.ellipse(x, y - w * 0.82, w * 0.46, w * 0.09, 0, 0, TAU);
  ctx.fill();
}

/** A handmade cup (sage glaze, cream rim) held in a hand, with steam. */
export function drawCup(ctx: Ctx, x: number, y: number, w: number, t: number, steam = 1, light = -0.4, pitch = 0): void {
  const h = w * 0.9 * (1 - 0.13 * pitch);
  const body: Poly = [[-w / 2, -h], [w / 2, -h], [w * 0.44, -h * 0.15], [w * 0.3, 0], [-w * 0.3, 0], [-w * 0.44, -h * 0.15]];
  ctx.save();
  ctx.translate(x, y);
  const handle = ellipse(w * 0.56, -h * 0.55, w * 0.17, w * 0.22, 16);
  ctx.strokeStyle = "#7fa496";
  ctx.lineWidth = w * 0.09;
  ctx.stroke(smooth(handle));
  cel(ctx, smooth(body, true, 0.6), { base: "#86ad9d", shade: "#5e8679", shadeDepth: w * 0.14, rim: "#d9ecd8", rimWidth: w * 0.05, light });
  ctx.fillStyle = "#f3e7d3";
  ctx.beginPath();
  ctx.ellipse(0, -h, w / 2, w * 0.12 * (1 - 0.8 * pitch), 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#8a5a3a";
  ctx.beginPath();
  ctx.ellipse(0, -h + 1, w * 0.4, w * 0.08 * (1 - 0.85 * pitch), 0, 0, TAU);
  ctx.fill();
  ink(ctx, body, { width: Math.max(1, w * 0.04), color: INK, seed: "cup", step: Math.max(1.5, w / 16) });
  ctx.restore();
  if (steam > 0) {
    ctx.save();
    ctx.strokeStyle = rgba("#fff8ec", 0.45 * steam);
    ctx.lineWidth = Math.max(1.5, w * 0.06);
    ctx.lineCap = "round";
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) {
        const yy = y - h - k * w * 0.12;
        const xx = x + (i - 0.5) * w * 0.3 + Math.sin(k * 0.7 + t * 3 + i * 2) * w * 0.08;
        if (k === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Positions of a pile of notes (deterministic): returns the first n of a heap at (x, y). */
export function notePile(seed: string, n: number, x: number, y: number, spread: number): { x: number; y: number; rot: number; kind: NoteKind }[] {
  const r = new Rand(seed);
  const out: { x: number; y: number; rot: number; kind: NoteKind }[] = [];
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(Math.sqrt(i));
    const a = r.range(-1, 1);
    out.push({
      x: x + a * spread * (1 - layer * 0.07),
      y: y - layer * spread * 0.09 + r.range(-0.04, 0.04) * spread,
      rot: r.range(-0.6, 0.6),
      kind: r.chance(0.55) ? "heart" : "bubble",
    });
  }
  return out;
}


/** A seedling: thin stem and a few round leaves, rooted at (x, y). */
export function drawSeedling(ctx: Ctx, x: number, y: number, size: number, sway = 0, light = -0.75): void {
  const top: [number, number] = [x + sway * size * 0.2, y - size];
  ctx.save();
  ctx.strokeStyle = "#4f7a3c";
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - size * 0.1, y - size * 0.5, top[0], top[1]);
  ctx.stroke();
  const leaves: [number, number, number][] = [[-2.5, 0.55, 0.42], [-0.6, 0.6, 0.45], [-1.6, 0.95, 0.36], [-2.2, 0.3, 0.3]];
  for (const [a, at, len] of leaves) {
    const bx = x + (top[0] - x) * at;
    const by = y + (top[1] - y) * at;
    const L = size * len;
    const poly: Poly = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      poly.push([bx + Math.cos(a) * L * t - Math.sin(a) * Math.sin(Math.PI * t) * L * 0.28, by + Math.sin(a) * L * t + Math.cos(a) * Math.sin(Math.PI * t) * L * 0.28]);
    }
    for (let i = 7; i > 0; i--) {
      const t = i / 8;
      poly.push([bx + Math.cos(a) * L * t + Math.sin(a) * Math.sin(Math.PI * t) * L * 0.22, by + Math.sin(a) * L * t - Math.cos(a) * Math.sin(Math.PI * t) * L * 0.22]);
    }
    cel(ctx, smooth(poly), { base: "#7fbf4f", shade: "#4f8a4a", shadeDepth: L * 0.12, rim: "#e6f0a0", rimWidth: L * 0.05, light });
    ink(ctx, poly, { width: Math.max(1, size * 0.03), color: INK, seed: `seed${a}`, step: Math.max(1.5, L / 10) });
  }
  ctx.restore();
}
