/**
 * Spot Ink energy — the AI entities as living light, drawn: a volumetric nebula of flowing filaments with a neural
 * net inside it (energyCloud), a rotating 3D sphere of glowing filament rings (energyOrb), lightning tendrils
 * between points, particle bursts and glow helpers. Homage to the lab holograms of Age of Ultron, re-drawn in the
 * Spot Ink colours: ink + one glowing spot colour.
 *
 * Glow reads on WHITE paper (coloured soft halos and white "hot" threads over saturated haze, source-over) and on
 * the DARK "inside the machine" paper (additive light, chalk lines): paperDark() marks the context, paper() clears
 * it; every function also takes `dark` to force either.
 * Deterministic: seeded only. Static seeds and sprites are cached per worker; the flow animates with `t`.
 */
import { Ctx, Surface, cached } from "./anime/surface";
import { P, Poly, ellipse, path } from "./anime/geom";
import { Rand, hash2, hashString, noise1 } from "./anime/random";
import { Clock, SPOT, line, starGlint, mixHex, isDark, setDark } from "./spotink";

/** Dark "inside the machine" paper palette. */
export const DARK = {
  paper: "#0A0E1C",
  paper2: "#161C38",
  chalk: "#EEF0F7",
  chalkDim: "#9AA0B8",
  astraGlow: "#5C8CFF",
  qwenGlow: "#9B7BFF",
};

const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number) => {
  const t = c01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const frac = (x: number) => x - Math.floor(x);
const seedNum = (s: number | string) => (typeof s === "string" ? hashString(s) : s);

/** "#rrggbb" → "rgba(r,g,b,a)". */
export function rgba(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
const toHex = (c: string) => {
  if (c.startsWith("#")) return c.length === 4 ? "#" + c.slice(1).split("").map((x) => x + x).join("") : c.slice(0, 7);
  const m = c.match(/\d+(\.\d+)?/g);
  if (!m) return "#000000";
  return "#" + m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("");
};
const mix = (a: string, b: string, t: number) => toHex(mixHex(toHex(a), toHex(b), t));

// ---------------------------------------------------------------- dark paper

/** Ink-black/navy paper with a soft centre lift and chalk grain; marks the context dark for the energy helpers. */
export function paperDark(ctx: Ctx, w: number, h: number, seed = 7) {
  setDark(ctx, true);
  const s = cached(`spot-paper-dark:${w}x${h}:${seed}`, w, h, (g) => {
    const grad = g.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.hypot(w, h) * 0.62);
    grad.addColorStop(0, DARK.paper2);
    grad.addColorStop(1, DARK.paper);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const r = new Rand(seed);
    g.fillStyle = "rgba(230,232,245,0.05)";
    for (let i = 0; i < (w * h) / 700; i++) g.fillRect(r.next() * w, r.next() * h, 1.4, 1.4);
    // faint paper fibres
    g.strokeStyle = "rgba(230,232,245,0.025)";
    g.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const x = r.next() * w, y = r.next() * h, a = r.next() * Math.PI;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 60, y + Math.sin(a) * 60);
      g.stroke();
    }
  });
  ctx.drawImage(s, 0, 0);
}
/** A chalk line for the dark paper: the boiling ink line in chalk with dry gaps. */
export function chalkLine(ctx: Ctx, c: Clock, poly: Poly, seed: number, o: { w?: number; closed?: boolean; color?: string; alpha?: number } = {}) {
  line(ctx, c, poly, seed, { w: o.w ?? 3, closed: o.closed, color: o.color ?? DARK.chalk, alpha: (o.alpha ?? 1) * 0.92, vary: 0.45, taper: !o.closed });
  const r = new Rand(seed * 7 + Math.floor(c.frame / 2));
  ctx.save();
  ctx.fillStyle = DARK.paper;
  for (let i = 1; i < poly.length; i++) {
    if (r.next() > 0.35) continue;
    const a = poly[i - 1], b = poly[i], u = r.next();
    ctx.globalAlpha = 0.5;
    ctx.fillRect(a[0] + (b[0] - a[0]) * u - 0.8, a[1] + (b[1] - a[1]) * u - 0.8, 1.6, 1.6);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- glow

/** Soft radial sprite of a colour (cached, 128 px), gaussian-like falloff. */
export function glowSprite(color: string): Surface {
  const hex = toHex(color);
  return cached(`spot-glow:${hex}`, 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.18, 0.78], [0.38, 0.42], [0.58, 0.17], [0.78, 0.05], [1, 0]].forEach(([s, a]) => grad.addColorStop(s, rgba(hex, a)));
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}
/**
 * Soft coloured halo of radius r at (x, y). On paper it tints (source-over); on dark paper it adds light.
 * `sy` squashes it vertically (a glow on a floor, an elliptical nebula lobe).
 */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1, o: { dark?: boolean; sy?: number } = {}) {
  if (alpha <= 0 || r <= 0) return;
  const dark = o.dark ?? isDark(ctx);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  if (dark) ctx.globalCompositeOperation = "lighter";
  const sy = o.sy ?? 1;
  ctx.drawImage(glowSprite(color), x - r, y - r * sy, r * 2, r * 2 * sy);
  ctx.restore();
}
/** A stroke that glows: wide soft colour passes under a crisp core (and a white-hot centre line when `hot`). */
export function glowStroke(ctx: Ctx, pts: Poly | Path2D, color: string, width: number, o: { alpha?: number; dark?: boolean; hot?: boolean; closed?: boolean } = {}) {
  const dark = o.dark ?? isDark(ctx);
  const p = pts instanceof Path2D ? pts : path(pts, o.closed ?? false);
  const a = o.alpha ?? 1;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (dark) ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = color;
  const passes: [number, number][] = dark ? [[width * 7, 0.07], [width * 3.5, 0.16], [width * 1.8, 0.4], [width, 1]] : [[width * 6, 0.08], [width * 3, 0.18], [width, 1]];
  for (const [w, al] of passes) {
    ctx.globalAlpha = a * al;
    ctx.lineWidth = w;
    ctx.stroke(p);
  }
  if (o.hot !== false) {
    ctx.globalAlpha = a * (dark ? 0.95 : 0.85);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = Math.max(0.8, width * 0.38);
    ctx.stroke(p);
  }
  ctx.restore();
}
/** A four-point spark with a halo (reads on paper and on dark). */
export function sparkle(ctx: Ctx, x: number, y: number, r: number, color: string, o: { dark?: boolean; alpha?: number } = {}) {
  const dark = o.dark ?? isDark(ctx);
  glow(ctx, x, y, r * 1.6, color, 0.5 * (o.alpha ?? 1), { dark });
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  starGlint(ctx, x, y, r, dark ? "#fff" : color);
  if (!dark) starGlint(ctx, x, y, r * 0.45, "#fff");
  ctx.restore();
}

