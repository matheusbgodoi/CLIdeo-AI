/**
 * Shot 1 (0–3 s): golden sky with painted cloud bands; the camera tilts down (multiplane) over the hillside town to
 * the rooftop glasshouse. From 0.25 s glowing paper notes rise from windows across the town and drift into the
 * glasshouse's open vent like fireflies.
 */
import {
  Ctx, camAt, plane, toScreen, ease, drawDeck, mistBand, glow, godRays, motes, clump, shapes, GREENS, drawClump,
  hazed, Rand, span, cached, mottle, streaks, rgba, GOLD, hangingStrand, snoise1, Cam, ivy,
} from "../../../lib/anime";
import { drawNote, NoteKind } from "../cast/props";
import { ShotPainter } from "./types";
import { W, H, goldenSky, goldenDeck, farHills, OPEN_ROWS, rowCanvas, litWindows, glasshouse, VENT, distantBirds, rowMist } from "./sets";

const GH = { x: 190, y: 930, k: 1.12, s: 1.18 };
const TILT = 1150;

/** Event times (s, film time = shot time here) for sound: first notes, the notes reaching the vent. */
export const S1_EVENTS = { firstNotes: 0.25, tiltSettle: 2.6 };

interface Flight {
  from: [number, number];
  k: number;
  t0: number;
  dur: number;
  kind: NoteKind;
  wob: number;
}

let FLIGHTS: Flight[] | null = null;
function flights(): Flight[] {
  if (FLIGHTS) return FLIGHTS;
  const r = new Rand("s1-flights");
  const out: Flight[] = [];
  const pools = OPEN_ROWS.slice(1).map((row) => ({ row, wins: litWindows(row).filter(([x]) => x > -40 && x < W + 40) }));
  for (let i = 0; i < 26; i++) {
    const pool = pools[i % pools.length];
    if (!pool.wins.length) continue;
    const from = pool.wins[Math.floor(r.next() * pool.wins.length)];
    out.push({ from, k: pool.row.k, t0: 0.25 + (i / 26) * 2.1 + r.range(-0.08, 0.08), dur: r.range(1.5, 2.2), kind: r.chance(0.55) ? "heart" : "bubble", wob: r.range(0, 10) });
  }
  FLIGHTS = out;
  return out;
}

function terrace(): HTMLCanvasElement {
  return cached("s1-terrace", 1500, 700, (ctx, w, h) => {
    ctx.fillStyle = "#c98f66";
    ctx.fillRect(0, 60, w, h);
    mottle(ctx, 0, 60, w, h, "#a8694a", 0.3, 60, "terr");
    streaks(ctx, 0, 60, w, h, "#f2c49a", "#8a5038", 0.2, "terr-s", 0, 0.8);
    // tile joints receding
    ctx.strokeStyle = rgba("#7a4630", 0.45);
    ctx.lineWidth = 2;
    for (let y = 90; y < h; y += 40 + (y - 60) * 0.25) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // the parapet at the far edge
    ctx.fillStyle = "#efdcbc";
    ctx.fillRect(0, 0, w, 66);
    ctx.fillStyle = GOLD.terracotta;
    ctx.fillRect(0, 0, w, 14);
    ctx.fillStyle = GOLD.terracottaLight;
    ctx.fillRect(0, 0, w, 4);
    ctx.fillStyle = rgba("#9c7f90", 0.35);
    ctx.fillRect(0, 50, w, 16);
  });
}

function trunk(): HTMLCanvasElement {
  return cached("s1-trunk", 200, 3900, (ctx, w, h) => {
    const outline = new Path2D();
    outline.moveTo(50, 0);
    outline.bezierCurveTo(30, h * 0.3, 70, h * 0.6, 40, h);
    outline.lineTo(w, h);
    outline.lineTo(w, 0);
    outline.closePath();
    ctx.fillStyle = "#3b2a22";
    ctx.fill(outline);
    ctx.save();
    ctx.clip(outline);
    streaks(ctx, 0, 0, w, h, "#6b4c3a", "#24170f", 0.55, "s1-bark", Math.PI / 2, 2.2);
    mottle(ctx, 0, 0, w, h, "#2f5b3d", 0.35, 40, "s1-moss");
    ctx.fillStyle = rgba("#e8a868", 0.5);
    ctx.fillRect(0, 0, 70, h);
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const y0 = 400 + i * 600;
      ivy(ctx, [[70, y0], [110, y0 - 120], [80, y0 - 260], [120, y0 - 400]], 26, ["#21432c", "#2f5b3d", "#4f8a4a"], `s1-ivy-${i}`);
    }
  });
}

