/**
 * Scene "cirurgia" — introduces the two robots by name in an isometric 3D lab under an orbiting camera.
 * "o GPT-6 Astra pra mudar pesos de um modelo pequeno do Qwen, que ele tava travado num looping de raciocínio."
 *
 * Beats: Astra drops onto its landing pad (spring, squash, dust) → a big "6" spins in → blue paint floods in and the
 * "6" collapses into the "GPT-6 Astra" label → scalpel and probe fly from the tray into its hands → a floating grid
 * of weight cubes rises (numbers flicker, the probe zaps one) → whip pan to the operating table: a SMALL Qwen sits on
 * it and shrinks under a dimension bracket → purple paint + "Qwen3.5-0.8B" label → an energy halo starts racing
 * above its head, a bubble loops "então...", spiral eyes → stamp "PRESA EM REPETIÇÃO" while the halo morphs into a
 * spinning ∞ → push into the loop.
 * Panel canvas 1080x1000; t = 0 at the panel's first frame. Deterministic (seeded noise only).
 */
import { Ctx } from "../../../lib/anime/surface";
import { P, Poly, ellipse, roundRect, path, blob } from "../../../lib/anime/geom";
import { Rand, hash2, noise1 } from "../../../lib/anime/random";
import { Clock, SPOT, line, spot, hatch, text, label, stamp, openaiMark, qwenMark, robot, robotRig, RobotPose, focusLines, clamp01, mixHex, Eyes, HandPose } from "../../../lib/spotink";
import { Cam3, ISO, V3, deg, project, toScreen, drawList, box3, slab, cylinder3, floorGrid, groundShadow, line3, billboard, onFace, isoText, add3, scale3, viewVec, DrawList } from "../../../lib/spotink3d";
import { glow, glowStroke, sparkle, burst, tendril, rgba } from "../../../lib/spotinkEnergy";
import { seg, spring, kick, track, E, lerp, wiggle, blinking, camSmear, Cam2, stagger, springTrack, whizz } from "../../../lib/spotinkMotion";
import { displayFonts, DISPLAY } from "../../../lib/displayFonts";

displayFonts();

export const DURATION = 5.71;
/** Word cues (seconds from the panel start), measured on the cut. */
export const CUES = {
  gpt: 0.06,
  seis: 0.42,
  astra: 0.7,
  jumpCut: 1.1,
  mudar: 1.28,
  pesos: 1.66,
  modelo: 2.42,
  pequeno: 2.6,
  qwen: 3.22,
  tava: 3.84,
  travado: 4.02,
  looping: 4.68,
  raciocinio: 5.2,
};
const K = CUES;

// ---------------------------------------------------------------- world layout (world units, z up)

const ASTRA: V3 = [-150, 130, 0]; // landing pad / Astra's feet
const TRAY: V3 = [-30, 120, 0]; // tool cart (front-right of Astra on screen)
const GRID: V3 = [120, -60, 150]; // centre of the floating weight grid
const TABLE: V3 = [470, -250, 0]; // operating table centre
const SEAT_Z = 112; // mattress top
const QWEN_SEAT: V3 = [TABLE[0] + 10, TABLE[1] + 58, SEAT_Z]; // hip of the sitting Qwen (front edge of the table)
const RACK: V3 = [-440, -120, 0];
const MONITOR: V3 = [360, -420, 0];

const AS = 0.56; // Astra scale (robot units → world units)
const QS = 0.4; // Qwen scale once it has shrunk ("pequeno")

// timeline helpers
const WHIP0 = 2.28, WHIP_D = 0.5; // camera whip to the table
const PUSH0 = K.raciocinio - 0.02; // push into the loop

// ---------------------------------------------------------------- camera

const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** Focus points: what the camera frames in each shot. */
const FOCUS_A: V3 = [-58, 18, 150];
const FOCUS_B: V3 = [QWEN_SEAT[0] - 10, QWEN_SEAT[1] + 10, 214];

interface Frame {
  cam: Cam3;
  focus: V3;
}

function ringCentre(): V3 {
  return [QWEN_SEAT[0] - 6, QWEN_SEAT[1] - 6, SEAT_Z + 330 * QS + 46];
}

function frameAt(t: number): Frame {
  const kWhip = seg(t, WHIP0, WHIP_D, whizz);
  const kPush = seg(t, PUSH0, 0.55, "outExpo");
  // slow orbit the whole time, with an extra swing during the whip (parallax), and a breathing pitch
  const yaw =
    ISO.yaw +
    deg(track(t, [{ t: 0, v: -20 }, { t: WHIP0, v: -9, ease: "inOutCubic" }, { t: WHIP0 + WHIP_D, v: 10, ease: whizz }, { t: DURATION, v: 22, ease: "outCubic" }]));
  const pitch = ISO.pitch + deg(track(t, [{ t: 0, v: 4 }, { t: 2.2, v: -1, ease: "inOutCubic" }, { t: 3.6, v: 2, ease: "inOutCubic" }, { t: PUSH0, v: 0, ease: "inOutCubic" }, { t: DURATION, v: 9, ease: "outExpo" }]));
  const zoom = Math.exp(
    track(t, [
      { t: 0, v: Math.log(1.26) },
      { t: WHIP0, v: Math.log(1.36), ease: "inOutCubic" },
      { t: WHIP0 + WHIP_D, v: Math.log(1.72), ease: whizz },
      { t: PUSH0, v: Math.log(1.9), ease: "inOutCubic" },
      { t: DURATION, v: Math.log(3.3), ease: "outExpo" },
    ]),
  );
  let focus = lerp3(FOCUS_A, FOCUS_B, kWhip);
  focus = lerp3(focus, ringCentre(), kPush);
  // where the focus lands on screen (centre of the safe area, a bit higher when pushing into the loop)
  const ax = 540;
  const ay = lerp(lerp(566, 622, kWhip), 610, kPush);
  // impacts shake the camera (landing, stamp)
  const shY = kick(t, 0.3, { k: 1400, damp: 0.22 }) * 12 + kick(t, K.looping, { k: 1600, damp: 0.25 }) * 9;
  const shX = kick(t, K.looping + 0.01, { k: 1900, damp: 0.25 }) * 6;
  const base: Cam3 = { yaw, pitch, zoom, cx: 0, cy: 0, roll: deg(track(t, [{ t: 0, v: 0 }, { t: WHIP0, v: 0 }, { t: WHIP0 + WHIP_D * 0.5, v: -2.5, ease: "inCubic" }, { t: WHIP0 + WHIP_D + 0.3, v: 0, ease: "outBack" }])) };
  const p = project(base, focus);
  return { cam: { ...base, cx: ax - p[0] + shX, cy: ay - p[1] + shY }, focus };
}

/** Camera velocity for the smear (screen px/s of the content and zoom rate). */
function smearCam(t: number, fr: Frame): Cam2 {
  const dt = 1 / 120;
  const a = frameAt(t - dt), b = frameAt(t + dt);
  const pa = project(a.cam, fr.focus), pb = project(b.cam, fr.focus);
  const vx = (pb[0] - pa[0]) / (2 * dt), vy = (pb[1] - pa[1]) / (2 * dt);
  const vzoom = (Math.log(b.cam.zoom) - Math.log(a.cam.zoom)) / (2 * dt);
  return { x: 0, y: 0, zoom: 1, rot: 0, vx, vy, vzoom, speed: Math.hypot(vx, vy) };
}

