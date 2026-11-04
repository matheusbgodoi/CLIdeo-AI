/**
 * Props for the "scheduled posts" film (keymatic-scheduled): the post cards (little polaroids, each a different painted picture — no
 * text), wooden pegs and the clothesline they hang on, the wall clock, her straw sunhat, an upright phone and the
 * rope swing. Same ink and cel rules as the first film's props.
 */
import { Ctx, Poly, path, smooth, cel, ink, ellipse, glow, rgba, mix, TAU, heartPath, BRAND, Rand, flatStroke } from "../../../lib/anime";

const INK = "#3b2216";

/** How many different pictures the cards carry. */
export const CARD_PICTURES = 6;

/** Paint picture `kind` inside the square (-s/2..s/2). */
function picture(ctx: Ctx, kind: number, s: number): void {
  const h = s / 2;
  const fillGrad = (top: string, bottom: string) => {
    const g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(-h, -h, s, s);
  };
  switch (kind % CARD_PICTURES) {
    case 0: {
      // sunset over the sea
      fillGrad("#f6c48d", "#f08a5a");
      ctx.fillStyle = "#fff0c8";
      ctx.beginPath();
      ctx.arc(0, h * 0.25, s * 0.2, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#3f8c95";
      ctx.fillRect(-h, h * 0.25, s, h * 0.75);
      ctx.fillStyle = rgba("#ffe0a8", 0.8);
      for (let i = 0; i < 3; i++) ctx.fillRect(-s * (0.12 - i * 0.03), h * (0.38 + i * 0.16), s * (0.24 - i * 0.06), s * 0.025);
      break;
    }
    case 1: {
      // a plant in a pot
      fillGrad("#cfe0c4", "#9fbf98");
      ctx.fillStyle = "#c4643d";
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, h * 0.2);
      ctx.lineTo(s * 0.18, h * 0.2);
      ctx.lineTo(s * 0.13, h * 0.8);
      ctx.lineTo(-s * 0.13, h * 0.8);
      ctx.closePath();
      ctx.fill();
      for (const [x, y, r, c] of [[-0.12, -0.05, 0.14, "#3f7a3f"], [0.12, -0.12, 0.15, "#4f8a4a"], [0, -0.32, 0.15, "#6aa34f"]] as [number, number, number, string][]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(x * s, y * s, r * s, r * s * 0.7, x * 4, 0, TAU);
        ctx.fill();
      }
      break;
    }
    case 2: {
      // a coffee and a croissant-ish pastry on pink
      fillGrad("#f6d2c6", "#eab2a6");
      ctx.fillStyle = "#fbf3e3";
      ctx.beginPath();
      ctx.ellipse(-s * 0.08, h * 0.35, s * 0.3, s * 0.08, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#f3ebe0";
      ctx.fillRect(-s * 0.22, -s * 0.05, s * 0.28, s * 0.25);
      ctx.fillStyle = "#7a4a32";
      ctx.beginPath();
      ctx.ellipse(-s * 0.08, -s * 0.05, s * 0.14, s * 0.04, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#e3a24f";
      ctx.beginPath();
      ctx.ellipse(s * 0.25, h * 0.25, s * 0.15, s * 0.08, -0.3, 0, TAU);
      ctx.fill();
      break;
    }
    case 3: {
      // mountains and a lake
      fillGrad("#a9cde0", "#e8e0c8");
      ctx.fillStyle = "#9a8fb8";
      ctx.beginPath();
      ctx.moveTo(-h, h * 0.3);
      ctx.lineTo(-s * 0.15, -h * 0.35);
      ctx.lineTo(s * 0.12, h * 0.1);
      ctx.lineTo(s * 0.28, -h * 0.1);
      ctx.lineTo(h, h * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fbf3e3";
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, -h * 0.35);
      ctx.lineTo(-s * 0.22, -h * 0.15);
      ctx.lineTo(-s * 0.08, -h * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#5a9a9f";
      ctx.fillRect(-h, h * 0.3, s, h * 0.7);
      break;
    }
    case 4: {
      // the robot's face (a selfie with the Keymatic robot)
      fillGrad("#fde7cf", "#f7c99a");
      ctx.fillStyle = BRAND.orange;
      ctx.beginPath();
      ctx.roundRect(-s * 0.28, -s * 0.24, s * 0.56, s * 0.48, s * 0.12);
      ctx.fill();
      ctx.fillStyle = "#1f1610";
      ctx.beginPath();
      ctx.roundRect(-s * 0.2, -s * 0.16, s * 0.4, s * 0.32, s * 0.08);
      ctx.fill();
      ctx.fillStyle = "#ffb066";
      for (const sd of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(sd * s * 0.08 - s * 0.03, -s * 0.08, s * 0.06, s * 0.14, s * 0.03);
        ctx.fill();
      }
      break;
    }
    default: {
      // terracotta roofs at golden hour
      fillGrad("#f3d39f", "#f1b98a");
      ctx.fillStyle = "#f1e2c6";
      ctx.fillRect(-h, h * 0.15, s, h);
      ctx.fillStyle = "#c4643d";
      for (const [x, w] of [[-0.42, 0.34], [-0.06, 0.3], [0.26, 0.3]] as [number, number][]) {
        ctx.beginPath();
        ctx.moveTo(x * s, h * 0.18);
        ctx.lineTo((x + w / 2) * s, -h * 0.25 + x * s * 0.2);
        ctx.lineTo((x + w) * s, h * 0.18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#ffd98a";
      for (let i = 0; i < 4; i++) ctx.fillRect(-s * 0.36 + i * s * 0.22, h * 0.4, s * 0.06, s * 0.08);
    }
  }
}

/**
 * A post card: a little polaroid with a painted picture, a heart and two dots under it. `size` = width px; the card
 * hangs from its top centre (x, y) when `hang` is true, otherwise (x, y) is its centre.
 */
export function drawPostCard(ctx: Ctx, x: number, y: number, size: number, rot: number, kind: number, glowK = 0, alpha = 1, hang = false): void {
  if (alpha <= 0.01) return;
  const w = size;
  const h = size * 1.18;
  const cy = hang ? h / 2 : 0;
  if (glowK > 0) glow(ctx, x, y + (hang ? h / 2 : 0), size * 1.3, "#ffd27a", 0.45 * glowK * alpha);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.translate(0, cy);
  const body: Poly = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  cel(ctx, path(body), { base: "#fbf3e3", shade: "#e1cbb3", shadeDepth: Math.max(1.5, w * 0.07), rim: "#fffaf0", rimWidth: Math.max(1, w * 0.03), light: -0.8 - rot });
  const ps = w * 0.82;
  const pcy = -h / 2 + w * 0.09 + ps / 2;
  ctx.save();
  ctx.translate(0, pcy);
  ctx.beginPath();
  ctx.rect(-ps / 2, -ps / 2, ps, ps);
  ctx.clip();
  picture(ctx, kind, ps);
  // soft gloss across the photo
  ctx.fillStyle = rgba("#ffffff", 0.14);
  ctx.beginPath();
  ctx.moveTo(-ps / 2, -ps / 2);
  ctx.lineTo(ps * 0.1, -ps / 2);
  ctx.lineTo(-ps / 2, ps * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = Math.max(0.8, w * 0.012);
  ctx.strokeRect(-ps / 2, pcy - ps / 2, ps, ps);
  // the margin: a small heart and two dots (likes and comments, no text)
  const my = h / 2 - (h - (w * 0.09 + ps)) / 2;
  ctx.fillStyle = "#f2606f";
  ctx.fill(heartPath(-w * 0.3, my - w * 0.01, w * 0.11));
  ctx.fillStyle = mix("#c9a27e", BRAND.orange, 0.3);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.roundRect(-w * 0.14 + i * w * 0.2, my - w * 0.025, w * (0.16 - i * 0.05), w * 0.05, w * 0.025);
    ctx.fill();
  }
  ink(ctx, body, { width: Math.max(1, w * 0.03), color: INK, vary: 0.12, step: Math.max(1, w / 16), seed: `card${kind}` });
  ctx.restore();
}

/** A wooden clothes peg biting the line at (x, y) (its jaw at y). `open` 0..1 tilts the peg as it lets go. */
export function drawPeg(ctx: Ctx, x: number, y: number, size: number, open = 0, light = -0.8): void {
  const w = size * 0.32;
  const h = size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(open * 0.5);
  const body: Poly = [[-w / 2, -h * 0.45], [w / 2, -h * 0.45], [w * 0.42, h * 0.55], [-w * 0.42, h * 0.55]];
  cel(ctx, path(body), { base: "#d7a36c", shade: "#a26e45", shadeDepth: w * 0.3, rim: "#f6d39f", rimWidth: w * 0.1, light });
  ctx.fillStyle = "#8f9aa3";
  ctx.fillRect(-w * 0.55, -h * 0.05, w * 1.1, h * 0.12);
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = Math.max(0.8, w * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.4);
  ctx.lineTo(0, h * 0.5);
  ctx.stroke();
  ink(ctx, body, { width: Math.max(1, w * 0.1), color: INK, step: Math.max(1, h / 10), seed: "peg" });
  ctx.restore();
}

/** A sagging line between two points: y on the line at x (quadratic sag). */
export function lineY(x0: number, y0: number, x1: number, y1: number, sag: number, x: number): number {
  const t = (x - x0) / (x1 - x0);
  return y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
}

export function drawLine(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, width = 3, wobble = 0): void {
  ctx.save();
  ctx.strokeStyle = "#f2e2c4";
  ctx.lineWidth = width + 2.5;
  ctx.lineCap = "round";
  const draw = () => {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const x = x0 + ((x1 - x0) * i) / 40;
      const t = i / 40;
      const y = lineY(x0, y0, x1, y1, sag, x) + Math.sin(t * Math.PI) * wobble;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 2.2;
  draw();
  ctx.strokeStyle = "#efdcbc";
  ctx.lineWidth = width;
  draw();
  ctx.restore();
}

/** A round wall clock: cream face, orange rim, tick marks and two hands. `hours` 0..12 (fractional). */
export function drawClock(ctx: Ctx, x: number, y: number, r: number, hours: number, light = -0.8, glowK = 0): void {
  if (glowK > 0) glow(ctx, x, y, r * 2.4, "#ffd27a", 0.5 * glowK);
  const rim = ellipse(x, y, r, r, 48);
  cel(ctx, path(rim), { base: BRAND.orange, shade: "#b94b2b", shadeDepth: r * 0.14, rim: "#ffc994", rimWidth: r * 0.06, light });
  const face = ellipse(x, y, r * 0.8, r * 0.8, 40);
  cel(ctx, path(face), { base: "#fbf3e3", shade: "#e6d3bc", shadeDepth: r * 0.1, light });
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r0 = r * (i % 3 === 0 ? 0.56 : 0.64);
    ctx.lineWidth = Math.max(1, r * (i % 3 === 0 ? 0.06 : 0.035));
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r0, y - Math.cos(a) * r0);
    ctx.lineTo(x + Math.sin(a) * r * 0.72, y - Math.cos(a) * r * 0.72);
    ctx.stroke();
  }
  const ha = (hours / 12) * TAU;
  const ma = (hours % 1) * TAU;
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.sin(ha) * r * 0.38, y - Math.cos(ha) * r * 0.38);
  ctx.stroke();
  ctx.strokeStyle = "#b94b2b";
  ctx.lineWidth = Math.max(1, r * 0.055);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.sin(ma) * r * 0.6, y - Math.cos(ma) * r * 0.6);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.07, 0, TAU);
  ctx.fill();
  ctx.restore();
  ink(ctx, rim, { width: Math.max(1.2, r * 0.05), color: INK, seed: "clock", step: Math.max(2, r / 10) });
}

/** Her straw sunhat, in her head space (face centre = origin): wide brim, round crown, an orange ribbon. */
export function drawSunhat(ctx: Ctx, light = -0.75): void {
  const brim = ellipse(0, -70, 132, 30, 48, -0.04);
  const crown: Poly = [[-60, -72], [-60, -98], [-50, -122], [-26, -134], [0, -137], [26, -134], [50, -122], [60, -98], [60, -72]];
  // the brim's underside shadow on the hair is implied by the dark band at the brim's bottom edge
  cel(ctx, path(brim), { base: "#efd49a", shade: "#c49a62", shadeDepth: 12, core: "#a77e4e", coreDepth: 5, rim: "#fff2c8", rimWidth: 3, light });
  ctx.save();
  ctx.clip(path(brim));
  const r = new Rand("hat-straw");
  ctx.strokeStyle = rgba("#b58a55", 0.45);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -70, 70 + i * 7.5, 14 + i * 1.8, -0.04, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 40; i++) flatStroke(ctx, r.range(-125, 125), r.range(-92, -48), r.range(6, 14), 2, r.range(-0.2, 0.2), rgba("#fff3cf", 0.5), r);
  ctx.restore();
  ink(ctx, brim, { width: 2.6, color: INK, light, heavy: 0.8, seed: "hat-brim", step: 3 });
  cel(ctx, smooth(crown, true, 0.8), { base: "#f2da9f", shade: "#c49a62", shadeDepth: 14, rim: "#fff2c8", rimWidth: 3, light });
  // ribbon band and a little bow
  const band: Poly = [[-60, -76], [-61, -92], [0, -95], [61, -92], [60, -76], [0, -72]];
  cel(ctx, smooth(band, true, 0.5), { base: BRAND.orange, shade: "#b94b2b", shadeDepth: 6, rim: "#ffc994", rimWidth: 2, light });
  ink(ctx, band, { width: 1.8, color: INK, seed: "hat-band", step: 3 });
  const bow: Poly = [[34, -84], [52, -98], [56, -76], [34, -84], [44, -64], [28, -66]];
  cel(ctx, path(bow), { base: BRAND.orangeLight, shade: "#b94b2b", shadeDepth: 4, light });
  ink(ctx, bow, { width: 1.6, color: INK, seed: "hat-bow", step: 3 });
  ink(ctx, crown, { width: 2.4, color: INK, light, heavy: 0.8, seed: "hat-crown", step: 3, closed: false });
}

