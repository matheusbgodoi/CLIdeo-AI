/**
 * The schedule: a clothesline strung across the glasshouse, six post cards pegged on it, each with a little clock
 * tag showing the hour it goes out. Rest coords of the interior set, painted on the K.her plane.
 */
import { Ctx, ease, span, twinkle } from "../../../lib/anime";
import { drawPostCard, drawPeg, drawLine, lineY, drawClock } from "../../keymatic-anime/cast/props2";

export const LINE = { x0: -140, y0: 318, x1: 1230, y1: 292, sag: 78 };
export const CARD_W = 128;
export const N_CARDS = 6;
/** The hours on the clock tags (a day of posts). */
export const HOURS = [9, 11.5, 13, 15.5, 18, 20.5];
/** Film times each card is pegged (shot 1) and taken by its hour (shot 3). */
export const CLIP_AT = [2.05, 2.22, 2.39, 2.56, 2.73, 2.9];
export const LAUNCH_AT = [8.15, 8.9, 9.65, 10.4, 11.15, 11.9];
/** Picture on each card. */
export const KINDS = [0, 2, 4, 1, 5, 3];

export function slot(i: number): [number, number] {
  const x = 135 + i * 160;
  return [x, lineY(LINE.x0, LINE.y0, LINE.x1, LINE.y1, LINE.sag, x)];
}

/** The card's sway on the line. */
export const sway = (T: number, i: number) => Math.sin(T * 1.6 + i * 1.3) * 0.045;

export function drawTheLine(ctx: Ctx, T: number): void {
  drawLine(ctx, LINE.x0, LINE.y0, LINE.x1, LINE.y1, LINE.sag, 3.2, Math.sin(T * 1.4) * 2);
}

/**
 * One pegged card with its clock tag. `pop` 0..1 animates the peg and tag snapping on; `glowK` lights it when its
 * hour comes; `lift` 0..1 pulls the card off the peg (the peg stays).
 */
export function drawPegged(ctx: Ctx, T: number, i: number, opts: { pop?: number; glowK?: number; hideCard?: boolean; hand?: number } = {}): void {
  const [x, y] = slot(i);
  const pop = opts.pop ?? 1;
  const rot = sway(T, i);
  if (!opts.hideCard) {
    drawPostCard(ctx, x, y + 6, CARD_W, rot, KINDS[i], opts.glowK ?? 0, 1, true);
    // the clock tag hangs from the card's lower right corner
    const k = ease.outBack(span(pop, 0.3, 1));
    if (k > 0) {
      const tx = x + Math.cos(rot) * CARD_W * 0.42 - Math.sin(rot) * CARD_W * 1.18;
      const ty = y + 6 + Math.sin(rot) * CARD_W * 0.42 + Math.cos(rot) * CARD_W * 1.18;
      drawClock(ctx, tx, ty + 4, 23 * k, opts.hand ?? HOURS[i], -0.8, opts.glowK ?? 0);
    }
  }
  const pk = ease.outBack(Math.min(1, pop * 1.6));
  if (pk > 0) drawPeg(ctx, x, y + 2, 34 * pk, opts.hideCard ? 0.25 : 0);
  if (pop > 0 && pop < 1) twinkle(ctx, x + 30, y - 14, 18, Math.sin(Math.PI * pop));
}
