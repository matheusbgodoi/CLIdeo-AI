/**
 * Shot 4 (12.5–17 s): a rope swing on a big tree at the top of the hill, over the golden valley and the town. She
 * swings slowly in her sunhat, eyes closed. Orange paper birds — her posts — glide past overhead towards the town.
 * The phone on her lap lights up with hearts; she peeks at it, beams, and goes back to the view.
 */
import {
  Ctx, camAt, plane, ease, span, onFrames, motes, Cam, toScreen, glow, twinkle, heartPop, Rand, drawDeck, cached,
  clump, shapes, drawClump, godRays, blurred, mistBand, rgba, path, cel, ink, Poly, smooth, grassFringe, flower, snoise1,
  hangingStrand, buzzMarks, leafDab,
} from "../../../lib/anime";
import { drawCreator, HerPose, herReach, inHeadSpace } from "../../keymatic-anime/cast/creator";
import { drawBird, drawPhone } from "../../keymatic-anime/cast/props";
import { drawSunhat, drawSwingSeat, drawRope } from "../../keymatic-anime/cast/props2";
import { ShotPainter } from "../../keymatic-anime/shots/types";
import { W, H, goldenSky, goldenDeck, farHills, rowCanvas, rowMist, distantBirds } from "../../keymatic-anime/shots/sets";

/** Film-time events for sound. */
export const A4_EVENTS = { creaks: [12.9, 14.4, 15.9], buzz: 14.15, peek: 14.4, beam: 14.75, back: 15.7, birds: [12.7, 13.5, 15.2, 16.1] };

const PIVOT: [number, number] = [560, 250];
const ROPE_DX = 250;
const SEAT_Y = 1290;
const HER_S = 1.85;
const LEAVES = { deep: "#16301f", shade: "#21432c", mid: "#2f5b3d", light: "#4f8a4a", sun: "#8fb552", glint: "#cbd96c" };

const VALLEY_ROWS = [
  { key: "v-a", w: 1400, h: 150, base: 105, scale: 34, haze: 0.62, litProb: 0.25, trees: 0.5, greenery: 1, k: 0.5, y: 1060 },
  { key: "v-b", w: 1400, h: 190, base: 135, scale: 48, haze: 0.5, litProb: 0.3, trees: 0.45, greenery: 1, k: 0.56, y: 1150 },
  { key: "v-c", w: 1400, h: 240, base: 170, scale: 64, haze: 0.38, litProb: 0.3, trees: 0.45, greenery: 1, k: 0.62, y: 1255 },
];

function swingAngle(T: number): number {
  return Math.sin((T - 12.5) * ((Math.PI * 2) / 3.0)) * 0.11;
}

/** The hilltop grass: a slope with flowers in the foreground. */
function hillPlate(): HTMLCanvasElement {
  return cached("a4-hill", 1500, 760, (ctx, w, h) => {
    const crest: Poly = [[0, 120], [260, 70], [560, 60], [900, 90], [1200, 150], [1500, 230], [1500, h], [0, h]];
    const g = ctx.createLinearGradient(0, 60, 0, h);
    g.addColorStop(0, "#9fb556");
    g.addColorStop(0.35, "#5f8a45");
    g.addColorStop(1, "#2a4a30");
    ctx.fillStyle = g;
    ctx.fill(smooth(crest, true, 0.6));
    ctx.save();
    ctx.clip(smooth(crest, true, 0.6));
    const r = new Rand("a4-grass");
    for (let i = 0; i < 2600; i++) {
      const x = r.next() * w;
      const y = 60 + r.next() ** 0.7 * (h - 60);
      const d = (y - 60) / (h - 60);
      const c = d < 0.3 ? (r.chance(0.5) ? "#c3cf62" : "#8fb552") : d < 0.6 ? (r.chance(0.5) ? "#4f8a4a" : "#6f9a4a") : r.chance(0.5) ? "#2f5b3d" : "#24452f";
      leafDab(ctx, x, y, 8 + d * 26, 3 + d * 6, -Math.PI / 2 + r.range(-0.4, 0.4), c);
    }
    for (let i = 0; i < 140; i++) {
      const x = r.next() * w;
      const y = 90 + r.next() * (h - 120);
      const s = 3 + ((y - 90) / h) * 9;
      flower(ctx, x, y, s, r.chance(0.6) ? "#fff6ea" : "#e3c8f0", "#f0c25a");
    }
    ctx.restore();
  });
}

