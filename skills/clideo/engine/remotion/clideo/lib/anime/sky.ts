/**
 * Golden-hour sky and stratified clouds. The sky is a vertical gradient (soft teal-blue on top → cream → peach at the
 * horizon) with a broad sun bloom and long, faint horizontal brush strokes. Clouds are horizontal bands: lilac/pink
 * tops (in shade, the sun is below them), cream-lit bellies, ragged dry-brush edges, painted from many flat strokes.
 */
import { cached, Ctx, Surface } from "./surface";
import { Rand, noise1, hashString } from "./random";
import { GOLD, mix, rgba } from "./color";
import { flatStroke, tooth } from "./brush";
import { clamp } from "./motion";

export interface SkySpec {
  key: string;
  w: number;
  h: number;
  /** gradient stops top → bottom: [offset 0..1, colour] */
  stops?: [number, string][];
  /** sun position in the surface (px); its bloom is painted into the sky */
  sunX?: number;
  sunY?: number;
  sunR?: number;
}

export const GOLDEN_STOPS: [number, string][] = [
  [0, GOLD.skyTop],
  [0.28, GOLD.skyHigh],
  [0.55, GOLD.skyMid],
  [0.82, GOLD.skyLow],
  [1, GOLD.horizon],
];

export function sky(spec: SkySpec): Surface {
  return cached(`sky:${spec.key}:${spec.w}x${spec.h}`, spec.w, spec.h, (ctx, w, h) => {
    const stops = spec.stops ?? GOLDEN_STOPS;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const colorAt = (y: number) => {
      const t = clamp(y / h);
      for (let i = 1; i < stops.length; i++) {
        if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0] || 1));
      }
      return stops[stops.length - 1][1];
    };
    // sun bloom
    if (spec.sunX !== undefined && spec.sunY !== undefined) {
      const R = spec.sunR ?? w * 0.9;
      const sg = ctx.createRadialGradient(spec.sunX, spec.sunY, 0, spec.sunX, spec.sunY, R);
      sg.addColorStop(0, rgba(GOLD.sunCore, 0.95));
      sg.addColorStop(0.08, rgba(GOLD.sun, 0.8));
      sg.addColorStop(0.3, rgba(GOLD.skyMid, 0.35));
      sg.addColorStop(1, rgba(GOLD.skyMid, 0));
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);
    }
    // long faint horizontal strokes, in the local sky colour nudged lighter or darker
    const r = new Rand(`${spec.key}-strokes`);
    const n = Math.round((w * h) / 2600);
    for (let i = 0; i < n; i++) {
      const x = r.next() * w;
      const y = r.next() * h;
      const base = colorAt(y);
      const col = r.chance(0.5) ? mix(base, "#fff8e8", r.range(0.08, 0.25)) : mix(base, "#8fa6b0", r.range(0.04, 0.14));
      ctx.globalAlpha = r.range(0.05, 0.16);
      flatStroke(ctx, x, y, r.range(60, 340), r.range(3, 9), r.range(-0.03, 0.03), col, r);
    }
    ctx.globalAlpha = 1;
    tooth(ctx, w, h, `${spec.key}-tooth`, 0.07);
  });
}

export interface CloudSpec {
  key: string;
  /** band length and maximum height, px */
  w: number;
  h: number;
  /** number of humps on the top edge */
  humps?: number;
  /** 0..1, how much the top is lit pink vs lilac (closer to the sun = warmer) */
  warmth?: number;
  /** palette overrides */
  top?: string;
  mid?: string;
  belly?: string;
  light?: string;
  /** haze: mix everything towards this colour (distance) */
  haze?: number;
  hazeColor?: string;
}

/** Paint a stratified cloud band. The returned surface has padding; draw it centred on the band's middle. */
export function cloudBand(spec: CloudSpec): Surface {
  const pad = 24;
  return cached(`cloud:${spec.key}:${spec.w}x${spec.h}`, spec.w + pad * 2, spec.h + pad * 2, (ctx) => paintCloud(ctx, spec, pad));
}

