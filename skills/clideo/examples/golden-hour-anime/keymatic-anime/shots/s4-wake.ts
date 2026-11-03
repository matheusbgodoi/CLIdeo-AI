/**
 * Shot 4 (7–9 s): close-up of the dormant robot on the shelf, overgrown with ivy. A stray note drifts in and taps
 * its antenna ball — a star glint; light runs down the antenna, the screen boots with a scan band, the two orange
 * eyes open with a bloom; it lifts its head, shedding leaves, and looks towards her. God rays and dust in the beam.
 */
import {
  Ctx, camAt, ease, track, span, glow, starGlint, godRays, motes, Rand, leafDab, clump, shapes, Cam,
  plane, blurred, cached, streaks, rgba, ink, twinkle, snoise1, onFrames, pulse,
} from "../../../lib/anime";
import { drawKeybot, botPoint, BOT, BotPose } from "../cast/keybot";
import { drawNote, drawPot } from "../cast/props";
import { ShotPainter } from "./types";
import { W, H } from "./sets";
import { drawInteriorBack, LEAF_IN } from "./interior";

/** Film-time events for sound. */
export const S4_EVENTS = { tap: 7.28, boot: 7.55, eyes: 7.9, lift: 8.25, look: 8.65 };

const SEAT_Y = 1500;
const BOT_S = 0.36;
const BOT_X = 560;

function botPose(t: number): BotPose {
  const T = 7 + t;
  const power = track(T, [[0, 0], [S4_EVENTS.boot, 0], [S4_EVENTS.boot + 0.08, 0.35], [S4_EVENTS.boot + 0.14, 0.05], [S4_EVENTS.boot + 0.22, 0.4], [S4_EVENTS.eyes, 0.5], [S4_EVENTS.eyes + 0.15, 1, ease.outCubic]]);
  const open = track(T, [[0, 0], [S4_EVENTS.eyes, 0], [S4_EVENTS.eyes + 0.18, 1.12, ease.outCubic], [S4_EVENTS.eyes + 0.3, 1, ease.inOutSine], [8.5, 1], [8.55, 0.1], [8.62, 1]]);
  const lift = ease.inOutCubic(span(T, S4_EVENTS.lift, S4_EVENTS.lift + 0.5));
  const look = ease.inOutCubic(span(T, S4_EVENTS.look, S4_EVENTS.look + 0.25));
  return {
    x: BOT_X,
    y: SEAT_Y + (2850 - 2390) * BOT_S,
    s: BOT_S,
    sit: 1,
    power,
    boot: span(T, S4_EVENTS.boot, S4_EVENTS.boot + 0.35),
    eyeOpen: open,
    lookX: -0.7 * look,
    lookY: 0.35 * (1 - lift) - 0.1 * look,
    ivy: 1 - 0.65 * lift,
    headDrop: 70 * (1 - lift),
    headTilt: 0.14 * (1 - lift) - 0.04 * look,
    lean: 0.06 * (1 - lift),
    armL: { a: -0.12, b: 0.25 + lift * 0.2 },
    armR: { a: 0.2, b: -0.1 - lift * 0.2 },
    legL: { a: 0.04, b: 0 },
    legR: { a: -0.04, b: 0 },
  };
}

function plank(): HTMLCanvasElement {
  return cached("s4-plank", 1300, 260, (ctx, w) => {
    ctx.fillStyle = "#8a5a3a";
    ctx.fillRect(0, 0, w, 70);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, 70);
    ctx.clip();
    streaks(ctx, 0, 0, w, 70, "#c48a5c", "#4e2e1c", 0.6, "s4-plank", 0, 3);
    ctx.restore();
    ctx.fillStyle = "#d39a68";
    ctx.fillRect(0, 0, w, 14);
    ctx.fillStyle = rgba("#2a160c", 0.45);
    ctx.fillRect(0, 70, w, 60);
    ink(ctx, [[0, 0], [w, 0], [w, 70], [0, 70]], { width: 4, color: "#3b2216", seed: "s4-plank-ink", step: 8 });
  });
}

