/**
 * Shot 5 (9–13 s): the robot hops down from the shelf onto the bench (anticipation, arc, squash on landing), sweeps
 * the pile of notes into the air with one gesture; each note folds into a glowing orange paper bird; it throws its
 * arms up and the flock streams out through the open roof vent — the camera pulls back and tilts up after them.
 */
import { Ctx, camAt, plane, ease, track, span, onFrames, motes, Cam, toScreen, glow, puff, twinkle, Rand, pulse } from "../../../lib/anime";
import { drawCreator, HerPose, herReach, herHead } from "../cast/creator";
import { drawKeybot, BotPose, botPoint, BOT } from "../cast/keybot";
import { drawNote, drawFolding, drawBird, drawPot, drawSeedling } from "../cast/props";
import { ShotPainter } from "./types";
import { W, H } from "./sets";
import { SET, K, drawInteriorBack, drawBench, fgPlate, PX, PY, sunBeams } from "./interior";
import { swarmAt, pileNotes, SWARM } from "./swarm";
import { drawPhoneAt } from "./s2-bench";

/** Film-time events for sound. */
export const S5_EVENTS = { crouch: 9.0, jump: 9.15, land: 9.62, sweep: 10.05, foldStart: 10.6, foldEnd: 11.45, release: 11.45, pull: 11.7 };

const LAND: [number, number] = [935, 1478];
const SWIRL: [number, number] = [790, 640];
const BOT_REST_S = 0.12;
const BOT_BENCH_S = 0.155;

interface Flight {
  lift: number;
  fold: number;
  release: number;
  th: number;
  r: number;
}
let FL: Flight[] | null = null;
function flights(): Flight[] {
  if (FL) return FL;
  const r = new Rand("s5");
  FL = pileNotes().map((_, i) => ({
    lift: S5_EVENTS.sweep + 0.03 + (i / SWARM.count) * 0.38 + r.range(-0.02, 0.02),
    fold: S5_EVENTS.foldStart + (i / SWARM.count) * 0.75 + r.range(-0.04, 0.04),
    release: S5_EVENTS.release + (i / SWARM.count) * 0.5 + r.range(-0.03, 0.03),
    th: i * 2.39996,
    r: 70 + (i % 6) * 34 + r.range(-12, 12),
  }));
  return FL;
}

function botPose(T: number, cam: Cam): BotPose {
  const seat = toScreen(cam, K.shelves, W, H, SET.botSeat[0], SET.botSeat[1] + (2850 - 2390) * BOT_REST_S);
  const land = toScreen(cam, K.bench, W, H, LAND[0], LAND[1]);
  const ks = 1 + (cam.zoom - 1) * K.shelves;
  const kb = 1 + (cam.zoom - 1) * K.bench;
  const j = span(T, S5_EVENTS.jump, S5_EVENTS.land);
  const je = ease.inOutSine(j);
  const x = seat[0] + (land[0] - seat[0]) * je;
  const y = seat[1] + (land[1] - seat[1]) * je - Math.sin(Math.PI * j) * 260;
  const s = (BOT_REST_S * ks) + (BOT_BENCH_S * kb - BOT_REST_S * ks) * je;
  const squash = track(T, [[9.0, 1], [S5_EVENTS.jump - 0.02, 0.8, ease.outQuad], [S5_EVENTS.jump + 0.08, 1.16, ease.outQuad], [S5_EVENTS.land - 0.04, 1.08], [S5_EVENTS.land + 0.03, 0.72, ease.outQuad], [S5_EVENTS.land + 0.35, 1, ease.outSettle]]);
  const sweep = ease.outCubic(span(T, S5_EVENTS.sweep, S5_EVENTS.sweep + 0.4));
  const raise = ease.outBack(span(T, S5_EVENTS.release - 0.05, S5_EVENTS.release + 0.25));
  const air = Math.sin(Math.PI * j);
  const armLa = T < S5_EVENTS.sweep - 0.15 ? -0.35 - air * 1.8 : -0.35 - 0.25 * span(T, S5_EVENTS.sweep - 0.15, S5_EVENTS.sweep) + sweep * -2.0 + raise * -0.6;
  const armRa = 0.35 + air * 1.8 + raise * 2.3;
  const sitK = 1 - span(T, 9.0, S5_EVENTS.jump);
  return {
    x,
    y,
    s,
    squash,
    sit: sitK,
    lean: -0.08 * air + (T > S5_EVENTS.sweep && T < S5_EVENTS.sweep + 0.4 ? -0.12 * Math.sin(Math.PI * span(T, S5_EVENTS.sweep, S5_EVENTS.sweep + 0.4)) : 0),
    armL: { a: armLa, b: 0.3 - sweep * 0.2 },
    armR: { a: armRa, b: -0.25 },
    armLFront: T > S5_EVENTS.sweep,
    lookX: T < S5_EVENTS.land ? -0.5 : T < S5_EVENTS.foldStart ? -0.8 : 0.1,
    lookY: T < S5_EVENTS.pull ? 0.5 * (1 - raise) - raise * 0.7 : -0.8,
    happy: span(T, S5_EVENTS.foldStart + 0.3, S5_EVENTS.foldStart + 0.45),
    legL: { a: 0.06 + air * 0.25, b: -0.04 - air * 0.5 },
    legR: { a: -0.06 - air * 0.25, b: 0.04 + air * 0.5 },
  };
}

