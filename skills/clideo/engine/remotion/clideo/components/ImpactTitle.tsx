import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { DISPLAY, displayFonts } from "../lib/displayFonts";
import { EASES } from "../lib/easeWizz";
import { hash2, hashString } from "../lib/anime/random";

displayFonts();

/**
 * An impact title for a short, punchy line ("É insano isso."): the manga / anime title drop.
 * Beat by beat (times are seconds from the Sequence start, all spoken-word times come as props):
 *  - `pre` ("É") lands as a small ink tag top-left of the word; the frame starts tinting blue.
 *  - On `word` the frame punches in (a backdrop lens zoom + camera shake) on an anime IMPACT FRAME: one frame where
 *    the picture underneath becomes ink lineart on white paper and everything drawn is solid ink; next frame the
 *    picture is a blue tritone with halftone screentone at the edges, manga focus lines converge on the word, a
 *    shockwave ring blows out, a jagged blue burst MORPHS out of the ring, and the letters slam in one per frame
 *    from 2.2x with a zoom smear and an overshoot (white face, ink outline, blue 3D extrusion, screentone hatching),
 *    with an RGB split + slice glitch for three frames.
 *  - On `post` ("ISSO.") a second, inverted impact frame, the word recoils, the burst re-spikes and a frosted-glass
 *    chip whips in from the right.
 *  - While held: lines, burst and letters boil on twos (the ink identity), the camera keeps creeping in.
 *  - Last ~0.13 s: a wind-up and a whip-out to the left (smear + horizontal backdrop blur), ready to cut.
 * Mount it over the full 1080x1920 frame in a Sequence that spans the phrase; it treats the frame below through
 * backdrop filters (no need to hide the speaker). Hide the running captions while it is up (it is the caption).
 */
export interface ImpactTitleProps {
  pre?: string; // small word before ("É")
  preAtS?: number;
  word: string; // the hero word ("INSANO"), set in Akira
  wordAtS: number; // the hit: the spoken hero word starts
  post?: string; // small word after ("ISSO."), on a glass chip
  postAtS?: number;
  durationS: number; // the title leaves (whip-out) on its last ~0.13 s
  accent?: string; // the spot blue (the UNO card he holds)
  seed?: number;
  centerY?: number; // y of the hero word's centre (default 1170: on the chest, under the chin in full mode)
  focusY?: number; // y of the speaker's face centre: the punch-in zooms around it, focus lines frame it (default 660)
}

const INK = "#0B0B12";
const INK_RGB: RGB = [11, 11, 18];
const WHITE: RGB = [255, 255, 255];
const NAVY: RGB = [4, 9, 36];
const DIR: [number, number] = [0.42, 0.91]; // extrusion direction (down, a bit right)
const WORD_ROT = -0.11; // the word climbs to the right
const STAGGER = 0.034; // one letter per frame at 30 fps
const STRETCH = 1.28; // Akira Expanded, stretched taller: chunkier on a vertical frame
const MAX_WORD_W = 880; // inside the 60..1020 safe zone, with the outline and extrusion
const LENS_M = 300; // map margin, lets the map slide for camera shake
const MX = 440; // the drawing canvases reach this far past the frame's left/right edges (burst spikes, whip smear)

type RGB = [number, number, number];
const hexRgb = (h: string): RGB => {
  const s = h.replace("#", "");
  const v = s.length === 3 ? s.split("").map((c) => c + c).join("") : s;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
};
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgba = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 at `at`, falling with time constant `tau`; 0 before `at` */
const decay = (t: number, at: number, tau: number) => (t < at ? 0 : Math.exp(-(t - at) / tau));
/** 0 → 1 with one overshoot past 1 and a quick settle: something thrown at the lens landing on the page */
const slam = (tau: number, k = 0.045, w = 26) => (tau <= 0 ? 0 : 1 - Math.exp(-tau / k) * Math.cos(tau * w));
const { expoOut } = EASES;

// ---------- fonts ----------
const FAMILIES = ["Akira", "Big Shoulders"];
const fontsReady = () => {
  if (typeof document === "undefined" || !document.fonts) return false;
  return FAMILIES.every((fam) => {
    let ok = false;
    document.fonts.forEach((f) => {
      if (f.family.replace(/['"]/g, "") === fam && f.status === "loaded") ok = true;
    });
    return ok;
  });
};

/** Waits (inside a delayRender) for the display faces and the lens map, so the canvas never paints a fallback. */
const useReady = (mapUri: string) => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("ImpactTitle: fonts + lens map"));
  useEffect(() => {
    if (ready) {
      continueRender(handle);
      return;
    }
    let alive = true;
    const img = new Image();
    img.src = mapUri;
    const mapLoaded = img.decode().catch(() => undefined);
    const tick = () => {
      if (!alive) return;
      if (fontsReady()) mapLoaded.then(() => alive && setReady(true));
      else setTimeout(tick, 20);
    };
    tick();
    return () => {
      alive = false;
    };
  }, [ready, handle, mapUri]);
  return ready;
};

// ---------- canvases ----------
const makeCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};
const tinted = (src: HTMLCanvasElement, color: string, into?: HTMLCanvasElement) => {
  const c = into ?? makeCanvas(src.width, src.height);
  const g = c.getContext("2d")!;
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-over";
  return c;
};
/** Grow a silhouette by r px (an ink outline that stays even on stretched glyphs). */
const dilated = (src: HTMLCanvasElement, r: number, color: string) => {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext("2d")!;
  const n = Math.max(18, Math.ceil(r * 1.6));
  for (const rr of [r, r * 0.66, r * 0.33]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.drawImage(src, Math.cos(a) * rr, Math.sin(a) * rr);
    }
  }
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-over";
  return c;
};

