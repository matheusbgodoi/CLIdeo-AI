/**
 * A hillside town painter: rows of plastered houses with terracotta roofs, windows (some lit), chimneys, shutters
 * and round trees, receding into haze row by row. Lit faces face the low sun (to the right); side faces fall into
 * lilac shade. The layout is a pure function of the row spec, so shots can ask where every window is (for things
 * that fly to or from windows) without repainting.
 */
import { cached, Ctx, Surface } from "./surface";
import { Rand, hashString } from "./random";
import { mix, rgba } from "./color";
import { mottle, streaks } from "./brush";
import { clump, hazed, GREENS, shapes } from "./foliage";
import { ink } from "./cel";
import { Poly } from "./geom";

export interface TownRowSpec {
  key: string;
  /** canvas size */
  w: number;
  h: number;
  /** ground line of the row inside the canvas */
  base: number;
  /** average house width, px */
  scale: number;
  /** 0 = crisp near row, 1 = lost in haze */
  haze: number;
  hazeColor?: string;
  litProb?: number;
  trees?: number;
  ink?: boolean;
  /** height of the band of gardens and trees in front of the row's feet, in house widths (0 = none) */
  greenery?: number;
}

export interface TownWindow {
  x: number;
  y: number;
  w: number;
  h: number;
  lit: boolean;
  house: number;
}

interface House {
  x: number;
  w: number;
  base: number;
  wallH: number;
  roofH: number;
  roof: "hip" | "gable";
  wall: string;
  roofC: string;
  side: number;
  chimney: boolean;
  shutters: string | null;
  door: boolean;
}

const WALLS = ["#f1e2c6", "#f3d3b0", "#efe6cf", "#f6dcc0", "#e9c9a8", "#f4e8d8", "#eed4c4", "#f0d9a8"];
const ROOFS = ["#c4643d", "#b85a38", "#cf7347", "#b4573a", "#c86e45"];
const SHUTTERS = ["#5f8f7f", "#5d7fa0", "#7a9a6a", "#9c6a4a"];

export function townLayout(spec: TownRowSpec): { houses: House[]; windows: TownWindow[]; trees: { x: number; y: number; r: number; front: boolean }[] } {
  const r = new Rand(`town-${spec.key}`);
  const houses: House[] = [];
  const windows: TownWindow[] = [];
  const trees: { x: number; y: number; r: number; front: boolean }[] = [];
  const S = spec.scale;
  let x = -S * 0.6;
  while (x < spec.w + S * 0.3) {
    const w = S * r.range(0.7, 1.35);
    const h: House = {
      x,
      w,
      base: spec.base + r.range(-0.12, 0.12) * S,
      wallH: S * r.range(0.55, 1.05),
      roofH: S * r.range(0.24, 0.4),
      roof: r.chance(0.7) ? "hip" : "gable",
      wall: r.pick(WALLS),
      roofC: r.pick(ROOFS),
      side: S * r.range(0.1, 0.22),
      chimney: r.chance(0.35),
      shutters: r.chance(0.45) ? r.pick(SHUTTERS) : null,
      door: r.chance(0.5),
    };
    houses.push(h);
    const cols = Math.max(1, Math.round(w / (S * 0.36)));
    const rows = Math.max(1, Math.round(h.wallH / (S * 0.4)));
    const ww = S * 0.12;
    const wh = S * 0.17;
    for (let ry = 0; ry < rows; ry++) {
      for (let cx = 0; cx < cols; cx++) {
        if (h.door && ry === rows - 1 && cx === Math.floor(cols / 2)) continue;
        const wx = x + (w * (cx + 0.5)) / cols - ww / 2;
        const wy = h.base - h.wallH + (h.wallH * (ry + 0.42)) / rows - wh / 2;
        windows.push({ x: wx, y: wy, w: ww, h: wh, lit: r.chance(spec.litProb ?? 0.3), house: houses.length - 1 });
      }
    }
    if (r.chance(spec.trees ?? 0.35)) trees.push({ x: x + w + r.range(-0.1, 0.25) * S, y: spec.base + r.range(-0.05, 0.1) * S, r: S * r.range(0.3, 0.5), front: r.chance(0.4) });
    x += w * r.range(0.82, 1.08);
  }
  return { houses, windows, trees };
}

export function townRow(spec: TownRowSpec): Surface {
  return cached(`town:${spec.key}:${spec.w}x${spec.h}:${spec.haze}`, spec.w, spec.h, (ctx) => paintRow(ctx, spec));
}

