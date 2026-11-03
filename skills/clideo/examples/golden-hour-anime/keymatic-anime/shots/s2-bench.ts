/**
 * Shot 2 (3–5 s): inside the studio, medium shot. She is potting a seedling at her workbench; the phone buzzes on
 * the wood; she glances at it; glowing notes start drifting in through the open window and circling her — she looks
 * up, eyes wide. Up on the shelf the dormant robot sits under its ivy (set-up for shot 4).
 */
import { Ctx, camAt, plane, ease, track, onFrames, motes, buzzMarks, Cam } from "../../../lib/anime";
import { drawCreator, HerPose, herReach } from "../cast/creator";
import { drawKeybot, BotPose } from "../cast/keybot";
import { drawNote, drawPhone, drawPot, drawSeedling } from "../cast/props";
import { ShotPainter } from "./types";
import { W, H } from "./sets";
import { SET, K, drawInteriorBack, drawBench, fgPlate, PX, PY, sunBeams } from "./interior";
import { swarmAt, BUZZES } from "./swarm";

export const SLEEPING_BOT = (s: number, x: number, seatY: number): BotPose => ({
  x,
  y: seatY + (2850 - 2390) * s,
  s,
  sit: 1,
  power: 0,
  eyeOpen: 0,
  ivy: 1,
  headDrop: 70,
  headTilt: 0.14,
  lean: 0.06,
  armL: { a: -0.12, b: 0.25 },
  armR: { a: 0.2, b: -0.1 },
  legL: { a: 0.04, b: 0 },
  legR: { a: -0.04, b: 0 },
});

/** Her performance in shot 2 (local time, on twos). */
function herPose(t: number): HerPose {
  const p = herPoseBase(t);
  const press = Math.sin(t * 9) * 4;
  const up = Math.max(0, track(t, [[0, 0], [1.15, 0], [1.35, 1, ease.outBack]]));
  p.armL = herReach(p, -1, [SET.pot[0] - 44, SET.pot[1] - 70 + press - up * 30]);
  p.armR = herReach(p, 1, [SET.pot[0] + 46, SET.pot[1] - 66 - press - up * 30]);
  return p;
}

function herPoseBase(t: number): HerPose {
  const press = Math.sin(t * 9) * 0.04;
  const look = track(t, [[0, 0], [0.42, 0], [0.62, 1, ease.outCubic], [1.15, 1], [1.35, 2, ease.outBack]]);
  const toPhone = Math.min(1, look);
  const up = Math.max(0, look - 1);
  return {
    x: SET.herPelvis[0],
    y: SET.herPelvis[1],
    s: SET.herScale,
    lean: 0.02 - up * 0.03,
    nod: 1 - up * 1.4,
    turn: toPhone * 0.4 - up * 0.75,
    headTilt: -up * 0.08 + toPhone * 0.04,
    armL: undefined,
    armR: undefined,
    face: {
      lid: 0.6 + toPhone * 0.2 + up * 0.45,
      lookY: 0.9 - toPhone * 0.2 - up * 1.4,
      lookX: toPhone * 0.8 - up * 1.4,
      brow: up * 0.9,
      iris: 1 - up * 0.12,
      mouth: up > 0.5 ? "o" : toPhone > 0.5 ? "line" : "smile",
      mouthOpen: up * 0.6,
      blush: 0.5,
    },
    hairBounce: up * -2,
    noLegs: true,
  };
}

export function drawPhoneAt(ctx: Ctx, T: number, x: number, y: number, w: number): void {
  let buzz = 0;
  let lit = 0;
  for (const b of BUZZES) {
    if (T >= b) lit = 1;
    if (T >= b && T < b + 0.22) buzz = T - b + 0.01;
  }
  drawPhone(ctx, x, y, w, -0.12, lit, buzz);
  if (buzz > 0) buzzMarks(ctx, x, y - w * 0.05, w * 0.42, buzz * 30, 1 - buzz / 0.22);
}

export const s2: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = onFrames(t, fps, 2);
  const cam: Cam = camAt(t, { x: [[0, 0], [2, 14, ease.inOutSine]], zoom: [[0, 1], [2, 1.045, ease.inOutSine]] });
  drawInteriorBack(ctx, cam);
  plane(ctx, cam, K.shelves, W, H, () => drawKeybot(ctx, SLEEPING_BOT(SET.botScale, SET.botSeat[0], SET.botSeat[1])));
  const notes = swarmAt(T);
  const her = herPose(tc);
  plane(ctx, cam, K.her, W, H, () => {
    for (const n of notes) if (!n.front && !n.landed) drawNote(ctx, n.x, n.y, n.size * 0.9, n.rot, n.kind, 1, 0.95);
    drawCreator(ctx, { ...her, layer: "body" });
  });
  plane(ctx, cam, K.bench, W, H, () => {
    drawBench(ctx);
    drawPot(ctx, SET.pot[0], SET.pot[1], 104, null);
    drawSeedling(ctx, SET.pot[0] + 4, SET.pot[1] - 86, 70, Math.sin(T * 2));
    drawPhoneAt(ctx, T, SET.phone[0], SET.phone[1], 120);
  });
  plane(ctx, cam, K.her, W, H, () => drawCreator(ctx, { ...her, layer: "arms" }));
  plane(ctx, cam, K.her, W, H, () => {
    for (const n of notes) if (n.landed) drawNote(ctx, n.x, n.y, n.size, n.rot, n.kind, 0.6);
    for (const n of notes) if (n.front && !n.landed) drawNote(ctx, n.x, n.y, n.size, n.rot, n.kind, 1);
  });
  sunBeams(ctx, 1);
  motes(ctx, { seed: "s2-dust", count: 50, x: 0, y: 0, w: W, h: 1500, t: T, size: [1.2, 3.2], alpha: 0.65 });
  plane(ctx, cam, K.fg, W, H, () => ctx.drawImage(fgPlate(), PX, PY));
  return { sunX: 0.9, sunY: 0.1, bloom: 0.42 };
};