function herPose(T: number): HerPose {
  const startle = span(T, S5_EVENTS.land, S5_EVENTS.land + 0.15);
  const wonder = span(T, S5_EVENTS.foldStart, S5_EVENTS.foldStart + 0.3);
  const up = span(T, S5_EVENTS.release, S5_EVENTS.release + 0.4);
  const p: HerPose = {
    x: SET.herPelvis[0],
    y: SET.herPelvis[1],
    s: SET.herScale,
    lean: -0.05 * startle + 0.02 * wonder,
    turn: 0.35 * startle - 0.1 * up,
    headTilt: -0.05 * up,
    nod: -0.6 - up * 0.6,
    noLegs: true,
    face: {
      lid: 1.15 - wonder * 0.1,
      iris: 0.75 + wonder * 0.25,
      worry: 1 - startle,
      brow: 0.5 + 0.5 * startle,
      mouth: wonder > 0.5 ? "open" : startle > 0.3 ? "o" : "wavy",
      mouthOpen: 0.5,
      lookX: 0.8 * startle - 0.2 * wonder,
      lookY: -0.3 - up * 0.9,
      blush: 0.8,
    },
  };
  const relax = ease.inOutCubic(startle);
  const l = herHead(p, [-60, -18]);
  const r = herHead(p, [60, -22]);
  const chestL: [number, number] = [p.x - 30, p.y - 150 * p.s];
  const chestR: [number, number] = [p.x + 30, p.y - 145 * p.s];
  p.armL = herReach(p, -1, [l[0] + (chestL[0] - l[0]) * relax, l[1] + (chestL[1] - l[1]) * relax]);
  p.armR = herReach(p, 1, [r[0] + (chestR[0] - r[0]) * relax, r[1] + (chestR[1] - r[1]) * relax], { hand: "grip" });
  return p;
}