// ---------- the hero word: sprites and layout ----------
interface Sprite {
  c: HTMLCanvasElement;
  ax: number; // face centre in sprite css px
  ay: number;
  w: number;
  h: number;
}
interface Glyph {
  ch: string;
  x: number; // face centre in word frame
  y: number;
  r0: number; // throw rotation
  rest: number; // rest rotation
  sprite: Sprite;
}
interface Layout {
  fs: number;
  capH: number;
  width: number;
  depth: number;
  glyphs: Glyph[];
}
const SPRITE_RES = 2;
const SPRITES = new Map<string, Sprite>();
const LAYOUTS = new Map<string, Layout>();

function letterSprite(ch: string, fs: number, accent: RGB): Sprite {
  const key = `${ch}|${fs.toFixed(2)}|${accent.join(",")}`;
  const hit = SPRITES.get(key);
  if (hit) return hit;
  const R = SPRITE_RES;
  const font = `900 ${fs}px ${DISPLAY.impact}`;
  const mg = makeCanvas(4, 4).getContext("2d")!;
  mg.font = font;
  mg.textAlign = "center";
  const m = mg.measureText(ch);
  const asc = m.actualBoundingBoxAscent;
  const desc = Math.max(0, m.actualBoundingBoxDescent);
  const left = m.actualBoundingBoxLeft;
  const right = m.actualBoundingBoxRight;
  const depth = fs * 0.2;
  const out = fs * 0.075;
  const rim = Math.max(2.2, fs * 0.024);
  const ex = DIR[0] * depth;
  const ey = DIR[1] * depth;
  const pad = out + 8;
  const w = left + right + ex + pad * 2;
  const h = (asc + desc) * STRETCH + ey + pad * 2;
  const ox = pad + left;
  const oy = pad + asc * STRETCH;

  const glyphMask = (fill: string | CanvasGradient | ((g: CanvasRenderingContext2D) => string | CanvasGradient)) => {
    const c = makeCanvas(w * R, h * R);
    const g = c.getContext("2d")!;
    g.setTransform(R, 0, 0, R * STRETCH, ox * R, oy * R);
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillStyle = typeof fill === "function" ? fill(g) : fill;
    g.fillText(ch, 0, 0);
    return c;
  };
  const mask = glyphMask("#fff");
  // extruded solid → ink outline around the whole block
  const solid = makeCanvas(w * R, h * R);
  const sg = solid.getContext("2d")!;
  for (let d = 0; d <= depth; d += 1) sg.drawImage(mask, ex * (d / depth) * R, ey * (d / depth) * R);
  const ink = dilated(solid, out * R, INK);

  const c = makeCanvas(w * R, h * R);
  const g = c.getContext("2d")!;
  g.drawImage(ink, 0, 0);
  // extrusion: bright spot blue at the face, deep navy at the back, in bands
  const deep = mix(accent, NAVY, 0.84);
  const bands = 7;
  const bandC: HTMLCanvasElement[] = [];
  for (let b = 0; b < bands; b++) bandC.push(tinted(mask, rgba(mix(mix(accent, NAVY, 0.28), deep, b / (bands - 1)))));
  for (let d = depth; d >= 1; d -= 1) {
    const b = Math.min(bands - 1, Math.floor((d / depth) * bands));
    g.drawImage(bandC[b], ex * (d / depth) * R, ey * (d / depth) * R);
  }
  // a few ink speed-hatch strokes on the extrusion (manga shading)
  // face rim (ink line between face and extrusion)
  g.drawImage(dilated(mask, rim * R, INK), 0, 0);
  // face: paper white to a cold tint, screentone hatching on its lower third
  const face = glyphMask((fg) => {
    const gr = fg.createLinearGradient(0, -asc, 0, desc);
    gr.addColorStop(0, "#FFFFFF");
    gr.addColorStop(0.55, "#F4F7FF");
    gr.addColorStop(1, rgba(mix(accent, WHITE, 0.86)));
    return gr;
  });
  const fg = face.getContext("2d")!;
  fg.setTransform(1, 0, 0, 1, 0, 0);
  fg.globalCompositeOperation = "source-atop";
  fg.strokeStyle = rgba(accent, 0.5);
  fg.lineWidth = 1.4 * R;
  const hatchTop = (oy - asc * STRETCH * 0.36) * R;
  const hatchBot = (oy + desc * STRETCH) * R;
  for (let x = -h * R; x < w * R + h * R; x += 7 * R) {
    fg.beginPath();
    fg.moveTo(x, hatchBot);
    fg.lineTo(x + (hatchBot - hatchTop), hatchTop);
    fg.stroke();
  }
  // a hard white gloss notch on the top edge
  fg.fillStyle = "rgba(255,255,255,0.9)";
  fg.fillRect(0, (oy - asc * STRETCH) * R, w * R, 3 * R);
  g.drawImage(face, 0, 0);

  const sprite: Sprite = { c, ax: ox + (right - left) / 2, ay: oy - ((asc - desc) * STRETCH) / 2, w, h };
  SPRITES.set(key, sprite);
  return sprite;
}

