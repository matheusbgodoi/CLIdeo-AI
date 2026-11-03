/**
 * Shared sets for the Keymatic film: the golden sky and its cloud deck, the hillside town rows, the rooftop
 * glasshouse (her plant and ceramics studio) and small helpers used by several shots.
 */
import {
  Ctx, Surface, cached, sky, cloudDeck, BandPlacement, townRow, townLayout, TownRowSpec, GOLD, mix, rgba,
  clump, shapes, hazed, GREENS, mottle, streaks, ink, Poly, Rand, TAU, glow, flatStroke, path,
} from "../../../lib/anime";

export const W = 1080;
export const H = 1920;

/** The tall golden sky used by the opening tilt, the city wide and the final tilt-up (rest coords y −600 … 1950). */
export function goldenSky(): Surface {
  return sky({
    key: "golden",
    w: 1400,
    h: 2600,
    stops: [
      [0, "#6a99b0"],
      [0.22, "#8fb5bd"],
      [0.42, "#c9d6c4"],
      [0.6, "#f1e3b6"],
      [0.78, "#f8cf97"],
      [0.9, "#f7d6a0"],
      [1, "#f6dcae"],
    ],
    sunX: 1030,
    sunY: 1880,
    sunR: 1500,
  });
}

/** Cloud bands in sky coordinates (draw the deck with the same offset as the sky). */
export function goldenDeck(): BandPlacement[] {
  return cloudDeck("golden-deck", 1400, [
    { y: 140, h: 140, count: 2, len: [600, 980], haze: 0.0, warmth: 0.1, drift: 7 },
    { y: 520, h: 115, count: 2, len: [520, 900], haze: 0.04, warmth: 0.25, drift: 5.5 },
    { y: 860, h: 96, count: 3, len: [360, 760], haze: 0.08, warmth: 0.45, drift: 4.5 },
    { y: 1130, h: 76, count: 3, len: [280, 620], haze: 0.14, warmth: 0.65, drift: 3.6 },
    { y: 1350, h: 58, count: 4, len: [220, 480], haze: 0.22, warmth: 0.85, drift: 2.8 },
  ]);
}

