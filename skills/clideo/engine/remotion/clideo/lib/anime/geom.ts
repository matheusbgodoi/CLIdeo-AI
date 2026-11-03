/**
 * Shapes as polygons (arrays of points). Painters build shapes from primitives, wobble them with noise so they read
 * as hand-drawn, morph between them, and turn them into Path2D for filling, clipping and ink.
 */
import { noise1, Seed, hashString } from "./random";

export type P = [number, number];
export type Poly = P[];

export const TAU = Math.PI * 2;

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 40, rot = 0): Poly {
  const out: Poly = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    out.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return out;
}

export function roundRect(x: number, y: number, w: number, h: number, r: number, perCorner = 6): Poly {
  const rr = Math.min(r, w / 2, h / 2);
  const out: Poly = [];
  const corners: [number, number, number][] = [
    [x + w - rr, y + rr, -Math.PI / 2],
    [x + w - rr, y + h - rr, 0],
    [x + rr, y + h - rr, Math.PI / 2],
    [x + rr, y + rr, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= perCorner; i++) {
      const a = a0 + (i / perCorner) * (Math.PI / 2);
      out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return out;
}

/**
 * A tapered capsule from a to b with end radii ra and rb — limbs, stems, fingers. Points run around the outline.
 */
export function capsule(a: P, b: P, ra: number, rb: number, n = 10): Poly {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const ang = Math.atan2(dy, dx);
  const out: Poly = [];
  for (let i = 0; i <= n; i++) {
    const t = ang - Math.PI / 2 + (i / n) * Math.PI;
    out.push([b[0] + Math.cos(t) * rb, b[1] + Math.sin(t) * rb]);
  }
  for (let i = 0; i <= n; i++) {
    const t = ang + Math.PI / 2 + (i / n) * Math.PI;
    out.push([a[0] + Math.cos(t) * ra, a[1] + Math.sin(t) * ra]);
  }
  return out;
}

/** A soft lumpy circle (stones, bushes, puffs). */
export function blob(cx: number, cy: number, r: number, seed: Seed, lump = 0.18, n = 36, freq = 3): Poly {
  const s = typeof seed === "string" ? hashString(seed) : seed;
  const out: Poly = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + lump * (noise1((i / n) * freq * 4 + 0.5, s) * 2 - 1);
    out.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k]);
  }
  return out;
}

/** Signed shoelace area (positive for the winding `ellipse` produces in y-down canvas space). */
export function signedArea(poly: Poly): number {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return a / 2;
}

/** Unit normals per vertex; for closed polygons they point outward whatever the winding (also on concave parts). */
export function normals(poly: Poly, closed = true): P[] {
  const n = poly.length;
  const sign = closed && signedArea(poly) < 0 ? -1 : 1;
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = poly[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = poly[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const l = Math.hypot(tx, ty) || 1;
    out.push([(sign * ty) / l, (-sign * tx) / l]);
  }
  return out;
}

export function centroid(poly: Poly): P {
  let x = 0;
  let y = 0;
  for (const p of poly) {
    x += p[0];
    y += p[1];
  }
  return [x / poly.length, y / poly.length];
}

export function bounds(poly: Poly): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of poly) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Displace every vertex along its normal by low-frequency noise: the hand-drawn wobble of a line. */
export function wobble(poly: Poly, amp: number, seed: Seed, freq = 0.04, closed = true): Poly {
  const s = typeof seed === "string" ? hashString(seed) : seed;
  const ns = normals(poly, closed);
  let along = 0;
  return poly.map((p, i) => {
    if (i > 0) along += Math.hypot(p[0] - poly[i - 1][0], p[1] - poly[i - 1][1]);
    const d = (noise1(along * freq, s) * 2 - 1) * amp;
    return [p[0] + ns[i][0] * d, p[1] + ns[i][1] * d];
  });
}

/** Resample a polyline to points spaced about `step` apart (keeps outlines even before wobble/ink). */
export function resample(poly: Poly, step: number, closed = true): Poly {
  const pts = closed ? [...poly, poly[0]] : poly;
  const out: Poly = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let d = step - carry;
    while (d <= len) {
      const t = d / len;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      d += step;
    }
    carry = len - (d - step);
  }
  if (closed && out.length > 1) out.pop();
  else if (!closed) out.push(pts[pts.length - 1]);
  return out;
}

export interface Xform {
  x?: number;
  y?: number;
  rot?: number;
  sx?: number;
  sy?: number;
  /** pivot in the polygon's own coordinates */
  ox?: number;
  oy?: number;
}

