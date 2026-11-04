/**
 * Shot 1 (0–4 s): morning in the glasshouse studio. She squares a fan of post cards on her workbench (a day of posts,
 * each a little painted picture) and hands the stack to the Keymatic robot standing on the bench — the sprout from
 * the first film still on its head. It throws its arms up: the cards fly up in arcs and peg themselves one by one on
 * a clothesline under the glass, each with a little clock showing its hour. The camera tilts up with them.
 */
import { Ctx, camAt, plane, ease, span, track, onFrames, motes, Cam, toScreen, glow, twinkle, pulse, Rand } from "../../../lib/anime";
import { drawCreator, HerPose, herReach } from "../../keymatic-anime/cast/creator";
import { drawKeybot, BotPose, botHand, botPoint, BOT } from "../../keymatic-anime/cast/keybot";
import { drawPhone } from "../../keymatic-anime/cast/props";
import { drawPostCard } from "../../keymatic-anime/cast/props2";
import { ShotPainter } from "../../keymatic-anime/shots/types";
import { W, H } from "../../keymatic-anime/shots/sets";
import { SET, K, drawInteriorBack, drawBench, fgPlate, PX, PY, sunBeams } from "../../keymatic-anime/shots/interior";
import { drawTheLine, drawPegged, slot, CLIP_AT, KINDS, N_CARDS, CARD_W } from "./line";

/** Film-time events for sound. */
export const A1_EVENTS = { slide: 0.05, tap: 0.62, give: 0.8, take: 1.22, crouch: 1.38, burst: 1.58, clips: CLIP_AT, wonder: 3.0 };

const STACK: [number, number] = [470, 1338];
const BOT_AT: [number, number] = [850, 1482];
const BOT_S = 0.19;

function fanPos(i: number): [number, number, number] {
  const c = i - (N_CARDS - 1) / 2;
  return [460 + c * 74, 1352 + Math.abs(c) * 7, c * 0.13];
}

/** A card lying on the bench (foreshortened). */
function flatCard(ctx: Ctx, x: number, y: number, rot: number, kind: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.56);
  drawPostCard(ctx, 0, 0, CARD_W * 0.92, rot, kind, 0);
  ctx.restore();
}

function botPose(T: number): BotPose {
  const reach = ease.inOutCubic(span(T, 1.0, A1_EVENTS.take));
  const pull = ease.inOutCubic(span(T, A1_EVENTS.take, A1_EVENTS.crouch));
  const throwK = ease.outBack(span(T, A1_EVENTS.crouch + 0.08, A1_EVENTS.burst + 0.12));
  const happy = span(T, A1_EVENTS.take + 0.05, A1_EVENTS.take + 0.2);
  const squash = track(T, [[1.3, 1], [A1_EVENTS.crouch + 0.05, 0.86, ease.outQuad], [A1_EVENTS.burst, 1.1, ease.outQuad], [A1_EVENTS.burst + 0.35, 1, ease.outSettle]]);
  const up = span(T, A1_EVENTS.burst, A1_EVENTS.burst + 0.3);
  return {
    x: BOT_AT[0],
    y: BOT_AT[1],
    s: BOT_S,
    squash,
    light: -0.75,
    lookX: T < A1_EVENTS.burst ? -0.7 : -0.3 * (1 - up),
    lookY: T < A1_EVENTS.burst ? 0.35 : -0.8,
    happy: happy * (1 - span(T, A1_EVENTS.burst, A1_EVENTS.burst + 0.1)) + span(T, 2.95, 3.15),
    sprout: 1,
    armL: { a: -0.3 - reach * 0.9 * (1 - pull) + pull * 0.1 - throwK * 2.3, b: 0.25 - reach * 0.3 },
    armR: { a: 0.3 + throwK * 2.3 + pull * 0.2, b: -0.25 },
    armLFront: reach > 0.2 && throwK < 0.5,
    legL: { a: 0.06, b: -0.04 },
    legR: { a: -0.06, b: 0.04 },
  };
}