/** Far hills: two soft blue-green silhouettes with dab texture, painted once. */
export function farHills(key: string, w: number, h: number): Surface {
  return cached(`hills:${key}:${w}x${h}`, w, h, (ctx) => {
    const r = new Rand(key);
    const layers = [
      { top: 0.15, amp: 0.12, col: "#a9bfbd", dab: "#bfd0c6" },
      { top: 0.4, amp: 0.14, col: "#93ad9f", dab: "#b3c7a8" },
    ];
    for (const L of layers) {
      const pts: Poly = [[0, h]];
      for (let x = 0; x <= w; x += 8) {
        const y = h * L.top + Math.sin(x * 0.004 + r.next() * 0.02) * h * L.amp + Math.sin(x * 0.011) * h * L.amp * 0.4;
        pts.push([x, y]);
      }
      pts.push([w, h]);
      ctx.fillStyle = L.col;
      ctx.fill(path(pts));
      ctx.save();
      ctx.clip(path(pts));
      for (let i = 0; i < (w * h) / 180; i++) {
        ctx.globalAlpha = r.range(0.15, 0.4);
        flatStroke(ctx, r.next() * w, r.next() * h, r.range(10, 30), r.range(4, 9), r.range(-0.3, 0.3), r.chance(0.5) ? L.dab : mix(L.col, "#7f9a90", 0.5), r);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba("#f3dcb4", 0.35));
    g.addColorStop(1, rgba("#f3dcb4", 0.05));
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Rows of the town for the opening; `y` is the rest-frame ground line, the canvas is drawn at (−160, y − base). */
export const OPEN_ROWS: (TownRowSpec & { k: number; y: number })[] = [
  { key: "o-a", w: 1400, h: 175, base: 120, scale: 44, haze: 0.6, litProb: 0.2, trees: 0.5, greenery: 1, k: 0.8, y: 710 },
  { key: "o-b", w: 1400, h: 225, base: 160, scale: 62, haze: 0.46, litProb: 0.25, trees: 0.45, greenery: 1, k: 0.86, y: 800 },
  { key: "o-c", w: 1400, h: 300, base: 215, scale: 88, haze: 0.32, litProb: 0.3, trees: 0.4, greenery: 1, k: 0.92, y: 905 },
  { key: "o-d", w: 1400, h: 400, base: 290, scale: 124, haze: 0.17, litProb: 0.35, trees: 0.35, greenery: 1, k: 1.0, y: 1040, ink: true },
  { key: "o-e", w: 1500, h: 520, base: 380, scale: 185, haze: 0.07, litProb: 0.35, trees: 0.45, greenery: 1, k: 1.06, y: 1250, ink: true },
];

export function rowCanvas(spec: TownRowSpec): Surface {
  return townRow(spec);
}

/** Lit windows of a row in rest coords (row drawn at x −160 and its base aligned to y + spec.base). */
export function litWindows(spec: TownRowSpec & { y: number }): [number, number][] {
  return townLayout(spec)
    .windows.filter((w) => w.lit)
    .map((w) => [w.x + w.w / 2 - 160, spec.y - spec.base + w.y + w.h / 2] as [number, number]);
}

/** The rooftop glasshouse seen from outside: cream iron frame, glass full of plants and warm light, open vent. */
export function glasshouse(key: string, w = 640, h = 660, vent = true): Surface {
  return cached(`glasshouse:${key}:${w}x${h}:${vent}`, w, h, (ctx) => paintGlasshouse(ctx, w, h, vent));
}

/** Where the open roof vent is, in glasshouse-canvas coords (things fly in and out there). */
export const VENT: [number, number] = [455, 205];

function paintGlasshouse(ctx: Ctx, w: number, h: number, withVent: boolean): void {
  const frame = "#f2e7d3";
  const inkC = "#4a3024";
  const x0 = 40;
  const x1 = w - 40;
  const wallTop = 300;
  const kneeTop = h - 110;
  const apex: [number, number] = [w / 2, 110];
  // interior: warm light and plants behind the glass
  ctx.save();
  const glassPoly: Poly = [[x0, kneeTop], [x0, wallTop], apex, [x1, wallTop], [x1, kneeTop]];
  ctx.clip(path(glassPoly));
  const g = ctx.createLinearGradient(0, apex[1], 0, kneeTop);
  g.addColorStop(0, "#9fc0bb");
  g.addColorStop(0.4, "#d9d6b0");
  g.addColorStop(1, "#ffc977");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * 0.45, kneeTop - 60, 300, "#ffc46a", 0.75);
  const pal = { deep: "#1f3d2a", shade: "#2c5538", mid: "#477f45", light: "#7da94c", sun: "#c3cf62", glint: "#e9ec9a" };
  const plants = [
    { x: 120, y: kneeTop - 30, w: 170, h: 200 },
    { x: 300, y: kneeTop - 10, w: 150, h: 150 },
    { x: 470, y: kneeTop - 40, w: 200, h: 240 },
    { x: 220, y: 330, w: 110, h: 130 },
  ];
  plants.forEach((p, i) => {
    const c = clump({ key: `gh-${i}`, w: p.w, h: p.h, spheres: shapes.bush(p.w / 2, p.h - 4, p.w * 0.85, p.h * 0.9, `gh-${i}`, 5), palette: pal, leaf: 11, flowers: 6 });
    ctx.drawImage(c, p.x - p.w / 2, p.y - p.h);
  });
  // hanging plant strands from the ridge
  ctx.restore();
  // glass sheen
  ctx.save();
  ctx.clip(path(glassPoly));
  ctx.fillStyle = rgba("#ffffff", 0.16);
  for (const [sx, sw] of [[110, 60], [190, 22], [400, 80], [500, 26]] as [number, number][]) {
    ctx.beginPath();
    ctx.moveTo(sx, wallTop - 140);
    ctx.lineTo(sx + sw, wallTop - 140);
    ctx.lineTo(sx + sw - 160, kneeTop);
    ctx.lineTo(sx - 160, kneeTop);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = rgba("#7fa8a6", 0.16);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  // frame bars
  const bar = (ax: number, ay: number, bx: number, by: number, wd: number) => {
    ctx.strokeStyle = inkC;
    ctx.lineWidth = wd + 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = frame;
    ctx.lineWidth = wd;
    ctx.stroke();
  };
  const cols = 7;
  for (let i = 0; i <= cols; i++) {
    const x = x0 + ((x1 - x0) * i) / cols;
    bar(x, kneeTop, x, wallTop, i === 0 || i === cols ? 16 : 9);
    const t = Math.abs(x - apex[0]) / (apex[0] - x0);
    bar(x, wallTop, x, wallTop - (wallTop - apex[1]) * (1 - t), 7);
  }
  bar(x0, 380, x1, 380, 8);
  bar(x0, wallTop, x1, wallTop, 13);
  bar(x0 - 8, wallTop + 4, apex[0], apex[1], 15);
  bar(apex[0], apex[1], x1 + 8, wallTop + 4, 15);
  if (withVent) {
    // the open vent on the right slope: a pane propped up over a warm opening
    const vx = VENT[0];
    const vy = VENT[1];
    const opening: Poly = [[vx - 46, vy + 30], [vx + 26, vy - 12], [vx + 52, vy + 18], [vx - 20, vy + 62]];
    const og = ctx.createLinearGradient(vx, vy - 12, vx, vy + 62);
    og.addColorStop(0, "#7a4a32");
    og.addColorStop(1, "#d9955a");
    ctx.fillStyle = og;
    ctx.fill(path(opening));
    const pane: Poly = [[vx - 46, vy + 30], [vx + 26, vy - 12], [vx + 16, vy - 58], [vx - 56, vy - 16]];
    ctx.fillStyle = rgba("#a9c9c4", 0.75);
    ctx.fill(path(pane));
    ctx.strokeStyle = inkC;
    ctx.lineWidth = 7;
    ctx.stroke(path(pane));
    ctx.strokeStyle = frame;
    ctx.lineWidth = 4;
    ctx.stroke(path(pane));
  }
  ctx.fillStyle = frame;
  ctx.beginPath();
  ctx.arc(apex[0], apex[1] - 10, 10, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = inkC;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // knee wall with terracotta coping
  const knee: Poly = [[x0 - 14, kneeTop], [x1 + 14, kneeTop], [x1 + 14, h], [x0 - 14, h]];
  ctx.save();
  ctx.fillStyle = GOLD.plaster;
  ctx.fill(path(knee));
  ctx.clip(path(knee));
  mottle(ctx, x0, kneeTop, x1 - x0, 110, "#d9bf9e", 0.25, 30, "gh-knee");
  streaks(ctx, x0, kneeTop, x1 - x0, 110, "#fff7e6", "#b89a86", 0.15, "gh-knee-s", Math.PI / 2, 0.8);
  const kg = ctx.createLinearGradient(x0, 0, x1, 0);
  kg.addColorStop(0, rgba("#9f8aa0", 0.35));
  kg.addColorStop(1, rgba("#ffd6a0", 0.2));
  ctx.fillStyle = kg;
  ctx.fillRect(0, kneeTop, w, 110);
  ctx.restore();
  ctx.fillStyle = GOLD.terracotta;
  ctx.fillRect(x0 - 20, kneeTop - 14, x1 - x0 + 40, 18);
  ctx.fillStyle = GOLD.terracottaLight;
  ctx.fillRect(x0 - 20, kneeTop - 14, x1 - x0 + 40, 5);
  ink(ctx, knee, { width: 2.2, color: inkC, seed: "gh-knee-ink", step: 5 });
}

/** A flock of distant real birds (dark V marks) — life in the sky. */
export function distantBirds(ctx: Ctx, t: number, x0: number, y0: number, vx: number, n: number, seed: string, size = 7): void {
  const r = new Rand(seed);
  ctx.save();
  ctx.strokeStyle = "#4a3a3c";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    const ox = r.range(-90, 90);
    const oy = r.range(-40, 40);
    const ph = r.range(0, TAU);
    const sp = r.range(0.9, 1.1);
    const x = x0 + ox + vx * t * sp;
    const y = y0 + oy + Math.sin(t * 1.3 + ph) * 4;
    const f = Math.sin(t * 11 * sp + ph);
    const s = size * r.range(0.7, 1.2);
    ctx.lineWidth = Math.max(1.2, s * 0.22);
    ctx.beginPath();
    ctx.moveTo(x - s, y - f * s * 0.6);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.1, x, y + s * 0.15);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.1, x + s, y - f * s * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

/** A sky-only vignette of mist lying over rows (draw between town rows). */
export function rowMist(ctx: Ctx, y: number, h: number, alpha: number, color = "#f3dfba"): void {
  const g = ctx.createLinearGradient(0, y - h, 0, y + h * 0.3);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.7, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-300, y - h, W + 600, h * 1.3);
}