function paintRow(ctx: Ctx, spec: TownRowSpec): void {
  const lay = townLayout(spec);
  const S = spec.scale;
  const pal = hazed(GREENS, Math.min(0.85, spec.haze * 0.8 + 0.1), spec.hazeColor ?? "#b9c6b8");
  const drawTree = (t: { x: number; y: number; r: number }, i: number) => {
    const d = Math.round(t.r * 2.4);
    const c = clump({ key: `${spec.key}-tree-${i}`, w: d, h: d, spheres: shapes.crown(d / 2, d / 2, t.r, `${spec.key}-tree-${i}`, 5), palette: pal, leaf: Math.max(5, S * 0.07) });
    ctx.fillStyle = mix("#5a3a2a", spec.hazeColor ?? "#b9c6b8", spec.haze * 0.6);
    ctx.fillRect(t.x - S * 0.02, t.y - t.r * 0.6, S * 0.04, t.r * 0.7);
    ctx.drawImage(c, t.x - d / 2, t.y - t.r * 0.6 - d * 0.62);
  };
  lay.trees.forEach((t, i) => !t.front && drawTree(t, i));
  const order = lay.houses.map((h, i) => ({ h, i })).sort((a, b) => a.h.base - b.h.base);
  for (const { h, i } of order) paintHouse(ctx, h, i, lay.windows.filter((w) => w.house === i), spec);
  lay.trees.forEach((t, i) => t.front && drawTree(t, i));
  // gardens and trees in front of the row's feet: the hillside is lush between the rows
  const gb = spec.greenery ?? 0;
  if (gb > 0) {
    const top = spec.base - S * 0.12;
    const band = clump({
      key: `${spec.key}-gardens`, w: spec.w, h: spec.h,
      spheres: shapes.canopy(-S * 0.3, spec.w + S * 0.3, spec.h + S * 0.3, top, `${spec.key}-gardens`, S * 0.32),
      palette: pal, leaf: Math.max(4, S * 0.075), flowers: Math.round(spec.w / 40),
    });
    ctx.drawImage(band, 0, 0);
  }
  // aerial perspective
  if (spec.haze > 0) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = rgba(spec.hazeColor ?? "#e9dcc0", spec.haze);
    ctx.fillRect(0, 0, spec.w, spec.h);
    ctx.globalCompositeOperation = "source-over";
  }
}