// ---------------------------------------------------------------- small drawing helpers

const tw = (ctx: Ctx, s: string, font: string) => {
  ctx.save();
  ctx.font = font;
  const m = ctx.measureText(s).width;
  ctx.restore();
  return m;
};

/** Ink dust puffs rolling out along the floor from a landing. */
function dust(ctx: Ctx, c: Clock, cam: Cam3, at: V3, t0: number, seed: number) {
  const u = (c.t - t0) / 0.75;
  if (u <= 0 || u >= 1) return;
  const r = new Rand(seed);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r.next() * 0.5;
    const dist = 40 + 95 * E.outQuint(u) * (0.7 + r.next() * 0.6);
    const p = toScreen(cam, [at[0] + Math.cos(a) * dist, at[1] + Math.sin(a) * dist, 6 + 30 * E.outCubic(u) * r.next()]);
    const rad = (14 + 22 * E.outCubic(u)) * (0.7 + r.next() * 0.6) * cam.zoom * (1 - u * 0.35);
    const shape = blob(p[0], p[1], rad, seed + i * 7 + Math.floor(c.frame / 2), 0.22, 22, 3);
    ctx.save();
    ctx.globalAlpha *= 1 - u;
    ctx.fillStyle = "#fff";
    ctx.fill(path(shape));
    hatch(ctx, shape, { angle: -0.9, gap: 6, w: 1.1, alpha: 0.35 });
    line(ctx, c, shape, seed + 40 + i, { w: 2.6, closed: true });
    ctx.restore();
  }
}

