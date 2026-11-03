/**
 * Shot 7 (16–20 s): sunset on the rooftop. She sits on the parapet with a cup of tea, the robot beside her; she sets
 * the cup down on the stone, takes the little flowering sprout from her seedling pot and tucks it on the robot's head;
 * it beams (happy eyes, small hearts). The camera tilts up to the sky full of clouds and circling paper birds —
 * landing on the same golden sky the film opened with, so the reel loops.
 */
import {
  Ctx, camAt, plane, ease, span, onFrames, toScreen, glow, heartPop, twinkle, Rand, drawDeck, cached,
  mottle, streaks, rgba, GOLD, ivy, clump, shapes, drawClump, motes, Cam, godRays, blurred,
} from "../../../lib/anime";
import { drawCreator, HerPose, herReach, herHand } from "../cast/creator";
import { drawKeybot, BotPose, botPoint } from "../cast/keybot";
import { drawCup, drawPot, drawSeedling, drawBird } from "../cast/props";
import { ShotPainter } from "./types";
import { W, H, goldenSky, goldenDeck, glasshouse, distantBirds } from "./sets";
import { LEAF_IN } from "./interior";

/** Film-time events for sound. */
export const S7_EVENTS = { sip: 16.0, cupDown: 16.45, reach: 16.6, pluck: 16.9, place: 17.3, beam: 17.4, tilt: 17.95 };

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

function herPose(T: number): { pose: HerPose; cupAt: [number, number]; down: number } {
  const sip = 1 - span(T, 16.12, S7_EVENTS.cupDown);
  const reach = ease.inOutCubic(span(T, S7_EVENTS.reach, S7_EVENTS.pluck));
  const place = ease.inOutCubic(span(T, S7_EVENTS.pluck + 0.05, S7_EVENTS.place));
  const back = ease.inOutCubic(span(T, S7_EVENTS.place + 0.05, S7_EVENTS.place + 0.45));
  const happy = span(T, S7_EVENTS.beam + 0.1, S7_EVENTS.beam + 0.2);
  const p: HerPose = {
    x: HER_X,
    y: COPING - 26,
    s: HER_S,
    sit: 1,
    light: -0.35,
    lean: 0.03 + 0.04 * reach * (1 - back) + 0.05 * place * (1 - back),
    turn: 0.25 + 0.25 * place * (1 - back) - 0.1 * happy,
    headTilt: 0.06 * happy + 0.04 * place,
    nod: 0.3 * sip,
    legL: { a: 0.16 + Math.sin(T * 2.2) * 0.07, b: 0 },
    legR: { a: -0.3 + Math.sin(T * 2.2 + 1.3) * 0.08, b: 0 },
    face: {
      lid: 0.85,
      calm: sip > 0.5 && T < 16.35 ? 1 : 0,
      happy,
      mouth: happy > 0.5 ? "grin" : "smile",
      lookX: 0.6 * reach,
      lookY: 0.3,
      blush: 0.7,
    },
    hairBounce: Math.sin(T * 3) * 0.6,
  };
  // left hand: holds the cup at her chest, then sets it down on the coping
  const cupHeld: [number, number] = [HER_X - 18, COPING - 150 * HER_S + 20];
  const down = ease.inOutCubic(span(T, 16.12, S7_EVENTS.cupDown));
  const cupAt: [number, number] = [cupHeld[0] + (CUP_SPOT[0] - cupHeld[0]) * down, cupHeld[1] + (CUP_SPOT[1] - 30 - cupHeld[1]) * down];
  const leftRest: [number, number] = [HER_X - 95, COPING - 6];
  const lt = down >= 1 ? leftRest : cupAt;
  p.armL = herReach(p, -1, [lt[0], lt[1] + 20], { hand: "grip" });
  // right hand: steadies the cup, then reaches for the sprout and places it on the robot's head
  const steady: [number, number] = [cupHeld[0] + 34, cupHeld[1] + 6];
  const rest: [number, number] = [HER_X + 92, COPING - 6];
  const potHand: [number, number] = [SEED_POT[0], SEED_POT[1] - 110];
  const headSpot = botPoint(botPose(T), [520, 330]);
  let rt: [number, number] = down < 1 ? steady : rest;
  if (reach > 0) rt = [rt[0] + (potHand[0] - rt[0]) * reach, rt[1] + (potHand[1] - rt[1]) * reach];
  if (place > 0) rt = [rt[0] + (headSpot[0] - rt[0]) * place, rt[1] + (headSpot[1] - rt[1]) * place];
  if (back > 0) rt = [rt[0] + (rest[0] - rt[0]) * back, rt[1] + (rest[1] - rt[1]) * back];
  p.armR = herReach(p, 1, rt, { hand: reach > 0.9 && back < 0.5 ? "grip" : "open" });
  return { pose: p, cupAt, down };
}

