/**
 * Offscreen surfaces and the painting cache. Static paintings (sky, cloud bands, foliage clumps, far layers) are
 * painted once per render worker into a module-level map keyed by everything that shapes them, then composited
 * every frame with transforms. A key must name every parameter of the painting, or two different paintings would
 * share a canvas.
 */

export type Ctx = CanvasRenderingContext2D;
export type Surface = HTMLCanvasElement;

export function makeSurface(w: number, h: number): Surface {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export const ctxOf = (s: Surface): Ctx => s.getContext("2d") as Ctx;

const CACHE = new Map<string, Surface>();
let cachedPixels = 0;

/** Paint once, reuse forever (per worker). `paint` receives a clean context of the requested size. */
export function cached(key: string, w: number, h: number, paint: (ctx: Ctx, w: number, h: number) => void): Surface {
  const hit = CACHE.get(key);
  if (hit) return hit;
  const s = makeSurface(w, h);
  const ctx = ctxOf(s);
  paint(ctx, s.width, s.height);
  CACHE.set(key, s);
  cachedPixels += s.width * s.height;
  return s;
}

export const cacheStats = () => ({ surfaces: CACHE.size, megapixels: cachedPixels / 1e6 });

/** A reusable scratch surface (resized on demand) for per-frame offscreen work such as bloom or masks. */
const SCRATCH = new Map<string, Surface>();
export function scratch(name: string, w: number, h: number): Surface {
  let s = SCRATCH.get(name);
  if (!s) {
    s = makeSurface(w, h);
    SCRATCH.set(name, s);
  }
  if (s.width !== Math.ceil(w) || s.height !== Math.ceil(h)) {
    s.width = Math.ceil(w);
    s.height = Math.ceil(h);
  } else {
    const c = ctxOf(s);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.filter = "none";
    c.clearRect(0, 0, s.width, s.height);
  }
  return s;
}

/** Run a drawing block with save/restore. */
export function iso(ctx: Ctx, fn: () => void): void {
  ctx.save();
  try {
    fn();
  } finally {
    ctx.restore();
  }
}

/** Blurred copy of a surface (painted once, cached): used for depth of field on near/far plates. */
export function blurred(key: string, src: Surface, radius: number, pad = radius * 2): Surface {
  return cached(`blur:${key}:${radius}`, src.width + pad * 2, src.height + pad * 2, (ctx) => {
    ctx.filter = `blur(${radius}px)`;
    ctx.drawImage(src, pad, pad);
    ctx.filter = "none";
  });
}
