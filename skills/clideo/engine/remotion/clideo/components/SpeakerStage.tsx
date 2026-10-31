import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { resolveAsset } from "../lib/resolveAsset";
import { StageGeometry, StageSegment, poseAt } from "../lib/stage";

/**
 * Talking-head stage with a split-screen top panel.
 *
 * The speaker video is transformed around the measured face (zoom + vertical
 * move); in split segments a top panel slides down from the top edge and fades
 * into the speaker through a vertical gradient (`fadePx`). Panel content comes
 * from `panels[segment.panel]` and is mounted for that segment only (kept for
 * the exit slide). A new panel inside a continuous split enters with a short
 * rise + fade.
 */
export type PanelRenderer = React.FC<{ durationInFrames: number; height: number }>;

const ENTER_S = 0.35;

const PanelContent: React.FC<{ Panel: PanelRenderer; durationInFrames: number; height: number; animateIn: boolean }> = ({
  Panel,
  durationInFrames,
  height,
  animateIn,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = animateIn
    ? interpolate(frame, [0, ENTER_S * fps], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.16, 1, 0.3, 1),
      })
    : 1;
  return (
    <AbsoluteFill style={{ opacity: p, transform: `translateY(${(1 - p) * 60}px) scale(${1.03 - 0.03 * p})` }}>
      <Panel durationInFrames={durationInFrames} height={height} />
    </AbsoluteFill>
  );
};

export const SpeakerStage: React.FC<{
  src: string;
  segments: StageSegment[];
  geometry: StageGeometry;
  panels: Record<string, PanelRenderer>;
}> = ({ src, segments, geometry: g, panels }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tMs = (frame / fps) * 1000;
  const pose = poseAt(segments, tMs, g);
  const toFrame = (ms: number) => Math.round((ms / 1000) * fps);
  const endMs = (i: number) => (i + 1 < segments.length ? segments[i + 1].fromMs : Number.POSITIVE_INFINITY);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo
        src={resolveAsset(src)}
        muted
        style={{
          position: "absolute",
          width,
          height,
          objectFit: "cover",
          transformOrigin: `${g.face.x}px ${g.face.y}px`,
          transform: `translateY(${pose.faceY - g.face.y}px) scale(${pose.zoom})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height: g.seamY,
          overflow: "hidden",
          transform: `translateY(${(pose.panel - 1) * g.seamY}px)`,
          WebkitMaskImage: `linear-gradient(to bottom, black ${g.seamY - g.fadePx}px, transparent ${g.seamY}px)`,
          maskImage: `linear-gradient(to bottom, black ${g.seamY - g.fadePx}px, transparent ${g.seamY}px)`,
        }}
      >
        {segments.map((seg, i) => {
          if (seg.mode !== "split" || !seg.panel || !panels[seg.panel]) return null;
          const prev = segments[i - 1];
          if (prev && prev.mode === "split" && prev.panel === seg.panel) return null; // same mount as before (e.g. a punch-in)
          let last = i;
          while (last + 1 < segments.length && segments[last + 1].mode === "split" && segments[last + 1].panel === seg.panel) last++;
          const exitsToFull = last + 1 < segments.length && segments[last + 1].mode !== "split";
          const end = endMs(last) + (exitsToFull ? g.transitionMs : 0);
          const from = toFrame(seg.fromMs);
          const duration = Number.isFinite(end) ? Math.max(1, toFrame(end) - from) : 10 * fps * 60;
          const animateIn = !!prev && prev.mode === "split" && seg.enter !== "cut";
          return (
            <Sequence key={i} from={from} durationInFrames={duration} layout="none">
              <PanelContent Panel={panels[seg.panel]} durationInFrames={duration} height={g.seamY} animateIn={animateIn} />
            </Sequence>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