// ---------------------------------------------------------------- the cloud (the patient: a living nebula with a net inside)

export interface CloudOpts {
  cx: number;
  cy: number;
  /** radii of the cloud, px */
  rx: number;
  ry: number;
  /** spot colour of the entity */
  color: string;
  seed: number;
  /** filament amount multiplier (1 ≈ 260 filaments) */
  density?: number;
  /** flow time, s (default the clock's t) */
  t?: number;
  /** reveal 0..1: grows from the centre */
  k?: number;
  /** glow strength 0..1.5 (default 1) */
  intensity?: number;
  /** node count of the inner net (default 34) */
  nodes?: number;
  /** edited weights: node indices lit in hotColor */
  hot?: Iterable<number>;
  hotColor?: string;
  /** 0..1 how lit the hot nodes are */
  hotK?: number;
  /** 0 = chaotic, looping swirls and a tangled net · 1 = orderly laminar streams and a layered net (morphs) */
  order?: number;
  /** filament speed multiplier (default 1) */
  speed?: number;
  dark?: boolean;
  /** sparse ink scribbles on the contour and a few inked threads (default true) */
  ink?: boolean;
}
export interface CloudState {
  /** current node positions (px), stable indices: aim tendrils at nodes[i] */
  nodes: P[];
  /** links currently drawn (index pairs) */
  links: [number, number][];
  /** cloud centre and radii after the reveal growth */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

interface NetSeed {
  chaos: P[];
  order: P[];
  linksChaos: [number, number][];
  linksOrder: [number, number][];
  waves: number[][];
  phase: number[];
}
const NETS = new Map<string, NetSeed>();
function netSeed(seed: number, n: number): NetSeed {
  const key = `${seed}:${n}`;
  const hit = NETS.get(key);
  if (hit) return hit;
  const r = new Rand(seed * 31 + 7);
  // chaotic layout: best-candidate sampling in the unit disk (even but organic)
  const chaos: P[] = [];
  while (chaos.length < n) {
    let best: P = [0, 0], bd = -1;
    for (let k = 0; k < 12; k++) {
      const a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * 0.86;
      const q: P = [Math.cos(a) * d, Math.sin(a) * d];
      let md = Infinity;
      for (const p of chaos) md = Math.min(md, Math.hypot(p[0] - q[0], p[1] - q[1]));
      if (md > bd) {
        bd = md;
        best = q;
      }
    }
    chaos.push(best);
  }
  const knn = (pts: P[], k: number) => {
    const L: [number, number][] = [];
    const seen = new Set<string>();
    pts.forEach((a, i) => {
      pts
        .map((b, j) => [j, Math.hypot(a[0] - b[0], a[1] - b[1])] as [number, number])
        .filter(([j]) => j !== i)
        .sort((u, v) => u[1] - v[1])
        .slice(0, k)
        .forEach(([j]) => {
          const key2 = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (!seen.has(key2)) {
            seen.add(key2);
            L.push(i < j ? [i, j] : [j, i]);
          }
        });
    });
    return L;
  };
  // orderly layout: columns (layers) sized to the ellipse, nodes assigned left→right then top→bottom
  const cols = 5;
  const xs = Array.from({ length: cols }, (_, i) => -0.72 + (1.44 * i) / (cols - 1));
  const hts = xs.map((x) => Math.sqrt(Math.max(0.05, 1 - x * x)));
  const sum = hts.reduce((a, b) => a + b, 0);
  const counts = hts.map((h) => Math.max(2, Math.round((h / sum) * n)));
  let diff = n - counts.reduce((a, b) => a + b, 0);
  for (let i = Math.floor(cols / 2); diff !== 0; i = (i + 1) % cols) {
    const s = Math.sign(diff);
    if (counts[i] + s >= 2) {
      counts[i] += s;
      diff -= s;
    }
  }
  const byX = chaos.map((p, i) => [i, p[0]] as [number, number]).sort((a, b) => a[1] - b[1]);
  const order: P[] = new Array(n);
  const col: number[] = new Array(n);
  let at = 0;
  counts.forEach((cnt, ci) => {
    const members = byX.slice(at, at + cnt).map(([i]) => i).sort((a, b) => chaos[a][1] - chaos[b][1]);
    at += cnt;
    members.forEach((i, ri) => {
      const span = hts[ci] * 0.78;
      order[i] = [xs[ci], cnt === 1 ? 0 : -span + (2 * span * ri) / (cnt - 1)];
      col[i] = ci;
    });
  });
  const linksOrder: [number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (col[j] !== col[i] + 1) continue;
      if (Math.abs(order[i][1] - order[j][1]) < 0.3) linksOrder.push([i, j]);
    }
  const waves = Array.from({ length: 5 }, () => [r.range(1.2, 3.4), r.next() * Math.PI * 2, r.range(0.25, 0.7) * (r.chance(0.5) ? 1 : -1), r.next() * Math.PI * 2, r.range(0.6, 1)]);
  const phase = Array.from({ length: 600 }, () => r.next());
  const out: NetSeed = { chaos, order, linksChaos: knn(chaos, 3), linksOrder, waves, phase };
  NETS.set(key, out);
  return out;
}

/** Flow velocity in normalised cloud space at (x, y): curl of a sum of travelling waves + a looping swirl, blended into laminar streams by `order`. */
function flowAt(ns: NetSeed, x: number, y: number, t: number, order: number): P {
  let dx = 0, dy = 0;
  for (const [f, th, w, ph, A] of ns.waves) {
    const ct = Math.cos(th), st = Math.sin(th);
    const cc = Math.cos(f * (x * ct + y * st) * 2.2 + w * t + ph) * A * f;
    dx += cc * ct;
    dy += cc * st;
  }
  // curl: (dψ/dy, -dψ/dx)
  let vx = dy, vy = -dx;
  // the loop: a swirl around the centre plus a second vortex
  const r2 = x * x + y * y;
  vx += -y * 2.2 * (1.1 - r2 * 0.4);
  vy += x * 2.2 * (1.1 - r2 * 0.4);
  // containment: pull back inside
  const r = Math.sqrt(r2);
  if (r > 0.82) {
    vx -= (x / r) * (r - 0.82) * 14;
    vy -= (y / r) * (r - 0.82) * 14;
  }
  const lc = Math.hypot(vx, vy) || 1;
  vx /= lc;
  vy /= lc;
  if (order > 0) {
    // laminar: streams left → right with a gentle travelling wave
    const lx = 1, ly = 0.32 * Math.sin(x * 3.1 + t * 1.6 + y * 2) - y * 0.15;
    const ll = Math.hypot(lx, ly);
    vx = vx * (1 - order) + (lx / ll) * order;
    vy = vy * (1 - order) + (ly / ll) * order;
    const l2 = Math.hypot(vx, vy) || 1;
    vx /= l2;
    vy /= l2;
  }
  return [vx, vy];
}

/** Current node positions of a cloud (same maths as energyCloud), to aim tendrils before drawing. */
export function cloudNodes(c: Clock, o: CloudOpts): P[] {
  const ns = netSeed(o.seed, o.nodes ?? 34);
  const t = o.t ?? c.t;
  const ord = c01(o.order ?? 0);
  const grow = 0.55 + 0.45 * c01(o.k ?? 1);
  const rx = o.rx * grow, ry = o.ry * grow;
  return ns.chaos.map((p, i) => {
    const q = ns.order[i];
    const amp = 0.06 * (1 - ord) + 0.012 * ord;
    const wx = (noise1(t * 0.45 + i * 3.1, o.seed + 11) - 0.5) * 2 * amp;
    const wy = (noise1(t * 0.45 + i * 3.1, o.seed + 23) - 0.5) * 2 * amp;
    const x = p[0] + (q[0] - p[0]) * ord + wx, y = p[1] + (q[1] - p[1]) * ord + wy;
    return [o.cx + x * rx, o.cy + y * ry] as P;
  });
}

/**
 * The AI entity as an energy cloud: soft coloured nebula (lumpy, drifting), hundreds of filaments flowing along a
 * curl field (white-hot in the core, deep colour at the rim), a neural net living inside (nodes, links, travelling
 * pulses), drifting motes and sparse ink scribbles so it still reads as drawn. Returns node positions for tendrils.
 */
export function energyCloud(ctx: Ctx, c: Clock, o: CloudOpts): CloudState {
  const dark = o.dark ?? isDark(ctx);
  const t = o.t ?? c.t;
  const k = c01(o.k ?? 1);
  const I = o.intensity ?? 1;
  const ord = c01(o.order ?? 0);
  const ns = netSeed(o.seed, o.nodes ?? 34);
  const grow = 0.55 + 0.45 * k;
  const rx = o.rx * grow, ry = o.ry * grow, cx = o.cx, cy = o.cy;
  const col = toHex(o.color);
  const deep = dark ? mix(col, "#ffffff", 0.25) : mix(col, SPOT.ink, 0.28);
  const tint = mix(col, "#ffffff", dark ? 0.55 : 0.5);
  const inkC = dark ? DARK.chalk : SPOT.ink;
  const state: CloudState = { nodes: [], links: [], cx, cy, rx, ry };
  if (k <= 0) return state;
  ctx.save();
  // 1. nebula: drifting lobes, denser core
  const r = new Rand(o.seed * 17 + 3);
  const lobes = 9;
  for (let i = 0; i < lobes; i++) {
    const a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * 0.55;
    const dx = Math.cos(a + t * 0.12 * (i % 2 ? 1 : -1)) * d + (noise1(t * 0.3 + i, o.seed) - 0.5) * 0.2;
    const dy = Math.sin(a + t * 0.12 * (i % 2 ? 1 : -1)) * d + (noise1(t * 0.3 + i, o.seed + 5) - 0.5) * 0.2;
    const s = 0.55 + r.next() * 0.45;
    glow(ctx, cx + dx * rx, cy + dy * ry, s * Math.max(rx, ry) * 0.95, i % 3 === 0 ? tint : col, (dark ? 0.32 : 0.2) * I * k, { dark, sy: ry / rx });
  }
  glow(ctx, cx, cy, Math.max(rx, ry) * 1.35, col, (dark ? 0.35 : 0.22) * I * k, { dark, sy: ry / rx });
  glow(ctx, cx, cy, Math.max(rx, ry) * 0.62, col, (dark ? 0.6 : 0.5) * I * k, { dark, sy: ry / rx });
  glow(ctx, cx, cy, Math.max(rx, ry) * 0.34, "#ffffff", (dark ? 0.55 : 0.75) * I * k, { dark, sy: ry / rx });

  // 2. filaments along the flow
  const nF = Math.round(260 * (o.density ?? 1));
  const STEPS = 26, WIN = 13, h = 0.03;
  const spd = 0.32 * (o.speed ?? 1);
  // buckets: [zone][alpha] — zone 0 core (white-hot), 1 mid (tint), 2 rim (deep)
  const B = [0, 1, 2].map(() => [new Path2D(), new Path2D(), new Path2D()]);
  const inkThreads: Poly[] = [];
  for (let i = 0; i < nF; i++) {
    const ph = ns.phase[i % ns.phase.length] + i * 0.618;
    const cyc = t * spd + ph;
    const gen = Math.floor(cyc), life = frac(cyc);
    // seed: chaotic = anywhere in the disk; orderly = on lanes at the left
    const ha = hash2(i, gen, o.seed) * Math.PI * 2, hd = Math.sqrt(hash2(i, gen, o.seed + 1)) * 0.95;
    let sx = Math.cos(ha) * hd, sy = Math.sin(ha) * hd;
    if (ord > 0) {
      const lane = (hash2(i, 0, o.seed + 2) * 2 - 1) * 0.8;
      const ox = -0.95 + hash2(i, gen, o.seed + 3) * 0.6;
      sx = sx * (1 - ord) + ox * ord;
      sy = sy * (1 - ord) + lane * ord;
    }
    if (Math.hypot(sx, sy) > k * 1.15) continue;
    const s0 = life * (STEPS - WIN);
    let x = sx, y = sy;
    const adv = (stepH: number) => {
      const v = flowAt(ns, x, y, t, ord);
      x += v[0] * stepH;
      y += v[1] * stepH;
    };
    const full = Math.floor(s0);
    for (let s = 0; s < full; s++) adv(h);
    adv(h * (s0 - full));
    const pts: Poly = [];
    let rad = 0;
    for (let s = 0; s <= WIN; s++) {
      pts.push([cx + x * rx, cy + y * ry]);
      rad += Math.hypot(x, y);
      adv(h);
    }
    rad /= WIN + 1;
    const fade = Math.pow(Math.sin(Math.PI * life), 0.7) * (1 - smoothstep(0.85, 1.08, rad));
    if (fade < 0.05) continue;
    const zone = rad < 0.36 ? 0 : rad < 0.62 ? 1 : 2;
    const ab = fade > 0.7 ? 0 : fade > 0.4 ? 1 : 2;
    const p = B[zone][ab];
    p.moveTo(pts[0][0], pts[0][1]);
    for (let s = 1; s < pts.length; s++) p.lineTo(pts[s][0], pts[s][1]);
    if (o.ink !== false && i % 61 === 3 && inkThreads.length < 4) inkThreads.push(pts);
  }
  const zoneStyle: [string, number, number][] = dark
    ? [["#ffffff", 1.5, 0.95], [tint, 1.3, 0.85], [col, 1.2, 0.8]]
    : [["#ffffff", 1.6, 0.95], [tint, 1.3, 0.9], [deep, 1.1, 0.75]];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (dark) ctx.globalCompositeOperation = "lighter";
  for (let z = 2; z >= 0; z--) {
    const [sc, w, a] = zoneStyle[z];
    [1, 0.6, 0.3].forEach((al, ai) => {
      // halo pass for the luminous threads
      ctx.strokeStyle = z === 0 ? col : sc;
      ctx.globalAlpha = a * al * 0.18 * I * k;
      ctx.lineWidth = w * 4;
      ctx.stroke(B[z][ai]);
      ctx.strokeStyle = sc;
      ctx.globalAlpha = a * al * Math.min(1, I) * k;
      ctx.lineWidth = w;
      ctx.stroke(B[z][ai]);
    });
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;

  // 3. the net inside
  const nodes = cloudNodes(c, o);
  state.nodes = nodes;
  const hot = new Set<number>(o.hot ?? []);
  const hotK = c01(o.hotK ?? 0);
  const hotCol = toHex(o.hotColor ?? SPOT.astra);
  const visible = (i: number) => Math.hypot(ns.chaos[i][0], ns.chaos[i][1]) < k * 1.2;
  const drawLinks = (links: [number, number][], alpha: number, salt: number) => {
    if (alpha <= 0.02) return;
    const normal = new Path2D(), hotP = new Path2D();
    for (const [a, b] of links) {
      if (!visible(a) || !visible(b)) continue;
      const isHot = hotK > 0 && (hot.has(a) || hot.has(b));
      const p = isHot ? hotP : normal;
      p.moveTo(nodes[a][0], nodes[a][1]);
      p.lineTo(nodes[b][0], nodes[b][1]);
      state.links.push([a, b]);
    }
    ctx.save();
    ctx.globalAlpha = alpha * 0.55 * k;
    ctx.strokeStyle = dark ? DARK.chalkDim : deep;
    ctx.lineWidth = 1.3;
    if (dark) ctx.globalCompositeOperation = "lighter";
    ctx.stroke(normal);
    ctx.restore();
    if (hotK > 0) glowStroke(ctx, hotP, hotCol, 2.4, { alpha: alpha * hotK, dark });
    // pulses travelling along some links
    ctx.save();
    for (let li = 0; li < links.length; li++) {
      const [a, b] = links[li];
      if (!visible(a) || !visible(b)) continue;
      if (hash2(li, salt, o.seed) > 0.35) continue;
      const u = frac(t * 0.7 + hash2(li, salt + 1, o.seed));
      const px = nodes[a][0] + (nodes[b][0] - nodes[a][0]) * u, py = nodes[a][1] + (nodes[b][1] - nodes[a][1]) * u;
      const isHot = hotK > 0 && (hot.has(a) || hot.has(b));
      glow(ctx, px, py, 9, isHot ? hotCol : col, 0.7 * alpha * k, { dark });
      ctx.globalAlpha = alpha * k;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawLinks(ns.linksChaos, 1 - ord, 1);
  drawLinks(ns.linksOrder, ord, 2);
  // nodes
  const nodeP = new Path2D(), ringP = new Path2D();
  nodes.forEach((p, i) => {
    if (!visible(i) || (hotK > 0 && hot.has(i))) return;
    const rr = 3.6 + 1.6 * hash2(i, 3, o.seed);
    glow(ctx, p[0], p[1], 13, col, 0.35 * k * I, { dark });
    nodeP.moveTo(p[0] + rr, p[1]);
    nodeP.arc(p[0], p[1], rr, 0, Math.PI * 2);
    ringP.moveTo(p[0] + rr + 1.4, p[1]);
    ringP.arc(p[0], p[1], rr + 1.4, 0, Math.PI * 2);
  });
  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = "#fff";
  ctx.fill(nodeP);
  ctx.strokeStyle = dark ? tint : deep;
  ctx.lineWidth = 1.6;
  ctx.stroke(ringP);
  ctx.restore();
  // hot nodes: the edited weights
  if (hotK > 0)
    for (const i of hot) {
      if (i < 0 || i >= nodes.length || !visible(i)) continue;
      const p = nodes[i];
      const rr = 5 + 4 * hotK;
      glow(ctx, p[0], p[1], 34 * hotK + 10, hotCol, 0.8 * hotK, { dark });
      const pulse = frac(t * 1.3 + i * 0.37);
      ctx.save();
      ctx.globalAlpha = (1 - pulse) * hotK;
      ctx.strokeStyle = hotCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p[0], p[1], rr + pulse * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = hotCol;
      ctx.beginPath();
      ctx.arc(p[0], p[1], rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(p[0] - rr * 0.3, p[1] - rr * 0.3, rr * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = inkC;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p[0], p[1], rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

  // 4. motes
  const motes = new Path2D(), motesC = new Path2D();
  const nm = Math.round(90 * (o.density ?? 1));
  for (let i = 0; i < nm; i++) {
    const a = hash2(i, 9, o.seed) * Math.PI * 2 + t * (0.1 + 0.25 * hash2(i, 10, o.seed)) * (i % 2 ? 1 : -1);
    const d = Math.sqrt(hash2(i, 11, o.seed)) * 1.08;
    if (d > k * 1.2) continue;
    const x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry + Math.sin(t * 1.3 + i) * 3;
    const tw = noise1(t * 2.5 + i * 1.7, o.seed + 41);
    if (tw < 0.35) continue;
    const rr = 0.8 + 1.6 * tw;
    const p = d < 0.5 ? motes : motesC;
    p.moveTo(x + rr, y);
    p.arc(x, y, rr, 0, Math.PI * 2);
  }
  ctx.save();
  if (dark) ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.9 * k;
  ctx.fillStyle = "#fff";
  ctx.fill(motes);
  ctx.fillStyle = dark ? tint : col;
  ctx.fill(motesC);
  ctx.restore();

  // twinkles
  for (let i = 0; i < 6; i++) {
    const tw = noise1(t * 2 + i * 5.1, o.seed + 91);
    if (tw < 0.55) continue;
    const a = hash2(i, 1, o.seed) * Math.PI * 2, d = Math.sqrt(hash2(i, 2, o.seed)) * 0.7 * k;
    sparkle(ctx, cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, 4 + 9 * (tw - 0.55), col, { dark });
  }
  // 5. ink: broken contour scribbles and a few inked threads (boil on twos)
  if (o.ink !== false) {
    const rr = new Rand(o.seed * 5 + 1);
    for (let s = 0; s < 6; s++) {
      // scalloped arcs (the bumps of a drawn cloud) hugging the nebula's edge
      const a0 = (s / 6) * Math.PI * 2 + rr.next() * 0.6 + t * 0.04, span = 0.35 + rr.next() * 0.4;
      const bumps = 2 + Math.floor(rr.next() * 2);
      const arc: Poly = [];
      for (let j = 0; j <= 24; j++) {
        const u = j / 24, a = a0 + span * u;
        const sc = Math.sqrt(Math.abs(Math.sin(u * bumps * Math.PI)));
        const lump = 0.9 + 0.04 * Math.sin(a * 3 + o.seed) + 0.09 * sc;
        arc.push([cx + Math.cos(a) * rx * lump, cy + Math.sin(a) * ry * lump]);
      }
      line(ctx, c, arc, o.seed * 13 + s, { w: 2.3, color: inkC, alpha: 0.8 * k, step: 2.5 });
    }
    inkThreads.forEach((pts, j) => line(ctx, c, pts, o.seed * 7 + j, { w: 1.7, color: inkC, alpha: 0.55 * k }));
  }
  ctx.restore();
  return state;
}

// ---------------------------------------------------------------- the orb (the editor: a turning sphere of light)

export interface OrbOpts {
  cx: number;
  cy: number;
  /** radius, px */
  r: number;
  color: string;
  seed: number;
  /** time for the spin, s (default clock t) */
  t?: number;
  /** reveal 0..1 (rings draw on, the orb swells) */
  k?: number;
  /** glow strength 0..1.5 (default 1) */
  intensity?: number;
  /** rad/s (default 0.8) */
  spin?: number;
  /** tilt of the spin axis towards the viewer, rad (default 0.42) */
  tilt?: number;
  /** filament rings (default 84) */
  rings?: number;
  dark?: boolean;
  /** ink rim and sparks (default true) */
  ink?: boolean;
}
type V3 = [number, number, number];
interface OrbSeed {
  rings: { c: V3; u: V3; w: V3; rho: number; a: number; ph: number }[];
}
const ORBS = new Map<string, OrbSeed>();
const v3n = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const v3x = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function orbSeed(seed: number, n: number): OrbSeed {
  const key = `${seed}:${n}`;
  const hit = ORBS.get(key);
  if (hit) return hit;
  const r = new Rand(seed * 101 + 9);
  // a few principal axes: rings bundle around them like wound filament (the woven look), the rest scatter
  const axes: V3[] = Array.from({ length: 5 }, () => {
    const z = r.range(-1, 1), a = r.next() * Math.PI * 2, s = Math.sqrt(1 - z * z);
    return [s * Math.cos(a), s * Math.sin(a), z] as V3;
  });
  const rings: OrbSeed["rings"] = [];
  for (let i = 0; i < n; i++) {
    let nrm: V3;
    if (i % 6 !== 5) {
      const ax = axes[i % axes.length];
      nrm = v3n([ax[0] + r.gauss() * 0.07, ax[1] + r.gauss() * 0.07, ax[2] + r.gauss() * 0.07]);
    } else {
      const z = r.range(-1, 1), a = r.next() * Math.PI * 2, s = Math.sqrt(1 - z * z);
      nrm = [s * Math.cos(a), s * Math.sin(a), z];
    }
    const tmp: V3 = Math.abs(nrm[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = v3n(v3x(nrm, tmp));
    const w = v3x(nrm, u);
    const great = r.chance(0.7);
    const hgt = great ? r.range(-0.08, 0.08) : r.range(-0.75, 0.75);
    rings.push({ c: [nrm[0] * hgt, nrm[1] * hgt, nrm[2] * hgt], u, w, rho: Math.sqrt(1 - hgt * hgt) * r.range(0.97, 1.0), a: r.next(), ph: r.next() * Math.PI * 2 });
  }
  const out = { rings };
  ORBS.set(key, out);
  return out;
}

/**
 * A rotating 3D sphere of glowing filament rings (the editor entity): wide halo, faint back filaments, a white-hot
 * core that shines through the crisp front filaments, an orbit ring with travelling sparks, an ink rim that boils
 * and sparks around it. Returns its centre and radius (after the reveal swell) for tendrils.
 */
export function energyOrb(ctx: Ctx, c: Clock, o: OrbOpts): { cx: number; cy: number; r: number } {
  const dark = o.dark ?? isDark(ctx);
  const t = o.t ?? c.t;
  const k = c01(o.k ?? 1);
  const I = o.intensity ?? 1;
  if (k <= 0) return { cx: o.cx, cy: o.cy, r: 0 };
  const R = o.r * (0.6 + 0.4 * k);
  const col = toHex(o.color);
  const tint = mix(col, "#ffffff", 0.55);
  const os = orbSeed(o.seed, o.rings ?? 84);
  // rotation: spin about an axis tilted towards the viewer
  const th = t * (o.spin ?? 0.8), tl = o.tilt ?? 0.42;
  const ax: V3 = [Math.sin(0.3) * Math.cos(tl), Math.cos(0.3) * Math.cos(tl), Math.sin(tl)];
  const cth = Math.cos(th), sth = Math.sin(th);
  const rot = (v: V3): V3 => {
    const d = ax[0] * v[0] + ax[1] * v[1] + ax[2] * v[2];
    const cr = v3x(ax, v);
    return [v[0] * cth + cr[0] * sth + ax[0] * d * (1 - cth), v[1] * cth + cr[1] * sth + ax[1] * d * (1 - cth), v[2] * cth + cr[2] * sth + ax[2] * d * (1 - cth)];
  };
  ctx.save();
  glow(ctx, o.cx, o.cy, R * 2.3, col, (dark ? 0.5 : 0.32) * I * k, { dark });
  // filaments split by depth into buckets: back (faint), front (crisp), front-near (white hot)
  const back = [new Path2D(), new Path2D()], front = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const shown = Math.ceil(os.rings.length * Math.min(1, k * 1.4));
  const SEG = 60;
  for (let i = 0; i < shown; i++) {
    const g = os.rings[i];
    const cc = rot(g.c), u = rot(g.u), w = rot(g.w);
    const span = Math.PI * 2 * Math.min(1, k * 1.25);
    let prev = -1;
    for (let j = 0; j <= SEG; j++) {
      const a = (j / SEG) * span + g.ph;
      const ca = Math.cos(a) * g.rho, sa = Math.sin(a) * g.rho;
      const x = cc[0] + ca * u[0] + sa * w[0], y = cc[1] + ca * u[1] + sa * w[1], z = cc[2] + ca * u[2] + sa * w[2];
      const sx = o.cx + x * R, sy = o.cy - y * R;
      const rr2 = x * x + y * y;
      const b = z <= 0 ? 0 : rr2 < 0.3 ? 2 : rr2 < 0.66 && g.a > 0.35 ? 3 : 1;
      const p = b === 0 ? back[g.a > 0.5 ? 0 : 1] : b === 1 ? front[g.a > 0.6 ? 0 : 1] : b === 2 ? front[2] : front[3];
      if (b !== prev) p.moveTo(sx, sy);
      else p.lineTo(sx, sy);
      prev = b;
    }
  }
  // the globe: latitude rings around the spin axis (steady) and meridians that sweep with the spin
  const gFront = new Path2D(), gBack = new Path2D();
  const e1 = v3n(v3x(ax, Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const e2 = v3x(ax, e1);
  const globeRing = (cc: V3, u: V3, w: V3, rho: number, frac2: number) => {
    let prev = -1;
    const n = 64;
    for (let j = 0; j <= n * frac2; j++) {
      const a = (j / n) * Math.PI * 2;
      const ca = Math.cos(a) * rho, sa = Math.sin(a) * rho;
      const x = cc[0] + ca * u[0] + sa * w[0], y = cc[1] + ca * u[1] + sa * w[1], z = cc[2] + ca * u[2] + sa * w[2];
      const b = z > 0 ? 1 : 0;
      const p = b ? gFront : gBack;
      const sx = o.cx + x * R, sy = o.cy - y * R;
      if (b !== prev) p.moveTo(sx, sy);
      else p.lineTo(sx, sy);
      prev = b;
    }
  };
  const gk = Math.min(1, k * 1.2);
  for (const hh of [-0.82, -0.6, -0.32, 0, 0.32, 0.6, 0.82]) globeRing([ax[0] * hh, ax[1] * hh, ax[2] * hh], e1, e2, Math.sqrt(1 - hh * hh), gk);
  for (let m = 0; m < 6; m++) {
    const ph = (m * Math.PI) / 6 + th;
    const nm: V3 = [e1[0] * Math.cos(ph) + e2[0] * Math.sin(ph), e1[1] * Math.cos(ph) + e2[1] * Math.sin(ph), e1[2] * Math.cos(ph) + e2[2] * Math.sin(ph)];
    globeRing([0, 0, 0], ax, v3x(nm, ax), 1, gk);
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const add = () => {
    if (dark) ctx.globalCompositeOperation = "lighter";
  };
  add();
  ctx.strokeStyle = dark ? col : tint;
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = 0.55 * k;
  ctx.stroke(back[0]);
  ctx.globalAlpha = 0.3 * k;
  ctx.stroke(back[1]);
  ctx.strokeStyle = dark ? col : tint;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.6 * k;
  ctx.stroke(gBack);
  ctx.globalCompositeOperation = "source-over";
  // the volume and the core
  glow(ctx, o.cx, o.cy, R * 1.08, col, (dark ? 0.75 : 0.5) * I * k, { dark });
  glow(ctx, o.cx, o.cy, R * 0.78, "#ffffff", (dark ? 0.55 : 0.9) * I * k, { dark });
  add();
  // front filaments, zoned by projected radius: rim = saturated colour, mid = light tint, centre = white-hot
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.13 * k * I;
  ctx.lineWidth = 4;
  ctx.stroke(front[0]);
  ctx.stroke(front[1]);
  ctx.stroke(front[3]);
  ctx.strokeStyle = dark ? tint : col;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.75 * k;
  ctx.stroke(front[0]);
  ctx.lineWidth = 0.8;
  ctx.globalAlpha = 0.45 * k;
  ctx.stroke(front[1]);
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 0.9 * k;
  ctx.stroke(front[3]);
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.6;
  ctx.globalAlpha = 0.22 * k * I;
  ctx.stroke(front[2]);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.1;
  ctx.globalAlpha = 0.8 * k;
  ctx.stroke(front[2]);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  // limb brightening: a glowing rim
  glowStroke(ctx, ellipse(o.cx, o.cy, R * 0.99, R * 0.99, 64), col, 1.6, { alpha: 0.7 * k, dark, closed: true, hot: false });
  // light bleeding from the core over the front filaments
  glow(ctx, o.cx, o.cy, R * 0.58, "#ffffff", 0.85 * I * k, { dark });
  glow(ctx, o.cx, o.cy, R * 0.24, "#ffffff", 1 * k, { dark });
  glowStroke(ctx, gFront, col, 1.25, { alpha: 0.78 * k, dark, hot: dark });
  // an orbit ring around it with two travelling sparks
  const tilt = 0.32, orr = R * 1.32;
  const ring: Poly = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ring.push([o.cx + Math.cos(a) * orr, o.cy + Math.sin(a) * orr * tilt]);
  }
  ctx.save();
  if (dark) ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = col;
  ctx.globalAlpha = 0.45 * k;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2, 7]);
  ctx.stroke(path(ring, false));
  ctx.restore();
  for (let s = 0; s < 2; s++) {
    const a = t * 1.6 + s * Math.PI;
    const front2 = Math.sin(a) > 0;
    if (!front2 && s === 1) continue;
    sparkle(ctx, o.cx + Math.cos(a) * orr, o.cy + Math.sin(a) * orr * tilt, front2 ? 9 : 5, col, { dark, alpha: k });
  }
  // ink rim (broken, boiling) + sparks
  if (o.ink !== false) {
    const inkC = dark ? DARK.chalk : SPOT.ink;
    for (let s = 0; s < 3; s++) {
      const a0 = s * 2.2 + 0.4 + Math.sin(t * 0.7 + s) * 0.15, span = 0.8 + 0.3 * Math.sin(s * 3.1);
      const arc: Poly = [];
      for (let j = 0; j <= 16; j++) {
        const a = a0 + (span * j) / 16;
        arc.push([o.cx + Math.cos(a) * R * 1.04, o.cy + Math.sin(a) * R * 1.04]);
      }
      line(ctx, c, arc, o.seed * 11 + s, { w: 2.4, color: inkC, alpha: 0.9 * k });
    }
    const rr = new Rand(o.seed * 3 + 1);
    for (let i = 0; i < 12; i++) {
      const a = rr.next() * Math.PI * 2 + t * (0.6 + rr.next() * 0.6) * (i % 2 ? 1 : -1);
      const d = R * (1.12 + rr.next() * 0.42);
      const tw = noise1(t * 3 + i * 2.3, o.seed + 77);
      if (tw < 0.3) continue;
      sparkle(ctx, o.cx + Math.cos(a) * d, o.cy + Math.sin(a) * d * 0.92, (3 + rr.next() * 7) * tw, col, { dark, alpha: k });
    }
  }
  ctx.restore();
  return { cx: o.cx, cy: o.cy, r: R };
}

// ---------------------------------------------------------------- tendrils (lightning arcs between points)

export interface TendrilOpts {
  color: string;
  seed: number;
  /** 0..1 draw-on from a to b (a bright head travels with it) */
  k?: number;
  /** jag amplitude, px (default 14) */
  amp?: number;
  /** sideways bow of the path, px (default 0) */
  bow?: number;
  /** core width, px (default 2.6) */
  width?: number;
  /** side forks (default 2) */
  forks?: number;
  /** glow strength (default 1) */
  intensity?: number;
  dark?: boolean;
}
/** A lightning-like energy arc from a to b that re-jags on twos, with glow, a white-hot core and forks. Returns its points. */
export function tendril(ctx: Ctx, c: Clock, a: P, b: P, o: TendrilOpts): Poly {
  const k = c01(o.k ?? 1);
  if (k <= 0) return [];
  const dark = o.dark ?? isDark(ctx);
  const seed = seedNum(o.seed);
  const amp = o.amp ?? 14;
  const n = 26;
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const tick = Math.floor(c.frame / 2);
  const bow = (o.bow ?? 0) + Math.sin(c.t * 2.1 + seed) * (o.bow ? 8 : 4);
  const pts: Poly = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const env = Math.sin(Math.PI * u);
    const j = i === 0 || i === n ? 0 : (hash2(i, tick, seed) - 0.5) * 2 * amp * (0.35 + 0.65 * env) + (hash2(i * 3, tick, seed + 1) - 0.5) * amp * 0.6;
    const off = bow * 4 * u * (1 - u) + j;
    pts.push([a[0] + dx * u + nx * off, a[1] + dy * u + ny * off]);
  }
  const m = Math.max(2, Math.round(n * k) + 1);
  const shown = pts.slice(0, m);
  const w = o.width ?? 2.6;
  const I = o.intensity ?? 1;
  glowStroke(ctx, shown, o.color, w, { alpha: I, dark });
  // forks
  const forks = o.forks ?? 2;
  for (let f = 0; f < forks; f++) {
    const at = 3 + Math.floor(hash2(f, tick, seed + 5) * (n - 6));
    if (at >= m - 1) continue;
    const p0 = pts[at];
    const ang = Math.atan2(dy, dx) + (hash2(f, tick, seed + 6) - 0.5) * 2.2;
    const L = len * (0.08 + 0.1 * hash2(f, tick, seed + 7));
    const fk: Poly = [p0];
    for (let s = 1; s <= 4; s++) {
      const q = fk[fk.length - 1];
      const aa = ang + (hash2(f * 9 + s, tick, seed + 8) - 0.5) * 1.2;
      fk.push([q[0] + Math.cos(aa) * (L / 4), q[1] + Math.sin(aa) * (L / 4)]);
    }
    glowStroke(ctx, fk, o.color, w * 0.55, { alpha: 0.8 * I, dark });
  }
  // the head
  const head = shown[shown.length - 1];
  if (k < 1) sparkle(ctx, head[0], head[1], 10 + w * 2, o.color, { dark });
  glow(ctx, a[0], a[1], 18 + w * 3, o.color, 0.6 * I, { dark });
  if (k >= 1) glow(ctx, b[0], b[1], 16 + w * 3, o.color, 0.55 * I, { dark });
  return shown;
}

// ---------------------------------------------------------------- particle burst

export interface BurstOpts {
  /** time of the burst, s (clock time) */
  t0: number;
  color: string;
  seed: number;
  /** particles (default 26) */
  n?: number;
  /** launch speed px/s (default 700) */
  speed?: number;
  /** particle life, s (default 0.65) */
  life?: number;
  /** px/s² downwards (default 0) */
  gravity?: number;
  /** cone: centre direction (rad) and spread (rad, default full circle) */
  dir?: number;
  spread?: number;
  dark?: boolean;
}
/** Sparks flying out of (x, y) from t0 with drag: streaks along the velocity, a flash ring, some star glints. */
export function burst(ctx: Ctx, c: Clock, x: number, y: number, o: BurstOpts) {
  const tau = c.t - o.t0;
  const life = o.life ?? 0.65;
  if (tau < 0 || tau > life * 1.4) return;
  const dark = o.dark ?? isDark(ctx);
  const n = o.n ?? 26, sp = o.speed ?? 700, g = o.gravity ?? 0, drag = 5;
  const r = new Rand(seedNum(o.seed) * 13 + 5);
  ctx.save();
  // flash ring
  if (tau < 0.22) {
    const u = tau / 0.22;
    glow(ctx, x, y, 30 + 60 * u, o.color, (1 - u) * 0.9, { dark });
    ctx.strokeStyle = dark ? DARK.chalk : SPOT.ink;
    ctx.globalAlpha = 1 - u;
    ctx.lineWidth = 3 * (1 - u) + 0.5;
    ctx.beginPath();
    ctx.arc(x, y, 12 + 70 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const ang = o.spread != null ? (o.dir ?? 0) + (r.next() - 0.5) * o.spread : r.next() * Math.PI * 2;
    const v = sp * (0.35 + 0.65 * r.next());
    const lf = life * (0.6 + 0.4 * r.next());
    const big = r.next() < 0.25;
    if (tau > lf) continue;
    const e = (1 - Math.exp(-drag * tau)) / drag;
    const px = x + Math.cos(ang) * v * e, py = y + Math.sin(ang) * v * e + 0.5 * g * tau * tau;
    const vv = v * Math.exp(-drag * tau);
    const vx = Math.cos(ang) * vv, vy = Math.sin(ang) * vv + g * tau;
    const sl = Math.min(60, Math.hypot(vx, vy) * 0.04);
    const fade = 1 - tau / lf;
    const vl = Math.hypot(vx, vy) || 1;
    ctx.globalAlpha = fade;
    ctx.strokeStyle = o.color;
    ctx.lineWidth = big ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(px - (vx / vl) * sl, py - (vy / vl) * sl);
    ctx.lineTo(px, py);
    ctx.stroke();
    if (big) sparkle(ctx, px, py, 7 * fade + 2, o.color, { dark, alpha: fade });
    else {
      ctx.fillStyle = dark ? "#fff" : o.color;
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
