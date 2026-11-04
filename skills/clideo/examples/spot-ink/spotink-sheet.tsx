/**
 * Spot Ink rig sheet (kit v2): both robots ink-only and painted, the four hand poses, tools held in the grip, an
 * isometric operating room under an orbiting camera, the energy entities (cloud with its net, orb, tendrils) on
 * paper and on the dark paper, the shape morph and the eye states.
 * Check it BEFORE animating a new piece (hands, limbs, head traits, line weight).
 * Render a still: npx remotion still src/clideo/index.ts spotink-sheet out.png --props=<plan with durationInSeconds> --frame=12
 */
import React, { useCallback } from "react";
import { AbsoluteFill } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { SpotCanvas } from "../components/SpotCanvas";
import { Ctx } from "../lib/anime/surface";
import { P, Poly, ellipse, roundRect, path } from "../lib/anime/geom";
import { Clock, SPOT, Eyes, HandPose, RobotPose, ToolKind, paper, robot, robotRig, setDark, text, line, spot } from "../lib/spotink";
import { ISO, Cam3, box3, cylinder3, slab, floorGrid, drawList, isoText, onFace, facePoly, groundShadow, billboard, camWith, deg } from "../lib/spotink3d";
import { energyCloud, energyOrb, tendril, paperDark, DARK } from "../lib/spotinkEnergy";
import { morphPoly, wiggle } from "../lib/spotinkMotion";

const W = 1080;
const caption = (ctx: Ctx, s: string, x: number, y: number, color: string = SPOT.greyDark) => text(ctx, s, x, y, { size: 19, weight: 700, align: "center", color, track: 0.02 });
const section = (ctx: Ctx, s: string, y: number) => {
  text(ctx, s, 40, y, { size: 22, weight: 900, track: 0.06 });
  ctx.save();
  ctx.strokeStyle = SPOT.ink;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(40 + s.length * 14.5, y - 7);
  ctx.lineTo(W - 40, y - 7);
  ctx.stroke();
  ctx.restore();
};

/** A circular inset that zooms onto a robot's front hand (framed between the wrist and the fingertip / tool tip). */
function handInset(ctx: Ctx, c: Clock, cx: number, cy: number, r: number, hp: HandPose, tool: ToolKind | null, kind: "astra" | "qwen", arm: [number, number], seed: number, toolAng?: number) {
  const pose: RobotPose = { x: 0, y: 0, s: 1, kind, paint: 1, eyes: "open", seed, armF: arm, handF: hp, hold: tool, toolAngF: toolAng, armB: [1.35, 1.5], glint: 0.6 };
  const rg = robotRig(pose);
  const far = tool && rg.toolTipF ? rg.toolTipF : rg.fingerF;
  const pts: P[] = [rg.wristF, far, rg.gripF];
  if (tool && rg.toolTipF) pts.push([2 * rg.gripF[0] - rg.toolTipF[0] * 0.6 - rg.gripF[0] * 0.4, 2 * rg.gripF[1] - rg.toolTipF[1] * 0.6 - rg.gripF[1] * 0.4]);
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
  const at: P = [(x0 + x1) / 2, (y0 + y1) / 2];
  const zoom = Math.min(3.2, (r * (tool ? 2.15 : 1.55)) / (Math.hypot(x1 - x0, y1 - y0) + 30));
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);
  ctx.translate(-at[0], -at[1]);
  robot(ctx, c, pose);
  ctx.restore();
  line(ctx, c, ellipse(cx, cy, r, r, 48), seed + 900, { w: 3.6, closed: true });
}

