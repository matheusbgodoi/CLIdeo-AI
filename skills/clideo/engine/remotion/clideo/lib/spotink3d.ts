/**
 * Spot Ink 3D — real orthographic 3D in the ink look: a camera that can ORBIT (yaw/pitch over time), solids drawn
 * as white faces that hide what is behind, the side away from the light hatched, a spot colour on the face that
 * matters, thick boiling silhouettes and thin inner edges. Lines are in screen px, so they stay crisp at any zoom.
 *
 * World: x and y on the floor, z up, units ≈ px at zoom 1. The default camera `ISO` is the 2:1 dimetric of the
 * isometric style (x → right-down, y → left-down, slope 0.5; z → up × 1.2247 at zoom √2·u).
 * Painter's order: `drawList()` sorts whole objects back to front by `depthOf(cam, centre)`.
 */
import { Ctx } from "./anime/surface";
import { P, Poly, path } from "./anime/geom";
import { Clock, SPOT, line, spot, mixHex } from "./spotink";

export type V3 = [number, number, number];
export interface Cam3 {
  /** azimuth, radians (π/4 = the iso view: +x face on the right, +y face on the left) */
  yaw: number;
  /** elevation, radians (0 = side view, asin(0.5) = 2:1 dimetric, π/2 = top view) */
  pitch: number;
  /** screen px per world unit */
  zoom: number;
  /** screen position of the world origin */
  cx: number;
  cy: number;
  /** screen tilt around (cx, cy), radians */
  roll?: number;
}
export const ISO: Cam3 = { yaw: Math.PI / 4, pitch: Math.asin(0.5), zoom: 1, cx: 540, cy: 500, roll: 0 };
export const deg = (d: number) => (d * Math.PI) / 180;
/** Direction towards the light (world). Default: up, from the left-front, so +x faces fall in shadow in ISO. */
export const LIGHT3: V3 = norm([-0.45, 0.35, 0.82]);

// ---------------------------------------------------------------- vectors

export function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale3 = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------------------------------------------------------------- camera

/** Camera with some fields replaced. */
export const camWith = (base: Cam3, o: Partial<Cam3>): Cam3 => ({ ...base, ...o });
/** Blend two cameras (angles linearly, zoom in log space). */
export const lerpCam = (a: Cam3, b: Cam3, k: number): Cam3 => ({
  yaw: a.yaw + (b.yaw - a.yaw) * k,
  pitch: a.pitch + (b.pitch - a.pitch) * k,
  zoom: Math.exp(Math.log(a.zoom) + (Math.log(b.zoom) - Math.log(a.zoom)) * k),
  cx: a.cx + (b.cx - a.cx) * k,
  cy: a.cy + (b.cy - a.cy) * k,
  roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * k,
});
/** Unit vector from the scene towards the viewer. A face is visible when dot(normal, viewVec) > 0. */
export const viewVec = (cam: Cam3): V3 => [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch)];

/** World → [screen x, screen y, depth] (depth grows towards the viewer: draw small depths first). */
export function project(cam: Cam3, p: V3): [number, number, number] {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const x = p[0] * cy - p[1] * sy;
  const d = p[0] * sy + p[1] * cy;
  const y = d * sp - p[2] * cp;
  const r = cam.roll ?? 0;
  const rx = r ? x * Math.cos(r) - y * Math.sin(r) : x;
  const ry = r ? x * Math.sin(r) + y * Math.cos(r) : y;
  return [cam.cx + rx * cam.zoom, cam.cy + ry * cam.zoom, d * cp + p[2] * sp];
}
export const toScreen = (cam: Cam3, p: V3): P => {
  const q = project(cam, p);
  return [q[0], q[1]];
};
export const depthOf = (cam: Cam3, p: V3) => project(cam, p)[2];

// ---------------------------------------------------------------- painter's order

