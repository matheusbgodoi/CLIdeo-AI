import React from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import { CamKey, CamPreset, cameraAt, presetKeys } from "../lib/camera3d";
import { ease } from "../lib/easeWizz";
import type { HighlightKind } from "../lib/brollSfx";
import { resolveAsset } from "../lib/resolveAsset";

/**
 * B-roll: a picture (page capture, screenshot, still) on a plane in 3D, filmed by a moving camera — tilts, pushes,
 * whip throws with "ease and wizz" curves, depth of field around the focus, and hand-made highlights that live ON
 * the page (a marker swipe, a drawn box or circle, an underline), so they tilt with it.
 *
 * Coordinates of highlights are picture pixels (`imageSize`). Camera: `keys` (lib/camera3d.ts) or a `preset`.
 * Sound: lib/brollSfx.ts → screen3dCues(keys, highlights) gives the whooshes and marker sounds for the mix.
 */
export interface ScreenHighlight {
  atS: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: HighlightKind;
  color?: string;
  drawS?: number; // how long the stroke takes (default 0.35 s)
}

export interface Screen3DProps {
  src: string;
  imageSize: { w: number; h: number };
  keys?: CamKey[];
  preset?: CamPreset;
  focus?: { fx: number; fy: number };
  zoom?: number;
  highlights?: ScreenHighlight[];
  frame?: "browser" | "plain"; // a browser window around the picture, or the bare picture
  dof?: number; // background blur in px away from the focus (0 = off; default 7)
  perspective?: number; // px; smaller = stronger perspective (default 1500)
  background?: string;
  accent?: string;
  pageTheme?: "light" | "dark"; // dark pages get a marker that lightens (screen) instead of one that darkens (multiply)
}

const BAR = 54; // browser bar height, picture px at width 1440 (scaled with the picture)

const Mark: React.FC<{ h: ScreenHighlight; t: number; s: number; accent: string; dark: boolean }> = ({ h, t, s, accent, dark }) => {
  const p = ease("out", (t - h.atS) / (h.drawS ?? 0.35));
  if (p <= 0) return null;
  const kind = h.kind ?? "marker";
  const x = h.x * s, y = h.y * s, w = h.w * s, hh = h.h * s;
  if (kind === "marker") {
    // a highlighter swipe: slightly taller than the line, a hair tilted, ragged ends, multiplied onto the ink
    return (
      <div
        style={{
          position: "absolute",
          left: x - 6 * s,
          top: y - 4 * s,
          width: (w + 12 * s) * p,
          height: hh + 8 * s,
          background: h.color ?? (dark ? "rgba(255, 200, 40, 0.42)" : "rgba(255, 214, 10, 0.55)"),
          mixBlendMode: dark ? "screen" : "multiply",
          borderRadius: `${4 * s}px ${10 * s}px ${6 * s}px ${12 * s}px`,
          transform: "rotate(-0.8deg)",
          transformOrigin: "left center",
        }}
      />
    );
  }
  const color = h.color ?? accent;
  const sw = Math.max(3, 5 * s);
  if (kind === "underline") {
    return <div style={{ position: "absolute", left: x, top: y + hh + 4 * s, width: w * p, height: sw, borderRadius: sw, background: color }} />;
  }
  // box / circle: a hand-drawn stroke that draws itself (the path overshoots its start like a pen would)
  const pad = 10 * s;
  const W = w + pad * 2, H = hh + pad * 2;
  const d =
    kind === "circle"
      ? `M ${W * 0.55} ${2} C ${W * 1.02} ${0}, ${W + 2} ${H * 0.95}, ${W * 0.5} ${H - 2} C ${-2} ${H * 1.02}, ${-4} ${H * 0.05}, ${W * 0.62} ${6}`
      : `M ${8} ${4} L ${W - 4} ${2} L ${W - 2} ${H - 4} L ${4} ${H - 2} L ${2} ${10} L ${W * 0.2} ${3}`;
  const len = kind === "circle" ? Math.PI * (W + H) * 0.62 : 2 * (W + H) * 1.12;
  return (
    <svg style={{ position: "absolute", left: x - pad, top: y - pad, overflow: "visible" }} width={W} height={H}>
      <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
    </svg>
  );
};