function isoRoom(ctx: Ctx, c: Clock, cm: Cam3) {
  floorGrid(ctx, cm, { x0: -240, y0: -240, x1: 240, y1: 240, step: 40 });
  const dl = drawList();
  dl.at(cm, [0, 0, 40], () => {
    groundShadow(ctx, cm, 0, 0, 140, 64);
    slab(ctx, c, cm, { x: -64, y: -36, z: 0, w: 128, d: 72, h: 14, seed: 11, bevel: 6 });
    cylinder3(ctx, c, cm, { x: 0, y: 0, z: 14, r: 20, h: 66, seed: 12 });
    slab(ctx, c, cm, { x: -150, y: -58, z: 80, w: 300, d: 116, h: 18, seed: 13, bevel: 7 });
    slab(ctx, c, cm, { x: -132, y: -46, z: 98, w: 264, d: 92, h: 10, r: 30, seed: 14, spot: { face: "top", color: SPOT.qwenLight, alpha: 0.9 } });
  });
  const monitor = (x: number, y: number, seed: number, color: string, label: string) => {
    dl.at(cm, [x, y, 60], () => {
      cylinder3(ctx, c, cm, { x, y, z: 0, r: 8, h: 130, seed });
      const m = box3(ctx, c, cm, { x: x - 50, y: y - 8, z: 130, w: 100, d: 16, h: 70, r: 4, seed: seed + 1, spot: { face: "+y", color, alpha: 0.95 } });
      const f = m.faces["+y"]!;
      onFace(ctx, cm, f, () => {
        ctx.fillStyle = "#fff";
        for (let i = 0; i < 5; i++) {
          const hgt = 10 + ((i * 37 + seed * 13) % 30) + 6 * Math.sin(c.t * 3 + i);
          ctx.fillRect(14 + i * 15, 60 - hgt, 9, hgt);
        }
      });
      line(ctx, c, facePoly(cm, f, [[8, 8], [92, 8], [92, 63], [8, 63]]), seed + 5, { w: 1.5, closed: true, color: "#fff" });
      isoText(ctx, cm, f, label, 50, 20, { size: 10, color: "#fff", align: "center", mono: true });
    });
  };
  monitor(-190, 130, 21, SPOT.astra, "WEIGHTS");
  monitor(190, -150, 31, SPOT.qwen, "LOSS");
  const bb = billboard(cm, [30, 125, 0]);
  const s = 0.36 * bb.s;
  dl.add(bb.depth, () =>
    robot(ctx, c, { x: bb.x, y: bb.y - 108 * s, s, kind: "astra", paint: 1, eyes: "focus", lookX: -1, seed: 61, armF: [Math.PI - 0.8, Math.PI + 0.25], hold: "scalpel", armB: [1.35, 1.5] }),
  );
  dl.flush();
}

const CIRCLE: Poly = ellipse(0, 0, 52, 52, 48);
const STAR: Poly = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 26 : 62;
  return [Math.cos(a) * r, Math.sin(a) * r] as P;
});
const SCREEN: Poly = roundRect(-62, -42, 124, 84, 18, 6);

