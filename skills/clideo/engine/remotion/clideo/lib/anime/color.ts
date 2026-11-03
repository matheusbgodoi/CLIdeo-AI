/** Colour helpers: everything is a #rrggbb string at the API, mixed in linear-ish sRGB (good enough for paint). */

export type RGB = [number, number, number];

const cache = new Map<string, RGB>();
export function rgb(hex: string): RGB {
  let c = cache.get(hex);
  if (!c) {
    const h = hex.replace("#", "");
    const full = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
    c = [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
    cache.set(hex, c);
  }
  return c;
}

const to2 = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
export const hex = (c: RGB) => `#${to2(c[0])}${to2(c[1])}${to2(c[2])}`;

/** Mix two colours: t = 0 → a, t = 1 → b. */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

export function rgba(c: string, alpha: number): string {
  const [r, g, b] = rgb(c);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/** Nudge a colour by a small signed amount per channel (hand-mixed paint is never exactly the same twice). */
export function jitter(c: string, amount: number, r: () => number): string {
  const [x, y, z] = rgb(c);
  const d = (r() - 0.5) * 2 * amount;
  return hex([x + d + (r() - 0.5) * amount, y + d + (r() - 0.5) * amount, z + d + (r() - 0.5) * amount]);
}

/**
 * The golden-hour palette shared by every painter. Shadows lean lilac/teal, lights lean cream/peach,
 * ink is a warm dark brown (never pure black).
 */
export const GOLD = {
  skyTop: "#6f9db2",
  skyHigh: "#a9c4c4",
  skyMid: "#efe1b7",
  skyLow: "#f6c690",
  horizon: "#f7d9a4",
  sun: "#fff4d2",
  sunCore: "#fffbea",
  cloudTop: "#a47c9f",
  cloudPink: "#d99ea3",
  cloudPeach: "#efc2a1",
  cloudBelly: "#fbeedd",
  cloudLight: "#fff8ec",
  haze: "#f4e2bd",
  hazeBlue: "#b9cbc6",
  farHill: "#9fb4b3",
  ink: "#3b2619",
  inkSoft: "#5a3a28",
  glow: "#ffd27a",
  glowHot: "#fff1c4",
  leafDeep: "#24452f",
  leafShade: "#2f5b3d",
  leafMid: "#4f8a4a",
  leafLight: "#8fb552",
  leafSun: "#cbd96c",
  leafGlint: "#eef0a0",
  grassDark: "#1d3a2b",
  terracotta: "#c4643d",
  terracottaShade: "#8e3e2c",
  terracottaLight: "#e8935e",
  plaster: "#f1e2c6",
  plasterShade: "#c4a7a4",
  plasterWarm: "#f7dcb4",
  windowLit: "#ffd98a",
  wood: "#a8714a",
  woodShade: "#74482f",
  woodLight: "#cf9a68",
  stone: "#d8c3a5",
  stoneShade: "#a28f8f",
};

/** Keymatic brand colours. */
export const BRAND = {
  orange: "#e86e2c",
  orangeLight: "#f0813d",
  orangeDeep: "#cf5a1a",
  cream: "#fbf9f6",
  creamWarm: "#f7f0e8",
  ink: "#1c140d",
};
