/**
 * Shot 5 (17–20.5 s): wide over the golden town, later in the afternoon. Her posts arrive one after another: each
 * paper bird lands at a lit window, a small silhouette lifts its arms and a heart pops — people liking, all over town,
 * while she is away. (Built on the first film's delivery shot, new timing and rows.)
 */
import {
  Ctx, camAt, plane, ease, span, toScreen, glow, heartPop, Rand, TownRowSpec, townLayout, mistBand, drawDeck,
  clump, shapes, drawClump, godRays, motes, Cam, snoise1, hangingStrand, twinkle,
} from "../../../lib/anime";
import { drawBird } from "../../keymatic-anime/cast/props";
import { ShotPainter } from "../../keymatic-anime/shots/types";
import { W, H, goldenSky, goldenDeck, farHills, rowCanvas, distantBirds, rowMist } from "../../keymatic-anime/shots/sets";

type Row = TownRowSpec & { k: number; y: number };
const ROWS: Row[] = [
  { key: "t-a", w: 1400, h: 260, base: 180, scale: 66, haze: 0.45, litProb: 0.3, trees: 0.45, greenery: 1, k: 0.8, y: 780 },
  { key: "t-b", w: 1400, h: 360, base: 250, scale: 104, haze: 0.3, litProb: 0.35, trees: 0.4, greenery: 1, k: 0.87, y: 930 },
  { key: "t-c", w: 1450, h: 520, base: 380, scale: 165, haze: 0.15, litProb: 0.4, trees: 0.4, greenery: 1, k: 0.95, y: 1180, ink: true },
  { key: "t-d", w: 1500, h: 900, base: 680, scale: 320, haze: 0.03, litProb: 0.5, trees: 0.4, greenery: 1, k: 1.05, y: 1700, ink: true },
];

interface Delivery {
  row: number;
  win: { x: number; y: number; w: number; h: number };
  arrive: number;
  hero: boolean;
  from: [number, number];
}

/** Film-time arrival of each hero bird (sound: soft receipt chime + paper flutter). */
export const A5_ARRIVALS = [17.55, 17.9, 18.22, 18.52, 18.8, 19.06, 19.3, 19.52];

let DL: Delivery[] | null = null;
function deliveries(): Delivery[] {
  if (DL) return DL;
  const r = new Rand("a5");
  const pick = (ri: number, n: number, xMin: number, xMax: number) => {
    const row = ROWS[ri];
    const wins = townLayout(row).windows.filter((w) => w.lit && w.x - 160 > xMin && w.x - 160 < xMax);
    const chosen: typeof wins = [];
    for (let tries = 0; tries < 200 && chosen.length < Math.min(n, wins.length); tries++) {
      const w = wins[Math.floor(r.next() * wins.length)];
      if (!chosen.includes(w)) chosen.push(w);
    }
    return chosen.map((w) => ({ row: ri, win: { x: w.x - 160, y: row.y - row.base + w.y, w: w.w, h: w.h } }));
  };
  const heroes = [...pick(3, 5, 40, 1000), ...pick(2, 3, 120, 950)].sort((a, b) => a.win.x - b.win.x);
  const out: Delivery[] = heroes.map((h, i) => ({ ...h, arrive: A5_ARRIVALS[i % A5_ARRIVALS.length], hero: true, from: [-120 + r.range(-40, 40), 120 + r.range(0, 260)] as [number, number] }));
  for (const h of [...pick(1, 8, 0, 1100), ...pick(0, 8, 0, 1100)]) out.push({ ...h, arrive: 17.4 + r.range(0, 2.8), hero: false, from: [-80, 200 + r.range(0, 200)] });
  DL = out;
  return out;
}

function windowFigure(ctx: Ctx, x: number, y: number, w: number, h: number, cheer: number): void {
  const c = "#5b3b3a";
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = c;
  const hx = x + w * 0.5;
  const hy = y + h * 0.42 - cheer * h * 0.06;
  ctx.beginPath();
  ctx.arc(hx, hy, w * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx, y + h * 0.95, w * 0.38, h * 0.32, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  if (cheer > 0) {
    ctx.strokeStyle = c;
    ctx.lineWidth = Math.max(1.5, w * 0.12);
    ctx.lineCap = "round";
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + sd * w * 0.25, y + h * 0.7);
      ctx.lineTo(hx + sd * w * (0.25 + 0.15 * cheer), y + h * (0.7 - 0.45 * cheer));
      ctx.stroke();
    }
  }
  ctx.restore();
}

