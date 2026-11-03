/**
 * The film finish, applied to every frame after the shot is painted: bloom on the highlights, a warm teal–orange
 * grade with lifted blacks, a light vignette, a static paper tooth and animated film grain stepped at 12 fps.
 * Values are tuned for the golden-hour look; each pass takes a strength so another style can dial it.
 */
import { cached, Ctx, scratch, ctxOf } from "./surface";
import { Rand } from "./random";
import { rgba } from "./color";

export interface FinishSpec {
  w: number;
  h: number;
  frame: number;
  fps: number;
  bloom?: number;
  bloomThreshold?: number;
  /** warm dark colour the blacks are lifted towards */
  lift?: string;
  liftAmount?: number;
  /** teal–orange split strength */
  split?: number;
  vignette?: number;
  grain?: number;
  paper?: number;
  /** where the warm light comes from (for the split-tone gradient), 0..1 frame coords */
  sunX?: number;
  sunY?: number;
  /** extra saturation/contrast, 0 = off, 1 = default */
  punch?: number;
}

/** Bloom: a small, thresholded, blurred copy of the frame screened back over it. */
export function bloom(ctx: Ctx, w: number, h: number, strength: number, threshold = 0.62): void {
  if (strength <= 0) return;
  const k = 6;
  const sw = Math.ceil(w / k);
  const sh = Math.ceil(h / k);
  const small = scratch("bloom-small", sw, sh);
  const sc = ctxOf(small);
  // threshold by pushing contrast around a high pivot: darks go to black, highlights survive
  const c = 1 / (1 - threshold);
  sc.filter = `brightness(${(1 - threshold * 0.55).toFixed(3)}) contrast(${c.toFixed(2)}) saturate(1.3)`;
  sc.drawImage(ctx.canvas, 0, 0, sw, sh);
  const blurredS = scratch("bloom-blur", sw, sh);
  const bc = ctxOf(blurredS);
  bc.filter = "blur(7px)";
  bc.drawImage(small, 0, 0);
  bc.filter = "blur(2px)";
  bc.globalAlpha = 0.8;
  bc.drawImage(small, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = strength;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(blurredS, 0, 0, w, h);
  ctx.restore();
}

/** Grain tiles: seeded mono noise, a handful of variants cycled at 12 fps. */
function grainTile(i: number) {
  return cached(`grain-tile-${i}`, 256, 256, (ctx, w, h) => {
    const r = new Rand(`grain-${i}`);
    const img = ctx.createImageData(w, h);
    for (let p = 0; p < w * h; p++) {
      const v = Math.round(128 + (r.next() + r.next() - 1) * 110);
      img.data[p * 4] = v;
      img.data[p * 4 + 1] = v;
      img.data[p * 4 + 2] = v;
      img.data[p * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
}

/** Static paper tooth over the whole frame (the "painted on paper" feel), cached per size. */
function paperTexture(w: number, h: number) {
  return cached(`paper-${w}x${h}`, w, h, (ctx) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, w, h);
    const r = new Rand("paper");
    for (let i = 0; i < (w * h) / 60; i++) {
      const x = r.next() * w;
      const y = r.next() * h;
      const v = r.next() < 0.5 ? 100 + r.next() * 25 : 135 + r.next() * 25;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, r.next() * 5 + 1, r.next() * 1.6 + 0.6);
    }
    ctx.filter = "blur(0.6px)";
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.filter = "none";
  });
}

export function finish(ctx: Ctx, s: FinishSpec): void {
  const { w, h } = s;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bloom(ctx, w, h, s.bloom ?? 0.42, s.bloomThreshold ?? 0.6);

  // split tone: warm from the sun side, teal into the far corner, soft-light so mid-tones carry it
  const split = s.split ?? 0.28;
  if (split > 0) {
    const sx = (s.sunX ?? 0.75) * w;
    const sy = (s.sunY ?? 0.2) * h;
    const g = ctx.createLinearGradient(sx, sy, w - sx, h - sy * 0.2);
    g.addColorStop(0, rgba("#ffb066", split));
    g.addColorStop(0.55, rgba("#f2c79a", split * 0.4));
    g.addColorStop(1, rgba("#3f8a8c", split * 0.9));
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // painterly punch: a touch more saturation and contrast before the blacks are lifted
  const punch = s.punch ?? 1;
  if (punch > 0) {
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = `saturate(${(1 + 0.16 * punch).toFixed(3)}) contrast(${(1 + 0.08 * punch).toFixed(3)})`;
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.filter = "none";
  }
  // lifted blacks: screen a warm dark colour (raises the floor, leaves highlights alone)
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = rgba(s.lift ?? "#3a2a2c", s.liftAmount ?? 0.42);
  ctx.fillRect(0, 0, w, h);

  // vignette
  const v = s.vignette ?? 0.32;
  if (v > 0) {
    ctx.globalCompositeOperation = "multiply";
    const vg = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.45, w / 2, h * 0.48, Math.hypot(w, h) * 0.62);
    vg.addColorStop(0, "rgba(255,255,255,0)");
    vg.addColorStop(1, rgba("#6b4a3a", v));
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  // paper tooth (static) and film grain (12 fps)
  const paper = s.paper ?? 0.1;
  if (paper > 0) {
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = paper;
    ctx.drawImage(paperTexture(w, h), 0, 0);
  }
  const grain = s.grain ?? 0.09;
  if (grain > 0) {
    const step = Math.floor((s.frame * 12) / s.fps);
    const tile = grainTile(step % 6);
    const r = new Rand(step * 7919 + 13);
    const pat = ctx.createPattern(tile, "repeat");
    if (pat) {
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = grain;
      ctx.translate(-r.next() * 256, -r.next() * 256);
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w + 256, h + 256);
    }
  }
  ctx.restore();
}
