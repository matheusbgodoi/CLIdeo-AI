import { Grid, Key, SPRINGS } from "../lib/morph";

/**
 * "Do comentário ao Direct" — Morph UI test for Keymatic: one shape walks the real product flow in 8 bars (32 beats)
 * at 125 BPM. Only real features (keyword → DM with a link button, up to 3 buttons, carousel in the Direct,
 * automations on), fictional example profiles, no invented numbers. UI copy in pt-BR (glosses in the comments).
 */
export const GRID: Grid = { beats: 32, beat: 60 / 125 };

export type StateId = "comment" | "keyword" | "trigger" | "dm" | "buttons" | "carousel" | "activate" | "live" | "notify";

export interface UiState {
  id: StateId;
  at: number; // beat the shape starts morphing into it
  w: number;
  h: number;
  r: number;
  dark: boolean; // ink shape (else white)
  canvas: string; // flood variant: the canvas colour this section floods in
}

// beat grid (something on every beat):
// 30 comment in · 31 cursor glides to the heart · 0 hover · 1 like (heart pops)
// 2 keyword field · 2.5–3.5 types QUERO · 4 the text becomes a chip
// 5 trigger row · 6 click: the toggle's knob runs (liquid) and the track turns on · 7 "Ativo" badge
// 8 Direct thread · 8.4 the message arrives · 9 the button appears · 10 tap · 10.6 "Visto agora"
// 11 three buttons drop in · 12 hover moves to the 2nd (liquid highlight) · 13 to the 3rd · 13.5 click
// 14 carousel in the Direct · 15 press · 15–16.5 drag · 16.6 release, snaps to the next card · 17 the dot runs
// 18 activation ring fills · 21 check · 22 "Automação ativa" pill · 23 the live dot pings · 24.6 click
// 25 notification · 26 a second one drops in · 27 hover fans the stack · 28 collapse · 29 click → comment
export const STATES: UiState[] = [
  { id: "comment", at: 30, w: 470, h: 112, r: 56, dark: false, canvas: "#d62976" },
  { id: "keyword", at: 2, w: 470, h: 124, r: 32, dark: true, canvas: "#962fbf" },
  { id: "trigger", at: 5, w: 450, h: 124, r: 62, dark: false, canvas: "#4f5bd5" },
  { id: "dm", at: 8, w: 470, h: 340, r: 44, dark: false, canvas: "#e86e2c" },
  { id: "buttons", at: 11, w: 430, h: 344, r: 42, dark: true, canvas: "#feda75" },
  { id: "carousel", at: 14, w: 500, h: 470, r: 44, dark: false, canvas: "#e1306c" },
  { id: "activate", at: 18, w: 250, h: 250, r: 125, dark: false, canvas: "#057f62" },
  { id: "live", at: 22, w: 440, h: 112, r: 56, dark: true, canvas: "#fa7e1e" },
  { id: "notify", at: 25, w: 470, h: 116, r: 32, dark: false, canvas: "#4f5bd5" },
];

export const CLICKS = [1, 6, 10, 13.5, 24.6, 29];
export const DRAG = { from: 15, to: 16.5, x0: 110, x1: -150 }; // carousel drag, cursor x in world px
export const TYPED = { word: "QUERO", from: 2.5, every: 0.25 };
export const CHIP_AT = 4;

// cursor path in world px (origin = the shape's centre)
export const CURSOR: (readonly [number, number, number, typeof SPRINGS.glide?])[] = [
  [30.35, 170, 120],
  [31.0, 196, 2, SPRINGS.glide], // onto the heart
  [1.45, 120, 80],
  [2.2, 70, 96], // below the field while it types
  [4.4, 60, 96],
  [5.05, 156, 2], // onto the toggle
  [6.45, 110, 80],
  [8.3, 80, 150],
  [9.35, 0, 58, SPRINGS.glide], // onto "Ver produto"
  [10.5, 120, 140],
  [11.55, 60, -72, SPRINGS.glide], // hover the 1st button
  [12.0, 60, 12], // the 2nd
  [12.95, 60, 96], // the 3rd
  [14.55, DRAG.x0, 40], // grab the carousel
  [15.0, DRAG.x0, 40],
  [DRAG.to, DRAG.x1, 40, SPRINGS.drag],
  [17.1, 60, 250],
  [18.4, 150, 170],
  [22.35, 120, 90],
  [24.1, 110, 6], // onto the pill
  [25.4, 200, 90],
  [26.25, 60, 140], // onto the stack: fans it
  [28.0, 120, -4], // the top card
];

export const cursorKeys = (axis: 1 | 2): Key[] => CURSOR.map((k) => [k[0], k[axis], k[3]]);

/** sound cues (beats) for the mix; kinds map to sounds in the user's catalogue */
export type CueKind = "click" | "like" | "type" | "chip" | "switch" | "arrive" | "pop" | "tick" | "grab" | "release" | "success" | "ping" | "drop" | "swish";
export const cues = (): { b: number; kind: CueKind }[] => [
  ...STATES.map((s) => ({ b: s.at, kind: "swish" as const })),
  ...CLICKS.map((b) => ({ b, kind: "click" as const })),
  { b: 1.02, kind: "like" },
  ...[...TYPED.word].map((_, i) => ({ b: TYPED.from + i * TYPED.every, kind: "type" as const })),
  { b: CHIP_AT, kind: "chip" },
  { b: 6.05, kind: "switch" },
  { b: 7, kind: "pop" },
  { b: 8.4, kind: "arrive" },
  { b: 9, kind: "pop" },
  { b: 10.6, kind: "tick" },
  ...[11.15, 11.35, 11.55].map((b) => ({ b, kind: "tick" as const })),
  { b: 12, kind: "tick" },
  { b: 13, kind: "tick" },
  { b: DRAG.from, kind: "grab" },
  { b: 16.6, kind: "release" },
  { b: 17, kind: "tick" },
  { b: 21, kind: "success" },
  { b: 23, kind: "ping" },
  { b: 26, kind: "drop" },
  { b: 27, kind: "tick" },
  { b: 28, kind: "tick" },
];
