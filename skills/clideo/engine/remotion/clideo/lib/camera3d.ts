import { ease, EaseName, fastestAt } from "./easeWizz";

/**
 * A camera over a flat picture (a page capture, a screenshot, a still) placed on a plane in 3D: tilts, pushes,
 * throws and settles — the "3D screen" b-roll motion designers build in After Effects with a camera layer.
 * Pure math: the component (components/Screen3D.tsx) draws it; the SFX cues come from the same keys.
 *
 * A key says what the camera looks at and how, at a time; between keys every value moves with the ease named on
 * the ARRIVING key.
 *   fx, fy   focus point on the picture, 0..1 (0,0 = top-left) — it sits at the centre of the frame
 *   zoom     picture width as a multiple of the frame width (1 = fits the width)
 *   rx/ry/rz plane rotation in degrees (rx > 0 tips the top away, ry > 0 turns the right edge away)
 */
export interface CamKey {
  atS: number;
  fx?: number;
  fy?: number;
  zoom?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  ease?: EaseName;
}

export interface CamState {
  fx: number;
  fy: number;
  zoom: number;
  rx: number;
  ry: number;
  rz: number;
}

export type CamPreset = "tilt-in" | "push-in" | "flyover" | "orbit" | "throw";

const BASE: CamState = { fx: 0.5, fy: 0.5, zoom: 0.9, rx: 0, ry: 0, rz: 0 };

/** fill every key with the previous key's values (the first one with BASE) */
export const fillKeys = (keys: CamKey[]): (CamState & { atS: number; ease?: EaseName })[] => {
  const sorted = [...keys].sort((a, b) => a.atS - b.atS);
  let prev: CamState = BASE;
  return sorted.map((k) => {
    const s = {
      fx: k.fx ?? prev.fx,
      fy: k.fy ?? prev.fy,
      zoom: k.zoom ?? prev.zoom,
      rx: k.rx ?? prev.rx,
      ry: k.ry ?? prev.ry,
      rz: k.rz ?? prev.rz,
    };
    prev = s;
    return { ...s, atS: k.atS, ease: k.ease };
  });
};

export const cameraAt = (keys: CamKey[], t: number): CamState => {
  const k = fillKeys(keys);
  if (!k.length) return BASE;
  if (t <= k[0].atS) return k[0];
  for (let i = 1; i < k.length; i++) {
    const a = k[i - 1];
    const b = k[i];
    if (t < b.atS) {
      const p = ease(b.ease, (t - a.atS) / Math.max(1e-6, b.atS - a.atS));
      const mix = (x: number, y: number) => x + (y - x) * p;
      // zoom moves in log space, so a 1→4 push feels as even as a 4→1 pull
      return {
        fx: mix(a.fx, b.fx),
        fy: mix(a.fy, b.fy),
        zoom: Math.exp(mix(Math.log(a.zoom), Math.log(b.zoom))),
        rx: mix(a.rx, b.rx),
        ry: mix(a.ry, b.ry),
        rz: mix(a.rz, b.rz),
      };
    }
  }
  return k[k.length - 1];
};

/**
 * How big a move is, in "screen degrees": rotation degrees + 60 per doubling of zoom + 90 per full picture width
 * travelled. A heuristic tuned by eye on 1080-wide panels: ≥ 18 reads as a camera throw (it gets a whoosh).
 */
export const moveSize = (a: CamState, b: CamState): number =>
  Math.abs(b.rx - a.rx) + Math.abs(b.ry - a.ry) + Math.abs(b.rz - a.rz) +
  60 * Math.abs(Math.log2(b.zoom / a.zoom)) + 90 * Math.hypot(b.fx - a.fx, b.fy - a.fy) * Math.max(a.zoom, b.zoom);

export interface Move {
  fromS: number;
  toS: number;
  size: number;
  fastestS: number; // moment of greatest speed — where a whoosh peaks
  landS: number; // arrival
  ease?: EaseName;
}

export const moves = (keys: CamKey[]): Move[] => {
  const k = fillKeys(keys);
  const out: Move[] = [];
  for (let i = 1; i < k.length; i++) {
    const a = k[i - 1];
    const b = k[i];
    const size = moveSize(a, b);
    if (size < 1) continue;
    out.push({ fromS: a.atS, toS: b.atS, size, fastestS: a.atS + (b.atS - a.atS) * fastestAt(b.ease), landS: b.atS, ease: b.ease });
  }
  return out;
};

/**
 * Ready-made camera paths over durS seconds, ending on the focus (fx, fy) at `zoom`. They are a starting point:
 * an edit normally adds keys that visit each highlighted line.
 */
export const presetKeys = (preset: CamPreset, durS: number, focus = { fx: 0.5, fy: 0.3 }, zoom = 1.6): CamKey[] => {
  const { fx, fy } = focus;
  const end = Math.max(1.2, durS);
  switch (preset) {
    case "tilt-in": // the page lies tipped back and swings up to face the viewer, then drifts
      return [
        { atS: 0, fx: 0.5, fy: 0.45, zoom: 0.75, rx: 48, ry: -18, rz: 6 },
        { atS: 1.1, fx, fy, zoom, rx: 8, ry: -6, rz: 0, ease: "expoOut" },
        { atS: end, fx, fy: fy + 0.04, zoom: zoom * 1.08, rx: 4, ry: -2, ease: "linear" },
      ];
    case "push-in": // flat-ish page, a slow push that snaps in on the focus
      return [
        { atS: 0, fx: 0.5, fy: 0.4, zoom: 0.85, rx: 18, ry: 12 },
        { atS: Math.min(0.9, end * 0.4), fx: 0.5, fy: 0.4, zoom: 0.95, rx: 14, ry: 10, ease: "linear" },
        { atS: Math.min(1.6, end * 0.7), fx, fy, zoom: zoom * 1.25, rx: 6, ry: 4, ease: "whizz" },
        { atS: end, fx, fy, zoom: zoom * 1.32, rx: 5, ry: 3, ease: "linear" },
      ];
    case "flyover": // low angle, gliding down the page like a drone over a city
      return [
        { atS: 0, fx: 0.5, fy: 0.08, zoom: 1.5, rx: 58, ry: 0, rz: -8 },
        { atS: end, fx: 0.5, fy: 0.85, zoom: 1.7, rx: 52, ry: 0, rz: 4, ease: "inOut" },
      ];
    case "orbit": // the page turns around its focus
      return [
        { atS: 0, fx, fy, zoom, rx: 22, ry: -32, rz: -4 },
        { atS: end, fx, fy, zoom: zoom * 1.1, rx: 18, ry: 30, rz: 4, ease: "inOut" },
      ];
    case "throw": // whip in from the side, overshoot, settle — the "ease and wizz" camera throw
      return [
        { atS: 0, fx: 1.4, fy: 0.5, zoom: 0.9, rx: 10, ry: 40, rz: -10 },
        { atS: 0.55, fx, fy, zoom, rx: 6, ry: -4, rz: 0, ease: "backOut" },
        { atS: end, fx, fy, zoom: zoom * 1.06, rx: 4, ry: -2, ease: "linear" },
      ];
  }
};