export const s5: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = 9 + onFrames(t, fps, 2);
  const cam: Cam = camAt(T, {
    x: [[9, 60], [11.7, 80], [13, 150, ease.inOutCubic]],
    y: [[9, 70], [11.7, 60], [13, -1150, ease.inOutCubic]],
    zoom: [[9, 0.9], [11.7, 0.92], [13, 0.78, ease.inOutCubic]],
  });
  drawInteriorBack(ctx, cam);
  const bot = botPose(tc, cam);
  const her = herPose(tc);
  const fl = flights();
  const pile = pileNotes();
  const swarm = swarmAt(Math.min(T, 9.6));
  plane(ctx, cam, K.her, W, H, () => drawCreator(ctx, { ...her, layer: "body" }));
  plane(ctx, cam, K.bench, W, H, () => {
    drawBench(ctx);
    drawPot(ctx, SET.pot[0], SET.pot[1], 104, null);
    drawSeedling(ctx, SET.pot[0] + 4, SET.pot[1] - 86, 70, Math.sin(T * 2));
    drawPhoneAt(ctx, T, SET.phone[0], SET.phone[1], 120);
    // the pile, before each note is lifted (they hop when the robot lands)
    const hop = pulse(T, S5_EVENTS.land, S5_EVENTS.land + 0.08, S5_EVENTS.land + 0.3);
    swarm.forEach((n) => {
      if (T >= fl[n.i].lift) return;
      const h = n.landed ? hop * (20 + (n.i % 5) * 6) : 0;
      drawNote(ctx, n.x, n.y - h, n.size, n.rot, n.kind, n.landed ? 0.7 : 1);
    });
  });
  plane(ctx, cam, K.her, W, H, () => drawCreator(ctx, { ...her, layer: "arms" }));
  // robot (screen space: it travels between planes)
  drawKeybot(ctx, bot);
  const feet = [bot.x, bot.y] as [number, number];
  puff(ctx, feet[0], feet[1], 90, span(T, S5_EVENTS.land, S5_EVENTS.land + 0.5), "s5-land");
  // notes lifted by the sweep, folding into birds, released through the vent
  const swirlC = toScreen(cam, K.her, W, H, SWIRL[0], SWIRL[1]);
  const vent = toScreen(cam, K.glass, W, H, SET.vent[0], SET.vent[1]);
  const zs = 1 + (cam.zoom - 1) * K.her;
  fl.forEach((f, i) => {
    if (T < f.lift) return;
    const n = pile[i];
    const from = toScreen(cam, K.bench, W, H, n.x, n.y);
    const ang = f.th + (T - f.lift) * 1.7;
    const sw: [number, number] = [swirlC[0] + Math.cos(ang) * f.r * zs, swirlC[1] + Math.sin(ang) * f.r * 0.55 * zs];
    const k = ease.outCubic(span(T, f.lift, f.lift + 0.55));
    let x = from[0] + (sw[0] - from[0]) * k;
    let y = from[1] + (sw[1] - from[1]) * k - Math.sin(Math.PI * k) * 120;
    const rel = span(T, f.release, f.release + 1.25);
    if (rel > 0) {
      const e = ease.inQuad(rel);
      const exit: [number, number] = [vent[0] + 260, vent[1] - 700];
      const cx = (x + exit[0]) / 2 + 80;
      const cy = Math.min(y, vent[1]) - 100;
      const u = 1 - e;
      x = u * u * x + 2 * u * e * cx + e * e * exit[0];
      y = u * u * y + 2 * u * e * cy + e * e * exit[1];
    }
    if (rel >= 1) return;
    const size = 54 * zs;
    const fk = span(T, f.fold, f.fold + 0.28);
    if (fk <= 0) drawNote(ctx, x, y, size, Math.sin(T * 3 + i) * 0.6, n.kind, 1.1);
    else if (fk < 1) {
      drawFolding(ctx, x, y, size, fk, Math.sin(T * 3 + i) * 0.6, n.kind);
      twinkle(ctx, x + 30, y - 30, 18, Math.sin(Math.PI * fk));
    } else {
      const flap = T * 14 + i * 1.7;
      drawBird(ctx, x, y, size * (1.1 + rel * 0.5), flap, rel > 0 ? 1 : (Math.cos(ang) > 0 ? -1 : 1), 1.2, 1, rel > 0 ? -0.5 : Math.sin(ang) * 0.2);
    }
  });
  // the sweep's magic: a glowing trail along the arm's arc
  const sweepK = span(T, S5_EVENTS.sweep, S5_EVENTS.sweep + 0.45);
  if (sweepK > 0 && sweepK < 1) {
    const hand = botPoint(bot, [BOT.shoulderL[0] - 300, BOT.shoulderL[1] - 200], false);
    glow(ctx, hand[0], hand[1], 260, "#ffd27a", 0.45 * Math.sin(Math.PI * sweepK));
  }
  sunBeams(ctx, 1);
  motes(ctx, { seed: "s5-dust", count: 60, x: 0, y: 0, w: W, h: 1600, t: T, size: [1.2, 3.5], alpha: 0.6 });
  plane(ctx, cam, K.fg, W, H, () => ctx.drawImage(fgPlate(), PX, PY));
  return { sunX: 0.9, sunY: 0.1, bloom: 0.5 };
};
