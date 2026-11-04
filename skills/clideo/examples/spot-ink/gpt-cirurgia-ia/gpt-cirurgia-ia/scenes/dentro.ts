/**
 * Scene "dentro" — "e eles mexeram menos de 0,02%." (3.42 s, dark "inside the machine" paper).
 *
 * The hologram homage (Age of Ultron lab) in the Spot Ink colours: Astra's blue filament orb on the left, Qwen's
 * purple nebula with its net on the right, the camera drifting. "mexeram" — blue lightning shoots from the orb into
 * the cloud. "menos" — the camera whizzes into the contact point while the nebula collapses (particles spiralling
 * in, snapping, staggered from the contact) into an isometric grid of 2 704 weight cubes, the grid orbiting into
 * the iso angle. "zero vírgula zero dois" — Astra strikes 3 cubes: they twist blue and spring up, the rest dims and
 * "< 0,02%" slams in with "DOS PESOS · 0,016%". Until the end: ripples through the grid, pulse rings, sparks, orbit.
 */
import { Ctx, scratch } from "../../../lib/anime/surface";
import { P, Poly } from "../../../lib/anime/geom";
import { hash2, noise2 } from "../../../lib/anime/random";
import { Clock, SPOT, openaiMark, qwenMark, text, starGlint } from "../../../lib/spotink";
import { DARK as DK, paperDark, energyCloud, energyOrb, tendril, burst, glow, glowStroke, sparkle, chalkLine, cloudNodes, rgba, CloudOpts } from "../../../lib/spotinkEnergy";
import { Cam3, V3, deg, prism3, toScreen } from "../../../lib/spotink3d";
import { cam, camSmear, seg, kick, spring, whizz, lerp, outBack, wiggle, CamKey, Cam2 } from "../../../lib/spotinkMotion";
import { displayFonts } from "../../../lib/displayFonts";

displayFonts();

export const DURATION = 3.42;
/** Word cues (seconds from the panel start), measured on the cut. */
export const CUES = {
  mexeram: 0.47,
  menos: 1.07,
  zero: 1.81,
  percentEnd: 2.6,
};
export const DARK = true;

// ---------------------------------------------------------------- layout (world = panel px at zoom 1)

const ORB = { x: 232, y: 622, r: 116 };
const CLOUD: Omit<CloudOpts, "t"> = { cx: 718, cy: 620, rx: 296, ry: 168, color: SPOT.qwen, seed: 17, nodes: 38, density: 1.1 };
/** where Astra touches Qwen: the camera dives here and the grid is born here */
const C: P = [556, 606];
const ZOOM_IN = 2.25;
/** screen y where the contact point lands after the dive */
const C_SCREEN_Y = 735;

const T = { hit: 0.47, dive: 1.07, arrive: 1.66, zero: 1.81, slam: 1.84, pct: 2.6, end: 3.42 };

const CAM_KEYS: CamKey[] = [
  { t: 0, x: 516, y: 508, zoom: 1.075, rot: -0.02 },
  { t: T.hit, x: 540, y: 500, zoom: 1.0, rot: 0, ease: "outCubic" },
  { t: T.dive, x: 552, y: 492, zoom: 0.965, rot: 0.014, ease: "inOutCubic" }, // anticipation: drift back before the dive
  { t: T.arrive, x: C[0], y: C[1] - (C_SCREEN_Y - 500) / ZOOM_IN, zoom: ZOOM_IN, rot: -0.024, ease: whizz },
  { t: T.end, x: C[0] + 8, y: C[1] - (C_SCREEN_Y - 10 - 500) / 2.4, zoom: 2.4, rot: 0.01, ease: "inOutCubic" },
];

interface View extends Cam2 {
  sx: number;
  sy: number;
}
function view(t: number): View {
  const cm = cam(t, CAM_KEYS);
  // impacts: tendril hits, strike on the cubes, the number landing
  const sh = kick(t, 0.6, { k: 1500, damp: 0.24 }) * 6 + kick(t, T.zero, { k: 1300, damp: 0.25 }) * 5 + kick(t, 2.0, { k: 1200, damp: 0.22 }) * 11;
  // a breathing hand-held drift on top of the keys
  const hx = wiggle(t, 0.9, 3) * 3.5, hy = wiggle(t, 0.8, 9) * 3;
  return { ...cm, sx: sh * 0.55 + hx, sy: sh + hy };
}
const toScr = (v: View, p: P): P => {
  const dx = (p[0] - v.x) * v.zoom, dy = (p[1] - v.y) * v.zoom;
  const cr = Math.cos(v.rot), sr = Math.sin(v.rot);
  return [540 + dx * cr - dy * sr + v.sx, 500 + dx * sr + dy * cr + v.sy];
};
function withView(ctx: Ctx, v: View, fn: () => void) {
  ctx.save();
  ctx.translate(540 + v.sx, 500 + v.sy);
  if (v.rot) ctx.rotate(v.rot);
  ctx.scale(v.zoom, v.zoom);
  ctx.translate(-v.x, -v.y);
  fn();
  ctx.restore();
}

// ---------------------------------------------------------------- colour helpers

