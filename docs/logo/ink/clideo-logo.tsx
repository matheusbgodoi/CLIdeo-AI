/**
 * CLIdeo AI logo and README banner in Spot Ink (2026-11-04): white paper, boiling black ink, manga hatching and focus
 * lines, ONE spot colour (a strong orange) painted under the line off register. The mark: an SD card (the footage) with
 * a pencil passing across it and drawing the cut. The banner animates the pass (a 3 s loop).
 *   clideo render banner props.json out.png --frame 40 --entry src/spotink-dev/clideo-logo.tsx
 *   clideo render banner props.json out.mp4 --entry src/spotink-dev/clideo-logo.tsx
 *   clideo render logo props.json out.png --frame 40 --entry src/spotink-dev/clideo-logo.tsx
 */
import React, { useCallback } from "react";
import { AbsoluteFill, Composition, registerRoot } from "remotion";
import { SpotCanvas } from "../clideo/components/SpotCanvas";
import { Ctx } from "../clideo/lib/anime/surface";
import { P, Poly, ellipse, path, roundRect } from "../clideo/lib/anime/geom";
import { Clock, clamp01, focusLines, hatch, line, paper, partial, spot, starGlint } from "../clideo/lib/spotink";
import { DISPLAY, displayFonts } from "../clideo/lib/displayFonts";

displayFonts();

const ORANGE = "#FF5A1A";
const ORANGE_LIGHT = "#FFB38F";
const INK = "#121212";
const LOOP = 3.0; // seconds
const FPS = 30;

/** inOutExpo-ish ease and whizz: fastest in the middle. */
const whizz = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
};
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp01(x)));

// ---------------------------------------------------------------- the mark (unit: card ~ 380 x 480, centred at 0,0)

const CARD: Poly = [[-190, -240], [110, -240], [190, -160], [190, 240], [-190, 240], [-190, 30], [-206, 30], [-206, -70], [-190, -70]];
const CUT_A: P = [-250, 120];
const CUT_B: P = [250, -60];

/** Pass progress 0..1 (ease and whizz) within the loop; then the cut line holds and fades before the next pass. */
const passAt = (t: number) => whizz((t % LOOP - 0.35) / 1.25);
const fadeAt = (t: number) => 1 - clamp01((t % LOOP - 2.45) / 0.45);

function pencil(ctx: Ctx, c: Clock, tip: P, ang: number, speed: number) {
  ctx.save();
  ctx.translate(tip[0], tip[1]);
  ctx.rotate(ang);
  // speed lines behind the pencil (manga), only while it moves fast
  if (speed > 0.15) {
    for (let i = 0; i < 6; i++) {
      const y = -46 + i * 18 + ((i * 7) % 5);
      const len = (90 + (i % 3) * 50) * Math.min(1, speed);
      line(ctx, c, [[140 + 20 * (i % 2), y], [140 + len, y]], 900 + i, { w: 3, alpha: 0.75 });
    }
  }
  const L = 300, W = 46; // body along +x from the tip
  const tipLen = 62;
  // graphite + wood cone
  const cone: Poly = [[0, 0], [tipLen, -W / 2], [tipLen, W / 2]];
  ctx.fillStyle = "#fff";
  ctx.fill(path(cone));
  hatch(ctx, cone, { angle: 0.9, gap: 6, alpha: 0.35 });
  const lead: Poly = [[0, 0], [20, -7.4], [20, 7.4]];
  ctx.fillStyle = INK;
  ctx.fill(path(lead));
  line(ctx, c, cone, 910, { w: 4, closed: true });
  // hexagonal body: three facets, the lower one hatched, the top one painted orange
  const body: Poly = [[tipLen, -W / 2], [tipLen + L, -W / 2], [tipLen + L, W / 2], [tipLen, W / 2]];
  const top: Poly = [[tipLen, -W / 2], [tipLen + L, -W / 2], [tipLen + L, -W / 6], [tipLen, -W / 6]];
  const low: Poly = [[tipLen, W / 6], [tipLen + L, W / 6], [tipLen + L, W / 2], [tipLen, W / 2]];
  ctx.fillStyle = "#fff";
  ctx.fill(path(body));
  spot(ctx, c, top, ORANGE, 911, { off: [3, 2] });
  hatch(ctx, low, { angle: -0.8, gap: 6, alpha: 0.55 });
  line(ctx, c, body, 912, { w: 4.5, closed: true });
  line(ctx, c, [[tipLen + 4, -W / 6], [tipLen + L - 4, -W / 6]], 913, { w: 2.2, taper: false });
  line(ctx, c, [[tipLen + 4, W / 6], [tipLen + L - 4, W / 6]], 914, { w: 2.2, taper: false });
  // ferrule + eraser
  const fer: Poly = [[tipLen + L, -W / 2 - 2], [tipLen + L + 34, -W / 2 - 2], [tipLen + L + 34, W / 2 + 2], [tipLen + L, W / 2 + 2]];
  ctx.fillStyle = "#fff";
  ctx.fill(path(fer));
  for (let i = 1; i < 4; i++) line(ctx, c, [[tipLen + L + i * 8.5, -W / 2], [tipLen + L + i * 8.5, W / 2]], 915 + i, { w: 2, taper: false });
  line(ctx, c, fer, 919, { w: 4, closed: true });
  const er = roundRect(tipLen + L + 34, -W / 2, 44, W, 12, 4);
  ctx.fillStyle = "#fff";
  ctx.fill(path(er));
  hatch(ctx, er, { angle: 0.8, gap: 5, alpha: 0.6 });
  line(ctx, c, er, 920, { w: 4, closed: true });
  ctx.restore();
}

