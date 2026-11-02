/**
 * Stage layout for a talking-head reel: where the speaker sits, per moment.
 *
 * - "full":  the speaker fills the frame, zoomed around the face; the face sits as
 *            low as the caption room under the chin allows (never higher than
 *            needed, so it stays clear of the top dead zone), and the video
 *            always covers the frame.
 * - "split": a top panel (b-roll) covers the frame down to `seamY`; the speaker
 *            slides down so the hair starts just under the seam. Captions sit on
 *            the seam, like Matheus's split-screen reference.
 *
 * All values are frame pixels. `face` is measured on the cover-fitted video at
 * zoom 1 (hair top, face centre, chin). Mode changes animate over
 * `transitionMs`; a zoom change inside the same mode is a hard punch-in (use it
 * on cut points to hide jump cuts).
 */
export type StageMode = "full" | "split";

export interface StageSegment {
  fromMs: number; // lasts until the next segment
  mode: StageMode;
  zoom?: number; // full: 1.15 default; split: 1.0 default
  panel?: string; // id of the top-panel content (split); consecutive segments with the same id share one mount
  enter?: "rise" | "cut"; // how a new panel enters inside a continuous split (default rise)
}

export interface FaceBox {
  x: number;
  y: number; // centre
  top: number; // hair top
  bottom: number; // chin
}

export interface StageGeometry {
  width: number;
  height: number;
  face: FaceBox;
  seamY: number; // bottom of the top panel = caption baseline
  fadePx: number; // gradient height at the panel's bottom edge
  headGap: number; // px between the seam and the hair in split mode
  transitionMs: number;
  chinGap: number; // px kept between the chin and caption cards
  splitCaptionTop: number; // highest a caption card may reach in split mode
  captionRoom?: number; // full mode: height kept free for a running caption card above the baseline (default 80)
  fullAnchor?: "face" | "bottom"; // full mode: "face" (default) as low as the caption room allows; "bottom" = video bottom on the frame bottom (Clideo <= 0.4)
}

export interface SpeakerPose {
  zoom: number;
  faceY: number; // where the face centre lands
  panel: number; // 0 hidden .. 1 fully in
}

export const DEFAULT_FULL_ZOOM = 1.15;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const poseFor = (seg: StageSegment, g: StageGeometry): SpeakerPose => {
  if (seg.mode === "split") {
    const zoom = seg.zoom ?? 1;
    return { zoom, faceY: g.seamY + g.headGap + (g.face.y - g.face.top) * zoom, panel: 1 };
  }
  const zoom = seg.zoom ?? DEFAULT_FULL_ZOOM;
  // the face's range that keeps the frame covered: bottom edge on the frame's bottom (highest) .. top edge on the top (lowest)
  const highest = g.height - (g.height - g.face.y) * zoom;
  const lowest = g.face.y * zoom;
  if (g.fullAnchor === "bottom") return { zoom, faceY: highest, panel: 0 };
  // lowest face position that still leaves a running caption under the chin
  const underCaptions = g.seamY - (g.captionRoom ?? 80) - g.chinGap - (g.face.bottom - g.face.y) * zoom;
  return { zoom, faceY: Math.min(lowest, Math.max(highest, underCaptions)), panel: 0 };
};

const segmentIndexAt = (segments: StageSegment[], tMs: number) => {
  let i = 0;
  while (i + 1 < segments.length && segments[i + 1].fromMs <= tMs) i++;
  return i;
};

/** Pose at time t, easing between modes for `transitionMs` after each mode change. */
export const poseAt = (segments: StageSegment[], tMs: number, g: StageGeometry): SpeakerPose => {
  const i = segmentIndexAt(segments, tMs);
  const current = poseFor(segments[i], g);
  if (i === 0 || segments[i - 1].mode === segments[i].mode) return current;
  const p = Math.min(1, (tMs - segments[i].fromMs) / g.transitionMs);
  if (p >= 1) return current;
  const from = poseFor(segments[i - 1], g);
  const e = easeInOut(p);
  return {
    zoom: from.zoom + (current.zoom - from.zoom) * e,
    faceY: from.faceY + (current.faceY - from.faceY) * e,
    panel: from.panel + (current.panel - from.panel) * e,
  };
};

/** Highest y a caption card may reach at time t without covering the face. */
export const captionTopAt = (segments: StageSegment[], tMs: number, g: StageGeometry) => {
  const pose = poseFor(segments[segmentIndexAt(segments, tMs)], g);
  if (pose.panel > 0) return g.splitCaptionTop;
  return pose.faceY + (g.face.bottom - g.face.y) * pose.zoom + g.chinGap;
};

export const activeSegment = (segments: StageSegment[], tMs: number) => segments[segmentIndexAt(segments, tMs)];
