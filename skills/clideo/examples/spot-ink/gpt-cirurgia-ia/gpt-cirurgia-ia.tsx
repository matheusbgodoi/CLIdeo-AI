/**
 * Reel "O GPT fez uma cirurgia em outra IA" — v2 (Matheus, 2026-11-03, after his notes on v1):
 * - cut v2 (artifacts/cuts_v2.json): every pause compressed to ~0.09 s, 40.30 s (v1 43.30 s), never sped up;
 * - the speaker always in the lower half (split from the first frame), face inside the Reels safe zone
 *   (hair tucked under the sheet ~900, eyes ~1215, chin ~1495) and never under a caption;
 * - punch captions (Big Shoulders Black + Akira highlights in the UNO-card blue), bottom-anchored at y 1050;
 * - a drawn hook panel, isometric 3D Spot Ink scenes with ease-and-whizz cameras and morphs (scenes/*.ts),
 *   ScalpelTitle on "os pesos…", ImpactTitle on "É insano isso", Screen3D cameras over the real article.
 * Face at zoom 1 (cover 1080x1920): hair 420, eyes 780, nose 865, chin 1060.
 */
import React, { useCallback } from "react";
import { AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, useCurrentFrame } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { ImpactTitle } from "../components/ImpactTitle";
import { CaptionTrack } from "../components/CaptionTrack";
import { PunchCaptions } from "../components/PunchCaptions";
import { ScalpelTitle } from "../components/ScalpelTitle";
import { Screen3D } from "../components/Screen3D";
import { SpotCanvas } from "../components/SpotCanvas";
import { PanelRenderer, SpeakerStage } from "../components/SpeakerStage";
import { Ctx } from "../lib/anime/surface";
import { Poly, roundRect, path } from "../lib/anime/geom";
import { resolveAsset } from "../lib/resolveAsset";
import { Clock, SPOT, clamp01, hatch, line, paper, partial, pop, spot, stamp, text } from "../lib/spotink";
import { StageGeometry, StageSegment } from "../lib/stage";
import { CARDS, HIDE } from "./gpt-cirurgia-ia/captions";
import * as Hook from "./gpt-cirurgia-ia/scenes/hook";
import * as Cirurgia from "./gpt-cirurgia-ia/scenes/cirurgia";
import * as Dentro from "./gpt-cirurgia-ia/scenes/dentro";
import * as Grafico from "./gpt-cirurgia-ia/scenes/grafico";
import * as Fonte from "./gpt-cirurgia-ia/scenes/fonte";
import * as Evolucao from "./gpt-cirurgia-ia/scenes/evolucao";

const A = (f: string) => `clideo/gpt-cirurgia-ia/${f}`;
const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const outExpo = Easing.bezier(0.16, 1, 0.3, 1);
const BLUE = "#1F5BFF";

const GEO: StageGeometry = {
  width: 1080,
  height: 1920,
  face: { x: 540, y: 865, top: 420, bottom: 1060 },
  seamY: 1060,
  fadePx: 40,
  headGap: -205, // zoom 1: face centre 1300, hair 855 (under the sheet), eyes ~1215, chin ~1495
  transitionMs: 450,
  chinGap: 10,
  splitCaptionTop: 640,
  captionRoom: 80,
};
const CAPTION_BASELINE = 1050;
const SHEET_EDGE = 902;

/** Cut v2 times (s). Jump cuts inside blocks: 9.50, 28.73, 30.44, 34.82. */
export const T = {
  avengers: 3.44,
  alone: 5.85,
  mit: 6.83,
  mitWord: 7.64,
  cirurgia: 8.4,
  jump1: 9.5,
  title: 14.11,
  dentro: 16.79,
  grafico: 20.21,
  seis: 26.39,
  jump2: 28.73,
  insano: 29.23,
  inicial: 30.23,
  jump3: 30.44,
  experimento: 31.0,
  fonte: 32.56,
  jump4: 34.82,
  evolucao: 36.92,
  end: 40.3,
};