function herPose(T: number, bot: BotPose): { pose: HerPose; stack: [number, number] | null } {
  const look = track(T, [[0, 0], [0.75, 0], [1.0, 1, ease.outCubic], [1.5, 1], [1.75, 2, ease.outBack], [2.9, 2], [3.15, 3, ease.inOutSine]]);
  const toBot = Math.min(1, look);
  const up = Math.max(0, Math.min(1, look - 1));
  const glad = Math.max(0, look - 2);
  const p: HerPose = {
    x: SET.herPelvis[0],
    y: SET.herPelvis[1],
    s: SET.herScale,
    lean: 0.03 + toBot * 0.04 - up * 0.04,
    nod: 1 - toBot * 0.8 - up * 1.2,
    turn: toBot * 0.45 * (1 - up) - up * 0.15,
    headTilt: toBot * 0.05 - up * 0.06 + glad * 0.05,
    noLegs: true,
    face: {
      lid: 0.62 + toBot * 0.3 + up * 0.25,
      lookY: 0.9 - toBot * 0.6 - up * 1.3,
      lookX: toBot * 0.9 * (1 - up) + up * 0.2,
      brow: up * 0.7,
      iris: 1 + up * 0.1,
      mouth: up > 0.5 && glad < 0.5 ? "open" : "smile",
      mouthOpen: 0.35,
      happy: glad,
      blush: 0.55 + glad * 0.35,
    },
    hairBounce: Math.sin(T * 5) * 0.6 * (1 - up),
  };
  // hands: square the fan, tap, lift the stack out to the robot, let go
  const press = span(T, 0.05, 0.55);
  const hop = pulse(T, 0.55, A1_EVENTS.tap, 0.72) * 14;
  const give = ease.inOutCubic(span(T, A1_EVENTS.give, A1_EVENTS.take));
  const back = ease.inOutCubic(span(T, A1_EVENTS.take + 0.05, A1_EVENTS.take + 0.45));
  const handed = botHand(bot, -1);
  const lift: [number, number] = [STACK[0] + (handed[0] - 30 - STACK[0]) * give, STACK[1] - 30 - hop + (handed[1] - 10 - (STACK[1] - 30)) * give];
  let stack: [number, number] | null = T < 0.55 ? null : T < A1_EVENTS.take ? lift : null;
  const lx = STACK[0] - 120 + press * 58;
  const rx = STACK[0] + 120 - press * 58;
  const restL: [number, number] = [STACK[0] - 150, STACK[1] - 10];
  const restR: [number, number] = [STACK[0] + 80, STACK[1] - 6];
  let lt: [number, number] = T < 0.75 ? [lx, STACK[1] - 30 - hop] : restL;
  if (T >= 0.75 && T < 0.95) lt = [lx + (restL[0] - lx) * span(T, 0.75, 0.95), STACK[1] - 30 + (restL[1] - STACK[1] + 30) * span(T, 0.75, 0.95)];
  let rt: [number, number] = T < 0.75 ? [rx, STACK[1] - 30 - hop] : [lift[0] + 30, lift[1] + 4];
  if (back > 0) rt = [rt[0] + (restR[0] - rt[0]) * back, rt[1] + (restR[1] - rt[1]) * back];
  if (up > 0.3) {
    // hands come together at her chest in wonder
    const k = ease.inOutCubic(span(up, 0.3, 1));
    const chest: [number, number] = [p.x + 6, p.y - 150 * p.s];
    lt = [lt[0] + (chest[0] - 26 - lt[0]) * k, lt[1] + (chest[1] - lt[1]) * k];
    rt = [rt[0] + (chest[0] + 26 - rt[0]) * k, rt[1] + (chest[1] - rt[1]) * k];
  }
  // palms down on the bench / on the stack: the back of the hand to the camera (thumbs towards her body)
  p.armL = herReach(p, -1, lt, { hand: "flat" });
  const holding = T > 0.75 && T < A1_EVENTS.take;
  p.armR = herReach(p, 1, rt, { hand: holding ? "pinch" : "flat" });
  if (holding) {
    // the stack is pinched by its near edge: thumb on the front card, fingers behind the stack
    stack = null;
    const sc = p.s;
    p.holdR = (c, edge, ang) => {
      const half = (CARD_W * 0.92) / 2 / sc;
      c.save();
      c.translate(edge[0] + Math.cos(ang) * (half - 4), edge[1] + Math.sin(ang) * (half - 4));
      c.scale(1 / sc, 1 / sc);
      drawStack(c, 0, 0, -0.08);
      c.restore();
    };
  }
  if (stack === null && T < 0.55) stack = null;
  return { pose: p, stack };
}

function drawStack(ctx: Ctx, x: number, y: number, rot: number): void {
  for (let i = N_CARDS - 1; i >= 0; i--) drawPostCard(ctx, x + i * 2.2, y - i * 2.6, CARD_W * 0.92, rot + (i - 2) * 0.025, KINDS[i], i === 0 ? 0.4 : 0);
}

