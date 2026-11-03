import React from "react";
import { Composition } from "remotion";
import { CaptionTrackVideo, CaptionTrackVideoProps } from "./CaptionTrackVideo";
import { captionTrackMetadata } from "./lib/metadata";
import { PROJECTS } from "./projects";
import { Screen3D, Screen3DProps } from "./components/Screen3D";
import { Typewriter, TypewriterProps } from "./components/Typewriter";

/** standalone b-roll clips: size, fps and length come from the props (`width`, `height`, `fps`, `durationInSeconds`) */
type ClipProps = { width?: number; height?: number; fps?: number; durationInSeconds?: number };
const clipMetadata = ({ props }: { props: ClipProps }) => {
  const fps = props.fps ?? 30;
  return {
    fps,
    width: props.width ?? 1080,
    height: props.height ?? 1080,
    durationInFrames: Math.max(1, Math.round((props.durationInSeconds ?? 4) * fps)),
  };
};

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
    <Composition
      id="Screen3D"
      component={Screen3D as unknown as React.FC<Record<string, unknown>>}
      calculateMetadata={clipMetadata as never}
      durationInFrames={120}
      fps={30}
      width={1080}
      height={1080}
      defaultProps={{ src: "", imageSize: { w: 1440, h: 900 } } as Screen3DProps as unknown as Record<string, unknown>}
    />
    <Composition
      id="Typewriter"
      component={Typewriter as unknown as React.FC<Record<string, unknown>>}
      calculateMetadata={clipMetadata as never}
      durationInFrames={120}
      fps={30}
      width={1080}
      height={1080}
      defaultProps={{ lines: ["type your text here."] } as TypewriterProps as unknown as Record<string, unknown>}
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
