/**
 * Shot 2 (4–7.5 s): close on the robot standing on the workbench. Behind it, far out of focus, she crosses the
 * studio in her straw sunhat with a tote on her shoulder and waves goodbye; the robot waves back, happy, then turns
 * its gaze up to the line of cards — it has the day.
 */
import { Ctx, camAt, plane, ease, span, track, onFrames, motes, Cam, glow, twinkle, cached, mottle, streaks, rgba, ink, scratch, ctxOf, godRays, clump, shapes, blurred, Rand } from "../../../lib/anime";
import { drawCreator, HerPose, inHeadSpace, ARM_REST_L, waveArm } from "../../keymatic-anime/cast/creator";
import { drawKeybot, BotPose, botPoint, BOT, botWaveArm } from "../../keymatic-anime/cast/keybot";
import { drawPot } from "../../keymatic-anime/cast/props";
import { drawSunhat } from "../../keymatic-anime/cast/props2";
import { ShotPainter } from "../../keymatic-anime/shots/types";
import { W, H } from "../../keymatic-anime/shots/sets";
import { drawInteriorBack, LEAF_IN } from "../../keymatic-anime/shots/interior";

/** Film-time events for sound. */
export const A2_EVENTS = { steps: [4.25, 4.62, 4.99, 5.36, 5.73, 6.1, 6.47, 6.84], wave: 5.0, botWave: 5.25, door: 6.95, lookUp: 6.75 };

const BENCH_Y = 1640;
const BOT_X = 350;
const BOT_S = 0.34;

function plank(): HTMLCanvasElement {
  return cached("a2-plank", 1400, 420, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#c48a5a");
    g.addColorStop(1, "#8a5638");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    streaks(ctx, 0, 0, w, h, "#e0a874", "#6e4129", 0.3, "a2-wood", 0, 1.2);
    mottle(ctx, 0, 0, w, h, "#7a4a30", 0.2, 50, "a2-wood-m");
    ctx.fillStyle = "#e3b07c";
    ctx.fillRect(0, 0, w, 12);
    ink(ctx, [[0, 0], [w, 0], [w, h], [0, h]], { width: 4, color: "#3b2216", seed: "a2-plank", step: 8 });
  });
}

function botPose(T: number): BotPose {
  const notice = ease.outCubic(span(T, 4.75, 5.05));
  const wave = span(T, A2_EVENTS.botWave, A2_EVENTS.botWave + 1.3);
  const raise = ease.outBack(span(T, A2_EVENTS.botWave, A2_EVENTS.botWave + 0.25)) * (1 - ease.inOutCubic(span(T, 6.4, 6.7)));
  const up = ease.inOutCubic(span(T, A2_EVENTS.lookUp, A2_EVENTS.lookUp + 0.4));
  // gaze follows her across the room (she walks right → left)
  const herX = walkX(T);
  return {
    x: BOT_X,
    y: BENCH_Y + 6,
    s: BOT_S,
    light: -0.7,
    lookX: T < 4.75 ? -0.5 : (1 - up) * ((herX - BOT_X) / 520) * notice + up * -0.3,
    lookY: T < 4.75 ? -0.7 : (1 - up) * -0.1 + up * -0.9,
    happy: span(T, A2_EVENTS.botWave - 0.05, A2_EVENTS.botWave + 0.1) * (1 - span(T, 6.5, 6.6)),
    headTilt: Math.sin(wave * Math.PI * 4) * 0.05 * raise,
    sprout: 1,
    armL: ARM_BOT_L,
    armR: raise > 0.02 ? botWaveArm(1, T, raise) : { a: 0.32, b: -0.22 },
    armRFront: raise > 0.3,
    legL: { a: 0.06, b: -0.04 },
    legR: { a: -0.06, b: 0.04 },
    squash: 1 + Math.sin(T * 13) * 0.012 * raise,
  };
}
const ARM_BOT_L = { a: -0.32, b: 0.22 };

function walkX(T: number): number {
  return track(T, [[4.0, 1200], [5.0, 790, ease.outSine], [6.05, 740, ease.linear], [7.1, -200, ease.inSine]]);
}

