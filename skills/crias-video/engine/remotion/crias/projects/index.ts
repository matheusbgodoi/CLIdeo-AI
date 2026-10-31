import type React from "react";
import type { CaptionTrackVideoProps } from "../CaptionTrackVideo";

/**
 * Per-reel compositions with bespoke motion-graphic overlays.
 *
 * To add one: copy templates/ReelWithOverlays.tsx to projects/<reel-id>.tsx,
 * then register it here. Each becomes a Remotion composition with the same
 * props as CaptionTrackVideo (render it with --props=plan.json).
 * scripts/setup.mjs keeps this folder when it reinstalls the engine.
 */
export interface ProjectComposition {
  id: string; // Remotion composition id: letters, digits and "-" only
  component: React.FC<CaptionTrackVideoProps>;
}

export const PROJECTS: ProjectComposition[] = [];