const hexRgb = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixC = (a: string, b: string, k: number) => {
  const pa = hexRgb(a), pb = hexRgb(b);
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, "0")).join("");
};
const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const frac = (x: number) => x - Math.floor(x);
const ASTRA_HOT = "#7FA2FF";

// ---------------------------------------------------------------- the weight grid (built once)

const N = 52;
const PITCH = 1;
const CUBE = 0.64;
/** world units → screen px at zoom 1 */
const G0 = 9.2;
interface Cube {
  gx: number;
  gy: number;
  h: number;
  lvl: number;
  r: number;
  appear: number;
  ang0: number;
  rad0: number;
  z0: number;
  hot: number;
}
/** the 3 edited weights (grid offsets from the contact point) */
const HOT_AT: [number, number][] = [
  [-7, 3],
  [4, -2],
  [1, 4],
];
let GRID: { diags: Cube[][]; hot: Cube[] } | null = null;
function grid() {
  if (GRID) return GRID;
  const diags: Cube[][] = Array.from({ length: 2 * N - 1 }, () => []);
  const hot: Cube[] = [];
  const rmax = (N / 2) * Math.SQRT2;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const gx = (i - N / 2 + 0.5) * PITCH, gy = (j - N / 2 + 0.5) * PITCH;
      const v = c01(0.6 * noise2(i * 0.16, j * 0.16, 5) + 0.4 * hash2(i, j, 9));
      const r = Math.hypot(gx, gy);
      const hi = HOT_AT.findIndex(([a, b]) => Math.abs(gx - (a + 0.5)) < 0.01 && Math.abs(gy - (b + 0.5)) < 0.01);
      const cube: Cube = {
        gx,
        gy,
        h: 0.22 + 0.62 * v,
        lvl: Math.min(3, Math.floor(v * 4)),
        r,
        appear: 1.17 + 0.56 * Math.pow(r / rmax, 0.8) + hash2(i, j, 21) * 0.05,
        ang0: (1.1 + 0.8 * hash2(i, j, 3)) * (hash2(i, j, 4) < 0.85 ? 1 : -1),
        rad0: 1.35 + 0.7 * hash2(i, j, 5),
        z0: 1.5 + 4 * hash2(i, j, 6),
        hot: hi,
      };
      diags[i + j].push(cube);
      if (hi >= 0) hot[hi] = cube;
    }
  GRID = { diags, hot };
  return GRID;
}
const HOT_OFF: [number, number][] = HOT_AT.map(([a, b]) => [a + 0.5, b + 0.5]);

function gridCam(v: View, t: number): Cam3 {
  const g = toScr(v, C);
  const k = seg(t, T.dive, 0.62, whizz);
  const drift = seg(t, 1.7, T.end - 1.7, "inOutCubic");
  return {
    yaw: deg(lerp(24, 45, k) + 9 * drift),
    pitch: deg(lerp(56, 31, k) - 3 * drift),
    zoom: G0 * v.zoom,
    cx: g[0],
    cy: g[1],
    roll: v.rot,
  };
}
/** screen basis of a Cam3 (orthographic: screen = o + X·ex + Y·ey + Z·ez) */
function basis(g: Cam3) {
  const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), cp = Math.cos(g.pitch), sp = Math.sin(g.pitch);
  const r = g.roll ?? 0, cr = Math.cos(r), sr = Math.sin(r), z = g.zoom;
  const rot = (x: number, y: number): P => [(x * cr - y * sr) * z, (x * sr + y * cr) * z];
  return { ex: rot(cy, sy * sp), ey: rot(-sy, cy * sp), ez: rot(0, -cp), o: [g.cx, g.cy] as P };
}

/** wave lift of the grid after the number lands (ripples from the edited weights) */
function waveLift(cb: Cube, t: number): number {
  let z = 0;
  if (t > T.pct - 0.05) {
    const front = (t - (T.pct - 0.05)) * 24;
    z += 1.25 * Math.exp(-(((cb.r - front) / 2.1) ** 2)) * c01(1 - (t - T.pct) / 1.6);
  }
  if (t > 3.02) {
    const front = (t - 3.02) * 26;
    z += 0.8 * Math.exp(-(((cb.r - front) / 1.8) ** 2));
  }
  return z;
}

const LV = 6;
function palette(dim: number) {
  const tops: string[] = [];
  const lit: string[] = [];
  const shade: string[] = [];
  for (let l = 0; l < LV; l++) {
    let top = l < 4 ? mixC(DK.paper2, SPOT.qwen, 0.42 + l * 0.15) : mixC(SPOT.qwen, "#ffffff", l === 4 ? 0.35 : 0.7);
    if (dim > 0 && l < 4) top = mixC(top, DK.paper, dim * 0.48);
    if (dim > 0 && l >= 4) top = mixC(top, SPOT.qwen, dim * 0.4);
    tops.push(top);
    lit.push(mixC(top, DK.paper, 0.38));
    shade.push(mixC(top, DK.paper, 0.7));
  }
  return { tops, lit, shade };
}