function botPose(T: number): BotPose {
  const beam = ease.outBack(span(T, S7_EVENTS.beam, S7_EVENTS.beam + 0.3));
  const bob = Math.sin(Math.max(0, T - S7_EVENTS.beam) * 9) * 0.04 * span(T, S7_EVENTS.beam, S7_EVENTS.beam + 0.2) * (1 - span(T, 18.3, 18.8));
  return {
    x: BOT_X,
    y: COPING + 4 + (2850 - 2390) * BOT_S,
    s: BOT_S,
    sit: 1,
    light: -0.35,
    lookX: T < S7_EVENTS.reach ? -0.5 : T < S7_EVENTS.beam ? -0.8 : -0.4,
    lookY: T < S7_EVENTS.pluck ? 0.1 : -0.5 * (1 - beam),
    happy: beam,
    headTilt: -0.08 * span(T, S7_EVENTS.pluck, S7_EVENTS.place) * (1 - beam) + bob,
    sprout: ease.outBack(span(T, S7_EVENTS.place, S7_EVENTS.place + 0.35)),
    armL: { a: -0.25 - beam * 0.4, b: 0.6 + beam * 0.5 },
    armR: { a: 0.25 + beam * 0.4, b: -0.6 - beam * 0.5 },
    legL: { a: 0.06 + Math.sin(T * 2.6) * 0.06, b: 0 },
    legR: { a: -0.06 + Math.sin(T * 2.6 + 2) * 0.06, b: 0 },
  };
}

export const s7: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = 16 + onFrames(t, fps, 2);
  const cam: Cam = camAt(T, {
    y: [[16, 150], [S7_EVENTS.tilt, 130, ease.inOutSine], [20, -1650, ease.inOutCubic]],
    zoom: [[16, 1.36], [S7_EVENTS.tilt, 1.32, ease.inOutSine], [20, 1.0, ease.inOutSine]],
    x: [[16, 34], [20, 40, ease.inOutSine]],
  });
  plane(ctx, cam, 0.3, W, H, () => ctx.drawImage(goldenSky(), -160, -650));
  plane(ctx, cam, 0.42, W, H, () => drawDeck(ctx, goldenDeck(), T, -160, -650));
  const [sx, sy] = toScreen(cam, 0.3, W, H, 960, 1150);
  glow(ctx, sx, sy, 950, "#fff4d2", 0.5);
  godRays(ctx, { x: sx, y: sy, dir: -2.3, spread: 1.3, length: 1800, count: 14, seed: "s7-rays", t: T, alpha: 0.1 });
  plane(ctx, cam, 0.45, W, H, () => distantBirds(ctx, T - 16, 100, -380, 34, 8, "s7-birds", 9));
  // paper birds circling high in the sky (seen as the camera tilts up)
  const r = new Rand("s7-circle");
  for (let i = 0; i < 11; i++) {
    const ph = r.range(0, Math.PI * 2);
    const rad = r.range(160, 320);
    const a = ph + (T - 16) * 0.55;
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
  const { pose: her, cupAt, down } = herPose(tc);
  const bot = botPose(tc);
  plane(ctx, cam, 1, W, H, () => {
    ctx.drawImage(parapet(), -210, COPING);
    // her cup on the stone (after she sets it down) and the seedling pot with its little flower
    if (T >= S7_EVENTS.cupDown) drawCup(ctx, CUP_SPOT[0], CUP_SPOT[1], 62, T, 0.6, -0.35);
    drawPot(ctx, SEED_POT[0], SEED_POT[1], 82, null, -0.35);
    if (T < S7_EVENTS.pluck) drawSeedling(ctx, SEED_POT[0] + 3, SEED_POT[1] - 68, 54, Math.sin(T * 2), -0.35);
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
    if (down < 1) drawCup(ctx, cupAt[0] + 16, cupAt[1] + 40, 62, T, 1 - down * 0.5, -0.35);
    // the sprout travelling in her hand
    if (T >= S7_EVENTS.pluck && T < S7_EVENTS.place) {
      const h = herHand(her, 1);
      drawSeedling(ctx, h[0], h[1] + 6, 54, 0, -0.35);
    }
    drawCreator(ctx, { ...her, layer: "arms" });
  });
  // the robot beams: hearts and twinkles
  const head = botPoint(bot, [884, 600]);
  const hs = new Rand("s7-hearts");
  for (let i = 0; i < 5; i++) {
    const t0 = S7_EVENTS.beam + 0.05 + i * 0.16;
    const k = span(T, t0, t0 + 1.1);
    if (k > 0 && k < 1) heartPop(ctx, head[0] + hs.range(-150, 150), head[1] - 60 - k * 80 + hs.range(-30, 30), hs.range(14, 22), k, i % 2 ? "#ff8a6a" : "#f2606f");
  }
  const tw = span(T, S7_EVENTS.beam, S7_EVENTS.beam + 0.8);
  if (tw > 0 && tw < 1) for (let i = 0; i < 6; i++) twinkle(ctx, head[0] + Math.cos(i * 1.1) * 180, head[1] - 40 + Math.sin(i * 1.7) * 100, 16, Math.sin(Math.PI * tw));
  // foreground: dark leaves along the bottom edge, out of focus
  plane(ctx, cam, 1.45, W, H, () => {
    const deep = { deep: "#132a1c", shade: "#1d3a28", mid: "#2c5538", light: "#4c7d43", sun: "#93ae55", glint: "#cbd96c" };
    const fg = clump({ key: "s7-fg2", w: 1500, h: 520, spheres: shapes.canopy(-40, 1540, 600, 110, "s7-fg2", 130), palette: deep, leaf: 34, flowers: 10 });
    ctx.drawImage(blurred("s7-fg2", fg, 4, 0), -210, 1480);
  });
  motes(ctx, { seed: "s7-motes", count: 50, x: 0, y: 200, w: W, h: 1500, t: T, size: [1.2, 3.2], alpha: 0.6 });
  return { sunX: sx / W, sunY: Math.max(0.05, sy / H), bloom: 0.48 };
};