export const s4: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = onFrames(t, fps, 2);
  const cam: Cam = camAt(t, { zoom: [[0, 1], [2, 1.07, ease.inOutSine]], y: [[0, 0], [2, -20, ease.inOutSine]] });
  // the room behind, far out of focus
  drawInteriorBack(ctx, { x: 420, y: -170, zoom: 2.1 }, { blur: 12 });
  const shine = span(T, S4_EVENTS.eyes, S4_EVENTS.eyes + 0.3);
  godRays(ctx, { x: 1180, y: -120, dir: 2.1, spread: 0.7, length: 2300, count: 10, seed: "s4-rays", t: T, alpha: 0.12 + 0.12 * shine });
  const pose = botPose(tc);
  plane(ctx, cam, 1, W, H, () => {
    // pots on the shelf either side of it
    drawPot(ctx, 120, SEAT_Y + 10, 230, "s4-left", -0.75, LEAF_IN);
    drawPot(ctx, 1010, SEAT_Y + 10, 190, "s4-right", -0.75, LEAF_IN);
    ctx.drawImage(plank(), -110, SEAT_Y);
    drawKeybot(ctx, pose);
    // orange light from the eyes spilling on the leaves
    if (pose.power && pose.power > 0.3) {
      const c = botPoint(pose, BOT.screenCenter);
      glow(ctx, c[0], c[1] + 80, 520, "#ff9a4a", 0.22 * (pose.power ?? 0));
    }
  });
  // the stray note: drifts in from the left and taps the antenna ball
  const ball = botPoint(pose, BOT.antennaBall);
  const s = 1 + (cam.zoom - 1);
  const toS = (p: [number, number]): [number, number] => [W / 2 + (p[0] - W / 2 - cam.x) * s, H / 2 + (p[1] - H / 2 - cam.y) * s];
  const bs = toS(ball);
  const inK = ease.outQuad(span(T, 7.0, S4_EVENTS.tap));
  const bounce = span(T, S4_EVENTS.tap, S4_EVENTS.tap + 0.8);
  const nx = T < S4_EVENTS.tap ? -60 + (bs[0] - 40 + 60) * inK : bs[0] - 40 - bounce * 160;
  const ny = T < S4_EVENTS.tap ? 420 + (bs[1] - 30 - 420) * inK + Math.sin(inK * Math.PI) * -60 : bs[1] - 30 - Math.sin(bounce * Math.PI) * 90 + bounce * 40;
  drawNote(ctx, nx, ny, 96, -0.3 + snoise1(T, 3) * 0.3, "heart", 1.3, 1 - span(T, S4_EVENTS.tap + 0.5, S4_EVENTS.tap + 0.8));
  starGlint(ctx, bs[0], bs[1], 230, span(T, S4_EVENTS.tap, S4_EVENTS.tap + 0.45), 0.15);
  // light running down the antenna into the head
  const run = span(T, S4_EVENTS.tap + 0.05, S4_EVENTS.boot);
  if (run > 0 && run < 1) {
    const top = bs;
    const bot = toS(botPoint(pose, [884, 430]));
    glow(ctx, top[0] + (bot[0] - top[0]) * run, top[1] + (bot[1] - top[1]) * run, 90, "#ffd27a", 0.8);
  }
  // eyes opening: a bloom burst and twinkles
  const burst = pulse(T, S4_EVENTS.eyes, S4_EVENTS.eyes + 0.12, S4_EVENTS.eyes + 0.7);
  if (burst > 0) {
    const c = toS(botPoint(pose, BOT.screenCenter));
    glow(ctx, c[0], c[1], 700, "#ffb066", 0.5 * burst);
    const r = new Rand("s4-tw");
    for (let i = 0; i < 7; i++) {
      const a = r.range(0, Math.PI * 2);
      const d = 260 + r.range(0, 160) + burst * 40;
      twinkle(ctx, c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.8, r.range(12, 26), burst);
    }
  }
  // leaves shed as it lifts its head
  const shed = new Rand("s4-shed");
  for (let i = 0; i < 16; i++) {
    const t0 = S4_EVENTS.lift + shed.range(0, 0.45);
    const k = span(T, t0, t0 + 1.4);
    if (k <= 0 || k >= 1) continue;
    const start = toS(botPoint(pose, [shed.range(250, 1500), shed.range(400, 700)]));
    const x = start[0] + Math.sin(k * 7 + i) * 40 + shed.range(-1, 1) * k * 120;
    const y = start[1] + k * k * 700;
    leafDab(ctx, x, y, 34, 22, k * 9 + i, i % 3 === 0 ? LEAF_IN.light : LEAF_IN.mid, rgba(LEAF_IN.sun, 0.5));
  }
  motes(ctx, { seed: "s4-dust", count: 70, x: 0, y: 0, w: W, h: H, t: T, size: [1.5, 4.5], alpha: 0.7, mask: (x, y) => Math.max(0, 1 - Math.abs((x - 1180) * 0.9 + (y + 120) * 0.45 - 400) / 700) });
  // a big out-of-focus leaf cluster framing the top left
  const fgc = clump({ key: "s4-fg", w: 560, h: 520, spheres: shapes.crown(280, 260, 240, "s4-fg", 6), palette: LEAF_IN, leaf: 50 });
  ctx.drawImage(blurred("s4-fg", fgc, 9, 0), -220, -160);
  return { sunX: 0.95, sunY: 0.05, bloom: 0.5 + 0.2 * shine };
};
