/**
 * Where things sit in the Typewriter pack look, and where the carriage is at any moment. Pure (no React) so the
 * geometry can be tested: components/Typewriter.tsx draws from it.
 *
 * The numbers are the soundeleon opener's, read from its project file (Typewriter CC (16.x).aep, 3840×2160 comps) and
 * expressed as fractions of the machine plate (the 16:9 picture the strike sequences fill):
 * - the machine frames sit 480 px low in the frame; the paper and text move behind them;
 * - the text (Cutive Mono 180 px, tracking −25, left aligned) has its baseline 736 px below the plate's top — the
 *   line the typebar prints on;
 * - the carriage (one expression on the text's and the bail's parent nulls) moves the paper left while the machine
 *   stays; after the last letter the paper feeds one line (300 px, 10 frames, eased) and then slides back
 *   (10 frames, linear) so the line ends centred ("Text Ending Position");
 * - the paper bail (Typewriter-Part, 6608 px wide, at −382, −132) rides the carriage but not the line feed.
 * Where the typebar meets the paper is measured on the strike frames by `clideo typewriter-pack` (pack `strikeX`).
 */
import { ease } from "./easeWizz";
import { Typed } from "./typewriter";

export const TEMPLATE = {
  plateTop: 480 / 2160,
  machineTop: 0.417, // where the machine starts inside the plate (measured on the frames)
  printY: 736 / 2160,
  fontH: 180 / 2160,
  advance: 0.6055 - 0.025, // Cutive Mono advances 0.6055 em; the template tracks it −25/1000
  lead: 300 / 180, // a line feed, in type sizes
  bail: { w: 6608 / 3840, x: -382.2 / 3840, y: -132.5 / 2160 },
  feedS: 10 / 30,
  slideS: 10 / 30,
  feedAfterS: 10 / 30, // the final line feed starts 10 frames after the last letter's impact
  strikeX: 0.325, // packs made before 0.14.3 carry no `strikeX`
  marginW: 0.04, // no typed letter comes closer to the frame's edge than this
};

export interface PackLayout {
  plateW: number;
  plateH: number;
  plateLeft: number;
  plateTop: number;
  size: number; // type size, px
  adv: number; // one column, px
  lead: number; // one line feed, px
  strikeX: number; // where the typebar meets the paper, px from the left of the frame
  baseY: number; // the print line's baseline
  finalOrigin: number; // column 0 once the text is centred
  lastLen: number;
  bail: { left0: number; top: number; width: number }; // left0: with column 0 at the strike point
}

const len = (l: string) => [...l].length;

/**
 * Plate, type size and strike point for `lines` in a W×H frame. Every letter is printed on the strike point, and no
 * typed letter ever leaves the frame: the longest line, growing left from the strike point, must fit; a line already
 * typed, slid back to the margin by a carriage return, must fit to the right of it. The template's size relative to
 * the machine is the ceiling. Landscape fills the width with the plate as the template does (the strike point is where
 * the photograph has it); portrait scales the plate to a ~30 % band and slides it sideways, never past an edge.
 */
export const packLayout = (lines: string[], W: number, H: number, strikeFrac = TEMPLATE.strikeX, fontPx?: number): PackLayout => {
  const T = TEMPLATE;
  const landscape = W >= H;
  const scale = landscape ? W / 1920 : Math.max(W / 1920, (0.3 * H) / ((1 - T.plateTop - T.machineTop) * 1080));
  const plateW = 1920 * scale, plateH = 1080 * scale;
  const plateTop = H - plateH + T.plateTop * plateH;
  const longest = Math.max(1, ...lines.map(len));
  const longestBefore = lines.length > 1 ? Math.max(...lines.slice(0, -1).map(len)) : 0;
  const margin = T.marginW * W;
  const maxStrike = strikeFrac * plateW; // plate flush with the left edge
  const minStrike = W - (1 - strikeFrac) * plateW; // plate flush with the right edge
  const size =
    fontPx ??
    Math.min(
      T.fontH * plateH,
      (0.86 * W) / (longest * T.advance),
      (maxStrike - margin) / ((longest + 0.5) * T.advance),
      longestBefore ? (W - 2 * margin) / ((longest + longestBefore) * T.advance) : Infinity,
    );
  const adv = size * T.advance;
  const finalOrigin = W / 2 - (longest * adv) / 2;
  const lastLen = len(lines[lines.length - 1] ?? "");
  const lo = Math.max(minStrike, margin + adv / 2 + longest * adv);
  const hi = Math.min(maxStrike, W - margin + adv / 2 - longestBefore * adv);
  // prefer the strike point at which the last line already ends centred (no final slide), within what fits
  const strikeX = Math.min(Math.max(finalOrigin + adv / 2 + lastLen * adv, lo), hi);
  const plateLeft = strikeX - strikeFrac * plateW;
  return {
    plateW,
    plateH,
    plateLeft,
    plateTop,
    size,
    adv,
    lead: size * T.lead,
    strikeX,
    baseY: plateTop + T.printY * plateH,
    finalOrigin,
    lastLen,
    bail: { left0: plateLeft + T.bail.x * plateW, top: plateTop - T.plateTop * plateH + T.bail.y * plateH, width: T.bail.w * plateW },
  };
};

/**
 * The carriage at time t: `originX` is where column 0 of every line is, `fed` how many lines the paper has fed.
 * Each letter appears on its impact frame centred on the strike point; as the typebar falls back (1.5 frames later)
 * the escapement moves the paper one column left, done 0.1 s after the impact. A carriage return feeds one line, then
 * slides the paper back to column 0. After the last letter: a line feed, then the slide that centres the text.
 * `follow: false` keeps the text still and centred.
 */
export const carriageAt = (typed: Typed, L: PackLayout, t: number, fps: number, follow = true): { originX: number; fed: number } => {
  const T = TEMPLATE;
  const last = typed.strikes.filter((s) => s.atS <= t).pop();
  const ret = typed.returns.filter((r) => r.atS <= t).pop();
  let col = last ? last.col + ease("out", (t - last.atS - 1.5 / fps) / 0.05) : 0;
  if (ret && (!last || ret.atS >= last.atS)) {
    const from = (typed.strikes.filter((s) => s.line === ret.line).pop()?.col ?? -1) + 1;
    col = from * (1 - ease("linear", (t - ret.atS - T.feedS) / T.slideS));
  }
  const endFeedAt = typed.endS + T.feedAfterS;
  const typing = L.strikeX - L.adv / 2 - col * L.adv;
  const ending = ease("linear", (t - endFeedAt - T.feedS) / T.slideS);
  const originX = follow ? typing + ending * (L.finalOrigin - (L.strikeX - L.adv / 2 - L.lastLen * L.adv)) : L.finalOrigin;
  const fed = typed.returns.reduce((n, r) => n + ease("inOut", (t - r.atS) / T.feedS), 0) + (follow ? ease("inOut", (t - endFeedAt) / T.feedS) : 0);
  return { originX, fed };
};
