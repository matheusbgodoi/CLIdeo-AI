/**
 * Shot 6 (20.5–25 s): the FOMO beat. Across the street, an upstairs window in the late sun: inside, in a dim cool
 * room papered with sticky notes, a neighbour (another creator, same drawing style, her own colours) is hunched over
 * her phone, posting by hand — worried brows, gloom lines, a sweat drop. An orange paper bird glides in and lands
 * on her flower box; she looks up; a whole stream of birds crosses the sky above the roofs. She lowers the phone and
 * presses a hand to the glass, eyes shining, watching them go — she wants that too.
 */
import {
  Ctx, camAt, plane, ease, span, onFrames, motes, Cam, toScreen, glow, twinkle, Rand, drawDeck, cached, clump, shapes,
  drawClump, rgba, mottle, streaks, ink, Poly, path, gloomLines, sweatDrop, surpriseLines, pulse, GOLD, scratch, ctxOf, snoise1,
} from "../../../lib/anime";
import { drawCreator, HerPose, herReach, herHead, herHand, withLook } from "../../keymatic-anime/cast/creator";
import { drawBird, drawNote, notePile } from "../../keymatic-anime/cast/props";
import { drawPhoneUp } from "../../keymatic-anime/cast/props2";
import { ShotPainter } from "../../keymatic-anime/shots/types";
import { W, H, goldenSky, goldenDeck } from "../../keymatic-anime/shots/sets";

/** Film-time events for sound. */
export const A6_EVENTS = { tapping: 20.5, sweat: 20.95, land: 22.1, notice: 22.2, stream: [22.55, 22.8, 23.0, 23.2, 23.45, 23.7, 23.95], lower: 22.9, touch: 23.45, takeoff: 24.05 };

/** The neighbour's colours (the shared rig drawn as another person). */
export const NEIGHBOUR = {
  hair: "#1d1a24", hairShade: "#0f0d14", hairRim: "#7a6a90", hairHi: "#3b3448", hairLine: "#08070a",
  skin: "#e6b691", skinShade: "#bf8a6c", skinCore: "#9a644e", skinRim: "#ffdcbc", blush: "#e3887d",
  tee: "#7d8daa", teeShade: "#56637e", teeRim: "#c3d0e6", gold: "#cfd5de", goldShade: "#8a919c",
};

const WIN = { x0: 210, x1: 870, y0: 720, y1: 1420 };
const EAVE_Y = 400;
const PELVIS: [number, number] = [545, 1600];
const S = 2.05;

function wallPlate(): HTMLCanvasElement {
  return cached("a6-wall", 1400, 1700, (ctx, w, h) => {
    const ox = 160;
    const oy = -EAVE_Y;
    ctx.fillStyle = GOLD.plaster;
    ctx.fillRect(0, 0, w, h);
    mottle(ctx, 0, 0, w, h, "#d9bf9e", 0.3, 70, "a6-plaster");
    streaks(ctx, 0, 0, w, h, "#fff7e6", "#b89a86", 0.16, "a6-plaster-s", Math.PI / 2, 0.8);
    const warm = ctx.createLinearGradient(0, 0, w, 0);
    warm.addColorStop(0, rgba("#9f8aa0", 0.3));
    warm.addColorStop(1, rgba("#ffcf8a", 0.3));
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, w, h);
    // the eave's shadow under the roof
    const sh = ctx.createLinearGradient(0, 0, 0, 220);
    sh.addColorStop(0, rgba("#6a4a52", 0.45));
    sh.addColorStop(1, rgba("#6a4a52", 0));
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, w, 220);
    // cut the window opening
    ctx.clearRect(WIN.x0 + ox, WIN.y0 + oy, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
  });
}

function eavePlate(): HTMLCanvasElement {
  return cached("a6-eave", 1400, 130, (ctx, w) => {
    ctx.fillStyle = GOLD.terracottaShade;
    ctx.fillRect(0, 60, w, 70);
    for (let x = -20; x < w; x += 52) {
      const tile: Poly = [[x, 0], [x + 52, 0], [x + 50, 96], [x + 2, 96]];
      ctx.fillStyle = GOLD.terracotta;
      ctx.fill(path(tile));
      ctx.fillStyle = GOLD.terracottaLight;
      ctx.fillRect(x + 6, 0, 14, 92);
      ctx.fillStyle = rgba("#7a3424", 0.5);
      ctx.fillRect(x + 48, 0, 4, 96);
      ctx.beginPath();
      ctx.ellipse(x + 26, 96, 25, 10, 0, 0, Math.PI);
      ctx.fillStyle = GOLD.terracotta;
      ctx.fill();
    }
    ink(ctx, [[0, 0], [w, 0], [w, 110], [0, 110]], { width: 3, color: "#3b2216", seed: "a6-eave", step: 9 });
  });
}