const S = (fromS: number, panel: string, zoom = 1): StageSegment => ({ fromMs: fromS * 1000, mode: "split", panel, zoom, enter: "cut" });
const SEGMENTS: StageSegment[] = [
  S(0, "hook"),
  S(T.avengers, "avengers"),
  S(T.mit, "mit"),
  S(T.cirurgia, "cirurgia"),
  S(T.jump1, "cirurgia", 1.05),
  S(T.title, "cirurgia", 1.0),
  S(T.dentro, "dentro"),
  S(T.grafico, "grafico"),
  S(T.seis, "grafico", 1.05),
  S(T.jump2, "grafico", 1.0),
  S(T.inicial, "inicial"),
  S(T.jump3, "inicial", 1.05),
  S(T.fonte, "fonte"),
  S(T.jump4, "fonte", 1.05),
  S(T.evolucao, "evolucao"),
];

// ---------------------------------------------------------------- the sheet and panel entrance

const edgeY = (x: number) => SHEET_EDGE + Math.sin(x * 0.013) * 4 + Math.sin(x * 0.041 + 1) * 2;
const EDGE: Poly = Array.from({ length: 93 }, (_, i) => [i * 12 - 6, edgeY(i * 12 - 6)] as [number, number]);
const sheetPath = () => {
  const p = new Path2D();
  p.moveTo(-10, -10);
  p.lineTo(1090, -10);
  for (let i = EDGE.length - 1; i >= 0; i--) p.lineTo(EDGE[i][0], EDGE[i][1]);
  p.closePath();
  return p;
};
function sheetUnder(ctx: Ctx, w: number, dark: boolean) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = dark ? "#0E1020" : SPOT.paper;
  ctx.fill(sheetPath());
  ctx.restore();
  if (!dark) {
    ctx.save();
    ctx.clip(sheetPath());
    paper(ctx, w, SHEET_EDGE + 12);
    ctx.restore();
  }
}
function sheetEdgeLine(ctx: Ctx, c: Clock, dark: boolean) {
  line(ctx, c, EDGE, 901, { w: 5, taper: false, color: dark ? "#E9ECFF" : SPOT.ink });
}