function paintHouse(ctx: Ctx, h: House, i: number, wins: TownWindow[], spec: TownRowSpec): void {
  const S = spec.scale;
  const top = h.base - h.wallH;
  const sideC = mix(h.wall, "#a68ea6", 0.5);
  const lw = Math.max(0.8, S * 0.012);
  const seed = hashString(`${spec.key}-h${i}`);
  // side face (left, in shade)
  const side: Poly = [[h.x - h.side, top + h.side * 0.35], [h.x, top], [h.x, h.base], [h.x - h.side, h.base - h.side * 0.1]];
  ctx.fillStyle = sideC;
  ctx.beginPath();
  side.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
  // front wall
  ctx.save();
  ctx.beginPath();
  ctx.rect(h.x, top, h.w, h.wallH);
  ctx.fillStyle = h.wall;
  ctx.fill();
  ctx.clip();
  mottle(ctx, h.x, top, h.w, h.wallH, mix(h.wall, "#c9a58a", 0.5), 0.18, S * 0.25, seed);
  streaks(ctx, h.x, top, h.w, h.wallH, "#fff6e4", mix(h.wall, "#9a7a6a", 0.4), 0.12, seed + 1, Math.PI / 2, 0.6);
  // warm grade from the sun side
  const g = ctx.createLinearGradient(h.x, 0, h.x + h.w, 0);
  g.addColorStop(0, rgba("#b48a8a", 0.14));
  g.addColorStop(1, rgba("#ffd7a0", 0.18));
  ctx.fillStyle = g;
  ctx.fillRect(h.x, top, h.w, h.wallH);
  // eave shadow
  ctx.fillStyle = rgba("#7a5a62", 0.35);
  ctx.fillRect(h.x, top, h.w, S * 0.06);
  ctx.restore();
  // windows
  for (const w of wins) {
    if (h.shutters) {
      ctx.fillStyle = h.shutters;
      ctx.fillRect(w.x - w.w * 0.42, w.y, w.w * 0.4, w.h);
      ctx.fillRect(w.x + w.w * 1.02, w.y, w.w * 0.4, w.h);
    }
    ctx.fillStyle = w.lit ? "#ffd98a" : mix("#4f3a40", "#6a5560", 0.3);
    ctx.fillRect(w.x, w.y, w.w, w.h);
    if (w.lit) {
      ctx.fillStyle = rgba("#fff3c8", 0.8);
      ctx.fillRect(w.x + w.w * 0.15, w.y + w.h * 0.15, w.w * 0.3, w.h * 0.55);
    } else {
      ctx.fillStyle = rgba("#ffe7c0", 0.25);
      ctx.fillRect(w.x + w.w * 0.55, w.y, w.w * 0.12, w.h);
    }
    ctx.fillStyle = mix(h.wall, "#ffffff", 0.5);
    ctx.fillRect(w.x - w.w * 0.12, w.y + w.h, w.w * 1.24, Math.max(1, S * 0.02));
  }
  if (h.door) {
    const dw = S * 0.14;
    const dh = S * 0.26;
    ctx.fillStyle = "#6b4630";
    ctx.fillRect(h.x + h.w / 2 - dw / 2, h.base - dh, dw, dh);
  }
  // roof
  const ov = S * 0.06;
  const rTop = top - h.roofH;
  let roof: Poly;
  if (h.roof === "hip") {
    roof = [[h.x - ov - h.side, top + h.side * 0.35], [h.x - ov, top + S * 0.02], [h.x + h.w + ov, top + S * 0.02], [h.x + h.w - h.roofH * 0.9, rTop], [h.x + h.roofH * 0.6 - h.side * 0.5, rTop]];
  } else {
    roof = [[h.x - ov - h.side, top + h.side * 0.35], [h.x - ov, top + S * 0.02], [h.x + h.w + ov, top + S * 0.02], [h.x + h.w / 2, rTop - h.roofH * 0.3], [h.x + h.w / 2 - h.side, rTop - h.roofH * 0.2]];
  }
  ctx.save();
  ctx.beginPath();
  roof.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fillStyle = h.roofC;
  ctx.fill();
  ctx.clip();
  // the slope facing away from the sun
  ctx.fillStyle = mix(h.roofC, "#5e2a2a", 0.38);
  ctx.beginPath();
  ctx.moveTo(h.x - ov - h.side, top + h.side * 0.35);
  ctx.lineTo(roof[roof.length - 1][0], roof[roof.length - 1][1]);
  ctx.lineTo(roof[roof.length - 1][0] + S * 0.06, rTop + h.roofH * 0.5);
  ctx.lineTo(h.x - ov + S * 0.02, top + S * 0.02);
  ctx.closePath();
  ctx.fill();
  // tile rows
  ctx.strokeStyle = rgba(mix(h.roofC, "#4e2020", 0.45), 0.7);
  ctx.lineWidth = Math.max(0.7, S * 0.012);
  const step = Math.max(2.5, S * 0.05);
  for (let y = rTop - h.roofH; y < top + S * 0.05; y += step) {
    ctx.beginPath();
    ctx.moveTo(h.x - h.side - ov, y);
    ctx.lineTo(h.x + h.w + ov, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.5;
  for (let x = h.x - h.side; x < h.x + h.w + ov; x += step * 1.4) {
    ctx.beginPath();
    ctx.moveTo(x, rTop - h.roofH);
    ctx.lineTo(x + S * 0.02, top + S * 0.05);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // sunlit ridge/edge
  ctx.strokeStyle = rgba("#ffc890", 0.8);
  ctx.lineWidth = Math.max(1, S * 0.02);
  ctx.beginPath();
  ctx.moveTo(roof[2][0], roof[2][1]);
  ctx.lineTo(roof[3][0], roof[3][1]);
  ctx.stroke();
  ctx.restore();
  if (h.chimney) {
    const cx = h.x + h.w * 0.68;
    const cw = S * 0.08;
    ctx.fillStyle = mix(h.wall, "#c09080", 0.3);
    ctx.fillRect(cx, rTop - S * 0.08, cw, h.roofH * 0.6);
    ctx.fillStyle = h.roofC;
    ctx.fillRect(cx - cw * 0.2, rTop - S * 0.1, cw * 1.4, S * 0.03);
  }
  // warm rim down the sunlit corner
  ctx.fillStyle = rgba("#fff0cc", 0.55);
  ctx.fillRect(h.x + h.w - Math.max(1, S * 0.02), top, Math.max(1, S * 0.02), h.wallH);
  if (spec.ink) {
    const front: Poly = [[h.x, top], [h.x + h.w, top], [h.x + h.w, h.base], [h.x, h.base]];
    ink(ctx, front, { width: lw, color: "#5a3a2c", vary: 0.2, seed, step: 4, alpha: 0.7 });
    ink(ctx, roof, { width: lw, color: "#5a2a20", vary: 0.2, seed: seed + 3, step: 4, alpha: 0.7 });
  }
}

/** Window centre in row-canvas coordinates. */
export const windowCentre = (w: TownWindow): [number, number] => [w.x + w.w / 2, w.y + w.h / 2];