export const s1: ShotPainter = (ctx: Ctx, env) => {
  const { t } = env;
  const cam: Cam = camAt(t, {
    y: [[0, -TILT], [2.65, 0, ease.outCubic]],
    zoom: [[0, 1], [2.2, 1], [3, 1.035, ease.inOutSine]],
    x: [[0, 30], [3, -10, ease.inOutSine]],
  });
  const skyS = goldenSky();
  const deck = goldenDeck();

  plane(ctx, cam, 0.3, W, H, () => ctx.drawImage(skyS, -160, -650));
  plane(ctx, cam, 0.42, W, H, () => drawDeck(ctx, deck, t + 3, -160, -650));
  plane(ctx, cam, 0.45, W, H, () => distantBirds(ctx, t, 120, -260, 46, 9, "s1-birds", 8));
  // the sun low on the right, behind the town
  const [sx, sy] = toScreen(cam, 0.3, W, H, 880, 1180);
  glow(ctx, sx, sy, 900, GOLD.sun, 0.45);
  plane(ctx, cam, 0.7, W, H, () => {
    ctx.drawImage(farHills("open", 1400, 260), -160, 590);
    ctx.globalAlpha = 0.85;
    ctx.drawImage(mistBand("open-hills", 1400, 200), -160, 650);
    ctx.globalAlpha = 1;
  });
  for (const row of OPEN_ROWS) {
    plane(ctx, cam, row.k, W, H, () => {
      ctx.drawImage(rowCanvas(row), -160, row.y - row.base);
      rowMist(ctx, row.y + 6, row.scale * 0.6, 0.35 - row.k * 0.2);
    });
  }
  godRays(ctx, { x: sx, y: sy, dir: -2.55, spread: 1.1, length: 1500, count: 12, seed: "s1-rays", t, alpha: 0.1 });

  // the glasshouse terrace and the studio itself
  plane(ctx, cam, GH.k, W, H, () => {
    ctx.drawImage(terrace(), -200, 1590);
    const pal = hazed(GREENS, 0.05, GOLD.haze);
    const potL = clump({ key: "s1-potplant-l", w: 260, h: 300, spheres: shapes.bush(130, 296, 230, 280, "s1-pl", 6), palette: pal, leaf: 14, flowers: 10 });
    const potR = clump({ key: "s1-potplant-r", w: 220, h: 240, spheres: shapes.bush(110, 236, 200, 220, "s1-pr", 5), palette: pal, leaf: 13, flowers: 8 });
    drawClump(ctx, potL, 150, 1620, 1.1);
    const gh = glasshouse("open");
    ctx.drawImage(gh, GH.x, GH.y, gh.width * GH.s, gh.height * GH.s);
    drawClump(ctx, potR, 1010, 1680, 1.1);
    glow(ctx, GH.x + 380, GH.y + 760, 420, "#ffcf85", 0.4);
  });

  // notes rising from the town into the vent
  const vent = toScreen(cam, GH.k, W, H, GH.x + VENT[0] * GH.s, GH.y + VENT[1] * GH.s);
  for (const f of flights()) {
    const p = span(t, f.t0, f.t0 + f.dur);
    if (p <= 0 || p >= 1) continue;
    const a = toScreen(cam, f.k, W, H, f.from[0], f.from[1]);
    const e = ease.inOutSine(p);
    const c: [number, number] = [a[0] * 0.7 + vent[0] * 0.3, Math.min(a[1], vent[1]) - 320];
    const u = 1 - e;
    const x = u * u * a[0] + 2 * u * e * c[0] + e * e * vent[0] + snoise1(t * 1.4 + f.wob, 3) * 14;
    const y = u * u * a[1] + 2 * u * e * c[1] + e * e * vent[1] + snoise1(t * 1.1 + f.wob, 4) * 10;
    const size = (20 + f.k * 12) * (1 + e * 0.45);
    const alpha = Math.min(1, p / 0.08) * (p > 0.9 ? (1 - p) / 0.1 : 1);
    drawNote(ctx, x, y, size, snoise1(t * 0.9 + f.wob, 5) * 0.5, f.kind, 1.2, alpha);
  }

  // foreground: a tall tree on the right edge framing the shot, dark bushes along the bottom
  plane(ctx, cam, 1.4, W, H, () => {
    const deep = { deep: "#16301f", shade: "#21432c", mid: "#2f5b3d", light: "#4f8a4a", sun: "#8fb552", glint: "#cbd96c" };
    const bushL = clump({ key: "s1-fg-l2", w: 560, h: 460, spheres: shapes.bush(280, 458, 540, 440, "s1-fgl", 7), palette: deep, leaf: 22, flowers: 14 });
    drawClump(ctx, bushL, 60, 1830, 1);
    const bushR = clump({ key: "s1-fg-r2", w: 460, h: 380, spheres: shapes.bush(230, 378, 440, 350, "s1-fgr", 6), palette: deep, leaf: 21, flowers: 10 });
    drawClump(ctx, bushR, 1040, 1880, 1);
    // trunk: bark painted with vertical strokes, a lit edge on the sun side, ivy climbing it
    ctx.drawImage(trunk(), 960, -1750);
    const sway = snoise1(t * 0.6, 9) * 0.4;
    for (let i = 0; i < 8; i++) hangingStrand(ctx, 760 + i * 46, -60, 160 + (i % 3) * 80, 26, deep, `s1-strand-${i}`, sway);
    const crown = clump({ key: "s1-fg-top3", w: 760, h: 360, spheres: shapes.canopy(110, 650, 190, 40, "s1-top", 95), palette: deep, leaf: 24 });
    drawClump(ctx, crown, 960, 0, 1);
    const crown2 = clump({ key: "s1-fg-mid", w: 360, h: 420, spheres: shapes.crown(180, 210, 170, "s1-mid", 6), palette: deep, leaf: 22 });
    drawClump(ctx, crown2, 1060, -700, 1);
  });
  motes(ctx, { seed: "s1-motes", count: 45, x: 0, y: 900, w: W, h: 900, t, size: [1.2, 3], alpha: 0.7 });
  return { sunX: sx / W, sunY: sy / H, bloom: 0.45 };
};
