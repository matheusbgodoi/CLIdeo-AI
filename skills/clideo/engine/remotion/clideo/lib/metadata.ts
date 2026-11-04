import { CalculateMetadataFunction } from "remotion";
import type { CaptionTrackVideoProps } from "../CaptionTrackVideo";

/** Duration and fps come from the props: last spoken word + 1 s unless set. */
export const captionTrackMetadata: CalculateMetadataFunction<CaptionTrackVideoProps> = ({ props }) => {
  const fps = props.fps ?? 30;
  const lastWordMs = Math.max(0, ...props.blocks.flatMap((b) => b.words.map((w) => w.endMs)));
  const seconds = props.durationInSeconds ?? Math.max(lastWordMs / 1000 + 1, props.openingHook ? (props.openingHook.endMs ?? 3000) / 1000 : 0);
  return { fps, durationInFrames: Math.max(1, Math.ceil(seconds * fps)) };
};