export interface DrawList {
  /** queue a draw at an explicit depth */
  add(depth: number, draw: () => void): void;
  /** queue a draw at the depth of a world point (usually the object's centre) */
  at(cam: Cam3, p: V3, draw: () => void): void;
  /** run everything back to front and clear */
  flush(): void;
}
export function drawList(): DrawList {
  let items: { d: number; i: number; fn: () => void }[] = [];
  let n = 0;
  return {
    add(depth, fn) {
      items.push({ d: depth, i: n++, fn });
    },
    at(cam, p, fn) {
      items.push({ d: depthOf(cam, p), i: n++, fn });
    },
    flush() {
      const run = items.sort((a, b) => a.d - b.d || a.i - b.i);
      items = [];
      for (const it of run) it.fn();
    },
  };
}

// ---------------------------------------------------------------- faces (planes you can draw into)

/** A rectangle on a plane: origin = its top-left as seen from outside, u = right, v = down (unit vectors), size in world units. */
export interface Face {
  o: V3;
  u: V3;
  v: V3;
  w: number;
  h: number;
}
export const faceOf = (o: V3, u: V3, v: V3, w: number, h: number): Face => ({ o, u: norm(u), v: norm(v), w, h });
/** Face-local (u, v) in world units → screen. */
export const facePt = (cam: Cam3, f: Face, u: number, v: number): P => toScreen(cam, add3(f.o, add3(scale3(f.u, u), scale3(f.v, v))));
/** A 2D outline in face units → screen outline (stroke it in screen space with `line` so widths stay true). */
export const facePoly = (cam: Cam3, f: Face, poly: Poly): Poly => poly.map(([u, v]) => facePt(cam, f, u, v));
/** Is the face turned towards the camera? */
export const faceVisible = (cam: Cam3, f: Face) => dot3(cross3(f.v, f.u), viewVec(cam)) > 0;
/**
 * Draw in the face's plane: inside `draw`, 1 unit = 1 world unit along u (right) and v (down) from the face origin.
 * Orthographic projection is affine, so fills, text and images land exactly in the plane. Strokes skew with the
 * plane (use facePoly + line for strokes).
 */
export function onFace(ctx: Ctx, cam: Cam3, f: Face, draw: () => void) {
  const o = toScreen(cam, f.o);
  const pu = toScreen(cam, add3(f.o, f.u));
  const pv = toScreen(cam, add3(f.o, f.v));
  ctx.save();
  ctx.transform(pu[0] - o[0], pu[1] - o[1], pv[0] - o[0], pv[1] - o[1], o[0], o[1]);
  draw();
  ctx.restore();
}
const MONO = "Menlo, Consolas, 'DejaVu Sans Mono', monospace";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
/** Text set into a face plane at (u, v) (baseline), size in world units. Returns the advance width (world units). */
export function isoText(ctx: Ctx, cam: Cam3, f: Face, s: string, u: number, v: number, o: { size: number; color?: string; weight?: number; align?: CanvasTextAlign; mono?: boolean; alpha?: number; count?: number }) {
  let wdt = 0;
  onFace(ctx, cam, f, () => {
    ctx.globalAlpha *= o.alpha ?? 1;
    ctx.font = `${o.weight ?? 800} ${o.size}px ${o.mono ? MONO : SANS}`;
    ctx.textAlign = o.align ?? "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = o.color ?? SPOT.ink;
    const str = o.count != null ? s.slice(0, Math.max(0, Math.floor(o.count))) : s;
    ctx.fillText(str, u, v);
    wdt = ctx.measureText(s).width;
  });
  return wdt;
}

// ---------------------------------------------------------------- solids

export type FaceName = "top" | "bottom" | "+x" | "-x" | "+y" | "-y";
export interface SolidOpts {
  /** base colour of every face (default white) */
  fill?: string;
  /** colour of the visible cap (default `fill`) */
  top?: string;
  /** spot colour painted (off register) on one face, or on every lit side ("sides") */
  spot?: { face: FaceName | "sides" | "all"; color: string; alpha?: number };
  /** hatch the sides away from the light (default true) */
  hatch?: boolean;
  /** hatch spacing, px (default 6) */
  gap?: number;
  /** silhouette ink width, px (default 4) */
  edge?: number;
  /** inner edge width, px (default 1.8) */
  inner?: number;
  /** line colour (default ink; chalk on dark paper) */
  ink?: string;
  /** world light direction (default LIGHT3) */
  light?: V3;
  alpha?: number;
  seed: number;
}
export interface SolidInfo {
  /** silhouette, screen px */
  hull: Poly;
  /** depth of the solid's centre */
  depth: number;
  /** flat faces (boxes only) to draw into with onFace / isoText / facePoly */
  faces: Partial<Record<FaceName, Face>>;
}

