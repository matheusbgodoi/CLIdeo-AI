/**
 * Rig sheet for the anime cast (approved rig: correction 1 + the hold grips): frame N = panel N.
 * 0 the wave (her and the robot) · 1 a phone held upright in the hand · 2 sitting (hands on the lap; phone) ·
 * 3 the swing · 4 hand studies · 5 lateral contact, both sides · 6 cup lift. Check these BEFORE animating a film.
 */
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { finish } from "../lib/anime/post";
import { Ctx } from "../lib/anime/surface";
import { drawCreator, HerPose, herReach, herBody, waveArm, inHeadSpace, drawArmStudy } from "./keymatic-anime/cast/creator";
import { herFistBumpArm, holdCoffee } from "./keymatic-anime/cast/gestures";
import { drawKeybot, botWaveArm } from "./keymatic-anime/cast/keybot";
import { drawPhoneUp, drawSunhat, drawRope, drawSwingSeat } from "./keymatic-anime/cast/props2";

const face = { lid: 1, mouth: "smile" as const, blush: 0.6 };

function bg(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#f6e2bf");
  g.addColorStop(1, "#e9c79a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function paint(ctx: Ctx, n: number, w: number, h: number, t: number): void {
  bg(ctx, w, h);
  if (n === 0) {
    const p: HerPose = { x: 360, y: 1900, s: 3.4, noLegs: true, face: { ...face, happy: 1, mouth: "grin" }, light: -0.6 };
    p.armR = waveArm(1, t, 1);
    drawCreator(ctx, p);
    drawKeybot(ctx, { x: 860, y: 1880, s: 0.2, happy: 1, armR: botWaveArm(1, t, 1), armRFront: true });
  } else if (n === 1) {
    const p: HerPose = { x: 540, y: 2050, s: 3.6, noLegs: true, face: { ...face, lookY: 0.7, lookX: 0.2 }, nod: 0.6, light: -0.6 };
    p.armL = herReach(p, -1, [600, 1560], { hand: "grip", grip: 280 / 3.6 * 0.5 });
    p.holdL = (c, g) => drawPhoneUp(c, g[0], g[1] - 8, 280 / 3.6, -0.05, 1, true, 6);
    drawCreator(ctx, p);
  } else if (n === 2) {
    const s = 2.3;
    ctx.fillStyle = "#b07a4e";
    ctx.fillRect(40, 1330, 1000, 50);
    ctx.fillStyle = "#8a5638";
    ctx.fillRect(60, 1380, 40, 400);
    ctx.fillRect(980, 1380, 40, 400);
    const a: HerPose = { x: 300, y: 1330 - 30 * s, s, sit: 1, face, light: -0.6, legL: { a: 0.06, b: 0 }, legR: { a: -0.1, b: 0 } };
    a.armL = herReach(a, -1, [255, 1325], { hand: "rest", elbow: "down" });
    a.armR = herReach(a, 1, [345, 1325], { hand: "rest", elbow: "down" });
    drawCreator(ctx, a);
    inHeadSpace(ctx, a, () => drawSunhat(ctx, -0.6));
    const b: HerPose = { x: 780, y: 1330 - 30 * s, s, sit: 1, face: { ...face, lookY: 0.7, mouth: "grin" }, nod: 0.6, light: -0.6, legL: { a: 0.1, b: 0 }, legR: { a: -0.06, b: 0 } };
    b.armL = herReach(b, -1, [790, 1060], { hand: "grip", grip: 130 / s });
    b.holdL = (c, g) => drawPhoneUp(c, g[0], g[1] - 6, 250 / s, -0.06, 1, true, 6);
    b.armR = herReach(b, 1, [860, 1325], { hand: "rest", elbow: "down" });
    drawCreator(ctx, b);
  } else if (n === 3) {
    const s = 1.85;
    const seatY = 1290;
    const ropeX = 250;
    const p: HerPose = { x: 540, y: seatY - 52 * s, s, sit: 1, face: { ...face, calm: 1 }, light: -0.6, legL: { a: 0.1, b: 0 }, legR: { a: -0.18, b: 0 } };
    for (const sd of [-1, 1]) drawRope(ctx, 540 + sd * ropeX, 150, 540 + sd * ropeX, p.y + 34 * s, 7);
    drawSwingSeat(ctx, 540, p.y + 40 * s, 560, -0.6);
    p.armL = herReach(p, -1, [540 - ropeX + 4, p.y - 280 * s], { hand: "grip", front: true, holdAngle: -Math.PI / 2 });
    p.armR = herReach(p, 1, [540 + ropeX - 4, p.y - 280 * s], { hand: "grip", front: true, holdAngle: -Math.PI / 2 });
    drawCreator(ctx, p);
    inHeadSpace(ctx, p, () => drawSunhat(ctx, -0.6));
  } else if (n === 5) {
    for (const [row, amount] of [0, .5, 1].entries()) for (const [col, side] of [[0, -1], [1, 1]] as [number, -1 | 1][]) {
      const p: HerPose = { x: 270 + 540 * col, y: 580 + 620 * row, s: 1.15, noLegs: true, face };
      const target = herBody(p, [side * 140, -73]);
      const arm = herFistBumpArm(p, side, target, amount);
      if (side < 0) p.armL = arm; else p.armR = arm;
      drawCreator(ctx, p);
      ctx.strokeStyle = "#9f5b32"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(target[0], target[1], 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#6b4a38"; ctx.font = "26px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`${side < 0 ? "RIGHT" : "LEFT"} · ${["REST", "APPROACH", "CONTACT"][row]}`, p.x, 48 + 620 * row);
    }
  } else if (n === 6) {
    for (const [row, lift] of [0, .5, 1].entries()) {
      const p = holdCoffee({ x: 500, y: 590 + 620 * row, s: 1.4, noLegs: true, face }, lift, t, lift === 1 ? .7 : 0);
      drawCreator(ctx, p);
      ctx.fillStyle = "#6b4a38"; ctx.font = "26px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(["CUP · REST", "CUP · LIFT", "CUP · LIPS"][row], 540, 48 + 620 * row);
    }
  } else {
    // hand matrix: right hand (screen-left arm) | left hand (screen-right arm), one pose per row — the thumb must sit on
    // the anatomical side in every cell: wave · a phone shown to us · a fist on a rope (thumb closing over the index) ·
    // hanging at rest. Each arm is placed so its HAND lands in the middle of its cell.
    const S = 4;
    const dirA = (x: number): [number, number] => [Math.sin(x), Math.cos(x)];
    const place = (hx: number, hy: number, arm: { a: number; b: number }): [number, number] => {
      const u = dirA(arm.a);
      const f = dirA(arm.a + arm.b);
      return [hx - (u[0] * 82 + f[0] * 85) * S, hy - (u[1] * 82 + f[1] * 85) * S];
    };
    ctx.fillStyle = "#6b4a38";
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RIGHT HAND", 270, 54);
    ctx.fillText("LEFT HAND", 810, 54);
    const cell = (x0: number, y0: number, fn: () => void) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + 6, y0 + 6, 528, 448);
      ctx.clip();
      fn();
      ctx.restore();
      ctx.strokeStyle = "rgba(107,74,56,0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 6, y0 + 6, 528, 448);
    };
    for (const [col, side] of [[0, -1], [1, 1]] as [number, -1 | 1][]) {
      const cx = 270 + col * 540;
      const x0 = col * 540;
      const o = side;
      const wave = { a: o * 1.75, b: o * 1.3 };
      const [wx, wy] = place(cx, 300, wave);
      cell(x0, 80, () => drawArmStudy(ctx, wx, wy, S, { ...wave, hand: "wave" }, side));
      const ph = { a: o * 2.85, b: o * 0.35 };
      const [px, py] = place(cx, 770, ph);
      cell(x0, 540, () => drawArmStudy(ctx, px, py, S, { ...ph, hand: "grip", grip: 150 / S }, side, -0.75, (c, g) => drawPhoneUp(c, g[0], g[1] - 4, 300 / S, 0, 1, true, 6)));
      const rp = { a: o * 2.45, b: o * 0.55 };
      const [rx, ry] = place(cx, 1230, rp);
      // the rope runs through the fist: 3 hand units off the wrist, on the fingertip side
      const wrX = rx + (Math.sin(rp.a) * 82 + Math.sin(rp.a + rp.b) * 74) * S;
      const ropeX = wrX + o * 3 * S;
      cell(x0, 1000, () => {
        drawRope(ctx, ropeX, 1000, ropeX, 1460, 16);
        drawArmStudy(ctx, rx, ry, S, { ...rp, hand: "grip", holdAngle: -Math.PI / 2 }, side);
      });
      const rs = { a: o * -0.05, b: o * 0.12 };
      const [sx, sy] = place(cx, 1700, rs);
      cell(x0, 1460, () => drawArmStudy(ctx, sx, sy, S, { ...rs, hand: "rest" }, side));
    }
  }
}

export const Reel: React.FC<CaptionTrackVideoProps> = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d") as Ctx | null;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    paint(ctx, frame, width, height, frame / fps);
    finish(ctx, { w: width, h: height, frame, fps, bloom: 0.3 });
  }, [frame, fps, width, height]);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <canvas ref={ref} width={width} height={height} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};