function wordLayout(word: string, accent: RGB, seed: number): Layout {
  const key = `${word}|${accent.join(",")}|${seed}`;
  const hit = LAYOUTS.get(key);
  if (hit) return hit;
  const chars = Array.from(word);
  const g = makeCanvas(4, 4).getContext("2d")!;
  g.textAlign = "center";
  const H = (i: number, k: number) => hash2(i * 53 + k * 1009, k, seed);
  const sizeF = chars.map((_, i) => (i === 0 ? 1.08 : 0.95 + 0.1 * H(i, 1)));
  const measure = (fs: number) => {
    let total = 0;
    chars.forEach((ch, i) => {
      g.font = `900 ${fs * sizeF[i]}px ${DISPLAY.impact}`;
      total += g.measureText(ch).width;
    });
    const track = -0.035 * fs * (chars.length - 1);
    return total + track + DIR[0] * fs * 0.2 + fs * 0.15;
  };
  let fs = 300;
  for (let k = 0; k < 4; k++) fs = Math.min(300, fs * (MAX_WORD_W / measure(fs)));
  const width = measure(fs);
  g.font = `900 ${fs}px ${DISPLAY.impact}`;
  const capH = g.measureText("H").actualBoundingBoxAscent * STRETCH;
  const depth = fs * 0.2;
  let cursor = -width / 2 + fs * 0.075 - (DIR[0] * depth) / 2;
  const glyphs: Glyph[] = chars.map((ch, i) => {
    const s = fs * sizeF[i];
    g.font = `900 ${s}px ${DISPLAY.impact}`;
    const m = g.measureText(ch);
    const adv = m.width;
    const asc = m.actualBoundingBoxAscent;
    const desc = Math.max(0, m.actualBoundingBoxDescent);
    const x = cursor + adv / 2 + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
    cursor += adv - 0.035 * fs;
    const y = capH / 2 - ((asc - desc) * STRETCH) / 2 + (H(i, 2) - 0.5) * fs * 0.08;
    const side = H(i, 3) < 0.5 ? -1 : 1;
    return {
      ch,
      x,
      y,
      r0: side * (0.22 + 0.25 * H(i, 4)),
      rest: (H(i, 5) - 0.5) * 0.08,
      sprite: letterSprite(ch, s, accent),
    };
  });
  const layout = { fs, capH, width, depth, glyphs };
  LAYOUTS.set(key, layout);
  return layout;
}

// ---------- the lens (backdrop punch-in) ----------
const MAP_URIS = new Map<string, string>();
/** displacement ramp span: covers the whole frame (plus the shake margin) seen from the zoom centre */
const lensSpan = (W: number, H: number, cx: number, cy: number) => 2 * (Math.max(cx, W - cx, cy, H - cy) + LENS_M) + 40;
function lensMap(W: number, H: number, cx: number, cy: number) {
  const LENS_D = lensSpan(W, H, cx, cy);
  const key = `${W}|${H}|${cx}|${cy}`;
  const hit = MAP_URIS.get(key);
  if (hit) return hit;
  const mw = W + 2 * LENS_M;
  const mh = H + 2 * LENS_M;
  const x0 = cx + LENS_M - LENS_D / 2;
  const y0 = cy + LENS_M - LENS_D / 2;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${mw}" height="${mh}"><defs>` +
    `<linearGradient id="r" gradientUnits="userSpaceOnUse" x1="${x0}" y1="0" x2="${x0 + LENS_D}" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>` +
    `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y0 + LENS_D}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#0f0"/></linearGradient>` +
    `</defs><rect width="${mw}" height="${mh}" fill="url(#r)"/><rect width="${mw}" height="${mh}" fill="url(#g)" style="mix-blend-mode:screen"/></svg>`;
  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  MAP_URIS.set(key, uri);
  return uri;
}

