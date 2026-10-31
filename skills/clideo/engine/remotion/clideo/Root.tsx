import React from "react";
import { Composition } from "remotion";
import { CaptionTrackVideo, CaptionTrackVideoProps } from "./CaptionTrackVideo";
import { captionTrackMetadata } from "./lib/metadata";
import { PROJECTS } from "./projects";

const DEFAULTS = { blocks: [], safeZone: "instagram-reels", backgroundColor: "#000000" } as CaptionTrackVideoProps;

export const ClideoRoot: React.FC = () => (
  <>
    <Composition
      id="CaptionTrackVideo"
      component={CaptionTrackVideo}
      calculateMetadata={captionTrackMetadata}
      durationInFrames={300}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={DEFAULTS}
    />
    {PROJECTS.map((p) => (
      <Composition
        key={p.id}
        id={p.id}
        component={p.component}
        calculateMetadata={captionTrackMetadata}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={DEFAULTS}
      />
    ))}
  </>
);
