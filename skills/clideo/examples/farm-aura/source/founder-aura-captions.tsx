/**
 * Founder Aura v2 (Matheus, 2026-11-04): letterboxed 16:9 reel; the CRIAs caption track is rendered alone on a
 * transparent canvas and composited by the reel's own Python compositor, anchored inside the 16:9 picture
 * (picture spans y 656-1264 on the 1080x1920 frame; card baseline just above its bottom edge).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { CaptionTrack } from "../components/CaptionTrack";

const PICTURE_BOTTOM = 1264;
const BASELINE = PICTURE_BOTTOM - 34;

export const Reel: React.FC<CaptionTrackVideoProps> = ({
  videoSrc: _v,
  audioSrc: _a,
  backgroundColor: _b,
  fps: _f,
  durationInSeconds: _d,
  children: _c,
  ...track
}) => (
  <AbsoluteFill style={{ backgroundColor: "transparent" }}>
    <CaptionTrack shadow {...track} anchor={{ baselineY: BASELINE }} />
  </AbsoluteFill>
);