export const a1: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = onFrames(t, fps, 2);
  const cam: Cam = camAt(T, {
    x: [[0, 10], [4, 30, ease.inOutSine]],
    y: [[0, 60], [1.5, 40], [3.0, -150, ease.inOutCubic], [4, -165, ease.outSine]],
    zoom: [[0, 1.12], [1.5, 1.08], [3.0, 0.98, ease.inOutCubic]],
  });
  drawInteriorBack(ctx, cam);
  const bot = botPose(tc);
  const { pose: her, stack } = herPose(tc, bot);
  // the line and the cards already pegged
  plane(ctx, cam, K.her, W, H, () => {
    drawTheLine(ctx, T);
    for (let i = 0; i < N_CARDS; i++) {
      if (T < CLIP_AT[i]) continue;
      drawPegged(ctx, T, i, { pop: span(T, CLIP_AT[i], CLIP_AT[i] + 0.3) });
    }
  });
  plane(ctx, cam, K.her, W, H, () => drawCreator(ctx, { ...her, layer: "body" }));
  plane(ctx, cam, K.bench, W, H, () => {
    drawBench(ctx);
    drawPhone(ctx, 170, 1520, 110, 0.18, 0, 0);
    // the fan of cards sliding into a stack
    if (T < 0.55) {
      for (let i = N_CARDS - 1; i >= 0; i--) {
        const [fx, fy, fr] = fanPos(i);
        const k = ease.inOutCubic(span(T, 0.05 + Math.abs(i - 2.5) * 0.03, 0.5));
        flatCard(ctx, fx + (STACK[0] - fx) * k, fy + (STACK[1] + 8 - fy) * k, fr * (1 - k), KINDS[i]);
      }
    }
  });
  // the robot stands on the bench
  plane(ctx, cam, K.bench, W, H, () => drawKeybot(ctx, bot));
  plane(ctx, cam, K.her, W, H, () => {
    if (stack) drawStack(ctx, stack[0], stack[1], -0.08);
    drawCreator(ctx, { ...her, layer: "arms" });
  });
  // the stack in the robot's hand, then the burst: cards fly in arcs to their pegs
  const hand = toScreen(cam, K.bench, W, H, ...botHand(bot, -1));
  const zs = 1 + (cam.zoom - 1) * K.her;
  if (T >= A1_EVENTS.take && T < A1_EVENTS.burst) {
    plane(ctx, cam, K.bench, W, H, () => {
      const h = botHand(bot, -1);
      drawStack(ctx, h[0], h[1] - 40, 0.1);
    });
  }
  const r = new Rand("a1-fly");
  for (let i = 0; i < N_CARDS; i++) {
    const t0 = A1_EVENTS.burst + i * 0.04;
    const t1 = CLIP_AT[i];
    const spin = r.range(-1, 1);
    const k = span(T, t0, t1);
    if (k <= 0 || k >= 1) continue;
    const [sx, sy] = slot(i);
    const to = toScreen(cam, K.her, W, H, sx, sy);
    const e = ease.inOutSine(k);
    const cx = (hand[0] + to[0]) / 2 + (i - 2.5) * 60;
    const cy = Math.min(hand[1], to[1]) - 260;
    const u = 1 - e;
    const x = u * u * hand[0] + 2 * u * e * cx + e * e * to[0];
    const y = u * u * hand[1] + 2 * u * e * cy + e * e * to[1];
    drawPostCard(ctx, x, y, CARD_W * zs * (0.9 + 0.1 * e), spin * (1 - e) * 2.4, KINDS[i], 1 - e * 0.6, 1, e > 0.85);
    if (i % 2 === 0) twinkle(ctx, x - 40, y + 30, 14, Math.sin(Math.PI * k) * 0.8);
  }
  const burst = pulse(T, A1_EVENTS.burst, A1_EVENTS.burst + 0.1, A1_EVENTS.burst + 0.6);
  if (burst > 0) glow(ctx, hand[0], hand[1] - 60, 300, "#ffd27a", 0.55 * burst);
  // the robot glows happily when the last card is pegged
  const head = toScreen(cam, K.bench, W, H, ...botPoint(bot, BOT.screenCenter));
  const done = span(T, 2.95, 3.6);
  if (done > 0 && done < 1) for (let i = 0; i < 5; i++) twinkle(ctx, head[0] + Math.cos(i * 1.3) * 120, head[1] - 60 + Math.sin(i * 1.9) * 70, 14, Math.sin(Math.PI * done));
  sunBeams(ctx, 1);
  motes(ctx, { seed: "a1-dust", count: 50, x: 0, y: 0, w: W, h: 1600, t: T, size: [1.2, 3.2], alpha: 0.6 });
  plane(ctx, cam, K.fg, W, H, () => ctx.drawImage(fgPlate(), PX, PY));
  return { sunX: 0.9, sunY: 0.1, bloom: 0.45 };
};