function mark(ctx: Ctx, c: Clock, cx: number, cy: number, s: number, animate: boolean) {
  const t = c.t;
  const k = animate ? passAt(t) : 0.62;
  const fade = animate ? fadeAt(t) : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  focusLines(ctx, c, 0, 0, 330, 900, 56, 7, 0.16);
  // ground shadow, hatched
  const sh = ellipse(10, 300, 230, 34, 32);
  hatch(ctx, sh, { angle: 0.15, gap: 6, alpha: 0.35 });
  ctx.save();
  ctx.rotate(-0.32);
  // the card: orange under the line, off register, hatched shadow side, ink contour
  ctx.fillStyle = "#fff";
  ctx.fill(path(CARD));
  spot(ctx, c, CARD, ORANGE, 31, { off: [10, 8], streak: "rgba(255,255,255,0.28)" });
  hatch(ctx, CARD.map(([x, y]) => [x, y] as P).filter(([x]) => x > 60).concat([[60, 240], [60, -240]]), { angle: -0.9, gap: 9, alpha: 0.4 });
  line(ctx, c, CARD, 32, { w: 9, closed: true });
  // contacts
  for (let i = 0; i < 7; i++) {
    const x = -160 + i * 38;
    const R: Poly = [[x, -222], [x + 24, -222], [x + 24, -156], [x, -156]];
    ctx.fillStyle = "#fff";
    ctx.fill(path(R));
    hatch(ctx, R, { angle: 1.2, gap: 5, alpha: 0.5 });
    line(ctx, c, R, 40 + i, { w: 3.4, closed: true });
  }
  // the label with a play mark (the footage)
  const LB = roundRect(-142, -110, 284, 300, 18, 6);
  ctx.fillStyle = "#fff";
  ctx.fill(path(LB));
  line(ctx, c, LB, 50, { w: 4.5, closed: true });
  const play: Poly = [[-46, -14], [62, 40], [-46, 96]];
  ctx.fillStyle = INK;
  ctx.fill(path(play));
  line(ctx, c, play, 51, { w: 5, closed: true });
  line(ctx, c, [[-112, 162], [112, 162]], 52, { w: 3, alpha: 0.6 });
  ctx.restore();
  // the cut the pencil draws across the card (dashed ink with an orange glow under it)
  const dir: P = [CUT_B[0] - CUT_A[0], CUT_B[1] - CUT_A[1]];
  const tip: P = [CUT_A[0] + dir[0] * k, CUT_A[1] + dir[1] * k];
  if (k > 0.01 && fade > 0) {
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = ORANGE_LIGHT;
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(CUT_A[0], CUT_A[1]);
    ctx.lineTo(tip[0], tip[1]);
    ctx.stroke();
    const seg = 22, gap = 14, total = Math.hypot(dir[0], dir[1]) * k, ux = dir[0] / Math.hypot(dir[0], dir[1]), uy = dir[1] / Math.hypot(dir[0], dir[1]);
    for (let d = 0, i = 0; d < total; d += seg + gap, i++) {
      const e = Math.min(total, d + seg);
      line(ctx, c, [[CUT_A[0] + ux * d, CUT_A[1] + uy * d], [CUT_A[0] + ux * e, CUT_A[1] + uy * e]], 60 + i, { w: 5.5, taper: false });
    }
    ctx.restore();
  }
  // sparks at the tip while it cuts
  const speed = animate ? Math.abs(passAt(t + 0.03) - passAt(t - 0.03)) * 12 : 0.6;
  if (k > 0.03 && k < 0.98) {
    starGlint(ctx, tip[0] - 10, tip[1] - 26, 16 + 10 * Math.min(1, speed), ORANGE);
    starGlint(ctx, tip[0] + 18, tip[1] + 20, 9, INK);
  }
  // the pencil rides the cut; out of frame before and after the pass, with a little lift
  const lift = animate ? (1 - Math.sin(Math.PI * clamp01(k))) * 40 : 0;
  const ang = Math.atan2(-dir[1], -dir[0]) + Math.PI + 1.25; // body up-right of the tip
  if (!animate || (t % LOOP > 0.2 && t % LOOP < 1.9)) pencil(ctx, c, [tip[0], tip[1] - lift], ang, speed);
  // the AI sparkle, orange, inked
  const sp = animate ? 1 + 0.12 * Math.sin(t * 6) : 1;
  const star: Poly = [];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4, r = (i % 2 ? 16 : 56) * sp;
    star.push([-250 + Math.cos(a) * r, -250 + Math.sin(a) * r]);
  }
  spot(ctx, c, star, ORANGE, 71, { off: [4, 4] });
  line(ctx, c, star, 72, { w: 4.5, closed: true });
  ctx.restore();
}