function hull2(pts: Poly): Poly {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Poly = [], hi: Poly = [];
  for (const q of p) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop();
    hi.push(q);
  }
  lo.pop();
  hi.pop();
  return lo.concat(hi);
}

/** Hatch lines over a region (clip path) in screen space; cross = second direction. */
function hatchIn(ctx: Ctx, clip: Path2D, box: { x0: number; y0: number; x1: number; y1: number }, o: { gap: number; angle: number; w: number; alpha: number; color: string; cross?: boolean }) {
  ctx.save();
  ctx.clip(clip);
  ctx.strokeStyle = o.color;
  ctx.lineWidth = o.w;
  ctx.globalAlpha *= o.alpha;
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  const R = Math.hypot(box.x1 - box.x0, box.y1 - box.y0) / 2 + 2;
  ctx.beginPath();
  for (const a of o.cross ? [o.angle, o.angle + Math.PI / 2.4] : [o.angle]) {
    const ux = Math.cos(a), uy = Math.sin(a);
    for (let d = -R; d <= R; d += o.gap) {
      ctx.moveTo(cx - ux * R - uy * d, cy - uy * R + ux * d);
      ctx.lineTo(cx + ux * R - uy * d, cy + uy * R + ux * d);
    }
  }
  ctx.stroke();
  ctx.restore();
}
const bboxOf = (pts: Poly) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
};
/** Newell normal of a planar polygon. */
function polyNormal(pts: V3[]): V3 {
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return norm([nx, ny, nz]);
}
const faceNameOf = (n: V3): FaceName => {
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  if (az >= ax && az >= ay) return n[2] > 0 ? "top" : "bottom";
  if (ax >= ay) return n[0] > 0 ? "+x" : "-x";
  return n[1] > 0 ? "+y" : "-y";
};

/**
 * A convex prism: `base` (convex planar outline, world) extruded by vector `ext`. Visible faces only, white faces
 * hide what is behind, shadow sides hatched, ink silhouette (thick, boiling) and inner edges (thin).
 */