function shutter(ctx: Ctx, x: number, y: number, w: number, h: number, key: string): void {
  ctx.drawImage(cached(`a6-shutter-${key}`, w, h, (c) => {
    c.fillStyle = "#5f8f86";
    c.fillRect(0, 0, w, h);
    for (let yy = 16; yy < h - 10; yy += 26) {
      c.fillStyle = "#3f6a64";
      c.fillRect(10, yy, w - 20, 8);
      c.fillStyle = "#8ab8ad";
      c.fillRect(10, yy - 3, w - 20, 3);
    }
    c.fillStyle = rgba("#2a4a46", 0.4);
    c.fillRect(0, 0, 10, h);
    ink(c, [[2, 2], [w - 2, 2], [w - 2, h - 2], [2, h - 2]], { width: 4, color: "#3b2216", seed: `sh-${key}`, step: 8 });
  }), x, y);
}

function flowerBox(): HTMLCanvasElement {
  return cached("a6-box", 820, 330, (ctx, w, h) => {
    const pal = { deep: "#1c3a24", shade: "#2a5434", mid: "#3f7a3f", light: "#6aa34f", sun: "#a6c25a", glint: "#dfe491" };
    const c = clump({ key: "a6-geranium", w: 760, h: 220, spheres: shapes.canopy(40, 720, 200, 30, "a6-ger", 70), palette: pal, leaf: 20, flowers: 40, flowerColors: ["#e8473f", "#ffd0c0"] });
    ctx.drawImage(c, 30, 0);
    const box: Poly = [[0, 170], [w, 170], [w - 20, h], [20, h]];
    ctx.fillStyle = GOLD.terracotta;
    ctx.fill(path(box));
    ctx.fillStyle = GOLD.terracottaLight;
    ctx.fillRect(0, 170, w, 14);
    ctx.fillStyle = GOLD.terracottaShade;
    ctx.fillRect(0, h - 30, w, 30);
    ink(ctx, box, { width: 4, color: "#3b2216", seed: "a6-box", step: 9 });
  });
}

function roomPlate(): HTMLCanvasElement {
  return cached("a6-room", 700, 760, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#4a5068");
    g.addColorStop(1, "#2f3346");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // a shelf and a cold lamp in the back
    ctx.fillStyle = "#3a3d52";
    ctx.fillRect(40, 220, 240, 14);
    ctx.fillStyle = "#565a74";
    ctx.fillRect(60, 170, 40, 50);
    ctx.fillRect(110, 185, 26, 35);
    ctx.fillStyle = "#6a6e88";
    ctx.fillRect(520, 120, 120, 150);
    ctx.strokeStyle = "#2a2c3c";
    ctx.lineWidth = 5;
    ctx.strokeRect(520, 120, 120, 150);
    // sticky notes all over the back wall
    const r = new Rand("a6-sticky");
    for (let i = 0; i < 26; i++) {
      ctx.save();
      ctx.translate(r.range(20, w - 20), r.range(40, 420));
      ctx.rotate(r.range(-0.3, 0.3));
      ctx.fillStyle = r.chance(0.5) ? "#d9cf8a" : "#c9a0a6";
      ctx.globalAlpha = 0.75;
      ctx.fillRect(-22, -22, 44, 44);
      ctx.restore();
    }
    // the desk edge
    ctx.fillStyle = "#4b3a36";
    ctx.fillRect(0, 640, w, 120);
    ctx.fillStyle = "#6b5248";
    ctx.fillRect(0, 640, w, 12);
  });
}