function treePlate(): HTMLCanvasElement {
  return cached("a4-tree", 1300, 1500, (ctx) => {
    // trunk rising from the bottom left, a long branch reaching right across the top
    const trunk: Poly = [[40, 1500], [70, 1100], [110, 700], [150, 420], [230, 300], [420, 250], [700, 232], [900, 250], [905, 285], [700, 278], [440, 300], [300, 360], [250, 470], [235, 760], [250, 1100], [300, 1500]];
    cel(ctx, smooth(trunk, true, 0.7), { base: "#6b4a38", shade: "#3f2a22", shadeDepth: 28, rim: "#c08a5a", rimWidth: 5, light: -0.4 });
    ctx.save();
    ctx.clip(smooth(trunk, true, 0.7));
    ctx.strokeStyle = rgba("#2e1d16", 0.5);
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(110 + i * 14, 1500);
      ctx.bezierCurveTo(130 + i * 12, 1000, 160 + i * 10, 600, 250 + i * 20, 330 - i * 3);
      ctx.stroke();
    }
    ctx.restore();
    ink(ctx, trunk, { width: 4, color: "#2e1d16", light: -0.4, heavy: 0.8, seed: "a4-trunk", step: 7 });
    // foliage masses along the branch and above the trunk
    for (const [key, x, y, rad] of [["a4-c1", 230, 230, 260], ["a4-c2", 560, 150, 240], ["a4-c3", 860, 190, 220], ["a4-c4", 80, 520, 200]] as [string, number, number, number][]) {
      const c = clump({ key, w: rad * 2.4, h: rad * 2.1, spheres: shapes.crown(rad * 1.2, rad * 1.05, rad, key, 7), palette: LEAVES, leaf: 30, flowers: 6, light: -0.4 });
      drawClump(ctx, c, x, y, 1);
    }
  });
}

function herPose(T: number): HerPose {
  const peek = ease.inOutCubic(span(T, A4_EVENTS.peek, A4_EVENTS.peek + 0.3));
  const beam = span(T, A4_EVENTS.beam, A4_EVENTS.beam + 0.15);
  const back = ease.inOutCubic(span(T, A4_EVENTS.back, A4_EVENTS.back + 0.5));
  const look = peek * (1 - back);
  const glad = beam * (1 - back);
  return {
    x: 0,
    y: 0,
    s: HER_S,
    sit: 1,
    light: -0.45,
    lean: -0.02 + look * 0.05,
    nod: look * 1.1,
    headTilt: 0.08 * (1 - look) + glad * 0.06,
    turn: 0.15,
    face: {
      calm: look > 0.5 ? 0 : 1,
      lid: 0.85,
      lookY: 0.9,
      lookX: 0.05,
      happy: glad > 0.5 ? 1 : 0,
      mouth: glad > 0.5 ? "grin" : "smile",
      blush: 0.6 + glad * 0.4,
    },
    legL: { a: 0.1 + Math.sin(T * 2.1) * 0.12, b: 0 },
    legR: { a: -0.18 + Math.sin(T * 2.1 + 1.2) * 0.12, b: 0 },
    hairBounce: Math.sin((T - 12.5) * 2.1) * 1.5,
  };
}