// ---------- the component ----------
export const ImpactTitle: React.FC<ImpactTitleProps> = ({
  pre,
  preAtS = 0,
  word,
  wordAtS,
  post,
  postAtS,
  durationS,
  accent = "#1F5BFF",
  seed = 7,
  centerY = 1170,
  focusY = 660,
}) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: Hh } = useVideoConfig();
  const fid = `impact-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const mainRef = useRef<HTMLCanvasElement>(null);
  const halfRef = useRef<HTMLCanvasElement>(null);
  const work = useRef<{ scene: HTMLCanvasElement; word: HTMLCanvasElement; tint: HTMLCanvasElement } | null>(null);
  const cx = W / 2;
  const cy = centerY;
  const mapUri = useMemo(() => lensMap(W, Hh, cx, focusY), [W, Hh, cx, focusY]);
  const lensD = lensSpan(W, Hh, cx, focusY);
  // the focus ellipse frames face + word: lines and screentone live outside it
  const fcy = (focusY + centerY) / 2;
  const rxIn = 560;
  const ryIn = Math.max(380, Math.abs(centerY - focusY) / 2 + 330);
  const ready = useReady(mapUri);
  const acc = useMemo(() => hexRgb(accent), [accent]);
  const seedN = (seed >>> 0) ^ hashString(word);
  const H = (a: number, b: number, k: number) => hash2(a * 31 + k * 977, b, seedN);

  // ---- timeline ----
  const t = frame / fps;
  const dt = 1 / fps;
  // hits sit on the frame grid, so the impact frame is exactly one frame
  const fH = Math.round(wordAtS * fps);
  const tw = fH / fps;
  const tp = Math.round((postAtS ?? wordAtS + 0.4) * fps) / fps;
  const fP = post ? Math.round(tp * fps) : -999;
  const lastF = Math.max(fH + 8, Math.round(durationS * fps) - 1);
  const tOut = Math.max(tw + 0.3, durationS - 0.13);
  const wp = clamp01((t - tOut) / Math.max(dt, lastF / fps - tOut)); // whip-out progress
  const whipE = wp * wp * wp;
  const antic = smooth(tOut - 0.12, tOut, t) * (1 - wp);
  const whipX = (t: number) => {
    const p = clamp01((t - tOut) / Math.max(dt, lastF / fps - tOut));
    return 26 * smooth(tOut - 0.12, tOut, t) * (1 - p) - 1050 * p * p * p;
  };
  const ovX = whipX(t);
  const ovV = ovX - whipX(t - dt); // px moved since the last frame (a full-open shutter smear)
  const hitAge = frame - fH;
  const inkFrame = frame === fH; // impact frame: lineart on paper, everything drawn in ink
  const invFrame = frame === fP; // second impact frame, inverted
  const glyphCount = Array.from(word).length;

  // camera shake (shared by the backdrop lens and the overlays)
  let shakeA = 30 * decay(t, tw, 0.1) + 18 * decay(t, tp, 0.08) + 5 * decay(t, preAtS, 0.05);
  for (let i = 1; i < glyphCount; i++) shakeA += 7 * decay(t, tw + i * STAGGER, 0.045);
  const shX = shakeA * (H(frame, 0, 21) * 2 - 1);
  const shY = shakeA * 0.75 * (H(frame, 0, 22) * 2 - 1);
  const shR = shakeA * 0.0011 * (H(frame, 0, 23) * 2 - 1);

  // lens zoom
  const zoom =
    1 +
    0.025 * smooth(preAtS, preAtS + 0.12, t) * (t < tw ? 1 : 0) +
    (t >= tw ? 0.12 + 0.11 * decay(t, tw, 0.09) + 0.035 * smooth(tw + 0.25, durationS, t) : 0) +
    0.05 * decay(t, tp, 0.08) +
    0.3 * whipE;
  const zk = 1 - 1 / zoom;
  const maxT = 0.8 * zk * Math.min(cx, W - cx, focusY, Hh - focusY);
  const tX = Math.max(-maxT, Math.min(maxT, shX));
  const tY = Math.max(-maxT, Math.min(maxT, shY));
  const mX = zk > 0.004 ? Math.max(-LENS_M, Math.min(LENS_M, tX / zk)) : 0;
  const mY = zk > 0.004 ? Math.max(-LENS_M, Math.min(LENS_M, tY / zk)) : 0;
  const lensScale = -lensD * zk;

  // tone of the frame below
  const kInk = inkFrame || invFrame ? 1 : 0;
  let kTone = t < tw ? 0.3 * smooth(preAtS, preAtS + 0.1, t) : 0.8 + 0.2 * decay(t, tw + dt, 0.12);
  kTone *= 1 - 0.6 * wp;
  if (kInk) kTone = 0;
  const chroma = hitAge === 1 ? 16 : hitAge === 2 ? 9 : hitAge === 3 ? 4 : frame === fP + 1 ? 10 : frame === fP + 2 ? 4 : 18 * whipE;
  const blurX = 64 * wp * wp;
  const blurY = hitAge === 0 || hitAge === 1 ? 2 : 0;
  const tone = [NAVY, mix(NAVY, acc, 0.62), acc, mix(acc, WHITE, 0.62), [243, 246, 255] as RGB];
  const table = (ch: 0 | 1 | 2) => tone.map((c) => (c[ch] / 255).toFixed(4)).join(" ");
  const bwSlope = invFrame ? -7 : 7;
  const bwIcpt = invFrame ? 0.5 + 7 * 0.47 : 0.5 - 7 * 0.47;

  // flashes
  const flash =
    hitAge === 0
      ? { c: "#ffffff", a: 0.3 }
      : hitAge === 1
        ? { c: accent, a: 0.38 }
        : hitAge === 2
          ? { c: accent, a: 0.14 }
          : frame === fP + 1
            ? { c: "#ffffff", a: 0.22 }
            : { c: accent, a: 0 };
  const halfA = (t < tw ? 0 : 0.85) * (1 - wp) * (invFrame ? 0 : 1);

  // the post chip (glass), in word frame
  const chipT = t - tp - dt;
  const chipE = expoOut(clamp01(chipT / 0.17));
  const chipOn = !!post && chipT >= 0 && frame !== fP;

  // word frame transform pieces (shared by canvas and the DOM chip)
  const holdP = smooth(tw + 0.2, durationS, t);
  const recoil = decay(t, tp, 0.07);
  const wordScale = (1 + 0.035 * holdP) * (1 + 0.07 * recoil) * (1 + 0.05 * antic);
  const wordDy = -20 * decay(t, tp, 0.09);
  const wordRot = WORD_ROT + 0.035 * EASES.inOut(holdP) - 0.03 * recoil; // keeps turning while held
  const bucket = Math.floor(frame / 2); // boil on twos

  useLayoutEffect(() => {
    const main = mainRef.current;
    const half = halfRef.current;
    if (!main || !half) return;
    const ctx = main.getContext("2d")!;
    const hctx = half.getContext("2d")!;
    const SW = W + 2 * MX;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, SW, Hh);
    hctx.clearRect(0, 0, W, Hh);
    if (!ready) return;
    if (!work.current) work.current = { scene: makeCanvas(SW, Hh), word: makeCanvas(SW, Hh), tint: makeCanvas(SW, Hh) };
    const { scene, word: wordC, tint } = work.current;
    const g = scene.getContext("2d")!;
    const wg = wordC.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, SW, Hh);
    wg.setTransform(1, 0, 0, 1, 0, 0);
    wg.clearRect(0, 0, SW, Hh);
    // frame coordinates from here on (canvas x = frame x + MX)
    g.setTransform(1, 0, 0, 1, MX, 0);
    wg.setTransform(1, 0, 0, 1, MX, 0);
    const L = wordLayout(word.toUpperCase(), acc, seed);
    const hit = t >= tw;

    // ---- halftone screentone on the frame (multiplied over the tritone), denser toward the edges ----
    if (hit) {
      hctx.fillStyle = rgba(mix(NAVY, acc, 0.25));
      const sp = 15;
      const drift = t * 18;
      const a = 0.52;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const R = Math.hypot(W, Hh);
      for (let v = -R; v < R; v += sp) {
        for (let u = -R; u < R; u += sp) {
          const x = cx + (u + drift) * ca - v * sa;
          const y = cy + (u + drift) * sa + v * ca;
          if (x < -10 || x > W + 10 || y < -10 || y > Hh + 10) continue;
          const dn = Math.hypot((x - cx) / rxIn, (y - fcy) / ryIn);
          const rr = 7.6 * smooth(0.85, 1.55, dn);
          if (rr < 0.4) continue;
          hctx.beginPath();
          hctx.arc(x, y, rr, 0, Math.PI * 2);
          hctx.fill();
        }
      }
    }

    if (t < preAtS - 0.001) return;

    // ---- manga focus lines, converging on the word ----
    if (hit) {
      const conv = inkFrame ? 1 : expoOut(clamp01((t - tw) / 0.16));
      const kick = decay(t, tp, 0.09);
      const n = 132;
      for (let i = 0; i < n; i++) {
        const a = ((i + H(i, bucket, 1) * 0.9) / n) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const inner = (1 + 0.34 * H(i, bucket, 2)) * (1 + 1.5 * (1 - conv)) * (1 - 0.12 * kick);
        const ix = cx + ca * rxIn * inner;
        const iy = fcy + sa * ryIn * inner;
        const ox = cx + ca * 2000;
        const oy = fcy + sa * 2000;
        const r3 = H(i, bucket, 3);
        const wd = 1.4 + 16 * r3 * r3;
        g.globalAlpha = 1 - smooth(0, 0.7, wp); // the lines stay with the frame, they do not whip away
        g.fillStyle = H(i, bucket, 4) < 0.14 ? "rgba(255,255,255,0.95)" : INK;
        g.beginPath();
        g.moveTo(ix, iy);
        g.lineTo(ox - sa * wd, oy + ca * wd);
        g.lineTo(ox + sa * wd, oy - ca * wd);
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;
    }

    // ---- shockwave rings ----
    const ring = (age: number, x: number, y: number, rMax: number, w0: number, life: number) => {
      if (age < 0.02 || age > life || inkFrame || invFrame) return;
      const p = expoOut(clamp01(age / life));
      const r = 40 + rMax * p;
      const lw = w0 * Math.pow(1 - p, 1.3) + 1.5;
      const al = 1 - smooth(0.45, 1, age / life);
      g.save();
      g.translate(x, y);
      g.rotate(WORD_ROT);
      g.scale(1, 0.58);
      g.globalAlpha = al;
      g.strokeStyle = rgba(acc);
      g.lineWidth = lw * 1.6;
      g.beginPath();
      g.arc(0, 0, r + lw * 0.5, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "#fff";
      g.lineWidth = lw;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = Math.max(1.5, lw * 0.3);
      g.beginPath();
      g.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    };
    ring(t - tw, cx, cy, 1150, 46, 0.36);

    // ---- word frame ----
    const toWord = (c2: CanvasRenderingContext2D) => {
      c2.setTransform(1, 0, 0, 1, MX, 0);
      c2.translate(cx, cy + wordDy);
      c2.rotate(wordRot);
      c2.scale(wordScale, wordScale);
    };

    // ---- the burst plate: morphs out of the ring into a jagged manga balloon ----
    if (hit) {
      const age = t - tw;
      const birth = inkFrame ? 1 : slam(age, 0.05, 22);
      const morph = inkFrame ? 1 : expoOut(clamp01(age / 0.14));
      const drift = EASES.inOut(smooth(tw + 0.15, durationS, t));
      const respike = decay(t, tp, 0.12);
      const grow = post ? smooth(tp, tp + 0.18, t) : 0;
      const rxB = (L.width / 2 + 90) * (0.42 + 0.58 * morph);
      const ryB0 = L.capH / 2 + L.depth + 95 + 40 * grow;
      const ryB = ryB0 * (0.85 + 0.15 * morph) + 0;
      const amp = morph * (1 + 0.55 * respike);
      const sx = (1 + 1.1 * whipE) * birth;
      const sy = (1 - 0.8 * whipE) * birth;
      const path = (rx: number, ry: number, ampK: number, salt: number) => {
        const N = 22;
        g.beginPath();
        for (let k = 0; k < N * 2; k++) {
          const tip = k % 2 === 0;
          const a = (k / (N * 2)) * Math.PI * 2 + (H(k, salt, 5) - 0.5) * 0.1 + (H(k, bucket + salt, 6) - 0.5) * 0.04 * ampK;
          const r = tip
            ? 1 + ampK * (0.1 + 0.3 * H(k, salt, 7)) + (H(k, bucket + salt, 8) - 0.5) * 0.07 * ampK
            : 1 - ampK * 0.06 * H(k, salt, 9);
          const x = Math.cos(a) * rx * r;
          const y = Math.sin(a) * ry * r;
          if (k) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.closePath();
      };
      toWord(g);
      g.translate(-10, L.depth * 0.35 + 22 * grow);
      g.rotate(0.05 + 0.04 * respike - 0.06 * drift);
      g.scale(sx, sy);
      // ink drop shadow
      g.save();
      g.translate(16, 18);
      path(rxB, ryB, amp, 3);
      g.fillStyle = INK;
      g.fill();
      g.restore();
      // spot blue with a lighter core
      path(rxB, ryB, amp, 3);
      const core = g.createRadialGradient(0, -10, 10, 0, 0, rxB * 1.05);
      core.addColorStop(0, rgba(mix(acc, WHITE, 0.32)));
      core.addColorStop(0.55, rgba(acc));
      core.addColorStop(1, rgba(mix(acc, NAVY, 0.25)));
      g.fillStyle = core;
      g.fill();
      // screentone inside, denser at the rim
      g.save();
      g.clip();
      g.fillStyle = rgba(mix(acc, NAVY, 0.55));
      const sp = 12;
      const a45 = Math.SQRT1_2;
      const Rm = rxB * 1.5;
      for (let v = -Rm; v < Rm; v += sp) {
        for (let u = -Rm; u < Rm; u += sp) {
          const x = (u - v) * a45;
          const y = (u + v) * a45;
          if (Math.abs(y) > ryB * 1.45) continue;
          const dn = Math.hypot(x / rxB, y / ryB);
          const rr = 5.4 * smooth(0.5, 1.2, dn);
          if (rr < 0.4) continue;
          g.beginPath();
          g.arc(x, y, rr, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
      // ink outline + an inner white burst line
      path(rxB, ryB, amp, 3);
      g.strokeStyle = INK;
      g.lineWidth = 9;
      g.lineJoin = "miter";
      g.miterLimit = 6;
      g.stroke();
      path(rxB * 0.88, ryB * 0.8, amp * 0.85, 11);
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 3;
      g.stroke();
    }

    // second ring on "ISSO"
    if (post) ring(t - tp, cx + 120, cy + 120, 720, 26, 0.3);

    // ---- sparks: shards thrown off the hits ----
    const sparks = (age: number, x0: number, y0: number, n: number, salt: number, power: number) => {
      if (age < 0.02 || age > 0.5 || inkFrame || invFrame) return;
      const cols = ["#fff", rgba(acc), INK, rgba(mix(acc, WHITE, 0.5))];
      for (let i = 0; i < n; i++) {
        const a = H(i, salt, 1) * Math.PI * 2;
        const v = power * (0.45 + 1.1 * H(i, salt, 2) ** 2);
        const k = 7;
        const d = (v * (1 - Math.exp(-k * age))) / k;
        const sx0 = x0 + Math.cos(a) * (L.width * 0.42) * H(i, salt, 3);
        const sy0 = y0 + Math.sin(a) * L.capH * 0.6 * H(i, salt, 4);
        const x = sx0 + Math.cos(a) * d;
        const y = sy0 + Math.sin(a) * d * 0.8;
        const sp = v * Math.exp(-k * age);
        const len = 10 + sp * 0.03;
        const wd = 2.5 + 4 * H(i, salt, 5);
        const al = 1 - smooth(0.2, 0.5, age);
        g.save();
        g.setTransform(1, 0, 0, 1, MX, 0);
        g.globalAlpha = al;
        g.translate(x, y);
        g.rotate(Math.atan2(Math.sin(a) * 0.8, Math.cos(a)));
        g.fillStyle = cols[i % cols.length];
        g.beginPath();
        g.moveTo(len * 0.5, 0);
        g.lineTo(-len * 0.5, wd);
        g.lineTo(-len * 0.5, -wd);
        g.closePath();
        g.fill();
        if (i % cols.length !== 2) {
          g.strokeStyle = INK;
          g.lineWidth = 1.5;
          g.stroke();
        }
        g.restore();
      }
    };
    sparks(t - tw, cx, cy, 30, 41, 2100);
    if (post) sparks(t - tp, cx + 160, cy + 140, 16, 43, 1500);

    // ---- "É": an ink tag, top-left ----
    if (pre && t >= preAtS) {
      const e = slam(t - preAtS, 0.04, 28);
      const knock = decay(t, tw, 0.08);
      toWord(g);
      g.translate(-L.width / 2 + 52 + (H(bucket, 1, 31) - 0.5) * 3, -L.capH / 2 - 108 + (H(bucket, 2, 31) - 0.5) * 3);
      g.rotate(-0.16 - 0.6 * (1 - e) + 0.12 * knock);
      const s = 1 + 0.95 * (1 - e);
      g.scale(s, s);
      const txt = pre.toUpperCase();
      g.font = `900 150px ${DISPLAY.condensed}`;
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      const tw2 = g.measureText(txt).width;
      const bw = tw2 + 56;
      const bh = 168;
      const slab = (dx: number, dy: number, fill: string) => {
        g.beginPath();
        g.moveTo(-bw / 2 + 18 + dx, -bh / 2 + dy);
        g.lineTo(bw / 2 + 18 + dx, -bh / 2 + dy);
        g.lineTo(bw / 2 - 18 + dx, bh / 2 + dy);
        g.lineTo(-bw / 2 - 18 + dx, bh / 2 + dy);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
      };
      slab(10, 10, rgba(acc));
      slab(0, 0, INK);
      g.fillStyle = "#fff";
      g.fillText(txt, 0, 60);
    }

    // ---- streaks behind the glass chip as it whips in ----
    if (post && chipT >= 0 && chipT < 0.2) {
      toWord(g);
      const x0 = L.width / 2 - 170 + 820 * (1 - chipE);
      const y0 = L.capH / 2 + L.depth + 82;
      const v = 820 * (expoOut(clamp01(chipT / 0.17)) - expoOut(clamp01((chipT - dt) / 0.17)));
      g.fillStyle = "rgba(255,255,255,0.9)";
      for (let k = 0; k < 4; k++) {
        const yy = y0 - 50 + k * 34 + (H(k, 5, 51) - 0.5) * 10;
        const len = v * (1.2 + H(k, 6, 51));
        g.fillRect(x0 + 150, yy, len, 4 + 4 * H(k, 7, 51));
      }
    }

    // ---- the hero word: letters slam in one per frame ----
    if (hit) {
      toWord(wg);
      L.glyphs.forEach((gl, i) => {
        const at = tw + i * STAGGER;
        const tau = t - at;
        if (tau < 0 && !inkFrame) return;
        const held = tau > 0.22;
        const jx = held ? (H(i, bucket, 61) - 0.5) * 5 : 0;
        const jy = held ? (H(i, bucket, 62) - 0.5) * 5 : 0;
        const jr = held ? (H(i, bucket, 63) - 0.5) * 0.022 : 0;
        const pose = (tt: number) => {
          const e = slam(tt);
          return {
            s: 1 + 1.2 * (1 - e),
            r: gl.r0 * (1 - e) + gl.rest + jr,
            x: gl.x * (1 + 0.22 * (1 - e)) + jx,
            y: gl.y - 60 * (1 - e) + jy,
          };
        };
        const draw = (p: { s: number; r: number; x: number; y: number }, alpha: number) => {
          wg.save();
          wg.globalAlpha = alpha;
          wg.translate(p.x, p.y);
          wg.rotate(p.r);
          wg.scale(p.s, p.s);
          const sp = gl.sprite;
          wg.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
          wg.restore();
        };
        if (inkFrame) {
          // the impact frame flashes the whole word (a subliminal preview), the slam starts next frame
          draw({ s: 1.14, r: gl.rest, x: gl.x * 1.06, y: gl.y }, 1);
          return;
        }
        const now = pose(tau);
        // zoom smear: ghosts along the shutter
        const before = pose(tau - dt * 0.7);
        if (Math.abs(before.s - now.s) > 0.04) {
          const K = 6;
          for (let k = K; k >= 1; k--) {
            const tt = tau - (dt * 0.7 * k) / K;
            draw(pose(Math.max(0, tt)), 0.16);
          }
        }
        draw(now, clamp01(0.55 + tau * fps * 0.6));
      });

      // gloss: one clean light sweep across the landed word
      const gp = (t - (tw + 0.3)) / 0.34;
      if (gp > 0 && gp < 1) {
        const x0 = cx - L.width / 2 - 220 + (L.width + 440) * EASES.inOut(gp);
        wg.save();
        wg.setTransform(1, 0, 0, 1, MX, 0);
        wg.globalCompositeOperation = "source-atop";
        const gr = wg.createLinearGradient(x0 - 70, cy + 50, x0 + 70, cy - 50);
        gr.addColorStop(0, "rgba(255,255,255,0)");
        gr.addColorStop(0.42, "rgba(255,255,255,0.55)");
        gr.addColorStop(0.5, "rgba(255,255,255,0.9)");
        gr.addColorStop(0.58, "rgba(255,255,255,0.55)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        wg.fillStyle = gr;
        wg.fillRect(-MX, cy - 420, SW, 840);
        wg.restore();
      }

      g.setTransform(1, 0, 0, 1, 0, 0);
      if (inkFrame || invFrame) {
        // impact frame: everything drawn so far becomes solid ink (paper when inverted), the word knocks out of it
        g.globalCompositeOperation = "source-in";
        g.fillStyle = invFrame ? "#fff" : INK;
        g.fillRect(0, 0, SW, Hh);
        g.globalCompositeOperation = "source-over";
        g.drawImage(tinted(wordC, invFrame ? INK : "#fff", tint), 0, 0);
      } else {
        // glitch: RGB split + slices on the word
        const slices = hitAge === 1 ? 34 : hitAge === 2 ? 16 : frame === fP + 1 ? 22 : 0;
        const split = hitAge === 1 ? 14 : hitAge === 2 ? 8 : hitAge === 3 ? 3 : frame === fP + 1 ? 9 : 0;
        if (split > 0) {
          g.globalAlpha = 0.9;
          g.drawImage(tinted(wordC, "#FF2D55", tint), -split, -split * 0.3);
          g.drawImage(tinted(wordC, "#00D9FF", tint), split, split * 0.3);
          g.globalAlpha = 1;
        }
        if (slices > 0) {
          const bands = 9;
          const top = cy - L.capH * 1.2;
          const bh = (L.capH * 2.6) / bands;
          g.drawImage(wordC, 0, 0, SW, Math.max(1, top), 0, 0, SW, Math.max(1, top));
          for (let j = 0; j < bands; j++) {
            const y0 = top + j * bh;
            const dx = H(j, frame, 71) < 0.45 ? 0 : (H(j, frame, 72) - 0.5) * 2 * slices;
            g.drawImage(wordC, 0, y0, SW, bh, dx, y0, SW, bh);
          }
          const yEnd = top + bands * bh;
          g.drawImage(wordC, 0, yEnd, SW, Hh - yEnd, 0, yEnd, SW, Hh - yEnd);
        } else {
          g.drawImage(wordC, 0, 0);
        }
      }
    }

    // ---- blit with the whip smear ----
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (Math.abs(ovV) > 8) {
      const K = 12;
      for (let k = K; k >= 1; k--) {
        ctx.globalAlpha = 0.3;
        ctx.drawImage(scene, (-ovV * k) / K, 0);
      }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(scene, 0, 0);
  });

  const chipX = 820 * (1 - chipE);
  const chipSkew = -0.5 * (1 - chipE);
  const L0 = ready ? wordLayout(word.toUpperCase(), acc, seed) : null;
  const chipLocalX = L0 ? L0.width / 2 - 170 : 300;
  const chipLocalY = L0 ? L0.capH / 2 + L0.depth + 82 : 150;
  const chipJx = (H(bucket, 3, 81) - 0.5) * 3;
  const chipJy = (H(bucket, 4, 81) - 0.5) * 3;
  const ovTransform = `translate(${shX + ovX}px, ${shY}px) rotate(${shR}rad) skewX(${-0.42 * whipE}rad)`;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden>
        <filter id={fid} x={0} y={0} width={W} height={Hh} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage href={mapUri} x={-LENS_M + mX} y={-LENS_M + mY} width={W + 2 * LENS_M} height={Hh + 2 * LENS_M} preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale={lensScale} xChannelSelector="R" yChannelSelector="G" result="zoom" />
          <feColorMatrix in="zoom" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="rC" />
          <feOffset in="rC" dx={-chroma} dy={-chroma * 0.25} result="rO" />
          <feColorMatrix in="zoom" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="gC" />
          <feColorMatrix in="zoom" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="bC" />
          <feOffset in="bC" dx={chroma} dy={chroma * 0.25} result="bO" />
          <feComposite in="rO" in2="gC" operator="arithmetic" k1={0} k2={1} k3={1} k4={0} result="rg" />
          <feComposite in="rg" in2="bO" operator="arithmetic" k1={0} k2={1} k3={1} k4={0} result="rgb" />
          <feColorMatrix in="rgb" type="matrix" values="0.2551 0.8582 0.0866 0 -0.1  0.2551 0.8582 0.0866 0 -0.1  0.2551 0.8582 0.0866 0 -0.1  0 0 0 1 0" result="lumT" />
          <feComponentTransfer in="lumT" result="tone">
            <feFuncR type="table" tableValues={table(0)} />
            <feFuncG type="table" tableValues={table(1)} />
            <feFuncB type="table" tableValues={table(2)} />
          </feComponentTransfer>
          <feColorMatrix in="rgb" type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0" result="lum" />
          <feComponentTransfer in="lum" result="bw">
            <feFuncR type="linear" slope={bwSlope} intercept={bwIcpt} />
            <feFuncG type="linear" slope={bwSlope} intercept={bwIcpt} />
            <feFuncB type="linear" slope={bwSlope} intercept={bwIcpt} />
          </feComponentTransfer>
          <feComposite in="tone" in2="rgb" operator="arithmetic" k1={0} k2={kTone} k3={1 - kTone - kInk} k4={0} result="mixA" />
          <feComposite in="bw" in2="mixA" operator="arithmetic" k1={0} k2={kInk} k3={1} k4={0} result="mixB" />
          {blurX > 0.05 || blurY > 0 ? <feGaussianBlur in="mixB" stdDeviation={`${blurX.toFixed(2)} ${blurY}`} edgeMode="duplicate" /> : null}
        </filter>
      </svg>
      <AbsoluteFill style={{ backdropFilter: `url(#${fid})`, WebkitBackdropFilter: `url(#${fid})` }} />
      <AbsoluteFill style={{ background: flash.c, opacity: flash.a }} />
      <canvas ref={halfRef} width={W} height={Hh} style={{ position: "absolute", width: W, height: Hh, mixBlendMode: "multiply", opacity: halfA }} />
      <AbsoluteFill style={{ transform: ovTransform, transformOrigin: `${cx}px ${cy}px` }}>
        <canvas ref={mainRef} width={W + 2 * MX} height={Hh} style={{ position: "absolute", left: -MX, top: 0, width: W + 2 * MX, height: Hh }} />
        {chipOn && post ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              transformOrigin: "0 0",
              transform: `translate(${cx}px, ${cy + wordDy}px) rotate(${wordRot}rad) scale(${wordScale}) translate(${chipLocalX + chipX + chipJx}px, ${chipLocalY + chipJy}px) rotate(-0.05rad) skewX(${chipSkew}rad)`,
            }}
          >
            <div
              style={{
                transform: "translate(-50%, -50%)",
                position: "relative",
                overflow: "hidden",
                padding: "4px 34px 0 34px",
                borderRadius: 26,
                background: `linear-gradient(140deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.10) 46%, ${rgba(mix(acc, NAVY, 0.6), 0.34)} 100%)`,
                backdropFilter: "blur(16px) saturate(1.7) brightness(1.08)",
                WebkitBackdropFilter: "blur(16px) saturate(1.7) brightness(1.08)",
                border: "2.5px solid rgba(255,255,255,0.78)",
                boxShadow: `inset 0 3px 0 rgba(255,255,255,0.75), inset 0 -10px 24px ${rgba(acc, 0.35)}, 12px 14px 0 ${INK}`,
                fontFamily: DISPLAY.condensed,
                fontWeight: 900,
                fontSize: 138,
                lineHeight: 1.02,
                letterSpacing: "0.01em",
                color: "#fff",
                whiteSpace: "nowrap",
                textShadow: `4px 5px 0 ${INK}, -1.5px -1.5px 0 ${INK}, 1.5px -1.5px 0 ${INK}, -1.5px 1.5px 0 ${INK}`,
              }}
            >
              {post.toUpperCase()}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  width: "45%",
                  left: `${-60 + 180 * EASES.inOut(clamp01((t - tp - 0.18) / 0.36))}%`,
                  background: "linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)",
                  mixBlendMode: "screen",
                }}
              />
            </div>
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
