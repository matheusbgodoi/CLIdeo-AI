/**
 * Shot 7 (25–30 s): sunset on the rooftop. She is back, sitting on the parapet in her sunhat next to the robot. She
 * holds up her phone: the screen is full of hearts. The robot leans in, beams, and they bump fists (a little spark).
 * The camera tilts up to the evening sky, where the paper birds — the day's posts — circle in the gold.
 */
import {
  Ctx, camAt, plane, ease, span, onFrames, toScreen, glow, heartPop, twinkle, Rand, drawDeck, cached,
  mottle, streaks, rgba, GOLD, ivy, clump, shapes, drawClump, motes, Cam, godRays, blurred, pulse, starGlint,
} from "../../../lib/anime";
import { drawCreator, HerPose, herReach, herHand } from "../../keymatic-anime/cast/creator";
import { drawKeybot, BotPose, botPoint, botHand } from "../../keymatic-anime/cast/keybot";
import { drawPot, drawBird } from "../../keymatic-anime/cast/props";
import { drawPhoneUp, drawSunhat } from "../../keymatic-anime/cast/props2";
import { inHeadSpace } from "../../keymatic-anime/cast/creator";
import { ShotPainter } from "../../keymatic-anime/shots/types";
import { W, H, goldenSky, goldenDeck, glasshouse, distantBirds } from "../../keymatic-anime/shots/sets";
import { LEAF_IN } from "../../keymatic-anime/shots/interior";

/** Film-time events for sound. */
export const A7_EVENTS = { show: 25.35, hearts: [25.6, 25.78, 25.95, 26.1, 26.25, 26.4], beam: 26.05, bump: 26.75, lookUp: 27.25, tilt: 27.5 };

const COPING = 1470;
const HER_X = 360;
const HER_S = 1.95;
const BOT_X = 790;
const BOT_S = 0.17;
const SEED_POT: [number, number] = [575, COPING + 4];
const CUP_SPOT: [number, number] = [205, COPING + 2];