export function prism3(ctx: Ctx, c: Clock, cam: Cam3, base: V3[], ext: V3, o: SolidOpts): SolidInfo {
  const V = viewVec(cam);
  const L = o.light ?? LIGHT3;
  const ink = o.ink ?? SPOT.ink;
  const fill = o.fill ?? "#fff";
  const n = base.length;
  const topPts = base.map((p) => add3(p, ext));
  const sb = base.map((p) => toScreen(cam, p));
  const st = topPts.map((p) => toScreen(cam, p));
  let cen: V3 = [0, 0, 0];
  for (const p of base) cen = add3(cen, p);
  cen = add3(scale3(cen, 1 / n), scale3(ext, 0.5));
  let nb = polyNormal(base);
  if (dot3(nb, ext) > 0) nb = scale3(nb, -1); // base cap faces away from the extrusion
  const nt = scale3(nb, -1);
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // sides
  const tones = [new Path2D(), new Path2D(), new Path2D(), new Path2D()]; // lit, half, dark, core
  const used = [false, false, false, false];
  const spotSides = new Path2D();
  let spotUsed = false;
  const vis: boolean[] = [];
  const nrm: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = base[i], b = base[(i + 1) % n];
    let nn = norm(cross3(sub3(b, a), ext));
    const mid = scale3(add3(a, b), 0.5);
    if (dot3(nn, sub3(add3(mid, scale3(ext, 0.5)), cen)) < 0) nn = scale3(nn, -1);
    nrm.push(nn);
    const v = dot3(nn, V) > 1e-4;
    vis.push(v);
    if (!v) continue;
    const q = [sb[i], sb[(i + 1) % n], st[(i + 1) % n], st[i]];
    const l = dot3(nn, L);
    const tone = l > 0.15 ? 0 : l > -0.12 ? 1 : l > -0.55 ? 2 : 3;
    const pp = tones[tone];
    pp.moveTo(q[0][0], q[0][1]);
    for (let k = 1; k < 4; k++) pp.lineTo(q[k][0], q[k][1]);
    pp.closePath();
    used[tone] = true;
    const fname = faceNameOf(nn);
    if (o.spot && (o.spot.face === "all" || o.spot.face === fname || (o.spot.face === "sides" && tone === 0))) {
      spotSides.moveTo(q[0][0], q[0][1]);
      for (let k = 1; k < 4; k++) spotSides.lineTo(q[k][0], q[k][1]);
      spotSides.closePath();
      spotUsed = true;
    }
  }
  const all = [...sb, ...st];
  const box = bboxOf(all);
  ctx.fillStyle = fill;
  for (let k = 0; k < 4; k++) if (used[k]) ctx.fill(tones[k]);
  // a whisper of grey on the half tone so faces separate even without hatching
  if (used[1]) {
    ctx.fillStyle = mixHex(fill.startsWith("#") && fill.length === 7 ? fill : "#ffffff", "#8F8B83", 0.08);
    ctx.fill(tones[1]);
  }
  if (spotUsed && o.spot) {
    ctx.save();
    ctx.globalAlpha *= o.spot.alpha ?? 1;
    ctx.fillStyle = o.spot.color;
    ctx.translate(2.5, 2);
    ctx.fill(spotSides);
    ctx.restore();
  }
  if (o.hatch !== false) {
    const gap = o.gap ?? 6;
    if (used[1]) hatchIn(ctx, tones[1], box, { gap: gap * 2, angle: -1.05, w: 1.1, alpha: 0.32, color: ink });
    if (used[2]) hatchIn(ctx, tones[2], box, { gap, angle: -1.05, w: 1.3, alpha: 0.62, color: ink });
    if (used[3]) hatchIn(ctx, tones[3], box, { gap: gap * 0.9, angle: -1.05, w: 1.3, alpha: 0.7, color: ink, cross: true });
  }
  // caps
  const capVisTop = dot3(nt, V) > 1e-4, capVisBot = dot3(nb, V) > 1e-4;
  const capPoly = capVisTop ? st : capVisBot ? sb : null;
  const capN = capVisTop ? nt : nb;
  if (capPoly) {
    const cp = path(capPoly);
    ctx.fillStyle = o.top ?? fill;
    ctx.fill(cp);
    if (o.spot && (o.spot.face === "all" || o.spot.face === faceNameOf(capN))) spot(ctx, c, capPoly, o.spot.color, o.seed + 5, { alpha: o.spot.alpha ?? 1, off: [3, 3] });
    const lc = dot3(capN, L);
    if (o.hatch !== false && lc < -0.12) hatchIn(ctx, cp, bboxOf(capPoly), { gap: o.gap ?? 6, angle: -1.05, w: 1.3, alpha: 0.6, color: ink });
  }
  // inner edges: the cap outline and sharp vertical edges between two visible sides
  const iw = o.inner ?? 1.8;
  if (capPoly) line(ctx, c, capPoly, o.seed + 1, { w: iw, closed: true, color: ink, vary: 0.2 });
  let sharp = 0;
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n;
    if (!vis[i] || !vis[prev]) continue;
    if (dot3(nrm[i], nrm[prev]) < 0.94) {
      line(ctx, c, [sb[i], st[i]], o.seed + 20 + i, { w: iw, color: ink, vary: 0.2, taper: false });
      sharp++;
    }
  }
  if (!sharp) {
    // rounded: one soft crease at the corner nearest the viewer
    let best = -1, bd = -Infinity;
    for (let i = 0; i < n; i++) {
      if (!vis[i] || !vis[(i - 1 + n) % n]) continue;
      const d = dot3(base[i], V);
      if (d > bd) {
        bd = d;
        best = i;
      }
    }
    if (best >= 0) line(ctx, c, [sb[best], st[best]], o.seed + 19, { w: iw, color: ink, alpha: 0.45, vary: 0.2, taper: false });
  }
  const hull = hull2(all);
  line(ctx, c, hull, o.seed, { w: o.edge ?? 4, closed: true, color: ink });
  ctx.restore();
  return { hull, depth: depthOf(cam, cen), faces: {} };
}