export const a4: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = 12.5 + onFrames(t, fps, 2);
  const cam: Cam = camAt(t, { x: [[0, 30], [4.5, -20, ease.inOutSine]], y: [[0, 40], [4.5, 10, ease.inOutSine]], zoom: [[0, 1.0], [4.5, 1.07, ease.inOutSine]] });
  plane(ctx, cam, 0.25, W, H, () => ctx.drawImage(goldenSky(), -160, -470));
  plane(ctx, cam, 0.35, W, H, () => drawDeck(ctx, goldenDeck(), T, -160, -470));
  const [sx, sy] = toScreen(cam, 0.25, W, H, 980, 1220);
  glow(ctx, sx, sy, 1000, "#fff4d2", 0.55);
  godRays(ctx, { x: sx, y: sy, dir: -2.5, spread: 1.4, length: 1900, count: 13, seed: "a4-rays", t: T, alpha: 0.1 });
  plane(ctx, cam, 0.4, W, H, () => distantBirds(ctx, T - 12.5, 120, 520, 26, 7, "a4-birds", 8));
  plane(ctx, cam, 0.45, W, H, () => {
    ctx.drawImage(farHills("a4", 1400, 260), -160, 930);
    ctx.globalAlpha = 0.85;
    ctx.drawImage(mistBand("a4-hills", 1400, 200), -160, 980);
    ctx.globalAlpha = 1;
  });
  VALLEY_ROWS.forEach((row, i) => plane(ctx, cam, row.k, W, H, () => {
    ctx.drawImage(rowCanvas(row), -160, row.y - row.base);
    rowMist(ctx, row.y + 10, row.scale * 0.7, 0.35 - i * 0.06);
  }));
  // her posts gliding past towards the town
  A4_EVENTS.birds.forEach((b0, i) => {
    const k = span(T, b0 - 0.4, b0 + 2.2);
    if (k <= 0 || k >= 1) return;
    const r = new Rand(`a4-b${i}`);
    const y0 = 420 + r.range(-80, 120);
    const x = 1200 - k * 1500;
    const y = y0 + Math.sin(k * Math.PI) * 140 + k * 260;
    drawBird(ctx, x, y, 70 - k * 30, T * 12 + i, -1, 1.1, 1, 0.15);
  });
  plane(ctx, cam, 0.85, W, H, () => ctx.drawImage(hillPlate(), -210, 1430));
  // the tree and the swing
  const ang = swingAngle(T);
  const her = herPose(tc);
  plane(ctx, cam, 1, W, H, () => {
    ctx.drawImage(treePlate(), -150, 0);
    ctx.save();
    ctx.translate(PIVOT[0], PIVOT[1]);
    ctx.rotate(ang);
    ctx.translate(-PIVOT[0], -PIVOT[1]);
    // in this rotated frame the swing hangs straight down
    const pose: HerPose = { ...her, x: PIVOT[0], y: SEAT_Y - 52 * HER_S };
    for (const sd of [-1, 1]) drawRope(ctx, PIVOT[0] + sd * ROPE_DX, PIVOT[1] + 30, PIVOT[0] + sd * ROPE_DX, pose.y + 42 * HER_S, 6);
    const handY = pose.y - 280 * HER_S;
    pose.armL = herReach(pose, -1, [PIVOT[0] - ROPE_DX + 4, handY], { hand: "grip", front: true, holdAngle: -Math.PI / 2 - ang });
    pose.armR = herReach(pose, 1, [PIVOT[0] + ROPE_DX - 4, handY], { hand: "grip", front: true, holdAngle: -Math.PI / 2 - ang });
    // rig v2: the plank sits UNDER her thighs (behind the lap); the knees and shins hang in front of it
    drawSwingSeat(ctx, PIVOT[0], pose.y + 40 * HER_S, 560, -0.45);
    drawCreator(ctx, { ...pose, layer: "body" });
    // the phone on her lap
    const lit = span(T, A4_EVENTS.buzz, A4_EVENTS.buzz + 0.1);
    const buzz = T > A4_EVENTS.buzz && T < A4_EVENTS.buzz + 0.35 ? T - A4_EVENTS.buzz + 0.01 : 0;
    const ph: [number, number] = [PIVOT[0] - 2, pose.y + 10 * HER_S];
    drawPhone(ctx, ph[0], ph[1], 118, 0.1, lit, buzz);
    if (buzz > 0) buzzMarks(ctx, ph[0], ph[1] - 4, 42, buzz * 30, 1 - buzz / 0.35);
    drawCreator(ctx, { ...pose, layer: "arms" });
    inHeadSpace(ctx, pose, () => drawSunhat(ctx, -0.45));
    // hearts rising off the phone
    for (let i = 0; i < 5; i++) {
      const t0 = A4_EVENTS.buzz + 0.1 + i * 0.18;
      const k = span(T, t0, t0 + 1.2);
      if (k > 0 && k < 1) heartPop(ctx, ph[0] + (i - 2) * 44, ph[1] - 60 - k * 190, 24 + (i % 2) * 8, k, i % 2 ? "#ff8a6a" : "#f2606f");
    }
    if (lit > 0) twinkle(ctx, ph[0] + 50, ph[1] - 30, 18, Math.sin(Math.PI * span(T, A4_EVENTS.buzz, A4_EVENTS.buzz + 0.6)));
    ctx.restore();
  });
  // leaves drifting down from the tree, foreground grass and an out-of-focus branch
  const r = new Rand("a4-fall");
  for (let i = 0; i < 9; i++) {
    const t0 = r.range(-2, 4.5);
    const k = ((T - 12.5 - t0) / 4.2 + 10) % 1;
    const x = r.range(100, 1000) + Math.sin(k * 8 + i) * 60 - k * 200;
    const y = -40 + k * 1500;
    leafDab(ctx, x, y, 24, 14, k * 10 + i, i % 2 ? LEAVES.light : LEAVES.sun, rgba("#eef0a0", 0.5));
  }
  plane(ctx, cam, 1.4, W, H, () => {
    const fg = grassFringe("a4-fringe", 1500, 300);
    ctx.drawImage(fg, -210, 1700);
    const c = clump({ key: "a4-fgleaf", w: 520, h: 420, spheres: shapes.crown(260, 210, 190, "a4-fgleaf", 6), palette: LEAVES, leaf: 44 });
    ctx.drawImage(blurred("a4-fgleaf", c, 8, 0), 780, -170);
    for (let i = 0; i < 4; i++) hangingStrand(ctx, 860 + i * 60, 60, 160 + (i % 2) * 90, 22, LEAVES, `a4-str-${i}`, snoise1(T * 0.6, 7 + i) * 0.4);
  });
  motes(ctx, { seed: "a4-motes", count: 60, x: 0, y: 200, w: W, h: 1500, t: T, size: [1.2, 3.4], alpha: 0.65 });
  return { sunX: sx / W, sunY: Math.min(0.95, sy / H), bloom: 0.5 };
};