export const Reel: React.FC<CaptionTrackVideoProps> = () => {
  const paint = useCallback((ctx: Ctx, c: Clock, w: number, h: number) => {
    paper(ctx, w, h);
    text(ctx, "SPOT INK v2 — rig sheet", 40, 64, { size: 40, weight: 900 });
    text(ctx, "spotink · spotink3d · spotinkEnergy · spotinkMotion", 40, 96, { size: 20, weight: 700, color: SPOT.greyDark });

    // ---- A. the robots, ink only and painted
    const hy = 452, rs = 0.74;
    robot(ctx, c, { x: 140, y: hy, s: rs, kind: "astra", paint: 0, eyes: "open", seed: 1, legs: [0.08, -0.08] });
    robot(ctx, c, { x: 405, y: hy, s: rs, kind: "astra", paint: 1, eyes: "focus", lookX: -1, seed: 2, armF: [Math.PI - 0.75, Math.PI + 0.2], hold: "scalpel", armB: [1.2, 1.55], holdB: "probe", legs: [0.16, -0.12], lean: 0.06 });
    robot(ctx, c, { x: 675, y: hy, s: rs, kind: "qwen", paint: 0, eyes: "wide", seed: 3, armF: [Math.PI + 0.55, Math.PI + 0.3], handF: "point", legs: [0.1, -0.1], flip: true, lean: -0.05 });
    robot(ctx, c, { x: 940, y: hy, s: rs, kind: "qwen", paint: 1, eyes: "happy", seed: 4, armF: [2.3, Math.PI - 0.25], hold: "wrench", toolAngF: Math.PI / 2 - 0.35, legs: [0.22, -0.18], lid: 0.6, headTilt: 0.08, antenna: wiggle(c.t, 1.2, 4) * 0.2 });
    caption(ctx, "astra · ink only", 140, 580);
    caption(ctx, "astra · painted · tools", 405, 580);
    caption(ctx, "qwen · ink only · point", 675, 580);
    caption(ctx, "qwen · painted · lid open", 935, 580);

    // ---- B. hands
    section(ctx, "HANDS", 628);
    const hpRow: [HandPose, string][] = [["open", "open"], ["fist", "fist"], ["point", "point"], ["grip", "grip"]];
    hpRow.forEach(([hp, name], i) => {
      const cx = 140 + i * 267;
      handInset(ctx, c, cx, 730, 84, hp, null, i % 2 ? "qwen" : "astra", [2.6, Math.PI - 0.15], 70 + i);
      caption(ctx, name, cx, 840);
    });

    // ---- C. tools in the grip
    section(ctx, "TOOLS IN THE GRIP  (palm → tool → fingers → thumb)", 884);
    const tools: [ToolKind, string][] = [["scalpel", "scalpel"], ["probe", "probe · needles"], ["wrench", "wrench"]];
    tools.forEach(([tk, name], i) => {
      const cx = 180 + i * 360;
      handInset(ctx, c, cx, 990, 92, "grip", tk, "astra", [2.6, Math.PI - 0.15], 80 + i, tk === "wrench" ? Math.PI / 2 - 0.35 : undefined);
      caption(ctx, name, cx, 1106);
    });

    // ---- D. iso room under an orbiting camera + the dark paper
    section(ctx, "3D · ORBIT CAMERA", 1150);
    const cm = camWith(ISO, { cx: 310, cy: 1352, zoom: 0.74, yaw: ISO.yaw + Math.sin(c.t * 1.2) * deg(28) });
    isoRoom(ctx, c, cm);
    caption(ctx, "box3 · slab · cylinder3 · isoText · drawList", 300, 1478);
    const dx = 620, dy = 1172, dw = 420, dh = 300;
    ctx.save();
    const frame = roundRect(dx, dy, dw, dh, 22, 6);
    ctx.clip(path(frame));
    ctx.translate(dx, dy);
    paperDark(ctx, dw, dh, 3);
    const dst = energyCloud(ctx, c, { cx: 280, cy: 150, rx: 120, ry: 92, color: SPOT.qwen, seed: 27, density: 0.6, hot: [2, 7], hotK: 1 });
    const dorb = energyOrb(ctx, c, { cx: 90, cy: 150, r: 56, color: SPOT.astra, seed: 33, rings: 60 });
    tendril(ctx, c, [dorb.cx + dorb.r, dorb.cy], dst.nodes[2], { color: SPOT.astra, seed: 9, bow: -20, amp: 8, width: 2 });
    text(ctx, "paperDark · inside the machine", dw / 2, dh - 20, { size: 17, weight: 800, color: DARK.chalk, align: "center" });
    ctx.restore();
    setDark(ctx, false); // back to light-paper mode for the helpers below
    line(ctx, c, frame, 991, { w: 3.6, closed: true });

    // ---- E. the energy entities on paper
    section(ctx, "ENERGY · cloud (patient) · orb (editor) · tendrils", 1520);
    const HOT = [3, 9, 14];
    const st = energyCloud(ctx, c, { cx: 740, cy: 1650, rx: 270, ry: 108, color: SPOT.qwen, seed: 17, hot: HOT, hotColor: SPOT.astra, hotK: 1, order: 0 });
    const orb = energyOrb(ctx, c, { cx: 190, cy: 1650, r: 92, color: SPOT.astra, seed: 31 });
    HOT.forEach((i, j) => tendril(ctx, c, [orb.cx + orb.r * 0.9, orb.cy - 26 + j * 26], st.nodes[i], { color: SPOT.astra, seed: 50 + j, bow: -30 + j * 30, amp: 11, width: 2.2 }));

    // ---- F. morph + eyes
    section(ctx, "MORPH  ·  EYES", 1792);
    [0, 0.25, 0.5, 0.75, 1].forEach((k, i) => {
      const u = k * 2;
      const shape = u <= 1 ? morphPoly(CIRCLE, STAR, u) : morphPoly(STAR, SCREEN, u - 1);
      const x = 70 + i * 104, y = 1860;
      const pts = shape.map(([px, py]) => [x + px * 0.62, y + py * 0.62] as P);
      spot(ctx, c, pts, i % 2 ? SPOT.qwen : SPOT.astra, 300 + i, { off: [3, 3] });
      line(ctx, c, pts, 310 + i, { w: 3, closed: true });
    });
    const eyes: Eyes[] = ["open", "focus", "wide", "blink", "happy", "spiral", "closed"];
    eyes.forEach((e, i) => {
      const x = 600 + i * 72, y = 1858, s = 0.34;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 40, y - 40, 80, 64);
      ctx.clip();
      robot(ctx, c, { x, y: y + 232 * s, s, kind: i % 2 ? "qwen" : "astra", paint: 1, eyes: e, seed: 120 + i, shadow: false });
      ctx.restore();
      caption(ctx, e, x, 1906);
    });
  }, []);
  return (
    <AbsoluteFill style={{ background: SPOT.paper }}>
      <SpotCanvas height={1920} paint={paint} />
    </AbsoluteFill>
  );
};