export function transform(poly: Poly, t: Xform): Poly {
  const c = Math.cos(t.rot ?? 0);
  const s = Math.sin(t.rot ?? 0);
  const sx = t.sx ?? 1;
  const sy = t.sy ?? 1;
  const ox = t.ox ?? 0;
  const oy = t.oy ?? 0;
  return poly.map(([x, y]) => {
    const px = (x - ox) * sx;
    const py = (y - oy) * sy;
    return [(t.x ?? 0) + ox + px * c - py * s, (t.y ?? 0) + oy + px * s + py * c];
  });
}

/** Rotate a point around a pivot. */
export function rotateAround(p: P, pivot: P, ang: number): P {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const x = p[0] - pivot[0];
  const y = p[1] - pivot[1];
  return [pivot[0] + x * c - y * s, pivot[1] + x * s + y * c];
}

/** Morph two polygons with the same vertex count. */
export function morph(a: Poly, b: Poly, t: number): Poly {
  return a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
}

/** Straight-segment Path2D from one or more polygons. */
export function path(polys: Poly | Poly[], closed = true): Path2D {
  const list = (Array.isArray(polys[0]?.[0]) ? polys : [polys]) as Poly[];
  const p = new Path2D();
  for (const poly of list) {
    if (!poly.length) continue;
    p.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) p.lineTo(poly[i][0], poly[i][1]);
    if (closed) p.closePath();
  }
  return p;
}

/** Smooth closed Path2D through the vertices (Catmull–Rom converted to cubic Béziers). */
export function smooth(polys: Poly | Poly[], closed = true, tension = 1): Path2D {
  const list = (Array.isArray(polys[0]?.[0]) ? polys : [polys]) as Poly[];
  const p = new Path2D();
  for (const pts of list) {
    const n = pts.length;
    if (n < 3) continue;
    const get = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    p.moveTo(pts[0][0], pts[0][1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = get(i - 1);
      const p1 = get(i);
      const p2 = get(i + 1);
      const p3 = get(i + 2);
      const k = tension / 6;
      p.bezierCurveTo(
        p1[0] + (p2[0] - p0[0]) * k,
        p1[1] + (p2[1] - p0[1]) * k,
        p2[0] - (p3[0] - p1[0]) * k,
        p2[1] - (p3[1] - p1[1]) * k,
        p2[0],
        p2[1],
      );
    }
    if (closed) p.closePath();
  }
  return p;
}

/** Point-in-polygon (even-odd). */
export function inside(poly: Poly, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/**
 * Minimal SVG path-data parser (M, L, H, V, C, S, Q, Z in absolute and relative forms), flattened to polygons —
 * enough to trace an official vector (the Keymatic robot) into this toolkit's shape language.
 */
export function svgPolys(d: string, curveSteps = 8): Poly[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const polys: Poly[] = [];
  let cur: Poly = [];
  let i = 0;
  let cmd = "";
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let lcx = 0;
  let lcy = 0;
  const num = () => parseFloat(tokens[i++]);
  const isNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);
  const cubic = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => {
    for (let k = 1; k <= curveSteps; k++) {
      const t = k / curveSteps;
      const u = 1 - t;
      cur.push([
        u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex,
        u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey,
      ]);
    }
    lcx = x2;
    lcy = y2;
    x = ex;
    y = ey;
  };
  while (i < tokens.length) {
    if (!isNum()) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case "M": {
        if (cur.length) polys.push(cur);
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        cur = [[x, y]];
        cmd = rel ? "l" : "L";
        break;
      }
      case "L":
        x = ox + num();
        y = oy + num();
        cur.push([x, y]);
        break;
      case "H":
        x = (rel ? x : 0) + num();
        cur.push([x, y]);
        break;
      case "V":
        y = (rel ? y : 0) + num();
        cur.push([x, y]);
        break;
      case "C": {
        const x1 = ox + num();
        const y1 = oy + num();
        const x2 = ox + num();
        const y2 = oy + num();
        const ex = ox + num();
        const ey = oy + num();
        cubic(x1, y1, x2, y2, ex, ey);
        break;
      }
      case "S": {
        const x1 = 2 * x - lcx;
        const y1 = 2 * y - lcy;
        const x2 = ox + num();
        const y2 = oy + num();
        const ex = ox + num();
        const ey = oy + num();
        cubic(x1, y1, x2, y2, ex, ey);
        break;
      }
      case "Q": {
        const qx = ox + num();
        const qy = oy + num();
        const ex = ox + num();
        const ey = oy + num();
        cubic(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey);
        break;
      }
      case "Z":
        x = sx;
        y = sy;
        if (cur.length) polys.push(cur);
        cur = [];
        break;
      default:
        i++;
    }
    if (cmd.toUpperCase() !== "C" && cmd.toUpperCase() !== "S" && cmd.toUpperCase() !== "Q") {
      lcx = x;
      lcy = y;
    }
  }
  if (cur.length) polys.push(cur);
  return polys;
}