/** A tool drawn on its own (on the tray or flying): grip at (x, y), pointing along `ang`. `st` stretches it along its motion. */
function drawTool(ctx: Ctx, c: Clock, kind: "scalpel" | "probe", x: number, y: number, ang: number, L: number, seed: number, st = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(st, 1 / Math.sqrt(st));
  const hw = L * 0.16;
  const handle = roundRect(-L * 0.5, -hw / 2, L * 0.58, hw, hw / 2, 4);
  ctx.fillStyle = "#fff";
  ctx.fill(path(handle));
  spot(ctx, c, handle, SPOT.astra, seed, { off: [2, 2] });
  for (let i = 0; i < 3; i++) line(ctx, c, [[-L * 0.4 + i * L * 0.09, -hw / 2 + 1.5], [-L * 0.4 + i * L * 0.09, hw / 2 - 1.5]], seed + 9 + i, { w: 1.2, taper: false, step: 1.5 });
  line(ctx, c, handle, seed + 1, { w: 2.6, closed: true, step: 1.5 });
  if (kind === "scalpel") {
    const blade: Poly = [[L * 0.08, -hw * 0.35], [L * 0.36, -hw * 0.42], [L * 0.56, -hw * 0.05], [L * 0.44, hw * 0.4], [L * 0.08, hw * 0.35]];
    ctx.fillStyle = "#EEF1F8";
    ctx.fill(path(blade));
    hatch(ctx, blade, { angle: 0.9, gap: 4, w: 0.9, alpha: 0.45 });
    line(ctx, c, blade, seed + 2, { w: 2.2, closed: true, step: 1.5 });
    line(ctx, c, [[L * 0.2, -hw * 0.18], [L * 0.44, -hw * 0.1]], seed + 3, { w: 1.4, color: "#fff", step: 1.5 });
  } else {
    for (let i = -1; i <= 1; i++) {
      const tip: P = [L * 0.6, i * hw * 0.42];
      line(ctx, c, [[L * 0.08, i * hw * 0.18], tip], seed + 4 + i, { w: 1.6, taper: false, step: 1.5 });
      ctx.fillStyle = SPOT.astra;
      ctx.beginPath();
      ctx.arc(tip[0], tip[1], 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** An infinity / ring path in 3D: m = 0 circle, 1 = lemniscate. Returns world points and the plane basis. */
function loopPoint(C: V3, U: V3, Vv: V3, R: number, m: number, th: number): V3 {
  const cx = Math.cos(th), sx = Math.sin(th);
  const x = lerp(cx, 1.42 * cx, m);
  const y = lerp(sx, 1.05 * sx * cx, m);
  return add3(C, add3(scale3(U, x * R), scale3(Vv, y * R)));
}

// ---------------------------------------------------------------- the lab set

function walls(ctx: Ctx, c: Clock, cam: Cam3) {
  const X0 = -470, Y0 = -560, Z1 = 470, XE = 900, YE = 520;
  const wallL: V3[] = [[X0, Y0, 0], [X0, YE, 0], [X0, YE, Z1], [X0, Y0, Z1]];
  const wallR: V3[] = [[X0, Y0, 0], [XE, Y0, 0], [XE, Y0, Z1], [X0, Y0, Z1]];
  const fillW = (pts: V3[], col: string) => {
    const s = pts.map((p) => toScreen(cam, p));
    ctx.fillStyle = col;
    ctx.fill(path(s));
    return s;
  };
  const sl = fillW(wallL, "#F1EFE8");
  const sr = fillW(wallR, "#F6F4EE");
  // soft hatch on the left wall (it faces away from the light a little)
  hatch(ctx, sl, { angle: -1.05, gap: 9, w: 1, alpha: 0.12 });
  // panel seams
  for (let y = Y0 + 150; y < YE; y += 150) line3(ctx, c, cam, [[X0, y, 0], [X0, y, Z1]], 600 + y, { w: 1.3, alpha: 0.35 });
  for (let x = X0 + 160; x < XE; x += 160) line3(ctx, c, cam, [[x, Y0, 0], [x, Y0, Z1]], 700 + x, { w: 1.3, alpha: 0.35 });
  // baseboards
  line3(ctx, c, cam, [[X0, YE, 18], [X0, Y0, 18], [XE, Y0, 18]], 801, { w: 1.6, alpha: 0.6 });
  line3(ctx, c, cam, [[X0, YE, 0], [X0, Y0, 0], [XE, Y0, 0]], 802, { w: 3 });
  line3(ctx, c, cam, [[X0, Y0, 0], [X0, Y0, Z1]], 803, { w: 3 });
  // a wall screen on the right wall: the patient's loss curve, scrolling
  const sx0 = 120, sx1 = 330, sz0 = 250, sz1 = 360;
  const scr: V3[] = [[sx0, Y0 + 1, sz0], [sx1, Y0 + 1, sz0], [sx1, Y0 + 1, sz1], [sx0, Y0 + 1, sz1]];
  const ss = scr.map((p) => toScreen(cam, p));
  ctx.fillStyle = mixHex(SPOT.qwenLight, "#ffffff", 0.35);
  ctx.fill(path(ss));
  const wave: P[] = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const v = 0.5 + 0.32 * Math.sin(u * 18 + c.t * 7) * Math.sin(u * 5 + c.t * 2.3) + 0.1 * noise1(u * 9 + c.t * 3, 5);
    wave.push(toScreen(cam, [lerp(sx0 + 10, sx1 - 10, u), Y0 + 1, lerp(sz0 + 12, sz1 - 12, v)]));
  }
  line(ctx, c, wave, 811, { w: 2, color: SPOT.qwen, taper: false });
  line(ctx, c, ss, 812, { w: 2.6, closed: true });
  // a ceiling rail with the surgical lamp
  line3(ctx, c, cam, [[TABLE[0], Y0, Z1 - 10], [TABLE[0], TABLE[1], Z1 - 10]], 813, { w: 2.2, alpha: 0.7 });
}

function landingPad(ctx: Ctx, c: Clock, cam: Cam3, t: number) {
  cylinder3(ctx, c, cam, { x: ASTRA[0], y: ASTRA[1], z: 0, r: 78, h: 7, seed: 41, n: 40, spot: { face: "top", color: SPOT.astraLight, alpha: 0.55 } });
  // concentric glowing rings on the pad: pulse until the landing, then flash
  const flash = seg(t, 0.3, 0.5, "outCubic");
  const pulse = 0.5 + 0.5 * Math.sin(t * 14);
  for (let i = 0; i < 3; i++) {
    const rr = 26 + i * 18 + (t < 0.3 ? pulse * 4 : flash * 30);
    const ring: Poly = [];
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      ring.push(toScreen(cam, [ASTRA[0] + Math.cos(a) * rr, ASTRA[1] + Math.sin(a) * rr, 7.5]));
    }
    const al = t < 0.3 ? 0.55 + 0.35 * pulse : (1 - flash) * 0.9 + 0.25;
    glowStroke(ctx, ring, SPOT.astra, 1.6 + (2 - i) * 0.6, { alpha: al * (1 - i * 0.2), closed: true });
  }
}

function tray(ctx: Ctx, c: Clock, cam: Cam3, t: number, dl: DrawList) {
  const [x, y] = TRAY;
  dl.at(cam, [x, y, 40], () => {
    groundShadow(ctx, cam, x, y, 52, 36, { alpha: 0.45 });
    for (const [dx, dy] of [[-32, -22], [32, -22], [-32, 22], [32, 22]] as P[]) cylinder3(ctx, c, cam, { x: x + dx, y: y + dy, z: 0, r: 3.2, h: 78, seed: 50 + dx + dy, n: 10 });
    slab(ctx, c, cam, { x: x - 38, y: y - 28, z: 26, w: 76, d: 56, h: 5, seed: 55 });
    const top = slab(ctx, c, cam, { x: x - 42, y: y - 30, z: 78, w: 84, d: 60, h: 7, seed: 56, bevel: 4 });
    void top;
    // a towel and a small box on the lower shelf
    box3(ctx, c, cam, { x: x - 26, y: y - 16, z: 31, w: 30, d: 24, h: 16, seed: 57, spot: { face: "+y", color: SPOT.astraLight, alpha: 0.8 } });
    // tools still on the tray (they leave at "mudar")
    const rattle = t > 1.12 && t < K.mudar ? Math.sin(t * 90) * 1.6 : 0;
    const items: ["scalpel" | "probe", number][] = [["scalpel", -12], ["probe", 12]];
    for (const [kind, dy] of items) {
      if (t >= K.mudar) continue;
      const p = toScreen(cam, [x, y + dy, 86]);
      const q = toScreen(cam, [x + 30, y + dy, 86]);
      drawTool(ctx, c, kind, p[0], p[1] + rattle, Math.atan2(q[1] - p[1], q[0] - p[0]), 50 * cam.zoom, kind === "scalpel" ? 61 : 62);
    }
  });
}

function table(ctx: Ctx, c: Clock, cam: Cam3, dl: DrawList) {
  const [x, y] = TABLE;
  dl.at(cam, [x, y, 20], () => {
    // floor zone under the table
    slab(ctx, c, cam, { x: x - 210, y: y - 120, z: 0, w: 420, d: 240, h: 4, r: 40, seed: 70, hatch: false, edge: 2.2, inner: 1.2, spot: { face: "top", color: SPOT.qwenLight, alpha: 0.35 } });
    groundShadow(ctx, cam, x, y, 170, 80, { z: 4 });
    slab(ctx, c, cam, { x: x - 80, y: y - 45, z: 4, w: 160, d: 90, h: 14, seed: 71, bevel: 6 });
    cylinder3(ctx, c, cam, { x, y, z: 18, r: 24, h: 66, seed: 72 });
    slab(ctx, c, cam, { x: x - 160, y: y - 62, z: 84, w: 320, d: 124, h: 18, seed: 73, bevel: 7 });
    slab(ctx, c, cam, { x: x - 140, y: y - 50, z: 102, w: 280, d: 100, h: 10, r: 30, seed: 74, spot: { face: "top", color: SPOT.qwenLight, alpha: 0.85 } });
    // pillow
    slab(ctx, c, cam, { x: x + 70, y: y - 38, z: 112, w: 56, d: 76, h: 9, r: 18, seed: 75 });
  });
}

function rack(ctx: Ctx, c: Clock, cam: Cam3, t: number, dl: DrawList) {
  const [x, y] = RACK;
  dl.at(cam, [x, y, 100], () => {
    groundShadow(ctx, cam, x + 40, y + 40, 70, 60);
    const b = box3(ctx, c, cam, { x, y, z: 0, w: 80, d: 90, h: 250, r: 4, seed: 80 });
    const f = b.faces["+x"]!;
    onFace(ctx, cam, f, () => {
      for (let row = 0; row < 7; row++) {
        ctx.fillStyle = "#E9E6DE";
        ctx.fillRect(8, 14 + row * 32, f.w - 16, 22);
        ctx.strokeStyle = SPOT.ink;
        ctx.lineWidth = 1;
        ctx.strokeRect(8, 14 + row * 32, f.w - 16, 22);
        for (let k = 0; k < 6; k++) {
          const on = hash2(row * 7 + k, Math.floor(t * 9 + row), 3) > 0.45;
          ctx.fillStyle = on ? (k % 3 === 0 ? SPOT.astra : k % 3 === 1 ? SPOT.qwen : "#121212") : "#C9C5BB";
          ctx.fillRect(16 + k * 10, 21 + row * 32, 6, 6);
        }
      }
    });
    // cable from the rack to the table, sagging on the floor
    const pts: V3[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      pts.push([lerp(x + 80, TABLE[0] - 80, u) + Math.sin(u * 6) * 18, lerp(y + 50, TABLE[1] - 20, u), 1 + Math.sin(u * Math.PI) * 2]);
    }
    line3(ctx, c, cam, pts, 85, { w: 2.6 });
  });
}

function monitor(ctx: Ctx, c: Clock, cam: Cam3, t: number, dl: DrawList) {
  const [x, y] = MONITOR;
  dl.at(cam, [x, y, 80], () => {
    groundShadow(ctx, cam, x, y, 40, 30);
    cylinder3(ctx, c, cam, { x, y, z: 0, r: 26, h: 8, seed: 90, n: 20 });
    cylinder3(ctx, c, cam, { x, y, z: 8, r: 6, h: 170, seed: 91, n: 12 });
    const m = box3(ctx, c, cam, { x: x - 70, y: y - 9, z: 178, w: 140, d: 18, h: 96, r: 5, seed: 92, spot: { face: "+y", color: SPOT.qwen, alpha: 0.95 } });
    const f = m.faces["+y"]!;
    onFace(ctx, cam, f, () => {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 50; i++) {
        const u = i / 50;
        const ph = u * 7 - t * 4;
        const beat = Math.exp(-Math.pow(((ph % 1) + 1) % 1 - 0.5, 2) * 120);
        const yy = 56 - beat * 26 + Math.sin(ph * 9) * 2;
        if (i) ctx.lineTo(12 + u * 116, yy);
        else ctx.moveTo(12 + u * 116, yy);
      }
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.globalAlpha = 0.9;
      ctx.fillRect(12, 76, 30 + 20 * Math.abs(Math.sin(t * 3)), 6);
      ctx.fillRect(12, 86, 60, 4);
    });
    isoText(ctx, cam, f, "LOSS", 14, 20, { size: 13, color: "#fff", mono: true, weight: 800 });
  });
}

// ---------------------------------------------------------------- the weight grid ("pesos")

const GN = 5, GM = 4, GSTEP = 50, GSIZE = 38;
function weightGrid(ctx: Ctx, c: Clock, cam: Cam3, t: number, dl: DrawList, probeTip: P | null) {
  if (t < K.pesos - 0.12) return;
  const bob = Math.sin(t * 3.1) * 5;
  const base: V3 = [GRID[0] - ((GN - 1) * GSTEP) / 2, GRID[1] - ((GM - 1) * GSTEP) / 2, GRID[2] + bob];
  const appear = seg(t, K.pesos - 0.12, 0.3, "outCubic");
  // holo plate under the grid
  const pad = 26;
  const plate: V3[] = [
    [base[0] - pad, base[1] - pad, base[2] - 16],
    [base[0] + (GN - 1) * GSTEP + pad, base[1] - pad, base[2] - 16],
    [base[0] + (GN - 1) * GSTEP + pad, base[1] + (GM - 1) * GSTEP + pad, base[2] - 16],
    [base[0] - pad, base[1] + (GM - 1) * GSTEP + pad, base[2] - 16],
  ];
  const ps = plate.map((p) => toScreen(cam, p));
  dl.add(-1e6, () => {
    ctx.save();
    ctx.globalAlpha *= appear;
    ctx.fillStyle = rgba(SPOT.astraLight, 0.18);
    ctx.fill(path(ps));
    glowStroke(ctx, ps, SPOT.astra, 1.6, { closed: true, alpha: 0.8 });
    // scan line sweeping across the plate
    const u = ((t - K.pesos) * 0.9) % 1;
    const a = toScreen(cam, lerp3(plate[0], plate[3], u)), b = toScreen(cam, lerp3(plate[1], plate[2], u));
    glowStroke(ctx, [a, b], SPOT.astra, 1.4, { alpha: 0.7 });
    ctx.restore();
  });
  const flick = [3, 8, 14];
  const centre = (GN * GM) / 2;
  for (let j = 0; j < GM; j++)
    for (let i = 0; i < GN; i++) {
      const idx = j * GN + i;
      const dist = Math.hypot(i - (GN - 1) / 2, j - (GM - 1) / 2);
      const t0 = K.pesos - 0.08 + stagger(Math.round(dist * 2), 8, 0.06, { cap: 0.45 });
      const k = seg(t, t0, 0.42, E.outBackBig);
      if (k <= 0.001) continue;
      void centre;
      const z = base[2] - 70 * (1 - k) + Math.sin(t * 4 + idx) * 2.5;
      const x = base[0] + i * GSTEP - GSIZE / 2, y = base[1] + j * GSTEP - GSIZE / 2;
      const isF = flick.includes(idx);
      const fOn = isF && t > K.pesos + 0.3 && hash2(idx, Math.floor(t * 15), 9) > 0.45;
      const zapped = idx === 8 && t > 1.98;
      const hot = zapped || fOn;
      const h = GSIZE * (0.4 + 0.6 * clamp01(k));
      const purple = hash2(idx, 2, 4) > 0.62;
      dl.at(cam, [x + GSIZE / 2, y + GSIZE / 2, z], () => {
        ctx.save();
        ctx.globalAlpha *= clamp01(k * 2);
        const b = box3(ctx, c, cam, {
          x, y, z, w: GSIZE, d: GSIZE, h, r: 3, seed: 200 + idx, edge: 2.6, inner: 1.2, gap: 4,
          spot: hot ? { face: "all", color: SPOT.astra, alpha: 0.9 } : purple ? { face: "top", color: SPOT.qwenLight, alpha: 0.9 } : undefined,
        });
        const f = b.faces.top!;
        const val = hot ? ((hash2(idx, Math.floor(t * 20), 7) - 0.5) * 2) : (hash2(idx, 1, 5) - 0.5) * 2;
        isoText(ctx, cam, f, (val < 0 ? "−" : "") + Math.abs(val).toFixed(2), GSIZE / 2, GSIZE / 2 + 3.5, { size: 12.5, align: "center", mono: true, weight: 800, color: hot ? "#fff" : SPOT.ink });
        if (hot) glow(ctx, ...toScreen(cam, [x + GSIZE / 2, y + GSIZE / 2, z + h]), 34 * cam.zoom, SPOT.astra, 0.55);
        ctx.restore();
      });
    }
  // the probe zaps one weight
  if (probeTip && t > 1.92 && t < WHIP0 + 0.15) {
    const target = toScreen(cam, [base[0] + 3 * GSTEP, base[1] + 1 * GSTEP, base[2] + GSIZE]);
    dl.add(1e6, () => {
      tendril(ctx, c, probeTip, target, { color: SPOT.astra, seed: 33, k: seg(t, 1.92, 0.12, "outCubic"), amp: 10, width: 2.2, bow: -30 });
      if (t > 1.98 && t < 2.1) burst(ctx, c, target[0], target[1], { t0: 1.98, color: SPOT.astra, seed: 4, n: 16, speed: 420, life: 0.4 });
    });
  }
}

// ---------------------------------------------------------------- characters

function astraPose(t: number, cam: Cam3): { pose: RobotPose; zAir: number } {
  // drop: hidden above until "GPT", falls with gravity, lands at 0.30
  const tl = 0.3;
  const fall = clamp01((t - K.gpt) / (tl - K.gpt));
  const zAir = t < tl ? 900 * (1 - fall * fall) : 0;
  const bb = billboard(cam, [ASTRA[0], ASTRA[1], zAir]);
  const s = AS * bb.s;
  const air = t < tl;
  const squash = air ? 1.12 : 1 + landSquash2(t, tl);
  const sp = { k: 210, damp: 0.5 };
  const up = (a: number, b: number): [number, number] => [a, b];
  const fU = springTrack(t, [[0, Math.PI + 1.15], [tl, 1.75], [K.astra - 0.04, Math.PI - 0.35], [1.12, Math.PI - 0.85], [1.47, Math.PI - 0.55], [K.pesos + 0.15, Math.PI - 0.62]], sp);
  const fF = springTrack(t, [[0, Math.PI + 1.3], [tl, 1.3], [K.astra - 0.04, Math.PI + 0.85], [1.12, Math.PI - 0.55], [1.47, Math.PI + 0.25], [K.pesos + 0.15, Math.PI + 0.05]], sp);
  const bU = springTrack(t, [[0, -0.55], [tl, 1.4], [K.astra - 0.04, 1.25], [1.12, Math.PI - 1.15], [1.47, Math.PI - 1.0], [1.88, Math.PI - 1.25]], sp);
  const bF = springTrack(t, [[0, -0.3], [tl, 1.55], [K.astra - 0.04, 1.6], [1.12, Math.PI - 0.8], [1.47, Math.PI - 0.35], [1.88, Math.PI - 0.62]], sp);
  const wave = t > K.astra && t < 1.15 ? Math.sin((t - K.astra) * 22) * 0.35 * (1 - seg(t, 0.95, 0.2, "inCubic")) : 0;
  const holding = t >= 1.47;
  let eyes: Eyes = "closed";
  if (t >= K.seis) eyes = "wide";
  if (t >= K.seis + 0.14) eyes = "focus";
  if (t >= K.astra + 0.02 && t < 1.12) eyes = "happy";
  if (t >= 1.12) eyes = "focus";
  if (t > 1.6 && blinking(t, 1.9, 0.1, 3)) eyes = "blink";
  const lean = air ? -0.05 : 0.09 * kick(t, tl, { k: 300, damp: 0.35 }) + springTrack(t, [[0, 0], [1.08, -0.07], [K.mudar, 0.1], [1.5, 0.02]], { k: 260, damp: 0.45 }) - 0.06 * kick(t, 1.47, { k: 500, damp: 0.3 });
  const handF: HandPose = holding ? "grip" : t >= K.astra && t < 1.12 ? "open" : air ? "fist" : "open";
  const handB: HandPose = holding ? "grip" : "open";
  const breathe = Math.sin(t * 5.2) * 0.012;
  const pose: RobotPose = {
    x: bb.x,
    y: bb.y - 108 * s,
    s,
    kind: "astra",
    flip: true,
    paint: seg(t, K.astra, 0.32, "outCubic"),
    eyes,
    lookX: t > 1.6 ? 0.6 : 0.2,
    armF: up(fU, fF + wave),
    armB: up(bU, bF),
    legs: air ? [0.25, -0.3] : [0.12 + 0.06 * kick(t, tl, { k: 300, damp: 0.4 }), -0.1],
    hold: holding ? "scalpel" : null,
    holdB: holding ? "probe" : null,
    handF,
    handB,
    lean,
    squash: squash + breathe,
    antenna: -0.6 * kick(t, tl, { k: 200, damp: 0.25 }) + 0.35 * kick(t, K.seis, { k: 260, damp: 0.3 }) - 0.3 * kick(t, 1.47, { k: 260, damp: 0.3 }) + 0.04 * Math.sin(t * 3),
    headTilt: 0.06 * kick(t, K.astra, { k: 200, damp: 0.35 }),
    shadow: !air,
    led: t > K.seis ? Math.sin(t * 10) > -0.3 : false,
    glint: holding ? 0.6 + 0.4 * Math.sin(t * 8) : 0,
    seed: 8,
  };
  return { pose, zAir };
}
const landSquash2 = (t: number, t0: number) => -0.2 * kick(t, t0, { k: 420, damp: 0.33 });

function qwenPose(t: number, cam: Cam3): RobotPose {
  const bb = billboard(cam, QWEN_SEAT);
  const shrink = spring(t, K.pequeno - 0.02, { k: 240, damp: 0.42 });
  const s = lerp(QS * 1.55, QS, shrink) * bb.s;
  let eyes: Eyes = "open";
  if (blinking(t, 1.3, 0.1, 7) && t < K.qwen) eyes = "blink";
  if (t >= K.qwen + 0.02) eyes = "happy";
  if (t >= K.tava) eyes = "wide";
  if (t >= K.travado) eyes = "spiral";
  const stuck = t >= K.travado;
  const swing = stuck ? 0 : Math.sin(t * 6.5) * 0.14;
  const waveOn = t > K.qwen && t < K.tava;
  const sp = { k: 220, damp: 0.45 };
  const fU = springTrack(t, [[0, 1.95], [K.travado, Math.PI + 0.95]], sp);
  const fF = springTrack(t, [[0, 1.75], [K.travado, Math.PI + 0.55]], sp);
  const bU = springTrack(t, [[0, 1.2], [K.qwen, 0.15], [K.tava - 0.06, 1.2], [K.travado, -0.5]], sp);
  const bF = springTrack(t, [[0, 1.5], [K.qwen, -0.65], [K.tava - 0.06, 1.5], [K.travado, -1.0]], sp);
  const wave = waveOn ? Math.sin((t - K.qwen) * 20) * 0.4 : 0;
  const shake = stuck ? Math.sin(t * 47) * 1.6 * bb.s : 0;
  return {
    x: bb.x + shake,
    y: bb.y - 16 * s,
    s,
    kind: "qwen",
    paint: seg(t, K.qwen, 0.3, "outCubic"),
    eyes,
    lookX: t < K.qwen ? -0.5 : 0,
    armF: [fU, fF],
    armB: [bU, bF + wave],
    handF: waveOn ? "open" : stuck ? "open" : "open",
    handB: waveOn ? "open" : "open",
    legs: [Math.PI / 2 - 0.15 + swing, Math.PI / 2 - 0.05 - swing],
    headTilt: stuck ? Math.sin(t * 8) * 0.1 : 0.05 * Math.sin(t * 2.4) + 0.12 * kick(t, K.qwen, { k: 200, damp: 0.3 }),
    antenna: 0.5 * kick(t, K.pequeno, { k: 220, damp: 0.25 }) + 0.4 * kick(t, K.qwen, { k: 220, damp: 0.3 }) + (stuck ? Math.sin(t * 13) * 0.3 : 0.05 * Math.sin(t * 4)),
    lid: stuck ? 0.18 + 0.18 * Math.abs(kick(t, K.looping, { k: 400, damp: 0.2 })) * 2 : 0,
    squash: 1 + -0.14 * kick(t, K.pequeno + 0.06, { k: 380, damp: 0.3 }) + 0.06 * kick(t, K.qwen, { k: 300, damp: 0.3 }),
    shadow: false,
    led: stuck ? Math.sin(t * 30) > 0 : undefined,
    seed: 5,
  };
}

// ---------------------------------------------------------------- the big "6", labels, bubble, loop

function bigSix(ctx: Ctx, c: Clock, t: number, head: P, labelAt: P, zoom: number) {
  if (t < K.seis - 0.02 || t > K.astra + 0.3) return;
  const pin = seg(t, K.seis - 0.02, 0.32, E.outBackBig);
  const out = seg(t, K.astra - 0.04, 0.3, whizz);
  const spin = Math.cos((1 - seg(t, K.seis - 0.02, 0.36, "outCubic")) * Math.PI * 1.5);
  const x = lerp(head[0] + 200 * zoom, labelAt[0], out);
  const y = lerp(head[1] + 40 * zoom, labelAt[1], out);
  const sc = lerp(pin, 0.14, out);
  if (sc <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lerp(-0.35, -0.08, pin));
  ctx.scale(sc * spin, sc);
  ctx.globalAlpha *= 1 - seg(t, K.astra + 0.12, 0.14, "linear");
  ctx.font = `400 ${300 * zoom}px ${DISPLAY.impact}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = SPOT.astra;
  ctx.fillText("6", 10, 8);
  ctx.fillStyle = "#fff";
  ctx.fillText("6", 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.restore();
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.strokeStyle = SPOT.ink;
  ctx.strokeText("6", 0, 0);
  ctx.lineWidth = 2;
  ctx.strokeStyle = SPOT.astra;
  ctx.strokeText("6", -7, -5);
  ctx.restore();
  // speed ticks around the spin
  if (pin < 1 && t < K.seis + 0.3) focusLines(ctx, c, x, y, 120 * zoom, 230 * zoom, 18, 61, 0.45 * (1 - pin));
}

function nameTag(ctx: Ctx, c: Clock, t: number, t0: number, s: string, x: number, y: number, fromX: number, emblem: (ctx: Ctx, cx: number, cy: number, r: number) => void, accent: string, seed: number, size = 34) {
  if (t < t0) return;
  const k = seg(t, t0, 0.42, whizz);
  const pop = seg(t, t0 + 0.12, 0.5, E.outBackBig);
  const xx = lerp(fromX, x, k);
  const skew = (1 - k) * 0.35;
  ctx.save();
  ctx.translate(xx, y);
  ctx.transform(1, 0, -skew * Math.sign(x - fromX), 1, 0, 0);
  label(ctx, c, s, 0, 0, { k: lerp(0.6, 1, pop), size, emblem, accent, seed, rot: -0.04 + 0.05 * kick(t, t0 + 0.35, { k: 260, damp: 0.3 }) });
  ctx.restore();
}

function bubble(ctx: Ctx, c: Clock, t: number, mouth: P, zoom: number) {
  if (t < K.travado - 0.04) return;
  const k = seg(t, K.travado - 0.04, 0.4, E.outBackBig);
  const bump = 0.06 * kick(t, K.travado + 0.42 * Math.floor((t - K.travado) / 0.42), { k: 500, damp: 0.35 });
  const w = 250, h = 150;
  const bx = mouth[0] - 175 * Math.min(zoom, 1.6) - w / 2, by = mouth[1] - 95;
  ctx.save();
  ctx.translate(bx + w / 2, by + h / 2);
  ctx.scale(k * (1 + bump), k * (1 - bump));
  ctx.rotate(-0.04);
  const box = roundRect(-w / 2, -h / 2, w, h, 40, 8);
  const tail: Poly = [[w / 2 - 50, h / 2 - 12], [w / 2 + 38, h / 2 + 30], [w / 2 - 18, h / 2 - 24]];
  spot(ctx, c, box, SPOT.qwenLight, 91, { off: [8, 7], alpha: 0.9 });
  ctx.fillStyle = "#fff";
  ctx.fill(path(box));
  ctx.fill(path(tail));
  line(ctx, c, box, 92, { w: 3.6, closed: true });
  line(ctx, c, [tail[0], tail[1], tail[2]], 93, { w: 3.4, taper: false });
  // three lines of "então..." scrolling upward forever; the newest one types on
  ctx.save();
  ctx.clip(path(roundRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 34, 6)));
  const per = 0.42;
  const tt = (t - K.travado) / per;
  const n = Math.floor(tt), fr = tt - n;
  const scroll = E.outBackBig(clamp01(fr / 0.35));
  for (let i = -2; i <= 1; i++) {
    const row = n + i;
    if (row < 0) continue;
    const y = (i - scroll + 1) * 42 + 10;
    const typed = i === 1 ? clamp01((fr - 0.05) / 0.5) : 1;
    const str = "então...";
    const shown = str.slice(0, Math.ceil(str.length * typed));
    const fade = clamp01(1 - Math.abs(y) / 95);
    text(ctx, shown, -w / 2 + 34, y, { size: 36, weight: 800, alpha: 0.25 + 0.75 * fade, color: i === 1 ? SPOT.qwen : SPOT.ink });
  }
  ctx.restore();
  ctx.restore();
}

/** The energy halo above Qwen that becomes an ∞. Returns the screen centre. */
function loopFx(ctx: Ctx, c: Clock, cam: Cam3, t: number) {
  if (t < K.tava - 0.02) return;
  const C = ringCentre();
  const draw = seg(t, K.tava - 0.02, 0.32, "outCubic");
  const grow = seg(t, K.tava - 0.02, 0.45, E.outBackBig);
  const m = seg(t, K.looping - 0.04, 0.48, E.outBack);
  const R = 56 * lerp(0.5, 1, grow) * lerp(1, 1.12, m);
  // plane: horizontal halo → tilts up to face the camera as it becomes ∞, then wobbles (spins) around the vertical
  const yaw = cam.yaw;
  const psi = t > K.looping ? 0.55 * Math.sin((t - K.looping) * 3.4) : 0;
  const h: V3 = [Math.cos(yaw), -Math.sin(yaw), 0], d: V3 = [Math.sin(yaw), Math.cos(yaw), 0];
  const U: V3 = add3(scale3(h, Math.cos(psi)), scale3(d, Math.sin(psi)));
  const e2: V3 = add3(scale3(h, -Math.sin(psi)), scale3(d, Math.cos(psi)));
  const beta = lerp(0.16, 1.12, m) + 0.06 * Math.sin(t * 2.2);
  const Vv: V3 = add3(scale3(e2, Math.cos(beta)), scale3([0, 0, 1], Math.sin(beta)));
  const N = 120;
  const pts: P[] = [], dep: number[] = [];
  for (let i = 0; i <= N; i++) {
    const w = loopPoint(C, U, Vv, R, m, (i / N) * Math.PI * 2);
    const q = project(cam, w);
    pts.push([q[0], q[1]]);
    dep.push(q[2]);
  }
  const cd = project(cam, C)[2];
  const shown = Math.max(2, Math.round(N * draw) + 1);
  const zoom = cam.zoom;
  const hot = 1 + 0.6 * seg(t, K.raciocinio, 0.3, "outCubic");
  // halo of light behind
  const sc = toScreen(cam, C);
  glow(ctx, sc[0], sc[1], R * zoom * 2.3, SPOT.qwen, 0.45 * draw * hot, { sy: lerp(0.55, 0.8, m) });
  // back half faint, front half strong (it is a ring in 3D)
  const run = pts.slice(0, shown);
  glowStroke(ctx, run, SPOT.qwen, 5 * Math.sqrt(zoom), { alpha: 0.5 });
  let seg0 = -1;
  for (let i = 0; i < shown; i++) {
    const front = dep[i] >= cd - 2;
    if (front && seg0 < 0) seg0 = i;
    if ((!front || i === shown - 1) && seg0 >= 0) {
      const part = run.slice(seg0, i + 1);
      if (part.length > 1) glowStroke(ctx, part, SPOT.qwen, 6 * Math.sqrt(zoom) * hot, { alpha: 1 });
      seg0 = -1;
    }
  }
  // tube edges (torus outline) and coil ticks sliding along
  const tube = 9 * Math.sqrt(zoom);
  const offs = (sgn: number): P[] =>
    run.map((p, i) => {
      const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [p[0] - (dy / l) * tube * sgn, p[1] + (dx / l) * tube * sgn];
    });
  line(ctx, c, offs(1), 120, { w: 2.2, taper: false, alpha: 0.9 });
  line(ctx, c, offs(-1), 121, { w: 1.6, taper: false, alpha: 0.7 });
  const slide = (t * 22) % 6;
  for (let i = Math.floor(slide); i < shown - 1; i += 6) {
    const a = run[i], b = run[Math.min(run.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const front = dep[i] >= cd;
    line(ctx, c, [[a[0] - nx * tube, a[1] - ny * tube], [a[0] + dx * 0.4 / l * 6, a[1] + dy * 0.4 / l * 6], [a[0] + nx * tube, a[1] + ny * tube]], 130 + i, { w: front ? 1.6 : 1, taper: false, alpha: front ? 0.8 : 0.35, step: 2 });
  }
  if (draw < 1) {
    const hd = run[run.length - 1];
    sparkle(ctx, hd[0], hd[1], 14, SPOT.qwen);
    return;
  }
  // racing dots with trails (one, then three on "raciocínio")
  const laps = 1.7;
  const dots = t > K.raciocinio ? 3 : 1;
  for (let dI = 0; dI < dots; dI++) {
    const born = dI === 0 ? K.tava : K.raciocinio + dI * 0.04;
    const fadeIn = dI === 0 ? 1 : seg(t, born, 0.2, "outCubic");
    const th0 = (t - K.tava) * laps * Math.PI * 2 + dI * ((Math.PI * 2) / 3);
    for (let k = 14; k >= 0; k--) {
      const w = loopPoint(C, U, Vv, R, m, th0 - k * 0.07);
      const q = toScreen(cam, w);
      const a = (1 - k / 15) * fadeIn;
      if (k > 0) glow(ctx, q[0], q[1], (16 - k * 0.7) * Math.sqrt(zoom), SPOT.qwen, 0.5 * a);
      else {
        glow(ctx, q[0], q[1], 30 * Math.sqrt(zoom), SPOT.qwen, 0.9 * a);
        ctx.save();
        ctx.globalAlpha *= a;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(q[0], q[1], 7 * Math.sqrt(zoom), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        line(ctx, c, ellipse(q[0], q[1], 8 * Math.sqrt(zoom), 8 * Math.sqrt(zoom), 14), 140 + dI, { w: 2.4, closed: true, alpha: a });
        sparkle(ctx, q[0] + 3, q[1] - 3, 8 * Math.sqrt(zoom), SPOT.qwen, { alpha: 0.8 * a });
      }
    }
  }
  // orbiting motes
  const r = new Rand(77);
  for (let i = 0; i < 10; i++) {
    const th = r.next() * 6.28 + t * (1 + r.next());
    const w = loopPoint(C, U, Vv, R * (1.25 + r.next() * 0.3), m, th);
    const q = toScreen(cam, w);
    sparkle(ctx, q[0], q[1], (3 + r.next() * 4) * Math.sqrt(zoom), SPOT.qwen, { alpha: 0.5 + 0.5 * Math.sin(t * 9 + i) });
  }
  if (t > K.looping - 0.04 && t < K.looping + 0.5) burst(ctx, c, sc[0], sc[1], { t0: K.looping - 0.02, color: SPOT.qwen, seed: 12, n: 22, speed: 650, life: 0.45 });
  if (t > K.raciocinio && t < K.raciocinio + 0.6) burst(ctx, c, sc[0], sc[1], { t0: K.raciocinio, color: SPOT.qwen, seed: 19, n: 26, speed: 900, life: 0.5 });
}

/** Height bracket next to Qwen on "pequeno": a tall dashed ghost tick and the real (small) height springing down. */
function sizeBracket(ctx: Ctx, c: Clock, t: number, foot: P, top: P, zoom: number) {
  if (t < K.pequeno - 0.06 || t > K.qwen + 0.25) return;
  const k = seg(t, K.pequeno - 0.06, 0.25, "outCubic");
  const out = seg(t, K.qwen - 0.05, 0.28, "inCubic");
  const x = foot[0] + 95 * zoom;
  const big = foot[1] - (top[1] < foot[1] ? (foot[1] - top[1]) * 1.6 : 0);
  ctx.save();
  ctx.globalAlpha *= k * (1 - out);
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = SPOT.greyDark;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 30, big);
  ctx.lineTo(x + 30, big);
  ctx.moveTo(x, big);
  ctx.lineTo(x, top[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  line(ctx, c, [[x, foot[1]], [x, top[1]]], 150, { w: 3.4, taper: false });
  for (const yy of [foot[1], top[1]]) line(ctx, c, [[x - 18, yy], [x + 18, yy]], 151 + yy, { w: 3.4, taper: false });
  line(ctx, c, [[x - 10, top[1] + 14], [x, top[1]], [x + 10, top[1] + 14]], 153, { w: 3, taper: false });
  line(ctx, c, [[x - 10, foot[1] - 14], [x, foot[1]], [x + 10, foot[1] - 14]], 154, { w: 3, taper: false });
  ctx.restore();
}

// ---------------------------------------------------------------- flying tools ("mudar")

function flyingTools(ctx: Ctx, c: Clock, cam: Cam3, t: number, rig: ReturnType<typeof robotRig>) {
  if (t < K.mudar || t >= 1.47) return;
  const items: ["scalpel" | "probe", number, P][] = [["scalpel", -12, rig.gripF], ["probe", 12, rig.gripB]];
  items.forEach(([kind, dy, to], idx) => {
    const t0 = K.mudar + idx * 0.04;
    const u = seg(t, t0, 1.47 - t0, "inOutCubic");
    if (t < t0) {
      const p = toScreen(cam, [TRAY[0], TRAY[1] + dy, 86]);
      drawTool(ctx, c, kind, p[0], p[1], 0.5, 50 * cam.zoom, 61 + idx);
      return;
    }
    const from = toScreen(cam, [TRAY[0], TRAY[1] + dy, 86]);
    const ctrl: P = [lerp(from[0], to[0], 0.5) + 30, Math.min(from[1], to[1]) - 150 * cam.zoom];
    const bez = (v: number): P => [
      (1 - v) * (1 - v) * from[0] + 2 * (1 - v) * v * ctrl[0] + v * v * to[0],
      (1 - v) * (1 - v) * from[1] + 2 * (1 - v) * v * ctrl[1] + v * v * to[1],
    ];
    const p = bez(u), q = bez(Math.min(1, u + 0.04));
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const vel = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const st = 1 + Math.min(0.9, vel / 25);
    // speed lines along the arc
    const trail: P[] = [];
    for (let i = 0; i <= 10; i++) trail.push(bez(Math.max(0, u - i * 0.03)));
    line(ctx, c, trail, 170 + idx, { w: 3, alpha: 0.5 });
    const off: P[] = trail.map(([x, y]) => [x + 10, y + 8]);
    line(ctx, c, off, 172 + idx, { w: 1.6, alpha: 0.35 });
    drawTool(ctx, c, kind, p[0], p[1], ang + u * Math.PI * 1.4, 52 * cam.zoom, 61 + idx, st);
  });
}

// ---------------------------------------------------------------- paint

export function paint(ctx: Ctx, c: Clock, w: number, h: number): void {
  const t = c.t;
  const fr = frameAt(t);
  const cam = fr.cam;

  // ambient: drifting dust motes in the room light (screen space, behind everything)
  walls(ctx, c, cam);
  floorGrid(ctx, cam, { x0: -460, y0: -540, x1: 900, y1: 520, step: 40, alpha: 0.55 });
  // floor tile seams
  for (let x = -440; x <= 880; x += 160) line3(ctx, c, cam, [[x, -540, 0], [x, 520, 0]], 900 + x, { w: 1, alpha: 0.18 });
  for (let y = -520; y <= 520; y += 160) line3(ctx, c, cam, [[-460, y, 0], [900, y, 0]], 950 + y, { w: 1, alpha: 0.18 });

  landingPad(ctx, c, cam, t);
  const { pose: aPose, zAir } = astraPose(t, cam);
  const aRig = robotRig(aPose);
  // falling shadow grows as Astra comes down
  if (zAir > 0) {
    const k = 1 - zAir / 900;
    groundShadow(ctx, cam, ASTRA[0], ASTRA[1], 20 + 45 * k, 14 + 28 * k, { z: 7, alpha: 0.3 + 0.5 * k });
  }

  const dl = drawList();
  rack(ctx, c, cam, t, dl);
  monitor(ctx, c, cam, t, dl);
  table(ctx, c, cam, dl);
  tray(ctx, c, cam, t, dl);
  // Astra
  const aDepth = project(cam, [ASTRA[0], ASTRA[1], 0])[2];
  dl.add(aDepth, () => {
    if (zAir > 0 && t > K.gpt) {
      // fall streaks
      const top = aRig.antenna, foot = aRig.ground;
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const xx = lerp(foot[0] - 70 * aPose.s, foot[0] + 70 * aPose.s, i / 5);
        line(ctx, c, [[xx, top[1] - 160 - i * 13], [xx, top[1] - 20 - (i % 2) * 30]], 300 + i, { w: 2.4, alpha: 0.55 });
      }
      ctx.restore();
    }
    if (t >= K.gpt) robot(ctx, c, aPose);
  });
  // Qwen sits on the table (drawn just after the table)
  const qPose = qwenPose(t, cam);
  const qRig = robotRig(qPose);
  const tDepth = project(cam, [TABLE[0], TABLE[1], 20])[2];
  dl.add(tDepth + 0.5, () => robot(ctx, c, qPose));
  // the weight grid floats in between
  weightGrid(ctx, c, cam, t, dl, t >= 1.47 ? aRig.toolTipB : null);
  dl.flush();

  // ---- effects in screen space (under the 3D camera)
  dust(ctx, c, cam, ASTRA, 0.3, 21);
  if (t > 0.29 && t < 0.8) burst(ctx, c, aRig.ground[0], aRig.ground[1] - 6, { t0: 0.3, color: SPOT.astra, seed: 5, n: 18, speed: 520, life: 0.45, dir: -Math.PI / 2, spread: 2.6, gravity: 900 });
  // landing focus burst
  if (t > 0.28 && t < 0.62) focusLines(ctx, c, aRig.head[0], aRig.head[1], 190 * cam.zoom, 640, 46, 23, 0.55 * (1 - seg(t, 0.3, 0.32, "linear")));
  // paint flood: a splash ring of blue droplets + glow behind Astra
  if (t > K.astra - 0.02 && t < K.astra + 0.7) {
    const u = seg(t, K.astra - 0.02, 0.45, "outCubic");
    glow(ctx, aRig.chest[0], aRig.chest[1], 260 * cam.zoom * u, SPOT.astra, 0.45 * (1 - u));
    burst(ctx, c, aRig.chest[0], aRig.chest[1], { t0: K.astra - 0.02, color: SPOT.astra, seed: 8, n: 24, speed: 760, life: 0.5 });
  }
  flyingTools(ctx, c, cam, t, aRig);
  // catch sparks
  if (t > 1.46 && t < 1.9) {
    sparkle(ctx, aRig.gripF[0], aRig.gripF[1], 22 * (1 - seg(t, 1.47, 0.35, "outCubic")), SPOT.astra);
    sparkle(ctx, aRig.gripB[0], aRig.gripB[1], 18 * (1 - seg(t, 1.5, 0.35, "outCubic")), SPOT.astra);
    if (aRig.toolTipF) burst(ctx, c, aRig.toolTipF[0], aRig.toolTipF[1], { t0: 1.47, color: SPOT.astra, seed: 9, n: 12, speed: 380, life: 0.35 });
  }
  // the big "6" and Astra's name tag
  const tagAt: P = [Math.max(250, aRig.head[0] + 20 * cam.zoom), aRig.head[1] - 150 * aPose.s];
  bigSix(ctx, c, t, aRig.head, tagAt, cam.zoom);
  const aEmblem = (cx: Ctx, x: number, y: number, r: number) => {
    cx.fillStyle = "#fff";
    cx.beginPath();
    cx.arc(x, y, r, 0, Math.PI * 2);
    cx.fill();
    openaiMark(cx, x, y, r * 0.86, SPOT.astra, -t * 1.2);
  };
  ctx.save();
  ctx.globalAlpha *= 1 - seg(t, WHIP0 + 0.1, 0.4, "inCubic");
  nameTag(ctx, c, t, K.astra - 0.04, "GPT-6 Astra", tagAt[0], tagAt[1], tagAt[0] + 220, aEmblem, SPOT.astra, 31, 36);
  ctx.restore();

  // Qwen: size bracket, name tag, loop, bubble
  const qFoot: P = [qRig.hip[0], qRig.hip[1] + 18 * qPose.s];
  sizeBracket(ctx, c, t, qFoot, [qRig.antenna[0], qRig.antenna[1] - 12], cam.zoom);
  const qTag: P = [Math.min(850, qRig.head[0] + 250 * Math.min(cam.zoom, 1.5)), qRig.head[1] + 70];
  nameTag(ctx, c, t, K.qwen - 0.04, "Qwen3.5-0.8B", qTag[0], qTag[1], qTag[0] + 260, (cx, x, y, r) => qwenMark(cx, x, y, r * 1.05), SPOT.qwen, 41, 32);
  loopFx(ctx, c, cam, t);
  bubble(ctx, c, t, [qRig.eyes[0] - 30 * qPose.s, qRig.eyes[1]], cam.zoom);

  // ---- camera smear (whip, push), then screen-space overlays
  camSmear(ctx, smearCam(t, fr), w, h, c, { threshold: 1300, seed: 3 });

  // the stamp slams in screen space on "looping"
  if (t >= K.looping - 0.06) {
    const u = seg(t, K.looping - 0.06, 0.16, "inCubic");
    const settle = 1 + 0.05 * kick(t, K.looping + 0.1, { k: 500, damp: 0.3 });
    const sc = lerp(2.6, 1, u) * settle * (1 + 0.04 * seg(t, K.raciocinio, 0.5, "outCubic"));
    const sy = lerp(772, 790, seg(t, K.raciocinio, 0.5, "outCubic"));
    if (t > K.looping + 0.04 && t < K.looping + 0.45) burst(ctx, c, 540, sy, { t0: K.looping + 0.04, color: SPOT.ink, seed: 15, n: 20, speed: 900, life: 0.35 });
    ctx.save();
    ctx.globalAlpha *= clamp01(u * 3);
    ctx.translate(540, sy);
    ctx.scale(sc, sc);
    stamp(ctx, c, "PRESA EM REPETIÇÃO", 0, 0, { k: 1, size: 40, color: SPOT.qwen, rot: -0.06, seed: 77 });
    ctx.restore();
  }
  void wiggle;
  void tw;
}