/** Rounded-rectangle outline in the floor plane (convex), world units. */
function planRect(x: number, y: number, w: number, d: number, r: number, z: number, seg = 4): V3[] {
  const rr = Math.max(0, Math.min(r, w / 2, d / 2));
  if (rr <= 0.01) return [[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]];
  const out: V3[] = [];
  const corners: [number, number, number][] = [[x + w - rr, y + rr, -Math.PI / 2], [x + w - rr, y + d - rr, 0], [x + rr, y + d - rr, Math.PI / 2], [x + rr, y + rr, Math.PI]];
  for (const [cx, cy, a0] of corners) for (let i = 0; i <= seg; i++) {
    const a = a0 + (i / seg) * (Math.PI / 2);
    out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z]);
  }
  return out;
}

export interface BoxOpts extends SolidOpts {
  /** min corner (world) and size: w along x, d along y, h up */
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** plan corner radius (world units, default 0 = sharp) */
  r?: number;
  /** text on a face (centred), world units */
  label?: { face: FaceName; text: string; size?: number; color?: string; mono?: boolean };
}
/** Stable face frames of a box (u = right, v = down as seen from outside; never mirrored). */
export function boxFaces(x: number, y: number, z: number, w: number, d: number, h: number): Record<FaceName, Face> {
  return {
    top: faceOf([x, y, z + h], [1, 0, 0], [0, 1, 0], w, d),
    bottom: faceOf([x, y + d, z], [1, 0, 0], [0, -1, 0], w, d),
    "+x": faceOf([x + w, y + d, z + h], [0, -1, 0], [0, 0, -1], d, h),
    "-x": faceOf([x, y, z + h], [0, 1, 0], [0, 0, -1], d, h),
    "+y": faceOf([x, y + d, z + h], [1, 0, 0], [0, 0, -1], w, h),
    "-y": faceOf([x + w, y, z + h], [-1, 0, 0], [0, 0, -1], w, h),
  };
}
/** A (rounded-ish) block. Returns its silhouette, depth and face frames for screens, labels and decals. */
export function box3(ctx: Ctx, c: Clock, cam: Cam3, o: BoxOpts): SolidInfo {
  const info = prism3(ctx, c, cam, planRect(o.x, o.y, o.w, o.d, o.r ?? 0, o.z), [0, 0, o.h], o);
  info.faces = boxFaces(o.x, o.y, o.z, o.w, o.d, o.h);
  if (o.label) {
    const f = info.faces[o.label.face]!;
    if (faceVisible(cam, f)) {
      const size = o.label.size ?? Math.min(f.h, f.w) * 0.32;
      isoText(ctx, cam, f, o.label.text, f.w / 2, f.h / 2 + size * 0.36, { size, color: o.label.color ?? o.ink ?? SPOT.ink, weight: 900, align: "center", mono: o.label.mono });
    }
  }
  return info;
}
/** A plate with visible thickness and rounded corners; `bevel` adds an inset rim line on the top face. */
export function slab(ctx: Ctx, c: Clock, cam: Cam3, o: Omit<BoxOpts, "h" | "r"> & { h?: number; r?: number; bevel?: number }): SolidInfo {
  const h = o.h ?? 12;
  const r = o.r ?? Math.min(o.w, o.d) * 0.08;
  const info = box3(ctx, c, cam, { ...o, h, r });
  if (o.bevel && dot3([0, 0, 1], viewVec(cam)) > 0) {
    const b = o.bevel;
    const rim = planRect(o.x + b, o.y + b, o.w - 2 * b, o.d - 2 * b, Math.max(0, r - b), o.z + h).map((p) => toScreen(cam, p));
    line(ctx, c, rim, o.seed + 40, { w: (o.inner ?? 1.8) * 0.8, closed: true, color: o.ink ?? SPOT.ink, alpha: 0.6, vary: 0.2 });
  }
  return info;
}
/** Cylinder (pillars, bars, pucks): (x, y, z) = centre of the base cap, extruded `h` along `axis` (default z). */
export function cylinder3(ctx: Ctx, c: Clock, cam: Cam3, o: SolidOpts & { x: number; y: number; z: number; r: number; h: number; axis?: "x" | "y" | "z"; n?: number }): SolidInfo {
  const n = o.n ?? 36;
  const ax = o.axis ?? "z";
  const base: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const u = Math.cos(a) * o.r, v = Math.sin(a) * o.r;
    base.push(ax === "z" ? [o.x + u, o.y + v, o.z] : ax === "x" ? [o.x, o.y + u, o.z + v] : [o.x + u, o.y, o.z + v]);
  }
  const ext: V3 = ax === "z" ? [0, 0, o.h] : ax === "x" ? [o.h, 0, 0] : [0, o.h, 0];
  return prism3(ctx, c, cam, base, ext, o);
}

