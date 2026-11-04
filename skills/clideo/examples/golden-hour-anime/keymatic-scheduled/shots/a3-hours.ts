/**
 * Shot 3 (7.5–12.5 s): the day passes in the empty studio (time-lapse). The wall clock's hands race, the sunbeams
 * sweep across the room and warm up. Each time the clock reaches a card's hour, that card glows, slips off its peg,
 * folds into an orange paper bird and flies out through the roof — on time, one after another — while the robot,
 * sitting on the bench swinging its legs, follows each one with a little happy bounce.
 */
import { Ctx, camAt, plane, ease, span, track, onFrames, motes, Cam, toScreen, glow, twinkle, rgba, pulse, starGlint } from "../../../lib/anime";
import { drawKeybot, BotPose } from "../../keymatic-anime/cast/keybot";
import { drawFolding, drawBird, drawPhone } from "../../keymatic-anime/cast/props";
import { drawClock, drawPostCard } from "../../keymatic-anime/cast/props2";
import { ShotPainter } from "../../keymatic-anime/shots/types";
import { W, H } from "../../keymatic-anime/shots/sets";
import { SET, K, drawInteriorBack, drawBench, fgPlate, PX, PY } from "../../keymatic-anime/shots/interior";
import { drawTheLine, drawPegged, slot, LAUNCH_AT, HOURS, KINDS, N_CARDS, CARD_W, sway } from "./line";

/** Film-time events for sound: each launch = clock chime + paper slip + fold + wings. */
export const A3_EVENTS = { launches: LAUNCH_AT, tickStart: 7.5 };

const CLOCK: [number, number] = [560, 720];
const BOT_SEAT: [number, number] = [800, 1330];
const BOT_S = 0.2;

/** The clock time: races between the hours and settles on each card's hour as it launches. */
export function clockAt(T: number): number {
  const keys: [number, number, ((t: number) => number)?][] = [[7.2, 8.4]];
  LAUNCH_AT.forEach((L, i) => keys.push([L, HOURS[i], ease.inOutCubic]));
  keys.push([12.8, 22, ease.inOutCubic]);
  return track(T, keys);
}

function botPose(T: number): BotPose {
  // which card it is watching
  let target = 0;
  for (let i = 0; i < N_CARDS; i++) if (T > LAUNCH_AT[i] - 0.5) target = i;
  const [sx] = slot(target);
  let bounce = 0;
  let happy = 0;
  for (const L of LAUNCH_AT) {
    bounce = Math.max(bounce, pulse(T, L + 0.05, L + 0.18, L + 0.5));
    happy = Math.max(happy, pulse(T, L + 0.05, L + 0.15, L + 0.75));
  }
  const after = LAUNCH_AT.some((L) => T > L + 0.25 && T < L + 0.8);
  return {
    x: BOT_SEAT[0],
    y: BOT_SEAT[1] + (2850 - 2390) * BOT_S - bounce * 24,
    s: BOT_S,
    sit: 1,
    light: -0.6,
    lookX: after ? 0.6 : Math.max(-1, Math.min(1, (sx - BOT_SEAT[0]) / 500)),
    lookY: after ? -1 : -0.85,
    happy,
    sprout: 1,
    squash: 1 + bounce * 0.06,
    headTilt: Math.sin(T * 2.1) * 0.05,
    armL: { a: -0.25 - bounce * 0.9, b: 0.4 },
    armR: { a: 0.25 + bounce * 0.9, b: -0.4 },
    legL: { a: 0.1 + Math.sin(T * 5.2) * 0.25, b: 0 },
    legR: { a: -0.1 + Math.sin(T * 5.2 + 2.4) * 0.25, b: 0 },
  };
}

