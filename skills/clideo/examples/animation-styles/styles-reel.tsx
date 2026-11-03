/**
 * The eight drawing styles as split-screen b-roll in a real reel (the "calendário 2030" take): one style per
 * 3.5 s section. Paper looks (cut paper, crosshatch, riso, sketchbook, isometric light) are taped sheets over
 * the blurred room (PaperCard); dark looks (math, pixel, isometric dark) fill the panel band.
 * Panels: each style's demo (`animate/styles/<style>/demo`, `clideo animate export`) cropped to its middle band
 * 1080×527 → 1230×600 (`public/clideo/styles-reel/<style>.mp4`). Render: clideo render styles-reel <plan> out.mp4.
 */
import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, useCurrentFrame } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { PaperCard } from "../components/PaperCard";
import { PanelRenderer, SpeakerStage } from "../components/SpeakerStage";
import { resolveAsset } from "../lib/resolveAsset";
import { StageGeometry, StageSegment } from "../lib/stage";

const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const TAKE = "clideo/calendario-2030/cut_video_v3.mp4";
const START = 8.7; // where the take is talking continuously
const SECTION = 3.5;
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

const GEO: StageGeometry = {
  width: 1080, height: 1920, face: { x: 480, y: 790, top: 300, bottom: 1040 }, seamY: 1040, fadePx: 230,
  headGap: -265, transitionMs: 450, chinGap: 10, splitCaptionTop: 640, captionRoom: 80,
};

const STYLES: { id: string; label: string; paper: boolean }[] = [
  { id: "sketchbook", label: "sketchbook", paper: true },
  { id: "crosshatch", label: "crosshatch", paper: true },
  { id: "cut-paper", label: "cut paper", paper: true },
  { id: "riso", label: "riso print", paper: true },
  { id: "math", label: "math", paper: false },
  { id: "pixel", label: "pixel", paper: false },
  { id: "isometric", label: "isometric", paper: true },
  { id: "isometric-dark", label: "isometric dark", paper: false },
];

const Room: React.FC = () => (
  <OffthreadVideo src={resolveAsset(TAKE)} muted startFrom={f(START)}
    style={{ position: "absolute", width: 1080, height: 1920, top: -300, objectFit: "cover", transform: "scale(1.35)", filter: "blur(30px) brightness(0.55) saturate(0.9)" }} />
);

const Label: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", left: 110, top: 868, padding: "10px 22px", borderRadius: 999, background: "#E86E2C", color: "#fff",
    fontFamily: SANS, fontWeight: 700, fontSize: 34, letterSpacing: -0.5, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>{text}</div>
);

const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, 2, f(0.4)], [0.8, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return <AbsoluteFill style={{ background: "#fff", opacity: o }} />;
};

const panelFor = (s: (typeof STYLES)[number]): PanelRenderer => {
  const P: PanelRenderer = () => (
    <AbsoluteFill>
      <Room />
      {s.paper ? (
        <PaperCard src={`clideo/styles-reel/${s.id}.mp4`} enterS={0.35} />
      ) : (
        <OffthreadVideo src={resolveAsset(`clideo/styles-reel/${s.id}.mp4`)} muted
          style={{ position: "absolute", left: 40, top: 432, width: 1000, height: 488, borderRadius: 26, objectFit: "cover", boxShadow: "0 26px 60px rgba(0,0,0,0.55)" }} />
      )}
      <Label text={s.label} />
      <Flash />
    </AbsoluteFill>
  );
  return P;
};

const SEGMENTS: StageSegment[] = STYLES.map((s, i) => ({ fromMs: i * SECTION * 1000, mode: "split", panel: s.id, enter: i ? "cut" : undefined }));
const PANELS: Record<string, PanelRenderer> = Object.fromEntries(STYLES.map((s) => [s.id, panelFor(s)]));

export const Reel: React.FC<CaptionTrackVideoProps> = () => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <Sequence from={-f(START)} layout="none">
      <SpeakerStage src={TAKE} segments={SEGMENTS.map((g) => ({ ...g, fromMs: g.fromMs + START * 1000 }))} geometry={GEO} panels={PANELS} />
    </Sequence>
  </AbsoluteFill>
);

export const DURATION_S = STYLES.length * SECTION;