/** Dotted floor grid (z = const), fading towards its edges. Dots are screen px. */
export function floorGrid(ctx: Ctx, cam: Cam3, o: { x0: number; y0: number; x1: number; y1: number; step: number; z?: number; r?: number; color?: string; alpha?: number; fade?: boolean; lines?: boolean }) {
  const z = o.z ?? 0;
  const cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2;
  const R = Math.hypot(o.x1 - o.x0, o.y1 - o.y0) / 2;
  ctx.save();
  ctx.fillStyle = o.color ?? SPOT.greyDark;
  ctx.strokeStyle = o.color ?? SPOT.greyDark;
  const rad = o.r ?? 2.2;
  const buckets = [new Path2D(), new Path2D(), new Path2D()];
  for (let x = o.x0; x <= o.x1 + 1e-6; x += o.step)
    for (let y = o.y0; y <= o.y1 + 1e-6; y += o.step) {
      const f = o.fade === false ? 1 : Math.max(0, 1 - Math.hypot(x - cx, y - cy) / R);
      if (f <= 0.02) continue;
      const b = f > 0.66 ? 0 : f > 0.33 ? 1 : 2;
      const p = toScreen(cam, [x, y, z]);
      buckets[b].moveTo(p[0] + rad, p[1]);
      buckets[b].arc(p[0], p[1], rad * (b === 0 ? 1 : b === 1 ? 0.85 : 0.7), 0, Math.PI * 2);
    }
  const base = o.alpha ?? 0.7;
  [1, 0.6, 0.3].forEach((a, i) => {
    ctx.globalAlpha = base * a;
    ctx.fill(buckets[i]);
  });
  if (o.lines) {
    ctx.globalAlpha = base * 0.35;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    for (const [a, b] of [[[o.x0, cy, z], [o.x1, cy, z]], [[cx, o.y0, z], [cx, o.y1, z]]] as [V3, V3][]) {
      const p = toScreen(cam, a), q = toScreen(cam, b);
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Hatched cast shadow (ellipse) on the floor plane under an object, offset away from the light. */
export function groundShadow(ctx: Ctx, cam: Cam3, x: number, y: number, rx: number, ry: number, o: { z?: number; alpha?: number; gap?: number; color?: string; light?: V3 } = {}) {
  const L = o.light ?? LIGHT3;
  const off = 0.35;
  const ox = -L[0] * rx * off, oy = -L[1] * ry * off;
  const pts: Poly = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    pts.push(toScreen(cam, [x + ox + Math.cos(a) * rx, y + oy + Math.sin(a) * ry, o.z ?? 0]));
  }
  const p = path(pts);
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 0.55;
  ctx.fillStyle = "rgba(18,18,18,0.06)";
  ctx.fill(p);
  hatchIn(ctx, p, bboxOf(pts), { gap: o.gap ?? 5, angle: -0.5, w: 1.2, alpha: 1, color: o.color ?? SPOT.ink });
  ctx.restore();
}

/** An ink line through world points (cables, beams, axes); width in screen px. */
export function line3(ctx: Ctx, c: Clock, cam: Cam3, pts: V3[], seed: number, o: { w?: number; color?: string; alpha?: number; closed?: boolean } = {}) {
  line(ctx, c, pts.map((p) => toScreen(cam, p)), seed, { w: o.w ?? 2.4, color: o.color, alpha: o.alpha, closed: o.closed, taper: false });
}

/** Place a 2D drawing (a robot, a label) standing at a world point: returns screen x, y and the px-per-unit scale. */
export function billboard(cam: Cam3, p: V3): { x: number; y: number; s: number; depth: number } {
  const q = project(cam, p);
  return { x: q[0], y: q[1], s: cam.zoom, depth: q[2] };
}