function herPose(T: number): HerPose {
  const x = walkX(T);
  const speed = Math.min(1, Math.abs(walkX(T + 0.02) - walkX(T - 0.02)) / 0.04 / 380);
  const ph = (T - 4) * Math.PI * 2 * 1.35;
  const sw = 0.25 + 0.75 * speed;
  const wave = ease.outBack(span(T, A2_EVENTS.wave, A2_EVENTS.wave + 0.3)) * (1 - ease.inOutCubic(span(T, 6.0, 6.35)));
  return {
    x,
    y: 1040 + Math.abs(Math.sin(ph)) * -10 * sw,
    s: 1.55,
    lean: -0.04,
    turn: -0.55 + wave * 0.7,
    headTilt: wave * 0.06,
    light: -0.7,
    legL: { a: Math.sin(ph) * 0.3 * sw, b: Math.max(0, -Math.sin(ph)) * 0.3 * sw },
    legR: { a: -Math.sin(ph) * 0.3 * sw, b: Math.max(0, Math.sin(ph)) * 0.3 * sw },
    armL: { ...ARM_REST_L, a: -0.12 + Math.sin(ph) * 0.18 },
    armR: wave > 0.05 ? waveArm(1, T, wave) : { a: 0.12 - Math.sin(ph) * 0.18, b: -0.08, hand: "rest" },
    face: { lid: 0.9, happy: wave > 0.5 ? 1 : 0, mouth: "grin", blush: 0.7, lookX: -0.6 + wave * 0.8 },
    hairBounce: Math.sin(ph * 2) * 2,
  };
}

export const a2: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = 4 + onFrames(t, fps, 2);
  const cam: Cam = camAt(t, { zoom: [[0, 1], [3.5, 1.05, ease.inOutSine]], y: [[0, 0], [3.5, -24, ease.inOutSine]] });
  // the room, far out of focus, panning slightly the other way to her walk
  drawInteriorBack(ctx, { x: 230 - t * 10, y: 120, zoom: 1.75 }, { blur: 10 });
  godRays(ctx, { x: 1200, y: -150, dir: 2.15, spread: 0.7, length: 2400, count: 10, seed: "a2-rays", t: T, alpha: 0.12 });
  // her, out of focus in the depth of the room
  const her = herPose(tc);
  const sc = scratch("a2-her", W, H);
  const hc = ctxOf(sc);
  hc.setTransform(1, 0, 0, 1, 0, 0);
  hc.clearRect(0, 0, W, H);
  drawCreator(hc, her);
  inHeadSpace(hc, her, () => drawSunhat(hc, -0.7));
  ctx.save();
  ctx.filter = "blur(7px)";
  ctx.globalAlpha = 0.95;
  ctx.drawImage(sc, 0, 0);
  ctx.restore();
  // warm haze between her and the bench
  const hz = ctx.createLinearGradient(0, 700, 0, 1500);
  hz.addColorStop(0, rgba("#f7dcb0", 0));
  hz.addColorStop(1, rgba("#f7dcb0", 0.25));
  ctx.fillStyle = hz;
  ctx.fillRect(0, 700, W, 800);
  const bot = botPose(tc);
  plane(ctx, cam, 1, W, H, () => {
    drawPot(ctx, 1000, BENCH_Y + 10, 230, "a2-right", -0.75, LEAF_IN);
    ctx.drawImage(plank(), -160, BENCH_Y);
    drawKeybot(ctx, bot);
    const c = botPoint(bot, BOT.screenCenter);
    glow(ctx, c[0], c[1] + 60, 420, "#ff9a4a", 0.16);
  });
  // a little burst of twinkles while it waves
  const wk = span(T, A2_EVENTS.botWave, A2_EVENTS.botWave + 1.2);
  if (wk > 0 && wk < 1) {
    const hp = botPoint(bot, [1900, 900], false);
    const r = new Rand("a2-tw");
    for (let i = 0; i < 4; i++) twinkle(ctx, hp[0] + r.range(-90, 90), hp[1] + r.range(-200, 0), r.range(12, 20), Math.sin(Math.PI * span(wk, i * 0.15, i * 0.15 + 0.5)));
  }
  motes(ctx, { seed: "a2-dust", count: 70, x: 0, y: 0, w: W, h: H, t: T, size: [1.5, 4.5], alpha: 0.7, mask: (x, y) => Math.max(0, 1 - Math.abs((x - 1180) * 0.9 + (y + 120) * 0.45 - 400) / 700) });
  const fgc = clump({ key: "a2-fg", w: 560, h: 520, spheres: shapes.crown(280, 260, 240, "a2-fg", 6), palette: LEAF_IN, leaf: 50 });
  ctx.drawImage(blurred("a2-fg", fgc, 9, 0), 760, -200);
  return { sunX: 0.95, sunY: 0.05, bloom: 0.5 };
};
