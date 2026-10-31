import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo } from "remotion";
import { CaptionTrack, CaptionTrackProps } from "./components/CaptionTrack";
import { resolveAsset } from "./lib/resolveAsset";

/**
 * A caption track plan burned over a video (its own audio plays) or a flat
 * background. `children` is the overlay layer (motion graphics), drawn between
 * the footage and the captions; per-reel compositions in projects/ use it.
 */
export type CaptionTrackVideoProps = CaptionTrackProps & {
  videoSrc?: string;
  audioSrc?: string;
  backgroundColor?: string;
  // Composition metadata (see Root.tsx): defaults to 30 fps and last word + 1 s.
  fps?: number;
  durationInSeconds?: number;
  children?: React.ReactNode;
};

export const CaptionTrackVideo: React.FC<CaptionTrackVideoProps> = ({
  videoSrc,
  audioSrc,
  backgroundColor = "#000000",
  fps: _fps,
  durationInSeconds: _duration,
  children,
  ...trackProps
}) => (
  <AbsoluteFill style={{ backgroundColor }}>
    {videoSrc ? <OffthreadVideo src={resolveAsset(videoSrc)} /> : null}
    {audioSrc ? <Audio src={resolveAsset(audioSrc)} /> : null}
    {children}
    <CaptionTrack shadow={Boolean(videoSrc)} {...trackProps} />
  </AbsoluteFill>
);