/** Sunbeams that sweep across the room as the day passes (`day` 0 morning → 1 late afternoon). */
function sweepingBeams(ctx: Ctx, day: number): void {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const shift = -260 + day * 620;
  const col = day < 0.5 ? "#fff0c8" : "#ffd28a";
  for (const [x, w, a] of [[980, 170, 0.17], [760, 90, 0.12], [1180, 110, 0.13], [540, 60, 0.08]] as [number, number, number][]) {
    const g = ctx.createLinearGradient(x + shift, 0, x + shift - 700, 1700);
    g.addColorStop(0, rgba(col, a));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + shift, -50);
    ctx.lineTo(x + shift + w, -50);
    ctx.lineTo(x + shift + w - 760 + day * 200, 1800);
    ctx.lineTo(x + shift - 760 + day * 200, 1800);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export const a3: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = 7.5 + onFrames(t, fps, 2);
  const day = span(T, 7.3, 12.7);
  const cam: Cam = camAt(T, {
    x: [[7.2, -20], [12.8, 40, ease.inOutSine]],
    y: [[7.2, -190], [12.8, -150, ease.inOutSine]],
    zoom: [[7.2, 1.0], [12.8, 1.07, ease.inOutSine]],
  });
  drawInteriorBack(ctx, cam);
  // the wall clock hanging on the glass frame
  const hours = clockAt(T);
  let ding = 0;
  for (const L of LAUNCH_AT) ding = Math.max(ding, pulse(T, L - 0.05, L + 0.05, L + 0.5));
  plane(ctx, cam, K.shelves, W, H, () => {
    ctx.strokeStyle = "#3b2216";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(CLOCK[0], CLOCK[1] - 96);
    ctx.lineTo(CLOCK[0] - 40, CLOCK[1] - 190);
    ctx.moveTo(CLOCK[0], CLOCK[1] - 96);
    ctx.lineTo(CLOCK[0] + 40, CLOCK[1] - 190);
    ctx.stroke();
    drawClock(ctx, CLOCK[0], CLOCK[1], 96, hours, -0.8, ding);
  });
  // the line: cards still waiting, and the empty pegs of the ones already sent
  const bot = botPose(tc);
  plane(ctx, cam, K.her, W, H, () => {
    drawTheLine(ctx, T);
    for (let i = 0; i < N_CARDS; i++) {
      const L = LAUNCH_AT[i];
      const glowK = span(T, L - 0.45, L - 0.05);
      drawPegged(ctx, T, i, { glowK: glowK * 1.2, hideCard: T >= L, hand: T < L - 0.45 ? HOURS[i] : HOURS[i] });
    }
  });
  plane(ctx, cam, K.bench, W, H, () => {
    drawBench(ctx);
    drawPhone(ctx, 170, 1520, 110, 0.18, 0, 0);
    drawKeybot(ctx, bot);
  });
  // the launches: slip off, fold, fly out through the roof (screen space)
  const zs = 1 + (cam.zoom - 1) * K.her;
  for (let i = 0; i < N_CARDS; i++) {
    const L = LAUNCH_AT[i];
    if (T < L || T > L + 1.7) continue;
    const [sx, sy] = slot(i);
    const from = toScreen(cam, K.her, W, H, sx, sy + 6 + CARD_W * 0.59);
    const lift = ease.outCubic(span(T, L, L + 0.22));
    const fold = span(T, L + 0.18, L + 0.5);
    const fly = span(T, L + 0.45, L + 1.7);
    const e = ease.inQuad(fly);
    const exit: [number, number] = [920 + i * 25, -220];
    const p0: [number, number] = [from[0], from[1] - lift * 70];
    const c: [number, number] = [(p0[0] + exit[0]) / 2 - 120, Math.min(p0[1], exit[1]) + 260];
    const u = 1 - e;
    const x = u * u * p0[0] + 2 * u * e * c[0] + e * e * exit[0];
    const y = u * u * p0[1] + 2 * u * e * c[1] + e * e * exit[1];
    const size = CARD_W * zs;
    if (fold <= 0) drawPostCard(ctx, x, y, size, sway(T, i) * (1 - lift) + lift * 0.15, KINDS[i], 1.3);
    else if (fold < 1) {
      drawFolding(ctx, x, y, size * 0.9, fold, 0.15 * (1 - fold), "heart");
      twinkle(ctx, x + 40, y - 40, 22, Math.sin(Math.PI * fold));
    } else drawBird(ctx, x, y, size * (0.95 + fly * 0.2), T * 14 + i, 1, 1.25, 1 - span(fly, 0.85, 1), -0.45 * fly);
    const pop = span(T, L, L + 0.45);
    if (pop > 0 && pop < 1) starGlint(ctx, from[0], from[1] - 40, 150 * zs, pop, 0.2);
  }
  sweepingBeams(ctx, day);
  // the light warms as the afternoon comes
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = rgba("#ff9a50", 0.22 * day);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  const cs = toScreen(cam, K.shelves, W, H, CLOCK[0], CLOCK[1]);
  if (ding > 0) glow(ctx, cs[0], cs[1], 220, "#ffd27a", 0.3 * ding);
  motes(ctx, { seed: "a3-dust", count: 55, x: 0, y: 0, w: W, h: 1600, t: T, size: [1.2, 3.2], alpha: 0.6 });
  plane(ctx, cam, K.fg, W, H, () => ctx.drawImage(fgPlate(), PX, PY));
  return { sunX: 0.95 - day * 0.15, sunY: 0.1 + day * 0.1, bloom: 0.45 + 0.08 * day };
};