function drawGrid(ctx: Ctx, g: Cam3, t: number) {
  const { diags } = grid();
  const B = basis(g);
  const dim = seg(t, T.zero, 0.35, "outCubic");
  const pal = palette(dim);
  const W = 1080, H = 1000, M = 40;
  const s = CUBE;
  const tops = Array.from({ length: LV }, () => new Path2D());
  const lits = Array.from({ length: LV }, () => new Path2D());
  const shs = Array.from({ length: LV }, () => new Path2D());
  const used = new Uint8Array(LV);
  const parts = new Path2D(), streaks = new Path2D();
  let anyPart = false;
  ctx.save();
  ctx.lineJoin = "round";
  for (const dg of diags) {
    used.fill(0);
    const edges = new Path2D();
    let anyEdge = false;
    for (const cb of dg) {
      if (cb.hot >= 0 && t >= T.zero) continue; // the edited ones are drawn on their own
      const age = t - cb.appear;
      if (age < -0.34) continue;
      if (age < 0) {
        // the particle spiralling in from the nebula
        const u = 1 + age / 0.34;
        const e = u * u * (3 - 2 * u);
        const pos = (k: number): P => {
          const a = cb.ang0 * (1 - k), rr = 1 + (cb.rad0 - 1) * (1 - k);
          const ca = Math.cos(a), sa = Math.sin(a);
          const X = (cb.gx * ca - cb.gy * sa) * rr, Y = (cb.gx * sa + cb.gy * ca) * rr, Z = cb.z0 * (1 - k);
          return [B.o[0] + X * B.ex[0] + Y * B.ey[0] + Z * B.ez[0], B.o[1] + X * B.ex[1] + Y * B.ey[1] + Z * B.ez[1]];
        };
        const p = pos(e);
        if (p[0] < -M || p[0] > W + M || p[1] < -M || p[1] > H + M) continue;
        const q = pos(Math.max(0, e - 0.22));
        streaks.moveTo(q[0], q[1]);
        streaks.lineTo(p[0], p[1]);
        parts.rect(p[0] - 1.3, p[1] - 1.3, 2.6, 2.6);
        anyPart = true;
        continue;
      }
      const pop = age < 0.24 ? outBack(2.2)(age / 0.24) : 1;
      if (pop <= 0.01) continue;
      const ss = s * pop;
      const zb = waveLift(cb, t);
      const hh = cb.h * pop;
      const X0 = cb.gx - ss / 2, Y0 = cb.gy - ss / 2;
      const ox = B.o[0] + X0 * B.ex[0] + Y0 * B.ey[0] + zb * B.ez[0];
      const oy = B.o[1] + X0 * B.ex[1] + Y0 * B.ey[1] + zb * B.ez[1];
      if (ox < -M || ox > W + M || oy < -M - 60 || oy > H + M) continue;
      const ax = ss * B.ex[0], ay = ss * B.ex[1];
      const bx = ss * B.ey[0], by = ss * B.ey[1];
      const hx = hh * B.ez[0], hy = hh * B.ez[1];
      // corners: base (0,0) (a) (a+b) (b), top = + h
      const t0x = ox + hx, t0y = oy + hy;
      const t1x = t0x + ax, t1y = t0y + ay;
      const t2x = t1x + bx, t2y = t1y + by;
      const t3x = t0x + bx, t3y = t0y + by;
      let lvl = cb.lvl;
      if (age < 0.08) lvl = 5; // snap flash
      else if (age < 0.22) lvl = 4;
      if (zb > 0.12) lvl = Math.min(LV - 1, lvl + Math.round(zb * 2.6));
      else if (t > 1.9 && hash2(Math.round(cb.gx * 2), Math.round(cb.gy * 2) + Math.floor(t * 7) * 131, 17) > 0.975) lvl = 4; // data shimmer
      if (cb.hot >= 0 && t > 1.55) lvl = frac(t * 9) < 0.5 ? 5 : 4; // targeted
      used[lvl] = 1;
      const tp = tops[lvl], lp = lits[lvl], sp = shs[lvl];
      tp.moveTo(t0x, t0y);
      tp.lineTo(t1x, t1y);
      tp.lineTo(t2x, t2y);
      tp.lineTo(t3x, t3y);
      tp.closePath();
      // +x face (shadow): t1 → t2 → down
      sp.moveTo(t1x, t1y);
      sp.lineTo(t2x, t2y);
      sp.lineTo(t2x - hx, t2y - hy);
      sp.lineTo(t1x - hx, t1y - hy);
      sp.closePath();
      // +y face (lit): t3 → t2 → down
      lp.moveTo(t3x, t3y);
      lp.lineTo(t2x, t2y);
      lp.lineTo(t2x - hx, t2y - hy);
      lp.lineTo(t3x - hx, t3y - hy);
      lp.closePath();
      edges.moveTo(t0x, t0y);
      edges.lineTo(t1x, t1y);
      edges.lineTo(t2x, t2y);
      edges.lineTo(t3x, t3y);
      edges.closePath();
      edges.moveTo(t2x, t2y);
      edges.lineTo(t2x - hx, t2y - hy);
      anyEdge = true;
    }
    for (let l = 0; l < LV; l++) {
      if (!used[l]) continue;
      ctx.fillStyle = pal.shade[l];
      ctx.fill(shs[l]);
      ctx.fillStyle = pal.lit[l];
      ctx.fill(lits[l]);
      ctx.fillStyle = pal.tops[l];
      ctx.fill(tops[l]);
      tops[l] = new Path2D();
      lits[l] = new Path2D();
      shs[l] = new Path2D();
    }
    if (anyEdge) {
      ctx.strokeStyle = rgba(DK.chalk, 0.34 * (1 - 0.55 * dim));
      ctx.lineWidth = 0.9;
      ctx.stroke(edges);
    }
  }
  if (anyPart) {
    ctx.strokeStyle = rgba(DK.qwenGlow, 0.6);
    ctx.lineWidth = 1.5;
    ctx.lineCap = "butt";
    ctx.stroke(streaks);
    ctx.fillStyle = "rgba(235,228,255,0.95)";
    ctx.fill(parts);
  }
  ctx.restore();
}