// ---------------------------------------------------------------- type

function wordmark(ctx: Ctx, c: Clock, x: number, y: number, size: number, tagline: boolean) {
  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.font = `${size}px ${DISPLAY.impact}`;
  const clideo = "CLIDEO";
  const w1 = ctx.measureText(clideo).width;
  // ink word with a boiling offset print (two passes, one frame apart)
  const jit = (n: number) => ((Math.floor(c.frame / 2) * 7 + n * 13) % 5) - 2;
  ctx.fillStyle = INK;
  ctx.fillText(clideo, x + jit(1) * 0.6, y + jit(2) * 0.6);
  // "AI": orange spot under an ink outline, off register
  const ax = x + w1 + size * 0.28;
  ctx.fillStyle = ORANGE;
  ctx.fillText("AI", ax + 7, y + 6);
  ctx.lineWidth = Math.max(4, size * 0.045);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.strokeText("AI", ax + jit(3) * 0.5, y + jit(4) * 0.5);
  const wAI = ctx.measureText("AI").width;
  if (tagline) {
    const ty = y + size * 0.72;
    ctx.font = `${size * 0.42}px ${DISPLAY.condensed}`;
    ctx.fillStyle = "#3A3A3A";
    const tg = "THE AGENT-FIRST VIDEO EDITOR";
    ctx.fillText(tg, x + 4, ty);
    const tw = ctx.measureText(tg).width;
    // a hand-drawn orange underline + ink double stroke
    const ul: Poly = [];
    for (let i = 0; i <= 40; i++) ul.push([x + (i / 40) * tw, ty + 18 + Math.sin(i * 0.7) * 2.2]);
    ctx.save();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ul.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    ctx.restore();
    line(ctx, c, partial(ul, 1), 81, { w: 3, taper: false });
  }
  ctx.restore();
  return w1 + size * 0.28 + wAI;
}

// ---------------------------------------------------------------- compositions

const Banner: React.FC = () => {
  const paint = useCallback((ctx: Ctx, c: Clock, w: number, h: number) => {
    paper(ctx, w, h);
    ctx.fillStyle = "#FFFFFF";
    ctx.globalAlpha = 0.6;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    mark(ctx, c, 300, 262, 0.62, true);
    wordmark(ctx, c, 660, 262, 124, true);
    // a frame rule like a storyboard panel
    line(ctx, c, roundRect(18, 18, w - 36, h - 36, 22, 6), 99, { w: 4, closed: true, alpha: 0.9 });
  }, []);
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <SpotCanvas width={1600} height={520} paint={paint} />
    </AbsoluteFill>
  );
};

const Logo: React.FC = () => {
  const paint = useCallback((ctx: Ctx, c: Clock, w: number, h: number) => {
    paper(ctx, w, h);
    ctx.fillStyle = "#FFFFFF";
    ctx.globalAlpha = 0.6;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    mark(ctx, c, 500, 545, 0.98, false);
  }, []);
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <SpotCanvas width={1024} height={1024} paint={paint} />
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <>
    <Composition id="banner" component={Banner} width={1600} height={520} fps={FPS} durationInFrames={LOOP * FPS} />
    <Composition id="logo" component={Logo} width={1024} height={1024} fps={FPS} durationInFrames={2 * FPS} />
  </>
));