export const a5: ShotPainter = (ctx: Ctx, env) => {
  const { t, T } = env;
  const cam: Cam = camAt(t, { x: [[0, 70], [3.5, -40, ease.inOutSine]], y: [[0, -20], [3.5, 30, ease.inOutSine]], zoom: [[0, 1.0], [3.5, 1.06, ease.inOutSine]] });
  plane(ctx, cam, 0.3, W, H, () => ctx.drawImage(goldenSky(), -160, -650 + 120));
  plane(ctx, cam, 0.42, W, H, () => drawDeck(ctx, goldenDeck(), T, -160, -650 + 120));
  const [sx, sy] = toScreen(cam, 0.3, W, H, 900, 860);
  glow(ctx, sx, sy, 900, "#fff4d2", 0.5);
  plane(ctx, cam, 0.45, W, H, () => distantBirds(ctx, t, 300, 260, 30, 7, "a5-birds", 7));
  plane(ctx, cam, 0.7, W, H, () => {
    ctx.drawImage(farHills("deliv5", 1400, 260), -160, 650);
    ctx.globalAlpha = 0.8;
    ctx.drawImage(mistBand("deliv5-hills", 1400, 200), -160, 700);
    ctx.globalAlpha = 1;
  });
  const dl = deliveries();
  ROWS.forEach((row, ri) => {
    plane(ctx, cam, row.k, W, H, () => {
      ctx.drawImage(rowCanvas(row), -160, row.y - row.base);
      rowMist(ctx, row.y + 10, row.scale * 0.6, 0.3 - ri * 0.06);
      for (const d of dl) {
        if (d.row !== ri) continue;
        const cheer = ease.outBack(span(T, d.arrive, d.arrive + 0.25)) * (1 - span(T, d.arrive + 1.1, d.arrive + 1.5));
        const flare = Math.max(0, 1 - Math.abs(T - d.arrive - 0.05) / 0.35);
        if (flare > 0) glow(ctx, d.win.x + d.win.w / 2, d.win.y + d.win.h / 2, d.win.w * 3, "#ffd27a", 0.7 * flare);
        windowFigure(ctx, d.win.x, d.win.y, d.win.w, d.win.h, cheer);
      }
    });
  });
  godRays(ctx, { x: sx, y: sy, dir: -2.6, spread: 1.2, length: 1700, count: 12, seed: "a5-rays", t: T, alpha: 0.09 });
  // birds
  for (const d of dl) {
    const row = ROWS[d.row];
    const target = toScreen(cam, row.k, W, H, d.win.x + d.win.w / 2, d.win.y + d.win.h / 2);
    const dur = d.hero ? 1.3 : 1.1;
    const p = span(T, d.arrive - dur, d.arrive);
    if (p <= 0) continue;
    const pop = span(T, d.arrive, d.arrive + 0.9);
    if (p >= 1) {
      const zs = 1 + (cam.zoom - 1) * row.k;
      heartPop(ctx, target[0], target[1] - d.win.h * zs * 0.9, d.hero ? 56 : 20, pop);
      if (d.hero) twinkle(ctx, target[0] + 34, target[1] - d.win.h * zs, 16, Math.sin(Math.PI * Math.min(1, pop * 2)));
      continue;
    }
    const e = ease.inOutSine(p);
    const cx = (d.from[0] + target[0]) / 2 + 120;
    const cy = Math.min(d.from[1], target[1]) - 160;
    const u = 1 - e;
    const x = u * u * d.from[0] + 2 * u * e * cx + e * e * target[0] + snoise1(T * 2 + d.arrive, 1) * 8;
    const y = u * u * d.from[1] + 2 * u * e * cy + e * e * target[1];
    const size = (d.hero ? 112 : 34) * (1 - Math.max(0, (p - 0.85) / 0.15) * 0.7);
    drawBird(ctx, x, y, size, T * 13 + d.arrive * 5, 1, d.hero ? 1.1 : 0.8, 1, (target[1] - d.from[1]) * 0.0004);
  }
  // foreground framing: branches from the top left, bushes along the bottom
  plane(ctx, cam, 1.35, W, H, () => {
    const deep = { deep: "#16301f", shade: "#21432c", mid: "#2f5b3d", light: "#4f8a4a", sun: "#8fb552", glint: "#cbd96c" };
    // a branch reaching in from the left edge, carrying the leaves
    ctx.strokeStyle = "#3a2a22";
    ctx.lineCap = "round";
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(-200, 160);
    ctx.quadraticCurveTo(80, 60, 330, 40);
    ctx.stroke();
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(60, 95);
    ctx.quadraticCurveTo(160, 150, 260, 140);
    ctx.stroke();
    const top = clump({ key: "a5-top", w: 700, h: 360, spheres: shapes.canopy(100, 600, 200, 40, "a5-top", 95), palette: deep, leaf: 24 });
    drawClump(ctx, top, 160, 40, 1);
    for (let i = 0; i < 6; i++) hangingStrand(ctx, -40 + i * 50, 80, 150 + (i % 3) * 70, 24, deep, `a5-str-${i}`, snoise1(T * 0.6, 4) * 0.4);
    const bot = clump({ key: "a5-bot", w: 1400, h: 380, spheres: shapes.canopy(-50, 1450, 420, 110, "a5-bot", 110), palette: deep, leaf: 26, flowers: 20 });
    ctx.drawImage(bot, -160, 1640);
  });
  motes(ctx, { seed: "a5-motes", count: 40, x: 0, y: 500, w: W, h: 1200, t: T, size: [1.2, 3], alpha: 0.6 });
  return { sunX: sx / W, sunY: sy / H, bloom: 0.45 };
};