/** a world point on the grid plane → screen */
const gridPt = (g: Cam3, p: V3): P => toScreen(g, p);

/** the 3 edited weights: twist blue, spring up, glow, beams, sparks */
function drawHotCubes(ctx: Ctx, c: Clock, g: Cam3, t: number) {
  const { hot } = grid();
  const order = [...hot].sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
  for (const cb of order) {
    const i = cb.hot;
    const t0 = T.zero + i * 0.045;
    const up = 1.8 * spring(t, t0 + 0.02, { k: 190, damp: 0.34 }) + 0.55 * kick(t, 2.98 + i * 0.06, { k: 260, damp: 0.3 }) + waveLift(cb, t) * 0.4;
    const hh = lerp(cb.h, 1.7, spring(t, t0, { k: 260, damp: 0.5 })) * (1 - 0.25 * kick(t, t0, { k: 700, damp: 0.4 }));
    const spin = (Math.PI / 2) * outBack(1.6)(c01((t - t0) / 0.42)) + 0.12 * wiggle(t, 0.7, i + 4);
    const sz = CUBE * (1 + 1.6 * seg(t, t0, 0.32, "outBack"));
    const ca = Math.cos(spin), sa = Math.sin(spin);
    const base: V3[] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => [cb.gx + ((a * ca - b * sa) * sz) / 2, cb.gy + ((a * sa + b * ca) * sz) / 2, up] as V3);
    const topC = gridPt(g, [cb.gx, cb.gy, up + hh]);
    const footC = gridPt(g, [cb.gx, cb.gy, 0]);
    const flash = c01(1 - (t - t0) / 0.3);
    // light pool on the grid + halo
    glow(ctx, footC[0], footC[1], 70, SPOT.astra, 0.55 + 0.25 * flash, { dark: true, sy: 0.5 });
    glow(ctx, topC[0], topC[1], 60 + 50 * flash, SPOT.astra, 0.6 + 0.4 * flash, { dark: true });
    // the light beam rising from it (hologram)
    const beam = seg(t, t0 + 0.05, 0.3, "outCubic") * (0.6 + 0.4 * wiggle(t, 6, i * 7 + 1));
    if (beam > 0) glowStroke(ctx, [topC, [topC[0], topC[1] - 150 * beam]], SPOT.astra, 2.2, { alpha: 0.32 * beam, dark: true });
    // drop line to its slot
    if (up > 0.1) chalkLine(ctx, c, [footC, gridPt(g, [cb.gx, cb.gy, up])], 300 + i, { w: 1.4, alpha: 0.5 });
    prism3(ctx, c, g, base, [0, 0, hh], {
      seed: 90 + i * 7,
      fill: SPOT.astra,
      top: "#6F95FF",
      ink: "#F2F5FF",
      edge: 2.2,
      inner: 1.2,
      gap: 3.2,
      hatch: true,
    });
    // a white-hot glint on the top face
    sparkle(ctx, topC[0] - 6, topC[1] - 2, 7 + 6 * flash + 2 * wiggle(t, 3, i), "#ffffff", { dark: true, alpha: 0.9 });
    // rising motes
    for (let m = 0; m < 7; m++) {
      const ph = frac(t * 0.9 + hash2(i, m, 4));
      if (t < t0 + 0.1) continue;
      const x = topC[0] + (hash2(i, m, 5) - 0.5) * 40 + Math.sin(t * 3 + m) * 5;
      const y = topC[1] - ph * 110;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = (1 - ph) * 0.9;
      ctx.fillStyle = m % 3 === 0 ? "#ffffff" : ASTRA_HOT;
      ctx.fillRect(x - 1.4, y - 1.4, 2.8, 2.8);
      ctx.restore();
    }
    // pulse rings on the grid plane
    for (let r = 0; r < 3; r++) {
      const tr = 2.12 + r * 0.42 + i * 0.07;
      const u = (t - tr) / 0.7;
      if (u < 0 || u > 1) continue;
      const rad = 0.6 + 3.6 * (1 - (1 - u) ** 3);
      const ring: Poly = [];
      for (let a = 0; a <= 40; a++) ring.push(gridPt(g, [cb.gx + Math.cos((a / 40) * Math.PI * 2) * rad, cb.gy + Math.sin((a / 40) * Math.PI * 2) * rad, 0.02]));
      glowStroke(ctx, ring, SPOT.astra, 1.6, { alpha: 0.75 * (1 - u), dark: true, hot: false });
    }
  }
}