function parapet(): HTMLCanvasElement {
  return cached("s7-parapet", 1500, 900, (ctx, w, h) => {
    ctx.fillStyle = "#efd9b6";
    ctx.fillRect(0, 30, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 30, w, h);
    ctx.clip();
    mottle(ctx, 0, 30, w, h, "#d7b48e", 0.3, 60, "s7-wall");
    streaks(ctx, 0, 30, w, h, "#fff4de", "#b08a72", 0.18, "s7-wall-s", Math.PI / 2, 0.9);
    const g = ctx.createLinearGradient(0, 30, 0, 400);
    g.addColorStop(0, rgba("#7a5a62", 0.35));
    g.addColorStop(1, rgba("#7a5a62", 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 30, w, 400);
    const warm = ctx.createLinearGradient(0, 0, w, 0);
    warm.addColorStop(0, rgba("#ffcf8a", 0.0));
    warm.addColorStop(1, rgba("#ffcf8a", 0.25));
    ctx.fillStyle = warm;
    ctx.fillRect(0, 30, w, h);
    ctx.restore();
    // terracotta coping
    ctx.fillStyle = GOLD.terracotta;
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = GOLD.terracottaLight;
    ctx.fillRect(0, 0, w, 9);
    ctx.fillStyle = GOLD.terracottaShade;
    ctx.fillRect(0, 30, w, 8);
    for (let x = 0; x < w; x += 46) {
      ctx.fillStyle = rgba("#7a3424", 0.5);
      ctx.fillRect(x, 0, 3, 34);
    }
    // ivy spilling over the edge
    for (const [x0, len] of [[60, 520], [1180, 420], [1320, 300]] as [number, number][]) {
      ivy(ctx, [[x0, 20], [x0 + 30, 160], [x0 - 10, 320], [x0 + 20, len]], 30, ["#21432c", "#2f5b3d", "#4f8a4a"], `s7-ivy-${x0}`, 1.2);
    }
  });
}

function botPose(T: number): BotPose {
  const beam = ease.outBack(span(T, A7_EVENTS.beam, A7_EVENTS.beam + 0.3));
  const raise = ease.inOutCubic(span(T, A7_EVENTS.bump - 0.4, A7_EVENTS.bump - 0.05)) * (1 - ease.inOutCubic(span(T, A7_EVENTS.bump + 0.3, A7_EVENTS.bump + 0.7)));
  const hit = pulse(T, A7_EVENTS.bump - 0.05, A7_EVENTS.bump, A7_EVENTS.bump + 0.25);
  const up = ease.inOutCubic(span(T, A7_EVENTS.lookUp, A7_EVENTS.lookUp + 0.5));
  const lean = ease.inOutCubic(span(T, A7_EVENTS.show + 0.1, A7_EVENTS.show + 0.5)) * (1 - span(T, A7_EVENTS.bump + 0.3, A7_EVENTS.bump + 0.7));
  const bob = Math.sin(Math.max(0, T - A7_EVENTS.beam) * 9) * 0.04 * span(T, A7_EVENTS.beam, A7_EVENTS.beam + 0.2) * (1 - span(T, 26.6, 26.8));
  return {
    x: BOT_X,
    y: COPING + 4 + (2850 - 2390) * BOT_S,
    s: BOT_S,
    sit: 1,
    light: -0.35,
    lean: -0.12 * lean,
    lookX: -0.8 * (1 - up) - 0.2 * up,
    lookY: 0.15 * (1 - up) - 0.9 * up,
    happy: beam * (1 - up * 0.0),
    headTilt: -0.08 * lean + bob - hit * 0.05,
    sprout: 1,
    squash: 1 - hit * 0.05,
    armL: { a: -0.25 - beam * 0.25 - raise * 1.05, b: 0.6 - raise * 0.9 },
    armLFront: raise > 0.1,
    armR: { a: 0.25 + beam * 0.35, b: -0.6 - beam * 0.4 },
    legL: { a: 0.06 + Math.sin(T * 2.6) * 0.06, b: 0 },
    legR: { a: -0.06 + Math.sin(T * 2.6 + 2) * 0.06, b: 0 },
  };
}

function herPose(T: number, bot: BotPose): { pose: HerPose; phone: [number, number]; lit: number } {
  const show = ease.inOutCubic(span(T, A7_EVENTS.show - 0.2, A7_EVENTS.show + 0.25));
  const reach = ease.inOutCubic(span(T, A7_EVENTS.bump - 0.4, A7_EVENTS.bump - 0.05)) * (1 - ease.inOutCubic(span(T, A7_EVENTS.bump + 0.3, A7_EVENTS.bump + 0.7)));
  const down = ease.inOutCubic(span(T, A7_EVENTS.bump + 0.2, A7_EVENTS.bump + 0.7));
  const up = ease.inOutCubic(span(T, A7_EVENTS.lookUp, A7_EVENTS.lookUp + 0.5));
  const glad = span(T, A7_EVENTS.hearts[2], A7_EVENTS.hearts[2] + 0.15);
  const p: HerPose = {
    x: HER_X,
    y: COPING - 26,
    s: HER_S,
    sit: 1,
    light: -0.35,
    lean: 0.03 + 0.05 * reach,
    turn: 0.3 + 0.15 * reach - 0.2 * up,
    headTilt: 0.05 * glad - 0.04 * up,
    nod: 0.2 * show * (1 - down) - 0.9 * up,
    legL: { a: 0.16 + Math.sin(T * 2.2) * 0.07, b: 0 },
    legR: { a: -0.3 + Math.sin(T * 2.2 + 1.3) * 0.08, b: 0 },
    face: {
      lid: 0.95,
      happy: glad > 0.5 && up < 0.5 && (T < A7_EVENTS.bump - 0.3 || T > A7_EVENTS.bump + 0.1) ? 1 : 0,
      mouth: glad > 0.5 ? "grin" : "smile",
      lookX: 0.7 * (1 - up) + 0.2 * up,
      lookY: 0.4 * (1 - up) - 1.1 * up,
      blush: 0.7 + glad * 0.3,
    },
    hairBounce: Math.sin(T * 3) * 0.6,
  };
  // left hand holds the phone up, screen to us and to the robot; then it rests on her lap
  const held: [number, number] = [HER_X + 18, COPING - 175 * HER_S * 0.95];
  const rest: [number, number] = [HER_X - 20, COPING - 30];
  const ph: [number, number] = [rest[0] + (held[0] - rest[0]) * show * (1 - down), rest[1] + (held[1] - rest[1]) * show * (1 - down)];
  p.armL = herReach(p, -1, [ph[0] - 4, ph[1] + 30], { hand: "grip", grip: 150 / HER_S * 0.5 });
  // rig v2: the phone lives IN the hand — drawn after the palm and before the fingers that wrap its edge, so the
  // forearm never crosses the screen
  const lit = show * (1 - down * 0.7);
  let n = 0;
  for (const h of A7_EVENTS.hearts) if (T >= h) n += 1.5;
  p.holdL = (c, grip) => drawPhoneUp(c, grip[0], grip[1] - 14, 150 / HER_S, -0.08 + 0.1 * down, lit, true, n);
  // right hand: rests on the stone, then the fist bump with the robot
  const restR: [number, number] = [HER_X + 92, COPING - 6];
  const meet = botHand(bot, -1);
  p.armR = herReach(p, 1, [restR[0] + (meet[0] - 20 - restR[0]) * reach, restR[1] + (meet[1] - restR[1]) * reach], { hand: "grip" });
  const hs = herHand(p, -1);
  return { pose: p, phone: [hs[0], hs[1] - 20 * HER_S], lit };
}

export const a7: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = 25 + onFrames(t, fps, 2);
  const cam: Cam = camAt(T, {
    y: [[25, 150], [A7_EVENTS.tilt, 130, ease.inOutSine], [30, -1650, ease.inOutCubic]],
    zoom: [[25, 1.36], [A7_EVENTS.tilt, 1.32, ease.inOutSine], [30, 1.0, ease.inOutSine]],
    x: [[25, 34], [30, 40, ease.inOutSine]],
  });
  plane(ctx, cam, 0.3, W, H, () => ctx.drawImage(goldenSky(), -160, -650));
  plane(ctx, cam, 0.42, W, H, () => drawDeck(ctx, goldenDeck(), T, -160, -650));
  const [sx, sy] = toScreen(cam, 0.3, W, H, 960, 1150);
  glow(ctx, sx, sy, 950, "#fff4d2", 0.5);
  godRays(ctx, { x: sx, y: sy, dir: -2.3, spread: 1.3, length: 1800, count: 14, seed: "a7-rays", t: T, alpha: 0.1 });
  plane(ctx, cam, 0.45, W, H, () => distantBirds(ctx, T - 25, 100, -380, 34, 8, "a7-birds", 9));
  // paper birds circling high in the sky (seen as the camera tilts up)
  const r = new Rand("a7-circle");
  for (let i = 0; i < 22; i++) {
    const ph = r.range(0, Math.PI * 2);
    const rad = r.range(140, 480);
    const a = ph + (T - 25) * 0.55;
    const c = toScreen(cam, 0.55, W, H, 520 + r.range(-120, 120), -520 + r.range(-200, 200));
    drawBird(ctx, c[0] + Math.cos(a) * rad, c[1] + Math.sin(a) * rad * 0.35, r.range(30, 46), T * 12 + i, Math.sin(a) > 0 ? -1 : 1, 1, 1, Math.cos(a) * 0.2);
  }
  // the glasshouse glowing behind them
  plane(ctx, cam, 0.75, W, H, () => {
    const gh = glasshouse("rooftop", 640, 660, false);
    ctx.drawImage(gh, -260, 300, gh.width * 1.95, gh.height * 1.95);
    glow(ctx, 360, 1150, 520, "#ffc46a", 0.35);
    const pal = LEAF_IN;
    const bushL = clump({ key: "s7-back-l", w: 360, h: 300, spheres: shapes.bush(180, 296, 340, 280, "s7-bl", 5), palette: pal, leaf: 16, flowers: 8 });
    drawClump(ctx, bushL, 980, 1200, 1);
  });
  const bot = botPose(tc);
  const { pose: her, phone, lit } = herPose(tc, bot);
  plane(ctx, cam, 1, W, H, () => {
    ctx.drawImage(parapet(), -210, COPING);
    drawPot(ctx, 1010, COPING + 6, 150, "s7-pot-r", -0.35, LEAF_IN);
    drawPot(ctx, 30, COPING + 6, 130, "s7-pot-l", -0.35, LEAF_IN);
    // their shadows on the wall under the ledge
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    for (const [x, w] of [[HER_X, 150], [BOT_X, 120]] as [number, number][]) {
      const g = ctx.createRadialGradient(x, COPING + 70, 10, x, COPING + 70, w);
      g.addColorStop(0, rgba("#8a6a6a", 0.55));
      g.addColorStop(1, rgba("#8a6a6a", 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - w, COPING + 30, w * 2, w * 1.4);
    }
    ctx.restore();
    drawKeybot(ctx, bot);
    drawCreator(ctx, { ...her, layer: "body" });
    inHeadSpace(ctx, her, () => drawSunhat(ctx, -0.35));
    if (lit > 0.3) glow(ctx, phone[0], phone[1], 180, "#ffe2b0", 0.35 * lit);
    drawCreator(ctx, { ...her, layer: "arms" });
  });
  // hearts rising off the screen
  A7_EVENTS.hearts.forEach((h, i) => {
    const k = span(T, h, h + 1.1);
    if (k <= 0 || k >= 1) return;
    const p = toScreen(cam, 1, W, H, phone[0] + (i - 2.5) * 30, phone[1] - 100);
    heartPop(ctx, p[0], p[1] - k * 160, 22 + (i % 2) * 8, k, i % 2 ? "#ff8a6a" : "#f2606f");
  });
  // the fist bump: a spark between their hands
  const bk = span(T, A7_EVENTS.bump, A7_EVENTS.bump + 0.5);
  if (bk > 0 && bk < 1) {
    const m = toScreen(cam, 1, W, H, ...botHand(bot, -1));
    starGlint(ctx, m[0] - 10, m[1], 200, bk, 0.3);
    for (let i = 0; i < 5; i++) twinkle(ctx, m[0] + Math.cos(i * 1.26) * 90 * bk, m[1] + Math.sin(i * 1.26) * 90 * bk, 14, 1 - bk);
  }
  // the robot beams: hearts and twinkles
  const head = botPoint(bot, [884, 600]);
  const hs = new Rand("s7-hearts");
  for (let i = 0; i < 5; i++) {
    const t0 = A7_EVENTS.bump + 0.1 + i * 0.16;
    const k = span(T, t0, t0 + 1.1);
    if (k > 0 && k < 1) heartPop(ctx, head[0] + hs.range(-150, 150), head[1] - 60 - k * 80 + hs.range(-30, 30), hs.range(14, 22), k, i % 2 ? "#ff8a6a" : "#f2606f");
  }
  const tw = span(T, A7_EVENTS.beam, A7_EVENTS.beam + 0.8);
  if (tw > 0 && tw < 1) for (let i = 0; i < 6; i++) twinkle(ctx, head[0] + Math.cos(i * 1.1) * 180, head[1] - 40 + Math.sin(i * 1.7) * 100, 16, Math.sin(Math.PI * tw));
  // foreground: dark leaves along the bottom edge, out of focus
  plane(ctx, cam, 1.45, W, H, () => {
    const deep = { deep: "#132a1c", shade: "#1d3a28", mid: "#2c5538", light: "#4c7d43", sun: "#93ae55", glint: "#cbd96c" };
    const fg = clump({ key: "s7-fg2", w: 1500, h: 520, spheres: shapes.canopy(-40, 1540, 600, 110, "s7-fg2", 130), palette: deep, leaf: 34, flowers: 10 });
    ctx.drawImage(blurred("s7-fg2", fg, 4, 0), -210, 1480);
  });
  motes(ctx, { seed: "a7-motes", count: 50, x: 0, y: 200, w: W, h: 1500, t: T, size: [1.2, 3.2], alpha: 0.6 });
  return { sunX: sx / W, sunY: Math.max(0.05, sy / H), bloom: 0.48 };
};