export const Screen3D: React.FC<Screen3DProps> = ({
  src,
  imageSize,
  keys,
  preset = "tilt-in",
  focus,
  zoom,
  highlights = [],
  frame = "browser",
  dof = 7,
  perspective = 1500,
  background = "radial-gradient(120% 90% at 50% 35%, #232a3a 0%, #0b0d14 70%)",
  accent = "#E86E2C",
  pageTheme = "light",
}) => {
  const f = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const t = f / fps;
  const camKeys = keys ?? presetKeys(preset, durationInFrames / fps, focus, zoom);
  const cam = cameraAt(camKeys, t);

  // the plane: picture width = frame width; the browser bar sits above the picture and is part of the plane
  const W = width;
  const s = W / imageSize.w;
  const bar = frame === "browser" ? BAR * (W / 1440) : 0;
  const H = imageSize.h * s + bar;
  const ox = cam.fx * W;
  const oy = bar + cam.fy * imageSize.h * s;
  const planeStyle: React.CSSProperties = {
    position: "absolute",
    left: width / 2 - ox,
    top: height / 2 - oy,
    width: W,
    height: H,
    transformOrigin: `${ox}px ${oy}px`,
    transform: `scale(${cam.zoom}) rotateX(${cam.rx}deg) rotateY(${cam.ry}deg) rotateZ(${cam.rz}deg)`,
    borderRadius: 18 * (W / 1440),
    overflow: "hidden",
    backfaceVisibility: "hidden",
  };

  const page = (
    <>
      {frame === "browser" ? (
        <div style={{ height: bar, background: "#1f2330", display: "flex", alignItems: "center", gap: bar * 0.22, paddingLeft: bar * 0.45 }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
            <div key={c} style={{ width: bar * 0.24, height: bar * 0.24, borderRadius: "50%", background: c }} />
          ))}
          <div style={{ marginLeft: bar * 0.4, height: bar * 0.5, flex: 0.55, borderRadius: bar * 0.25, background: "#2c3142" }} />
        </div>
      ) : null}
      <div style={{ position: "relative", width: W, height: imageSize.h * s }}>
        <Img src={resolveAsset(src)} style={{ position: "absolute", inset: 0, width: W, height: imageSize.h * s }} />
        {highlights.map((h, i) => (
          <Mark key={i} h={h} t={t} s={s} accent={accent} dark={pageTheme === "dark"} />
        ))}
      </div>
    </>
  );

  // depth of field: a blurred copy of the plane under a sharp copy whose mask fades out away from the focus
  const fxp = (ox / W) * 100;
  const fyp = (oy / H) * 100;
  const sharpR = 34 / Math.sqrt(cam.zoom);
  const mask = `radial-gradient(ellipse ${sharpR * 1.6}% ${sharpR * 1.6 * (W / H)}% at ${fxp}% ${fyp}%, #000 45%, transparent 100%)`;

  return (
    <AbsoluteFill style={{ background, overflow: "hidden", perspective, perspectiveOrigin: "50% 50%" }}>
      {/* soft contact shadow under the plane */}
      <div style={{ ...planeStyle, overflow: "visible", background: "transparent", boxShadow: "0 60px 140px rgba(0,0,0,0.55), 0 12px 40px rgba(0,0,0,0.35)" }} />
      {dof > 0 ? <div style={{ ...planeStyle, filter: `blur(${dof}px)`, background: "#fff" }}>{page}</div> : null}
      <div style={{ ...planeStyle, background: "#fff", WebkitMaskImage: dof > 0 ? mask : undefined, maskImage: dof > 0 ? mask : undefined }}>{page}</div>
    </AbsoluteFill>
  );
};
