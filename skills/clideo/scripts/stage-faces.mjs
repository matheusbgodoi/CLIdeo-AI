/**
 * Before a render: does the speaker's face stay safe in every stage segment of a plan?
 *
 * Reads `stage: { geometry, segments }` from the plan (the same objects the composition gives `SpeakerStage`,
 * layouts.md §3 and §4) and works out where the face lands with the engine's own `poseFor`. The finished video is
 * checked again by `clideo faces`, which looks at the picture; this one only needs the numbers.
 * A segment with `faceException: "reason"` is left out on purpose.
 */
const TOLERANCE = 40; // px at 1080x1920 of forehead that may enter the platform's top bar (the same as facelib.py)
const CAPTION_TOLERANCE = 25; // px of chin that may touch the caption card
const FOREHEAD = 0.18; // the face starts this share of the hair-to-chin height under the top of the hair (heuristic)

export const checkStageFaces = (stage, preset, { poseFor, safeZoneFor }) => {
  const { geometry: g, segments } = stage ?? {};
  if (!g?.face || !Array.isArray(segments) || !segments.length) {
    return ["stage needs geometry (with the measured face box) and segments"];
  }
  const zone = safeZoneFor(preset ?? "instagram-reels", g.width, g.height);
  const scale = g.height / 1920;
  const tall = g.face.bottom - g.face.top;
  const errors = [];
  for (const segment of segments) {
    if (segment.faceException) continue;
    const pose = poseFor(segment, g);
    const chin = pose.faceY + (g.face.bottom - g.face.y) * pose.zoom;
    const forehead = pose.faceY - (g.face.y - g.face.top - FOREHEAD * tall) * pose.zoom;
    const where = `stage segment at ${segment.fromMs} ms (${segment.mode}, zoom ${pose.zoom})`;
    const px = (value) => Math.round(value / scale);
    if (segment.mode === "split") {
      if (pose.faceY < g.seamY) errors.push(`${where}: the middle of the face is ${px(g.seamY - pose.faceY)} px above the seam, under the panel and the captions; raise headGap`);
      if (pose.faceY > zone.bottom) errors.push(`${where}: the middle of the face is ${px(pose.faceY - zone.bottom)} px inside the platform's bottom text; lower headGap or the zoom`);
      continue;
    }
    const captionTop = g.seamY - (g.captionRoom ?? 80 * scale);
    const highest = zone.top - TOLERANCE * scale;
    if (chin > captionTop + CAPTION_TOLERANCE * scale) {
      errors.push(`${where}: the captions cover ${px(chin - captionTop)} px of the chin; lower the zoom or use a split`);
    }
    if (forehead < highest) {
      const room = captionTop - (g.chinGap ?? 0) - highest;
      const fits = room / (tall * (1 - FOREHEAD));
      errors.push(`${where}: the face starts at y ${px(forehead)}, under the platform's top bar (${px(zone.top)}); `
        + (fits >= 1 ? `use a zoom of ${(Math.floor(fits * 100) / 100).toFixed(2)} or less` : "the take is too tight for full mode: use a wider crop or a split"));
    }
  }
  return errors;
};