/** Panel entrance: a fast zoom-through (scale 1.18 -> 1, blur 14 -> 0, 0.26 s, ease-out expo) with a 2-frame flash. */
const Enter: React.FC<{ children: React.ReactNode; flash?: number }> = ({ children, flash = 0.85 }) => {
  const frame = useCurrentFrame();
  const k = interpolate(frame, [0, f(0.26)], [0, 1], { extrapolateRight: "clamp", easing: outExpo });
  const fl = interpolate(frame, [0, 1, 4], [flash, flash * 0.6, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${1.18 - 0.18 * k})`, transformOrigin: "540px 620px", filter: k < 0.98 ? `blur(${(1 - k) * 14}px)` : undefined }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ background: "#fff", opacity: fl }} />
    </AbsoluteFill>
  );
};

interface SceneModule {
  DURATION: number;
  DARK?: boolean;
  paint: (ctx: Ctx, c: Clock, w: number, h: number) => void;
}
const inkPanel = (scene: SceneModule): PanelRenderer => {
  const dark = !!scene.DARK;
  const Panel: PanelRenderer = () => {
    const paint = useCallback((ctx: Ctx, c: Clock, w: number, h: number) => {
      sheetUnder(ctx, w, dark);
      ctx.save();
      ctx.clip(sheetPath());
      scene.paint(ctx, c, w, h);
      ctx.restore();
      sheetEdgeLine(ctx, c, dark);
    }, []);
    return (
      <Enter>
        <SpotCanvas height={1000} paint={paint} />
      </Enter>
    );
  };
  return Panel;
};

/** Paper sheet with a real page filmed by the Screen3D camera; optional ink overlay (stamps). */
const pagePanel = (props: React.ComponentProps<typeof Screen3D>, overlay?: (ctx: Ctx, c: Clock) => void): PanelRenderer => {
  const Panel: PanelRenderer = () => {
    const under = useCallback((ctx: Ctx, c: Clock, w: number) => sheetUnder(ctx, w, false), []);
    const top = useCallback((ctx: Ctx, c: Clock) => {
      if (overlay) {
        ctx.save();
        ctx.clip(sheetPath());
        overlay(ctx, c);
        ctx.restore();
      }
      sheetEdgeLine(ctx, c, false);
    }, []);
    return (
      <Enter>
        <SpotCanvas height={1000} paint={under} />
        <AbsoluteFill style={{ clipPath: `inset(0 0 ${GEO.seamY - SHEET_EDGE + 4}px 0)` }}>
          <AbsoluteFill style={{ transform: "translateY(-300px)" }}>
            <Screen3D {...props} />
          </AbsoluteFill>
        </AbsoluteFill>
        <SpotCanvas height={1000} paint={top} />
      </Enter>
    );
  };
  return Panel;
};

// ---------------------------------------------------------------- real footage panels

const AV_H = Math.round(1080 / (3816 / 1596)); // letterbox removed: 3816x1596 -> 1080x452
const Film: React.FC<{ src: string; atS: number; w: number; h: number; zoom?: number; fx?: number; blur?: boolean; style?: React.CSSProperties }> = ({ src, atS, w, h, zoom = 1, fx = 0.5, blur, style }) => {
  const scale = Math.max(w / 3816, h / 1596) * zoom;
  return (
    <div style={{ position: "absolute", width: w, height: h, overflow: "hidden", ...style }}>
      <OffthreadVideo src={resolveAsset(A(src))} muted startFrom={f(atS)}
        style={{ position: "absolute", width: 3840 * scale, height: 2160 * scale, left: Math.min(0, Math.max(w - 3840 * scale, w / 2 - 3840 * scale * fx)), top: (h - 2160 * scale) / 2, filter: blur ? "blur(30px) brightness(0.5)" : undefined }} />
    </div>
  );
};

/** "Cara, isso foi muito tipo Vingadores Era de Ultron": the lab, Tony and Bruce in front of the two holograms. */
const AvengersPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [0, f(T.alone - T.avengers)], [1, 1.04], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  return (
    <Enter>
      <AbsoluteFill style={{ background: "#000" }}>
        <Film src="avengers/avengers-wide.mp4" atS={0.3} w={1080} h={1060} blur />
        <Film src="avengers/avengers-wide.mp4" atS={0.3} w={1080} h={AV_H + 70} zoom={z} style={{ top: 392 }} />
      </AbsoluteFill>
    </Enter>
  );
};

/** The same lab shot grows to full screen on the music's section change: Tony, Bruce and both AIs (no close-up). */
const WideAlone: React.FC = () => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 7], [0, 1], { extrapolateRight: "clamp", easing: outExpo });
  const push = interpolate(frame, [0, f(T.mit - T.alone)], [1.0, 1.05]);
  const at = 0.3 + (T.alone - T.avengers);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Film src="avengers/avengers-wide.mp4" atS={at} w={1080} h={1920} blur />
      <Film src="avengers/avengers-wide.mp4" atS={at} w={1080} h={Math.round(452 + 380 * p)} zoom={push} fx={0.6}
        style={{ top: Math.round(392 + 60 * p), boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }} />
    </AbsoluteFill>
  );
};

const TITLE_IMG = { src: A("sources/article-title.png"), imageSize: { w: 1712, h: 880 } };
// MIT logo (official vector, 2023): seven bars in a 1473 x 829 box (viewBox origin 98.44, 105.32).
const MIT_BARS: [number, number, number, number][] = [
  [160, 159.25, 160, 720], [400, 159.25, 160, 560], [640, 159.25, 160, 720], [880, 159.25, 160, 160],
  [880, 399.25, 160, 480], [1120, 159.25, 400, 160], [1120, 399.25, 160, 480],
];
/** The MIT logo drawn in Spot Ink on a taped sticker: bars inked one by one, then the MIT red painted in. */
function mitSketch(ctx: Ctx, c: Clock, cx: number, cy: number, width: number, t0: number) {
  const t = c.t - t0;
  if (t < 0) return;
  const s = width / 1473, h = 829 * s;
  const k = clamp01(t / 0.12);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.05 - 0.05 * k);
  ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k);
  const card = roundRect(-width / 2 - 34, -h / 2 - 30, width + 68, h + 92, 14, 6);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#fff";
  ctx.fill(path(card));
  ctx.restore();
  line(ctx, c, card, 711, { w: 3.6, closed: true });
  MIT_BARS.forEach(([x, y, w, hh], i) => {
    const bx = (x - 98.44) * s - width / 2, by = (y - 105.32) * s - h / 2, bw = w * s, bh = hh * s;
    const poly: Poly = [[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]];
    const draw = clamp01((t - 0.04 - i * 0.045) / 0.16);
    const fill = clamp01((t - 0.3 - i * 0.02) / 0.12);
    if (fill > 0) spot(ctx, c, poly, "#A31F34", 720 + i, { alpha: fill, off: [4, 3] });
    if (fill > 0.5) hatch(ctx, poly, { alpha: 0.25 * fill, gap: 7 });
    if (draw > 0) line(ctx, c, partial(poly, draw, true), 730 + i, { w: 3.4, taper: false });
  });
  text(ctx, "MIT CSAIL", 0, h / 2 + 46, { size: 26, weight: 900, align: "center", alpha: clamp01((t - 0.42) / 0.15), track: 0.08 });
  ctx.restore();
}
const MIT_AT = 7.64 - T.mit; // "MIT"
const PESQ_AT = 6.98 - T.mit; // "Pesquisadores"
const MitPanel = pagePanel(
  {
    ...TITLE_IMG,
    frame: "browser",
    background: SPOT.paper,
    accent: BLUE,
    dof: 4,
    keys: [
      { atS: 0, fx: 0.42, fy: 0.5, zoom: 1.2, rx: 30, ry: 16, rz: -4 },
      { atS: PESQ_AT + 0.3, fx: 0.16, fy: 0.78, zoom: 2.7, rx: 6, ry: 6, rz: 0, ease: "expoOut" },
      { atS: MIT_AT - 0.02, fx: 0.18, fy: 0.78, zoom: 2.75, ease: "linear" },
      { atS: MIT_AT + 0.32, fx: 0.33, fy: 0.78, zoom: 2.2, rx: 4, ry: -8, ease: "whizz" },
      { atS: 1.57, fx: 0.34, fy: 0.78, zoom: 2.25, ease: "linear" },
    ],
    highlights: [
      { atS: PESQ_AT + 0.22, x: 92, y: 586, w: 180, h: 40, kind: "underline", color: BLUE, drawS: 0.12 },
      { atS: PESQ_AT + 0.32, x: 92, y: 637, w: 170, h: 40, kind: "underline", color: BLUE, drawS: 0.12 },
      { atS: PESQ_AT + 0.42, x: 92, y: 688, w: 145, h: 40, kind: "underline", color: BLUE, drawS: 0.12 },
      { atS: PESQ_AT + 0.52, x: 92, y: 739, w: 185, h: 40, kind: "underline", color: BLUE, drawS: 0.12 },
      { atS: MIT_AT + 0.08, x: 596, y: 576, w: 150, h: 212, kind: "circle", color: "#A31F34", drawS: 0.28 },
    ],
  },
  (ctx, c) => mitSketch(ctx, c, 812, 560, 250, MIT_AT),
);
const SparksPanel = pagePanel(
  {
    ...TITLE_IMG,
    frame: "browser",
    background: SPOT.paper,
    accent: BLUE,
    dof: 5,
    keys: [
      { atS: 0, fx: 0.2, fy: 0.13, zoom: 2.6, rx: 18, ry: 14, rz: -3 },
      { atS: 0.5, fx: 0.24, fy: 0.15, zoom: 2.3, rx: 6, ry: 4, rz: 0, ease: "expoOut" },
      { atS: 0.95, fx: 0.5, fy: 0.42, zoom: 1.15, rx: 14, ry: -12, rz: 2, ease: "whizz" },
      { atS: 2.33, fx: 0.5, fy: 0.45, zoom: 1.08, ease: "linear" },
    ],
    highlights: [{ atS: 0.12, x: 92, y: 96, w: 255, h: 70, kind: "circle", color: SPOT.qwen, drawS: 0.32 }],
  },
  (ctx, c) => {
    const a = T.experimento - T.inicial - 0.06;
    const out = clamp01((c.t - 1.62) / 0.16);
    if (out < 1) stamp(ctx, c, "EXPERIMENTO INICIAL", 640, 770, { k: pop(c.t, a, 0.26) * (1 - out), size: 38, color: SPOT.qwen, rot: -0.06 });
  },
);

// ---------------------------------------------------------------- assembly

const PANELS: Record<string, PanelRenderer> = {
  hook: inkPanel(Hook),
  avengers: AvengersPanel,
  mit: MitPanel,
  cirurgia: inkPanel(Cirurgia),
  dentro: inkPanel(Dentro),
  grafico: inkPanel(Grafico),
  inicial: SparksPanel,
  fonte: inkPanel(Fonte),
  evolucao: inkPanel(Evolucao),
};

const FilmLook: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 60%, transparent 62%, rgba(0,0,0,0.28) 100%)" }} />
      <svg width={1080} height={1920} style={{ position: "absolute", opacity: 0.05, mixBlendMode: "overlay" }}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency={0.9} numOctaves={2} seed={frame % 24} stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

const Window: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => (
  <Sequence from={f(from)} durationInFrames={f(to) - f(from)} layout="none">{children}</Sequence>
);

const SafeZones: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 420, background: "rgba(255,0,60,0.25)" }} />
    <div style={{ position: "absolute", left: 0, top: 1500, width: 1080, height: 420, background: "rgba(255,0,60,0.25)" }} />
    <div style={{ position: "absolute", left: 840, top: 1100, width: 240, height: 400, background: "rgba(255,0,60,0.25)" }} />
  </AbsoluteFill>
);

/** His CRIAs track with the contrast outline; hidden under the titles, the film alone and the four cartoon moments. */
const CRIAS_HIDE: [number, number][] = [...HIDE, ...CARDS.map((c) => [c.start, c.end] as [number, number])];
const CriasCaptions: React.FC<CaptionTrackVideoProps> = (props) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const ms = t * 1000;
  const headlineVisible = props.openingHook && ms >= (props.openingHook.startMs ?? 0) && ms < (props.openingHook.endMs ?? 3000);
  const hidden = CRIAS_HIDE.some(([a, b]) => t >= a && t < b);
  return (
    <AbsoluteFill style={{ opacity: hidden && !headlineVisible ? 0 : 1 }}>
      <CaptionTrack {...props} showSafeZones={false} shadow contrast="outline"
        anchor={{ baselineY: CAPTION_BASELINE, minTopAt: (ms) => (ms / 1000 >= 38.0 ? 640 : 905) }} />
    </AbsoluteFill>
  );
};

export const Reel: React.FC<CaptionTrackVideoProps> = (props) => {
  const punchHide: [number, number][] = props.openingHook
    ? [...HIDE, [(props.openingHook.startMs ?? 0) / 1000, (props.openingHook.endMs ?? 3000) / 1000]]
    : HIDE;
  return (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <SpeakerStage src={props.videoSrc ?? A("cut_video.mp4")} segments={SEGMENTS} geometry={GEO} panels={PANELS} />
    <Window from={T.alone} to={T.mit}><WideAlone /></Window>
    <Window from={T.title} to={T.dentro}>
      <ScalpelTitle word="PESOS" wordAtS={14.42 - T.title} sub="os neurônios da IA" subAtS={15.62 - T.title} cutAtS={2.0} durationS={T.dentro - T.title} accent={BLUE} size={300} centerY={720} />
    </Window>
    <Window from={T.insano} to={T.inicial}>
      <ImpactTitle pre="É" preAtS={29.28 - T.insano} word="INSANO" wordAtS={29.4 - T.insano} post="ISSO" postAtS={29.88 - T.insano} durationS={T.inicial - T.insano} accent={BLUE} centerY={720} focusY={1300} />
    </Window>
    <FilmLook />
    <CriasCaptions {...props} />
    <PunchCaptions cards={CARDS} hide={punchHide} baselineY={CAPTION_BASELINE} accent={BLUE} />
    {props.showSafeZones ? <SafeZones /> : null}
  </AbsoluteFill>
  );
};

export const STAGE_SEGMENTS = SEGMENTS;