function paintCloud(ctx: Ctx, spec: CloudSpec, pad: number): void {
  const seed = hashString(spec.key);
  const r = new Rand(seed);
  const { w, h } = spec;
  const haze = spec.haze ?? 0;
  const hz = spec.hazeColor ?? GOLD.skyMid;
  const warm = spec.warmth ?? 0.5;
  const top = mix(mix(spec.top ?? GOLD.cloudTop, GOLD.cloudPink, warm * 0.35), hz, haze);
  const mid = mix(mix(spec.mid ?? GOLD.cloudPink, GOLD.cloudPeach, warm * 0.5), hz, haze);
  const belly = mix(spec.belly ?? GOLD.cloudBelly, hz, haze * 0.6);
  const light = mix(spec.light ?? GOLD.cloudLight, hz, haze * 0.4);

  // the top edge is a row of rounded puffs, bigger in the middle of the band and smaller towards its tapered ends
  const base = h * 0.8;
  const puffs: { c: number; s: number; a: number; cap: number }[] = [];
  for (let x = r.range(0, 0.04) * w; x < w; ) {
    const u = x / w;
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.7);
    const s = (h * r.range(0.35, 0.8) * (0.45 + 0.55 * env)) | 0;
    puffs.push({ c: x, s: Math.max(6, s), a: (0.3 + 0.7 * env) * r.range(0.55, 1), cap: r.range(0.25, 0.6) });
    x += Math.max(8, s * r.range(0.7, 1.35));
  }
  const topY = (x: number) => {
    let b = 0;
    for (const k of puffs) {
      const d = (x - k.c) / k.s;
      if (d > -1 && d < 1) b = Math.max(b, k.a * Math.sqrt(1 - d * d));
    }
    const u = x / w;
    const env = Math.min(1, Math.pow(Math.sin(Math.PI * clamp(u)), 0.5) * 1.4);
    const fine = (noise1(x * 0.11, seed + 1) - 0.5) * 0.05;
    return base - h * 0.85 * clamp(b * env + fine, 0, 1);
  };
  const capAt = (x: number) => {
    let c = 0.35;
    let best = -1;
    for (const k of puffs) {
      const d = 1 - Math.abs(x - k.c) / k.s;
      if (d > best) {
        best = d;
        c = k.cap;
      }
    }
    return c;
  };
  // the underside: mostly flat, with a few shallow hanging lobes
  const lobes = puffs.filter(() => r.chance(0.35)).map((k) => ({ c: k.c + r.range(-0.5, 0.5) * k.s, s: k.s * r.range(0.8, 1.6), a: r.range(0.06, 0.16) }));
  const botY = (x: number) => {
    const u = x / w;
    const env = Math.pow(Math.sin(Math.PI * clamp(u)), 0.8);
    let lobe = 0;
    for (const k of lobes) {
      const d = (x - k.c) / k.s;
      if (d > -1 && d < 1) lobe = Math.max(lobe, k.a * Math.sqrt(1 - d * d));
    }
    return base + h * env * (0.05 + 0.08 * noise1(x * 0.015, seed + 3) + lobe);
  };

  ctx.save();
  ctx.translate(pad, pad);
  const step = 2;
  const outline = new Path2D();
  outline.moveTo(0, base);
  for (let x = 0; x <= w; x += step) outline.lineTo(x, Math.min(topY(x), botY(x) - 0.5));
  for (let x = w; x >= 0; x -= step) outline.lineTo(x, botY(x));
  outline.closePath();

  // lit body first, then the shaded caps on the puffs, then the brushy transition
  ctx.fillStyle = belly;
  ctx.fill(outline);
  ctx.save();
  ctx.clip(outline);
  // caps: strokes hugging the top edge, reaching down by a per-puff depth
  const nCap = Math.round((w * h) / 60);
  for (let i = 0; i < nCap; i++) {
    const x = r.next() * w;
    const t0 = topY(x);
    const b0 = botY(x);
    const depth = (b0 - t0) * capAt(x) * r.range(0.4, 1.15);
    const y = t0 + r.next() * depth;
    const isMid = (y - t0) / Math.max(1, depth) > 0.62;
    ctx.globalAlpha = r.range(0.7, 1);
    flatStroke(ctx, x, y, r.range(10, 34), r.range(2.5, 6), r.range(-0.08, 0.08), isMid ? mid : top, r);
  }
  // warm mid strokes where cap meets body, and a lit band low in the body
  const nMid = Math.round((w * h) / 160);
  for (let i = 0; i < nMid; i++) {
    const x = r.next() * w;
    const t0 = topY(x);
    const b0 = botY(x);
    const y = t0 + (b0 - t0) * (capAt(x) * 0.9 + r.range(-0.1, 0.25));
    ctx.globalAlpha = r.range(0.35, 0.8);
    flatStroke(ctx, x, y, r.range(10, 30), r.range(2, 4.5), r.range(-0.06, 0.06), mid, r);
  }
  const nLight = Math.round((w * h) / 120);
  for (let i = 0; i < nLight; i++) {
    const x = r.next() * w;
    const t0 = topY(x);
    const b0 = botY(x);
    const y = t0 + (b0 - t0) * r.range(0.62, 1);
    ctx.globalAlpha = r.range(0.4, 0.95);
    flatStroke(ctx, x, y, r.range(16, 52), r.range(2, 5), r.range(-0.04, 0.04), light, r);
  }
  // a few cap-coloured streaks inside the body for volume
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < w / 14; i++) {
    const x = r.next() * w;
    const y = topY(x) + (botY(x) - topY(x)) * r.range(0.35, 0.75);
    flatStroke(ctx, x, y, r.range(12, 34), r.range(1.5, 3), r.range(-0.05, 0.05), top, r);
  }
  ctx.restore();

  // ragged edges: little dabs poking out of the top (cap colour) and the bottom (lit colour)
  for (let x = 0; x <= w; x += 2) {
    const t0 = topY(x);
    const b0 = botY(x);
    if (b0 - t0 < 3) continue;
    if (r.chance(0.55)) {
      ctx.globalAlpha = r.range(0.5, 1);
      flatStroke(ctx, x, t0 + 1.5, r.range(3, 9), r.range(1.4, 3), Math.PI / 2 + r.range(-0.6, 0.6), top, r);
    }
    if (r.chance(0.25)) {
      ctx.globalAlpha = r.range(0.5, 0.95);
      flatStroke(ctx, x + r.range(-4, 4), b0 - 1, r.range(8, 26), r.range(1.5, 3.2), r.range(-0.08, 0.08), light, r);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Bands for a whole sky: a seeded arrangement of cloud bands with sizes falling off with distance (height). */
export interface BandPlacement {
  surf: Surface;
  x: number;
  y: number;
  /** drift speed px/s (multiplane: nearer = faster) */
  drift: number;
}

export function cloudDeck(key: string, w: number, rows: { y: number; h: number; count: number; len: [number, number]; haze: number; warmth: number; drift: number }[]): BandPlacement[] {
  const r = new Rand(key);
  const out: BandPlacement[] = [];
  rows.forEach((row, ri) => {
    for (let i = 0; i < row.count; i++) {
      const len = Math.round(r.range(row.len[0], row.len[1]));
      const hh = Math.round(row.h * r.range(0.75, 1.2));
      const surf = cloudBand({ key: `${key}-${ri}-${i}`, w: len, h: hh, haze: row.haze, warmth: row.warmth });
      const x = ((i + r.range(-0.3, 0.3)) / row.count) * w * 1.25 - w * 0.12 + (ri % 2) * w * 0.15;
      out.push({ surf, x, y: row.y + r.range(-0.4, 0.4) * row.h, drift: row.drift });
    }
  });
  return out;
}

/** Draw a deck at time t (seconds) with the given extra offset (camera). */
export function drawDeck(ctx: Ctx, deck: BandPlacement[], t: number, ox = 0, oy = 0, wrapW = 0): void {
  for (const b of deck) {
    let x = b.x + b.drift * t + ox;
    if (wrapW > 0) {
      const span = wrapW + b.surf.width;
      x = ((((x + b.surf.width) % span) + span) % span) - b.surf.width;
    }
    ctx.drawImage(b.surf, x - b.surf.width / 2, b.y + oy - b.surf.height / 2);
  }
}

