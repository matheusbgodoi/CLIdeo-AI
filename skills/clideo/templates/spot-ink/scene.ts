/**
 * Spot Ink scene skeleton (references/spot-ink.md §4, the scene contract). Copy to
 * src/clideo/projects/<reel-id>/scenes/<name>.ts, then replace the line, the cues and the drawing.
 *
 * "<the spoken line this panel explains>" (<DURATION> s)
 * Beats: <word> → <visible event> · <word> → <visible event> · … (one event per cue, something changes every ~0.5–0.8 s)
 *
 * Panel canvas 1080 x 1000 (the split panel); t = 0 at the panel's first frame. The reel paints the paper (unless
 * DARK) and clips to the sheet (bottom edge ~y 900). Keep what matters inside x 60..1020, y 430..820.
 * Deterministic: seeded randomness only (lib/anime/random), never Math.random() or the clock.
 */
import { Ctx } from "../../../lib/anime/surface";
import { Clock, SPOT, label, robot, stamp, pop } from "../../../lib/spotink";
import { ISO, camWith, drawList, floorGrid, box3, deg } from "../../../lib/spotink3d";
import { E, cam, withCam, spring, kick, track } from "../../../lib/spotinkMotion";

/** Panel length, s = the panel's segment in the cut. */
export const DURATION = 3.0;
/** Word cues (seconds from the panel start), measured on words_cut.json: word.start − panel fromMs / 1000. */
export const CUES = {
  first: 0.2,
  payoff: 1.4,
  stamp: 2.2,
};
/** true = the scene paints its own "inside the machine" ground (paperDark from lib/spotinkEnergy). */
export const DARK = false;

export function paint(ctx: Ctx, c: Clock, w: number, h: number) {
  const t = c.t;
  // 2D camera: always moving; a whizz throw onto the payoff, a slow push to the cut.
  const cm = cam(t, [
    // (x, y) is the world point at the canvas centre (540, 500); y 500 = no vertical shift
    { t: 0, x: w / 2, y: 500, zoom: 1.04 },
    { t: CUES.payoff - 0.1, x: w / 2 - 30, y: 505, zoom: 1.0, ease: E.move },
    { t: CUES.payoff + 0.35, x: w / 2 + 40, y: 540, zoom: 1.18, ease: "whizz" },
    { t: DURATION, x: w / 2 + 50, y: 545, zoom: 1.22, ease: "linear" },
  ]);
  withCam(ctx, cm, w, h, c, () => {
    // 3D set under an orbiting iso camera (yaw drifts the whole time).
    const cam3 = camWith(ISO, { yaw: ISO.yaw + deg(8) * Math.sin(t * 0.6), cx: 640, cy: 690 });
    floorGrid(ctx, cam3, { x0: -260, y0: -260, x1: 260, y1: 260, step: 52 });
    const list = drawList();
    const rise = spring(t, CUES.first, { k: 260, damp: 0.5 });
    list.at(cam3, [0, 0, 40], () => box3(ctx, c, cam3, { x: -60, y: -60, z: 0, w: 120, d: 120, h: Math.max(1, 80 * rise), seed: 3, spot: { face: "top", color: SPOT.astra } }));
    list.flush();

    // Character: anticipation before the payoff, follow-through after it.
    const lean = track(t, [
      { t: 0, v: 0 },
      { t: CUES.payoff - 0.12, v: -0.12, ease: "outCubic" },
      { t: CUES.payoff, v: 0.18, ease: "inCubic" },
      { t: CUES.payoff + 0.3, v: 0, ease: "outBack" },
    ]);
    robot(ctx, c, {
      x: 330, y: 700, s: 0.5, kind: "astra", seed: 11,
      paint: spring(t, CUES.payoff, { k: 320, damp: 0.84 }),
      eyes: t < CUES.payoff ? "focus" : "happy",
      lean, antenna: 0.4 * kick(t, CUES.payoff),
    });
    label(ctx, c, "GPT-6 Astra", 330, 470, { k: pop(t, CUES.payoff + 0.05), accent: SPOT.astra });
  });
  stamp(ctx, c, "STAMP TEXT", w / 2, 620, { k: pop(t, CUES.stamp, 0.3), size: 64, color: SPOT.astra, rot: -0.06 });
}