function herPose(T: number): HerPose {
  const notice = ease.outBack(span(T, A6_EVENTS.notice, A6_EVENTS.notice + 0.25));
  const up = ease.inOutCubic(span(T, 22.55, 22.95));
  const lower = ease.inOutCubic(span(T, A6_EVENTS.lower, A6_EVENTS.lower + 0.5));
  const touch = ease.inOutCubic(span(T, A6_EVENTS.touch - 0.35, A6_EVENTS.touch));
  const follow = ease.inOutSine(span(T, A6_EVENTS.takeoff, A6_EVENTS.takeoff + 0.7));
  const typing = 1 - notice;
  const p: HerPose = {
    x: PELVIS[0],
    y: PELVIS[1],
    s: S,
    noLegs: true,
    light: -0.4,
    lean: 0.06 * typing - 0.03 * up,
    nod: 1.0 * typing - 1.1 * up,
    turn: 0.0 + notice * 0.35 * (1 - up) + up * 0.12 - follow * 0.25,
    headTilt: -0.04 * typing + up * 0.05,
    face: {
      lid: typing > 0.5 ? 0.72 : 1.2 - touch * 0.1,
      iris: typing > 0.5 ? 1 : 0.85 + up * 0.35,
      lookY: typing > 0.5 ? 0.9 : 0.6 * (1 - up) - 1.2 * up,
      lookX: typing > 0.5 ? 0 : 0.9 * (1 - up) + 0.3 * up - follow * 0.9,
      worry: typing > 0.5 ? 1 : 0.4 * (1 - up) + 0.5 * touch,
      brow: typing > 0.5 ? -0.2 : 0.8,
      mouth: typing > 0.5 ? "wavy" : up > 0.5 ? "o" : "open",
      mouthOpen: 0.45,
      blush: 0.3 + touch * 0.5,
    },
    hairBounce: notice * 2 * Math.sin(T * 9) * (1 - up),
  };
  // hands: thumbs tapping at the phone, then the phone sinks and one hand goes to the glass
  const jitter = (k: number) => (typing > 0.5 ? Math.sin(T * 38 + k) * 4 : 0);
  const phone: [number, number] = [PELVIS[0] + 4, PELVIS[1] - 140 * S + lower * 200];
  // both hands cradle the phone from below, fingers across its back (its back faces us), thumbs hidden on the screen
  p.armL = herReach(p, -1, [phone[0] - 26 + jitter(0), phone[1] + 34 + jitter(1)], { hand: "cradle", holdAngle: -Math.PI / 2 + 0.35 });
  p.armR = herReach(p, 1, [phone[0] + 26 + jitter(2), phone[1] + 34 + jitter(3)], { hand: "cradle", holdAngle: -Math.PI / 2 - 0.35 });
  if (touch > 0) {
    const glass: [number, number] = [WIN.x0 + 120, WIN.y0 + 500];
    const lh = herHand(p, -1);
    p.armL = herReach(p, -1, [lh[0] + (glass[0] - lh[0]) * touch, lh[1] + (glass[1] - lh[1]) * touch], { hand: "open" });
  }
  return p;
}

