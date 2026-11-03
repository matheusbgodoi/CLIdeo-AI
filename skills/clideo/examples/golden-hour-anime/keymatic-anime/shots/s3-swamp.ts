/**
 * Shot 3 (5–7 s): closer on her. The notes keep pouring in, swirl around her head and pile up on the bench; she
 * clutches her head (sweat drop, gloom lines); a pot at the bench edge is pushed by the pile, wobbles and tips over.
 */
import { Ctx, camAt, plane, ease, onFrames, motes, Cam, sweatDrop, gloomLines, span, puff, blurred, toScreen } from "../../../lib/anime";
import { drawCreator, HerPose, herReach, herHead } from "../cast/creator";
import { drawNote, drawPot } from "../cast/props";
import { ShotPainter } from "./types";
import { W, H } from "./sets";
import { SET, K, drawInteriorBack, benchPlate, PX, sunBeams } from "./interior";
import { swarmAt } from "./swarm";

/** Film-time events for sound. */
export const S3_EVENTS = { sweat: 5.35, potWobble: 6.05, potTip: 6.32, potGone: 6.6 };

const TIP_POT: [number, number] = [690, 1395];

function herPose(t: number): HerPose {
  const grab = ease.outBack(span(t, 0.05, 0.35));
  const shake = Math.sin(t * 13) * 0.025 * span(t, 0.4, 0.6);
  const p: HerPose = {
    x: SET.herPelvis[0],
    y: SET.herPelvis[1],
    s: SET.herScale,
    lean: -0.02,
    turn: -0.05 + shake,
    headTilt: shake * 0.6 - 0.03,
    nod: -0.3,
    noLegs: true,
    face: {
      lid: 1.22,
      iris: 0.68,
      worry: 1,
      brow: 0.5,
      mouth: t > 0.3 ? "wavy" : "o",
      mouthOpen: 0.3,
      lookX: Math.sin(t * 2.4) * 0.6,
      lookY: -0.3,
      blush: 0.8,
    },
    hairBounce: grab * -2,
  };
  const l = herHead(p, [-60, -18 + (1 - grab) * 60]);
  const r = herHead(p, [60, -22 + (1 - grab) * 60]);
  p.armL = herReach(p, -1, [l[0] - (1 - grab) * 40, l[1] + (1 - grab) * 120]);
  p.armR = herReach(p, 1, [r[0] + (1 - grab) * 40, r[1] + (1 - grab) * 120]);
  return p;
}

export const s3: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = onFrames(t, fps, 2);
  const cam: Cam = camAt(t, { x: [[0, -95], [2, -100]], y: [[0, -30], [2, -42, ease.inOutSine]], zoom: [[0, 1.62], [2, 1.72, ease.inOutSine]] });
  drawInteriorBack(ctx, cam, { blur: 5 });
  const notes = swarmAt(T);
  const her = herPose(tc);
  plane(ctx, cam, K.her, W, H, () => {
    for (const n of notes) if (!n.front && !n.landed) drawNote(ctx, n.x, n.y, n.size * 0.9, n.rot, n.kind, 1);
    drawCreator(ctx, { ...her, layer: "body" });
  });
  plane(ctx, cam, K.bench, W, H, () => {
    ctx.drawImage(blurred("int-bench", benchPlate(), 2.5, 0), PX, SET.benchBack - 300);
    for (const n of notes) if (n.landed) drawNote(ctx, n.x, n.y, n.size, n.rot, n.kind, 0.7);
    // the pot pushed off the edge by the pile
    const wob = span(T, S3_EVENTS.potWobble, S3_EVENTS.potTip);
    const fall = span(T, S3_EVENTS.potTip, S3_EVENTS.potGone);
    const tilt = Math.sin(wob * Math.PI * 4) * 0.12 * (1 - fall) + ease.inQuad(fall) * 1.6;
    const dx = ease.inQuad(fall) * 220;
    const dy = ease.inQuad(fall) * 420;
    if (fall < 1) drawPot(ctx, TIP_POT[0] + dx, TIP_POT[1] + dy, 110, "tip-pot", -0.75, undefined, tilt);
  });
  plane(ctx, cam, K.her, W, H, () => {
    drawCreator(ctx, { ...her, layer: "arms" });
    for (const n of notes) if (n.front && !n.landed) drawNote(ctx, n.x, n.y, n.size, n.rot, n.kind, 1.1);
  });
  // effects on her face (head space → screen)
  const sweatAt = herHead(her, [44, -48]);
  const slide = ease.inOutSine(span(T, S3_EVENTS.sweat, S3_EVENTS.sweat + 1.2));
  const ctxPt = (p: [number, number]) => toScreen(cam, K.her, W, H, p[0], p[1]);
  const sp = ctxPt(sweatAt);
  sweatDrop(ctx, sp[0], sp[1], 46, slide, span(T, S3_EVENTS.sweat, S3_EVENTS.sweat + 0.08));
  const gl = ctxPt(herHead(her, [-30, -58]));
  gloomLines(ctx, gl[0], gl[1], 120, 70, span(T, 5.55, 5.8) * 0.8);
  if (T > S3_EVENTS.potTip + 0.12 && T < S3_EVENTS.potGone + 0.4) {
    // the pot lands just inside the bottom-right corner of the frame
    const pp = ctxPt([TIP_POT[0] + 160, TIP_POT[1] + 170]);
    puff(ctx, Math.min(W - 70, pp[0]), Math.min(H - 60, pp[1]), 80, span(T, S3_EVENTS.potTip + 0.12, S3_EVENTS.potGone + 0.4), "tip-puff");
  }
  sunBeams(ctx, 0.9);
  motes(ctx, { seed: "s3-dust", count: 40, x: 0, y: 0, w: W, h: 1500, t: T, size: [1.5, 4], alpha: 0.6 });
  return { sunX: 0.9, sunY: 0.1, bloom: 0.45 };
};