/** A phone held upright (screen towards the camera when `front`, else its back). (x, y) = centre. */
export function drawPhoneUp(ctx: Ctx, x: number, y: number, h: number, rot: number, lit: number, front = true, hearts = 0): void {
  const w = h * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = front ? "#2b2a33" : "#e86e2c";
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, w * 0.18);
  ctx.fill();
  if (front) {
    ctx.fillStyle = mix("#1d1c24", "#fff1dc", lit);
    ctx.beginPath();
    ctx.roundRect(-w / 2 + w * 0.07, -h / 2 + w * 0.07, w * 0.86, h - w * 0.14, w * 0.12);
    ctx.fill();
    if (lit > 0.05) {
      // a post with a heart counter climbing: rows of little hearts
      ctx.fillStyle = rgba("#f1b98a", lit);
      ctx.fillRect(-w * 0.36, -h * 0.4, w * 0.72, w * 0.72);
      for (let i = 0; i < Math.min(9, Math.floor(hearts)); i++) {
        ctx.fillStyle = rgba(i % 3 === 0 ? "#f2606f" : BRAND.orange, lit);
        ctx.fill(heartPath(-w * 0.26 + (i % 3) * w * 0.26, h * 0.12 + Math.floor(i / 3) * w * 0.24, w * 0.18));
      }
    }
  } else {
    ctx.fillStyle = "#1c140d";
    ctx.beginPath();
    ctx.roundRect(-w * 0.36, -h * 0.44, w * 0.32, w * 0.32, w * 0.08);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, w * 0.05);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, w * 0.18);
  ctx.stroke();
  ctx.restore();
}

/** The swing seat: a wooden plank (x, y = top centre of the plank). */
export function drawSwingSeat(ctx: Ctx, x: number, y: number, w: number, light = -0.8): void {
  const h = w * 0.12;
  const top: Poly = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];
  cel(ctx, path(top), { base: "#b07a4e", shade: "#7a4c30", shadeDepth: h * 0.5, rim: "#e0a874", rimWidth: 2, light });
  ink(ctx, top, { width: 2.4, color: INK, seed: "seat", step: 6 });
}

export function drawRope(ctx: Ctx, ax: number, ay: number, bx: number, by: number, width = 5): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 2.5;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = "#d9b98a";
  ctx.lineWidth = width;
  ctx.stroke();
  // twist marks
  ctx.strokeStyle = rgba("#8a6a48", 0.7);
  ctx.lineWidth = 1.2;
  const n = Math.floor(Math.hypot(bx - ax, by - ay) / 14);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    ctx.beginPath();
    ctx.moveTo(px - width * 0.5, py - 3);
    ctx.lineTo(px + width * 0.5, py + 3);
    ctx.stroke();
  }
  ctx.restore();
}