export const a6: ShotPainter = (ctx: Ctx, env) => {
  const { t, T, fps } = env;
  const tc = 20.5 + onFrames(t, fps, 2);
  const cam: Cam = camAt(t, { x: [[0, 0], [4.5, 10, ease.inOutSine]], y: [[0, 30], [1.6, 10], [4.5, 60, ease.inOutSine]], zoom: [[0, 1.0], [1.6, 1.02], [4.5, 1.14, ease.inOutSine]] });
  // sky strip above the roofs
  plane(ctx, cam, 0.3, W, H, () => ctx.drawImage(goldenSky(), -160, -900));
  plane(ctx, cam, 0.4, W, H, () => drawDeck(ctx, goldenDeck(), T, -160, -900));
  const [sx, sy] = toScreen(cam, 0.3, W, H, 1040, 360);
  glow(ctx, sx, sy, 700, "#fff4d2", 0.5);
  // the stream of birds crossing the sky (seen as she looks up)
  const birdsY = (i: number) => 150 + (i % 3) * 70;
  A6_EVENTS.stream.forEach((b0, i) => {
    const k = span(T, b0 - 0.3, b0 + 1.6);
    if (k <= 0 || k >= 1) return;
    const p = toScreen(cam, 0.55, W, H, 1250 - k * 1600, birdsY(i) + Math.sin(k * 3 + i) * 30);
    drawBird(ctx, p[0], p[1], 70 + (i % 2) * 20, T * 12 + i, -1, 1.2, 1, 0.1);
  });
  const her = herPose(tc);
  plane(ctx, cam, 1, W, H, () => {
    // inside the window: room, her, her notes, the phone — clipped to the opening
    const ins = scratch("a6-inside", W, H);
    const ic = ctxOf(ins);
    ic.setTransform(1, 0, 0, 1, 0, 0);
    ic.clearRect(0, 0, W, H);
    ic.drawImage(roomPlate(), WIN.x0 - 20, WIN.y0 - 20);
    withLook(NEIGHBOUR, () => drawCreator(ic, { ...her, layer: "body" }));
    // the pile of hand-written notes on her desk
    for (const n of notePile("a6-pile", 14, PELVIS[0] + 150, WIN.y1 - 30, 150)) drawNote(ic, n.x, n.y, 54, n.rot, n.kind, 0, 0.9);
    const lower = span(T, A6_EVENTS.lower, A6_EVENTS.lower + 0.5);
    const ph: [number, number] = [PELVIS[0] + 4, PELVIS[1] - 140 * S + ease.inOutCubic(lower) * 200 - 10];
    drawPhoneUp(ic, ph[0], ph[1], 120, 0.05, 0, false);
    withLook(NEIGHBOUR, () => drawCreator(ic, { ...her, layer: "arms" }));
    // the cold light of the screen on her face (while she types)
    const face = herHead(her, [0, 0]);
    glow(ic, face[0], face[1] + 40, 230, "#a9c8ff", 0.35 * (1 - lower));
    // dim, cool room: everything inside sits in shade
    ic.save();
    ic.globalCompositeOperation = "source-atop";
    ic.fillStyle = rgba("#3a4870", 0.28);
    ic.fillRect(0, 0, W, H);
    ic.restore();
    // the warm sun reaches her face once she looks up at the birds
    const upK = span(T, 22.6, 23.4);
    if (upK > 0) glow(ic, face[0] + 40, face[1] - 40, 260, "#ffcf8a", 0.35 * upK);
    ctx.save();
    ctx.beginPath();
    ctx.rect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    ctx.clip();
    ctx.drawImage(ins, 0, 0);
    // glass: a soft reflection of the sky and diagonal sheen
    const rg = ctx.createLinearGradient(0, WIN.y0, 0, WIN.y1);
    rg.addColorStop(0, rgba("#f8d9a6", 0.22));
    rg.addColorStop(1, rgba("#f8d9a6", 0.04));
    ctx.fillStyle = rg;
    ctx.fillRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    ctx.fillStyle = rgba("#ffffff", 0.1);
    for (const [x, w] of [[520, 70], [620, 26], [300, 40]] as [number, number][]) {
      ctx.beginPath();
      ctx.moveTo(x, WIN.y0);
      ctx.lineTo(x + w, WIN.y0);
      ctx.lineTo(x + w - 260, WIN.y1);
      ctx.lineTo(x - 260, WIN.y1);
      ctx.closePath();
      ctx.fill();
    }
    // sticky notes stuck on the inside of the glass
    const r = new Rand("a6-glass-notes");
    for (let i = 0; i < 7; i++) {
      const x = r.chance(0.5) ? WIN.x0 + r.range(30, 110) : WIN.x1 - r.range(30, 110);
      const y = WIN.y0 + r.range(40, 520);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r.range(-0.25, 0.25));
      ctx.fillStyle = rgba(i % 2 ? "#f3e48c" : "#f2b8c0", 0.9);
      ctx.fillRect(-34, -34, 68, 68);
      ctx.fillStyle = rgba("#6a5a4a", 0.5);
      for (let k = 0; k < 3; k++) ctx.fillRect(-24, -18 + k * 14, 40 - k * 8, 4);
      ctx.restore();
    }
    // her palm on the glass: a little warm ring
    const tk = span(T, A6_EVENTS.touch, A6_EVENTS.touch + 0.6);
    if (tk > 0) glow(ctx, WIN.x0 + 120, WIN.y0 + 500, 90, "#ffe2b0", 0.4 * Math.sin(Math.PI * Math.min(1, tk * 1.5)) + 0.1);
    ctx.restore();
    // wall with the opening, frame, shutters, eave
    ctx.drawImage(wallPlate(), -160, EAVE_Y);
    const fr = "#f2e7d3";
    ctx.strokeStyle = "#3b2216";
    ctx.lineWidth = 34;
    ctx.strokeRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    ctx.strokeStyle = fr;
    ctx.lineWidth = 28;
    ctx.strokeRect(WIN.x0, WIN.y0, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    // a transom bar near the top (keeps her face clear)
    ctx.strokeStyle = "#3b2216";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(WIN.x0, WIN.y0 + 150);
    ctx.lineTo(WIN.x1, WIN.y0 + 150);
    ctx.stroke();
    ctx.strokeStyle = fr;
    ctx.lineWidth = 11;
    ctx.stroke();
    shutter(ctx, 30, WIN.y0 - 10, 150, WIN.y1 - WIN.y0 + 20, "l");
    shutter(ctx, 900, WIN.y0 - 10, 150, WIN.y1 - WIN.y0 + 20, "r");
    ctx.drawImage(eavePlate(), -160, EAVE_Y - 30);
    ctx.drawImage(flowerBox(), 130, WIN.y1 - 160);
  });
  // effects on her (worry while typing, surprise when the bird lands)
  const hs = (p: [number, number]) => toScreen(cam, 1, W, H, p[0], p[1]);
  const zs = cam.zoom;
  const typingK = 1 - span(T, A6_EVENTS.notice, A6_EVENTS.notice + 0.2);
  const g = hs(herHead(her, [-26, -52]));
  gloomLines(ctx, g[0], g[1], 52 * S * zs * 0.5, 40 * S * zs * 0.5, 0.8 * typingK);
  const sd = hs(herHead(her, [48, -30]));
  sweatDrop(ctx, sd[0], sd[1], 22 * zs, span(T, A6_EVENTS.sweat, A6_EVENTS.sweat + 0.9), typingK);
  const sp = hs(herHead(her, [0, -40]));
  surpriseLines(ctx, sp[0] + 40, sp[1], 120 * zs, span(T, A6_EVENTS.notice, A6_EVENTS.notice + 0.45));
  // sparkle in her eyes while she watches them
  const shine = span(T, 23.1, 23.6) * (1 - span(T, 24.9, 25.1));
  if (shine > 0) for (const s of [-1, 1]) {
    const e = hs(herHead(her, [s * 19, -6]));
    twinkle(ctx, e[0] + 6, e[1] - 6, 9 * zs, shine * (0.6 + 0.4 * Math.sin(T * 9 + s)));
  }
  // the bird that lands on the flower box, waits, and takes off to join the others
  const land: [number, number] = [740, WIN.y1 - 120];
  const inK = span(T, A6_EVENTS.land - 0.75, A6_EVENTS.land);
  const off = span(T, A6_EVENTS.takeoff, A6_EVENTS.takeoff + 1.0);
  if (inK > 0 && off < 1) {
    let bx: number;
    let by: number;
    if (inK < 1) {
      const e = ease.outCubic(inK);
      bx = 1250 + (land[0] - 1250) * e;
      by = 820 + (land[1] - 820) * e - Math.sin(Math.PI * e) * 120;
    } else if (off <= 0) {
      const hop = pulse(T, A6_EVENTS.takeoff - 0.3, A6_EVENTS.takeoff - 0.2, A6_EVENTS.takeoff - 0.05) * 14;
      bx = land[0];
      by = land[1] - hop + snoise1(T * 2, 4) * 2;
    } else {
      const e = ease.inQuad(off);
      bx = land[0] - e * 900;
      by = land[1] - e * 1300 + Math.sin(e * Math.PI) * -100;
    }
    const p = hs([bx, by]);
    const perched = inK >= 1 && off <= 0;
    drawBird(ctx, p[0], p[1], 92 * zs, perched ? 1.2 + Math.sin(T * 2) * 0.1 : T * 13, -1, 1.25, 1, perched ? 0 : 0.2);
    const flare = pulse(T, A6_EVENTS.land - 0.05, A6_EVENTS.land + 0.08, A6_EVENTS.land + 0.6);
    if (flare > 0) glow(ctx, p[0], p[1], 380, "#ffd27a", 0.5 * flare);
  }
  motes(ctx, { seed: "a6-motes", count: 40, x: 0, y: 300, w: W, h: 1400, t: T, size: [1.2, 3], alpha: 0.55 });
  return { sunX: sx / W, sunY: Math.max(0.05, sy / H), bloom: 0.45 };
};