/** corner brackets closing on a target (screen space) */
function reticle(ctx: Ctx, c: Clock, x: number, y: number, k: number, alpha: number, seed: number) {
  if (alpha <= 0 || k <= 0) return;
  const r = lerp(70, 20, k);
  const L = r * 0.45;
  const rot = (1 - k) * 0.9;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let q = 0; q < 4; q++) {
    const sx = q % 2 ? 1 : -1, sy = q < 2 ? -1 : 1;
    chalkLine(
      ctx,
      c,
      [
        [sx * r, sy * (r - L)],
        [sx * r, sy * r],
        [sx * (r - L), sy * r],
      ],
      seed + q,
      { w: 2.2, alpha, color: "#DDE6FF" },
    );
  }
  ctx.restore();
}

/** chalk speed/focus lines radiating from (cx, cy) (manga impact) */
function chalkFocus(ctx: Ctx, c: Clock, cx: number, cy: number, r0: number, r1: number, n: number, seed: number, alpha: number) {
  if (alpha <= 0) return;
  const tick = Math.floor(c.frame / 2);
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (hash2(i, tick, seed) - 0.5) * 0.12;
    const rr0 = r0 * (0.9 + 0.35 * hash2(i, tick, seed + 1));
    const rr1 = r1 * (0.8 + 0.3 * hash2(i, tick, seed + 2));
    const wd = 1 + 4 * hash2(i, 0, seed + 3);
    const ca = Math.cos(a), sa = Math.sin(a);
    ctx.fillStyle = rgba(i % 5 === 0 ? ASTRA_HOT : DK.chalk, alpha * (0.35 + 0.5 * hash2(i, 1, seed)));
    ctx.beginPath();
    ctx.moveTo(cx + ca * rr0, cy + sa * rr0 * 0.62);
    ctx.lineTo(cx + ca * rr1 - sa * wd, cy + (sa * rr1 + ca * wd) * 0.62);
    ctx.lineTo(cx + ca * rr1 + sa * wd, cy + (sa * rr1 - ca * wd) * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the number

const NUM = { x: 540, y: 488, size: 112 };
function drawNumber(ctx: Ctx, c: Clock, t: number) {
  const u = (t - T.slam) / 0.17;
  if (u < 0) return;
  const land = T.slam + 0.17;
  const sc = (1 + 1.7 * (1 - seg(t, T.slam, 0.17, "outQuint"))) * (1 + 0.035 * seg(t, land, T.end - land, "inOutCubic"));
  const sq = kick(t, land, { k: 520, damp: 0.32 });
  const sx = sc * (1 + 0.1 * sq), sy = sc * (1 - 0.12 * sq);
  const rot = lerp(-0.12, -0.035, seg(t, T.slam, 0.4, "outBack"));
  const a = c01(u / 0.35);
  const F = `900 ${NUM.size}px Akira, 'Helvetica Neue', sans-serif`;
  const s1 = "<", s2 = "0,02%";
  ctx.save();
  ctx.font = F;
  const w1 = ctx.measureText(s1).width, w2 = ctx.measureText(s2).width, gap = NUM.size * 0.28;
  const total = w1 + gap + w2;
  const fit = Math.min(1, 880 / total);
  // backing shade so the number owns its zone
  glow(ctx, NUM.x, NUM.y + 30, 560, DK.paper, 0.9 * a, { dark: false, sy: 0.34 });
  glow(ctx, NUM.x, NUM.y, 380, SPOT.astra, (0.35 + 0.4 * c01(1 - (t - land) / 0.5)) * a, { dark: true, sy: 0.4 });
  ctx.translate(NUM.x, NUM.y);
  ctx.rotate(rot);
  ctx.scale(sx * fit, sy * fit);
  ctx.globalAlpha = a;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const x0 = -total / 2;
  const reg: P = [9 + 2 * wiggle(t, 2, 1), 8 + 2 * wiggle(t, 2, 2)];
  // spot colour under the line, off register
  ctx.fillStyle = SPOT.astra;
  ctx.fillText(s1, x0 + reg[0], reg[1]);
  ctx.fillText(s2, x0 + w1 + gap + reg[0], reg[1]);
  // ink outline
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#04060D";
  ctx.lineWidth = 11;
  ctx.strokeText(s1, x0, 0);
  ctx.strokeText(s2, x0 + w1 + gap, 0);
  // faces
  ctx.fillStyle = ASTRA_HOT;
  ctx.fillText(s1, x0, 0);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(s2, x0 + w1 + gap, 0);
  // chalk boil on the outline
  ctx.globalAlpha = a * 0.55;
  ctx.strokeStyle = DK.chalk;
  ctx.lineWidth = 1.4;
  const j = (hash2(Math.floor(c.frame / 2), 0, 7) - 0.5) * 1.6;
  ctx.strokeText(s2, x0 + w1 + gap + j, j * 0.6 - 1);
  ctx.restore();
  // a glint sweeping across once it settled, and again later
  for (const [g0, dur] of [
    [2.2, 0.32],
    [3.0, 0.3],
  ] as [number, number][]) {
    const gu = (t - g0) / dur;
    if (gu < 0 || gu > 1) continue;
    const gx = NUM.x - (total * fit) / 2 + total * fit * gu;
    sparkle(ctx, gx, NUM.y - 34 + Math.sin(gu * Math.PI) * -10, 16 * Math.sin(gu * Math.PI) + 4, "#ffffff", { dark: true });
  }
  // impact: white flash ring at the landing
  const fu = (t - land) / 0.25;
  if (fu > 0 && fu < 1) {
    ctx.save();
    ctx.strokeStyle = rgba("#ffffff", 0.8 * (1 - fu));
    ctx.lineWidth = 6 * (1 - fu) + 1;
    ctx.beginPath();
    ctx.ellipse(NUM.x, NUM.y, 300 + 220 * fu, 70 + 60 * fu, -0.035, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSubtitle(ctx: Ctx, c: Clock, t: number) {
  const y = 568;
  const F = (sz: number) => `900 ${sz}px 'Big Shoulders', 'Helvetica Neue', sans-serif`;
  const size = 50;
  ctx.save();
  ctx.font = F(size);
  if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = "3px";
  const a = "DOS PESOS", dot = "·", b = "0,016%";
  const wa = ctx.measureText(a).width, wd = ctx.measureText(dot).width, wb = ctx.measureText(b).width;
  const padX = 14, sp = 18;
  const total = wa + sp + wd + sp + wb + padX * 2;
  let x = 540 - total / 2;
  const part = (t0: number) => {
    const k = seg(t, t0, 0.38, "outExpo");
    return { k, dy: (1 - k) * 34, al: c01((t - t0) / 0.12) };
  };
  const p1 = part(2.06), p2 = part(2.15), p3 = part(2.22);
  ctx.textBaseline = "middle";
  // part 1
  ctx.globalAlpha = p1.al;
  ctx.fillStyle = DK.chalk;
  ctx.fillText(a, x, y + p1.dy);
  x += wa + sp;
  ctx.globalAlpha = p2.al;
  ctx.fillStyle = ASTRA_HOT;
  ctx.fillText(dot, x, y + p2.dy);
  x += wd + sp;
  // part 3: the exact figure in a blue chip that flashes on "por cento"
  if (p3.al > 0) {
    const fl = kick(t, T.pct, { k: 420, damp: 0.3 });
    const flash = c01(1 - (t - T.pct) / 0.35) * (t >= T.pct ? 1 : 0);
    const cw = wb + padX * 2, chh = size + 12;
    const ccx = x + cw / 2, ccy = y + p3.dy;
    ctx.save();
    ctx.translate(ccx, ccy);
    ctx.scale(1 + 0.12 * fl + (1 - p3.k) * 0.3, 1 - 0.08 * fl + (1 - p3.k) * 0.3);
    ctx.rotate(-0.03);
    ctx.globalAlpha = p3.al;
    glow(ctx, 0, 0, cw * 0.9, SPOT.astra, 0.5 + 0.6 * flash, { dark: true, sy: 0.5 });
    ctx.fillStyle = flash > 0.5 ? "#4B7BFF" : SPOT.astra;
    ctx.beginPath();
    ctx.roundRect(-cw / 2 + 5, -chh / 2 + 5, cw, chh, 10);
    ctx.fillStyle = "#04060D";
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -chh / 2, cw, chh, 10);
    ctx.fillStyle = flash > 0.3 ? "#3F72FF" : SPOT.astra;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#F2F5FF";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(b, 0, 2);
    ctx.restore();
  }
  ctx.restore();
  // chalk underline drawing on under "DOS PESOS"
  const ul = seg(t, 2.28, 0.32, "outCubic");
  if (ul > 0) {
    const x0 = 540 - total / 2, x1 = x0 + wa;
    chalkLine(ctx, c, [[x0, y + 34], [lerp(x0, x1, ul), y + 31 + Math.sin(ul * 3) * 2]], 404, { w: 3, alpha: 0.85 });
  }
}

// ---------------------------------------------------------------- the opening entities (world space)

/** node indices of Qwen's net nearest the contact point (stable) */
let TARGETS: number[] | null = null;
function targets(c: Clock): number[] {
  if (TARGETS) return TARGETS;
  const ns = cloudNodes(c, { ...CLOUD, t: 0.6 });
  TARGETS = ns
    .map((p, i) => [i, Math.hypot(p[0] - C[0], (p[1] - C[1]) * 1.4)] as [number, number])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([i]) => i);
  return TARGETS;
}
const ORB_GATE: [number, number][] = [
  [-0.42, 0],
  [0, 0],
  [0.42, 0],
];

function drawCloudLayer(ctx: Ctx, c: Clock, v: View, t: number) {
  const fade = 1 - 0.8 * seg(t, 1.26, 0.42, "inOutCubic");
  // once the dive starts the nebula is in motion and soft: paint it at half resolution (fill rate ÷ 4)
  const lo = t > T.dive + 0.08;
  const RS = lo ? 0.5 : 1;
  const s = scratch(lo ? "dentro-cloud-lo" : "dentro-cloud", 1080 * RS, 1000 * RS);
  const g = s.getContext("2d") as Ctx;
  g.setTransform(RS, 0, 0, RS, 0, 0);
  const tg = targets(c);
  const hitK = seg(t, 0.6, 0.3, "outCubic");
  withView(g, v, () => {
    energyCloud(g, c, {
      ...CLOUD,
      t,
      density: lerp(CLOUD.density ?? 1, 0.35, seg(t, 1.5, 0.3, "inOutCubic")), // thinned once it has faded behind the grid
      dark: true,
      intensity: 1 + 0.45 * kick(t, 0.6, { k: 300, damp: 0.35 }) + 0.25 * seg(t, T.dive, 0.4, "outCubic"),
      hot: tg,
      hotColor: SPOT.astra,
      hotK: hitK,
      order: seg(t, T.dive + 0.05, 0.5, "inOutCubic"),
      speed: 1 + 1.6 * seg(t, T.dive, 0.4, "inOutCubic"),
    });
  });
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.drawImage(s, 0, 0, 1080, 1000);
  ctx.restore();
}

function drawOrb(ctx: Ctx, c: Clock, v: View, t: number) {
  const charge = seg(t, 0.14, T.hit - 0.14, "inOutCubic") * (t < T.hit + 0.02 ? 1 : 0);
  const rel = kick(t, T.hit, { k: 320, damp: 0.32 });
  withView(ctx, v, () => {
    // charging motes converging into the orb (anticipation)
    if (t > 0.08 && t < T.hit + 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let m = 0; m < 22; m++) {
        const st = 0.08 + hash2(m, 1, 77) * 0.22;
        const u = c01((t - st) / (T.hit - st));
        if (u <= 0 || u >= 1) continue;
        const e = u * u * u;
        const a = hash2(m, 2, 77) * Math.PI * 2 + e * 1.4;
        const r0 = ORB.r * (1.9 + hash2(m, 3, 77) * 0.9);
        const rr = lerp(r0, ORB.r * 0.3, e), rp = lerp(r0, ORB.r * 0.3, Math.max(0, e - 0.12));
        const ap = a - 0.12;
        ctx.strokeStyle = rgba(DK.astraGlow, 0.8 * Math.sin(u * Math.PI));
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ORB.x + Math.cos(ap) * rp, ORB.y + Math.sin(ap) * rp);
        ctx.lineTo(ORB.x + Math.cos(a) * rr, ORB.y + Math.sin(a) * rr);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(ORB.x, ORB.y);
    ctx.scale(1 - 0.08 * charge + 0.14 * rel, 1 - 0.05 * charge - 0.1 * rel);
    ctx.translate(-ORB.x, -ORB.y);
    energyOrb(ctx, c, {
      cx: ORB.x,
      cy: ORB.y,
      r: ORB.r,
      color: SPOT.astra,
      seed: 31,
      dark: true,
      intensity: 1 + 0.45 * charge + 0.5 * Math.abs(rel) + 0.2 * seg(t, 1.55, 0.25, "outCubic"),
      spin: 0.8,
      t: t + 1.2 * seg(t, T.hit - 0.1, 0.5, "outCubic"), // spins up when it fires
    });
    ctx.restore();
  });
}

function orbGate(v: View, i: number): P {
  const a = ORB_GATE[i][0];
  return toScr(v, [ORB.x + Math.cos(a) * ORB.r * 0.96, ORB.y + Math.sin(a) * ORB.r * 0.96]);
}

function drawShots(ctx: Ctx, c: Clock, v: View, t: number) {
  const tg = targets(c);
  const nodes = cloudNodes(c, { ...CLOUD, t, order: seg(t, T.dive + 0.05, 0.5, "inOutCubic") });
  const fade = 1 - seg(t, 1.24, 0.3, "inOutCubic");
  if (fade <= 0) return;
  for (let i = 0; i < 3; i++) {
    const t0 = T.hit + i * 0.05;
    const k = seg(t, t0, 0.15, "outQuint");
    if (k <= 0) continue;
    const a = orbGate(v, i);
    const b = toScr(v, i === 1 ? C : nodes[tg[i === 0 ? 1 : 2]]);
    const pts = tendril(ctx, c, a, b, { color: SPOT.astra, seed: 40 + i, k, amp: 16 * v.zoom, bow: (i - 1) * 46 * v.zoom, width: (i === 1 ? 3.4 : 2.4) * Math.min(1.6, v.zoom), forks: 2, intensity: fade * (1 + 0.5 * kick(t, t0 + 0.12, { k: 500, damp: 0.3 })), dark: true });
    // travelling beads of energy once connected
    if (k >= 1 && pts.length > 2) {
      for (let bd = 0; bd < 3; bd++) {
        const u = frac(t * 1.7 + bd / 3 + i * 0.21);
        const idx = Math.min(pts.length - 1, Math.floor(u * (pts.length - 1)));
        sparkle(ctx, pts[idx][0], pts[idx][1], 6, ASTRA_HOT, { dark: true, alpha: fade * Math.sin(u * Math.PI) });
      }
    }
    burst(ctx, c, b[0], b[1], { t0: t0 + 0.12, color: ASTRA_HOT, seed: 60 + i, n: 22, speed: 520, life: 0.55, dark: true });
  }
}

function drawLabels(ctx: Ctx, c: Clock, v: View, t: number) {
  const out = 1 - seg(t, T.dive, 0.25, "inCubic");
  if (out <= 0) return;
  withView(ctx, v, () => {
    const lab = (x: number, y: number, s: string, kind: "astra" | "qwen", t0: number) => {
      const k = seg(t, t0, 0.4, "outExpo");
      ctx.save();
      ctx.globalAlpha = out * (0.35 + 0.65 * k);
      ctx.translate(x + (1 - k) * 26, y);
      if (kind === "astra") openaiMark(ctx, -12, -9, 13, DK.chalk, t * 0.6);
      else qwenMark(ctx, -12, -9, 13, SPOT.qwen, "#fff");
      text(ctx, s, 8, 0, { size: 25, color: DK.chalk, weight: 800, track: 0.06 });
      const wdt = s.length * 15.5;
      chalkLine(ctx, c, [[-26, 12], [lerp(-26, wdt + 8, k), 12]], kind === "astra" ? 71 : 72, { w: 2, alpha: 0.55 });
      ctx.restore();
    };
    lab(ORB.x - 92, 790, "GPT-6 ASTRA", "astra", -0.15);
    lab(CLOUD.cx - 100, 792, "QWEN3.5-0.8B", "qwen", -0.05);
  });
}

// ---------------------------------------------------------------- strike on the 3 cubes (screen space)

function drawStrike(ctx: Ctx, c: Clock, v: View, g: Cam3, t: number) {
  const { hot } = grid();
  for (let i = 0; i < 3; i++) {
    const t0 = 1.6 + i * 0.045;
    const k = seg(t, t0, 0.17, "outQuint");
    const fade = 1 - seg(t, 1.98, 0.22, "inCubic");
    // targeting reticle closing in before the strike
    const rk = seg(t, 1.42 + i * 0.05, 0.36, "outExpo");
    const cb = hot[i];
    const p = gridPt(g, [cb.gx, cb.gy, cb.h]);
    reticle(ctx, c, p[0], p[1], rk, rk * (1 - seg(t, T.zero + 0.05, 0.2, "inCubic")), 500 + i * 9);
    if (k <= 0 || fade <= 0) continue;
    const a = orbGate(v, i);
    tendril(ctx, c, [Math.max(a[0], -40), a[1]], p, { color: SPOT.astra, seed: 80 + i, k, amp: 20, bow: (i - 1) * 60, width: 3, forks: 3, intensity: fade, dark: true });
    burst(ctx, c, p[0], p[1], { t0: t0 + 0.13, color: ASTRA_HOT, seed: 70 + i, n: 26, speed: 640, life: 0.6, dark: true });
  }
}

// ---------------------------------------------------------------- paint

export function paint(ctx: Ctx, c: Clock, w: number, h: number): void {
  const t = c.t;
  paperDark(ctx, w, h, 7);
  const v = view(t);
  const g = gridCam(v, t);

  // ambient: deep nebula light behind everything, drifting
  glow(ctx, 640 + wiggle(t, 0.3, 2) * 40, 640, 620, SPOT.qwen, 0.22, { dark: true, sy: 0.6 });

  drawCloudLayer(ctx, c, v, t);
  if (t > 1.1) drawGrid(ctx, g, t);
  drawOrb(ctx, c, v, t);
  drawShots(ctx, c, v, t);
  drawLabels(ctx, c, v, t);
  // whizz smear while the camera dives (radial chalk streaks)
  if (t > T.dive && t < T.arrive + 0.05) camSmear(ctx, v, w, h, c, { color: DK.chalk, ghost: false, seed: 5, lines: 34 });
  if (t > 1.38) drawStrike(ctx, c, v, g, t);
  if (t >= T.zero) drawHotCubes(ctx, c, g, t);
  // impact lines when the number lands
  const fl = c01(1 - (t - (T.slam + 0.15)) / 0.45) * (t > T.slam + 0.1 ? 1 : 0);
  chalkFocus(ctx, c, NUM.x, NUM.y + 40, 380, 900, 56, 13, fl * 0.9);
  drawNumber(ctx, c, t);
  drawSubtitle(ctx, c, t);
  // glints that keep the frame breathing at the end
  if (t > 2.4) {
    for (let s = 0; s < 5; s++) {
      const ph = frac(t * 0.8 + s * 0.23);
      const x = 120 + hash2(s, Math.floor(t * 0.8 + s * 0.23), 3) * 840, y = 450 + hash2(s, Math.floor(t * 0.8 + s * 0.23), 4) * 350;
      ctx.save();
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      starGlint(ctx, x, y, 6 + 6 * Math.sin(ph * Math.PI), "#ffffff");
      ctx.restore();
    }
  }
}
