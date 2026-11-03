import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { bump, clamp, Grid, Key, latest, lerp, mod, presses, since, Spring, SPRINGS, step, track, visibility } from "../lib/morph";
import { uiFaces } from "../lib/fonts";

/** see the header: 7 bars at 125 BPM */
const g: Grid = { beats: 28, beat: 60 / 125 };
const CX = 540, CY = 960;
const CANVAS = "#eae7e2", INK = "#111111", WHITE = "#ffffff", MUTED = "#8b8781", RULE = "#dedad4", DARK2 = "#2a2927";
const { sans: SANS, mono: MONO } = uiFaces();

interface St { id: string; at: number; w: number; h: number; r: number; color: string }
const STATES: St[] = [
  { id: "button", at: 27.4, w: 330, h: 104, r: 52, color: INK },
  { id: "loader", at: 1.05, w: 104, h: 104, r: 52, color: INK },
  { id: "check", at: 3, w: 104, h: 104, r: 52, color: INK },
  { id: "island", at: 4, w: 400, h: 76, r: 38, color: INK },
  { id: "player", at: 5.1, w: 560, h: 330, r: 52, color: INK },
  { id: "volume", at: 9, w: 520, h: 120, r: 60, color: WHITE },
  { id: "toggle", at: 12, w: 220, h: 120, r: 60, color: RULE },
  { id: "tabs", at: 14, w: 540, h: 104, r: 52, color: WHITE },
  { id: "chart", at: 17, w: 580, h: 440, r: 44, color: WHITE },
  { id: "cmdk", at: 21, w: 560, h: 398, r: 30, color: WHITE },
  { id: "toast", at: 24.1, w: 450, h: 92, r: 46, color: INK },
];
const nextAt = (i: number) => STATES[(i + 1) % STATES.length].at;
// extra size keys inside a state (the command palette shrinks as it filters)
const sizeKeys = (k: "w" | "h" | "r") => [...STATES.map((s) => [s.at, s[k]] as Key), ...(k === "h" ? [[21.75, 282] as Key] : [])];
const shapeW = track(g, sizeKeys("w"));
const shapeH = track(g, sizeKeys("h"));
const shapeR = track(g, sizeKeys("r"));
const camOf = (w: number, h: number) => Math.min(2.6, 900 / w, 900 / h);
const cam = track(g, [...STATES.map((s) => [s.at, camOf(s.w, s.h)] as Key), [21.75, camOf(560, 282)]], SPRINGS.camera);
const vis = Object.fromEntries(STATES.map((s, i) => [s.id, visibility(g, s.at, nextAt(i))]));
// the shape's colour floods from the cursor at each change (white ↔ black never passes through grey)
const SHAPE_COLORS = [...STATES.map((s) => ({ b: s.at, color: s.color })), { b: 13, color: INK }].sort((a, b) => a.b - b.b);

// cursor (world px from the shape's centre); drags are direct manipulation
const CURSOR: [number, number, number, Spring?][] = [
  [27.6, 130, 90], [0.75, 70, 8, SPRINGS.glide], // onto the button
  [1.6, 100, 80], [3.7, 90, 80], [4.6, 120, 6, SPRINGS.glide], // onto the island
  [5.45, 120, 70], [5.9, 0, 105, SPRINGS.glide], // play
  [6.6, -122, 55], [7.0, -122, 55], [8.5, 150, 55, SPRINGS.drag], // scrub
  [9.5, 42, 2], [10.0, 42, 2], [11.0, 240, 2, SPRINGS.drag], [11.5, 330, 2, SPRINGS.drag], // volume, past max
  [12.0, 140, 70], [12.75, 30, 4, SPRINGS.glide], // toggle
  [14.7, 0, 6, SPRINGS.glide], [15.7, 180, 6, SPRINGS.glide], // tabs
  [16.8, 150, 150], [19.0, 30, 10, SPRINGS.glide], [20.0, 150, -30, SPRINGS.glide], // chart hover
  [21.2, 170, 160], [23.0, -60, -16, SPRINGS.glide], // the first result
  [24.6, 150, 90], [26.4, 150, 84],
];
const curX = track(g, CURSOR.map(([b, x, , s]) => [b, x, s] as Key), SPRINGS.cursor);
const curY = track(g, CURSOR.map(([b, , y, s]) => [b, y, s] as Key), SPRINGS.cursor);
const CLICKS = [1, 5, 6, 13, 15, 16, 24];
const cursorDown = track(g, [...presses(CLICKS), [6.9, 1, SPRINGS.press], [8.6, 0, SPRINGS.enter], [9.9, 1, SPRINGS.press], [11.6, 0, SPRINGS.enter]]);
const shapePress = track(g, presses([1, 5, 13]));
const buttonHover = track(g, [[0.4, 1, SPRINGS.enter], [1.05, 0, SPRINGS.exit]]);

// player
const PT = { left: 36, top: 214, w: 488 }; // progress track in player px
const playing = track(g, [[6, 1, SPRINGS.snap], [9, 0, SPRINGS.exit]]);
const progressAt = (t: number): number => {
  const tb = t / g.beat;
  const fromCursor = (tt: number) => clamp((curX(tt) + 280 - PT.left) / PT.w);
  if (tb < 6) return 0.25;
  if (tb < 7) return 0.25 + (t - 6 * g.beat) * 0.02;
  if (tb < 8.6) return fromCursor(t);
  const rel = fromCursor(8.6 * g.beat);
  return Math.min(1, rel + (t - 8.6 * g.beat) * 0.02);
};
// volume slider (px in the volume state): track from 140 to 500
const VT = { left: 140, w: 360 };
const volumeAt = (t: number) => {
  const tb = t / g.beat;
  const raw = (tt: number) => curX(tt) + 260 - VT.left;
  const stretchOf = (x: number) => 46 * (1 - Math.exp(-Math.max(0, x - VT.w) / 110));
  if (tb < 10) return { v: 0.45, stretch: 0 };
  if (tb < 11.6) return { v: clamp(raw(t) / VT.w), stretch: stretchOf(raw(t)) };
  const s0 = stretchOf(raw(11.6 * g.beat));
  return { v: 1, stretch: s0 * (1 - step(t - 11.6 * g.beat, SPRINGS.snap)) };
};
// toggle: the knob's edges ride different springs
const knobL = track(g, [[13, 112, SPRINGS.trail], [14, 12, SPRINGS.exit]]);
const knobR = track(g, [[13, 208, SPRINGS.lead], [14, 108, SPRINGS.exit]]);
// tabs: the indicator's edges
const TAB = [12, 184, 356, 528];
const tabL = track(g, [[14.1, TAB[0], SPRINGS.exit], [15, TAB[1], SPRINGS.trail], [16, TAB[2], SPRINGS.trail]]);
const tabR = track(g, [[14.1, TAB[1], SPRINGS.exit], [15, TAB[2], SPRINGS.lead], [16, TAB[3], SPRINGS.lead]]);
// chart
const VALUES = [32, 38, 35, 46, 44, 52, 50, 61, 58, 70, 74, 86];
const chartDraw = track(g, [[17.2, 1, { f: 0.7, z: 1 }], [21, 0, SPRINGS.exit]]);
const tipVis = track(g, [[19, 1, SPRINGS.enter], [21, 0, SPRINGS.exit]]);
// command palette
const ROWS = ["Tema escuro", "Notificações", "Temporizador", "Exportar dados", "Templates"];
const QUERY = "tem", TYPE_AT = [21.6, 22.0, 22.4];
const keep = ROWS.map((r) => r.split(" ").some((w) => w.toLowerCase().startsWith("t")));
const rowGone = ROWS.map((_, i) => track(g, [[TYPE_AT[0], keep[i] ? 0 : 1, SPRINGS.exit], [24.1, 0, SPRINGS.exit]]));
const rowSlot = ROWS.map((_, i) => {
  const after = keep.slice(0, i).filter(Boolean).length;
  return track(g, [[21, i, SPRINGS.exit], [TYPE_AT[0] + 0.1, after, SPRINGS.morph]]);
});
const selectVis = track(g, [[23, 1, SPRINGS.enter], [24.1, 0, SPRINGS.exit]]);
const enterPress = track(g, presses([24]));
// toast
const toastLeft = track(g, [[24.3, 1, SPRINGS.exit], [24.4, 0, { f: 0.25, z: 1 }]]);

const abs = (s: React.CSSProperties): React.CSSProperties => ({ position: "absolute", ...s });
const blurIn = (v: number, max = 10): React.CSSProperties => {
  const c = clamp(v);
  return { opacity: c, filter: c < 0.995 ? `blur(${((1 - c) * max).toFixed(2)}px)` : undefined, visibility: c < 0.002 ? "hidden" : "visible" };
};
const Icon: React.FC<{ d: string; size: number; color: string; draw?: number; width?: number }> = ({ d, size, color, draw, width = 2.25 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
    <path d={d} pathLength={draw === undefined ? undefined : 1} strokeDasharray={draw === undefined ? undefined : 1} strokeDashoffset={draw === undefined ? undefined : 1 - draw} />
  </svg>
);
// play ▶ split into two quads that become the two pause bars ❚❚
const PLAY = [[[2, 1], [11, 6.5], [11, 17.5], [2, 23]], [[11, 6.5], [21, 12], [21, 12], [11, 17.5]]];
const PAUSE = [[[3, 1], [9, 1], [9, 23], [3, 23]], [[15, 1], [21, 1], [21, 23], [15, 23]]];
const PlayPause: React.FC<{ p: number; size: number }> = ({ p, size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block" }}>
    {PLAY.map((quad, i) => (
      <polygon key={i} fill={WHITE} strokeLinejoin="round" stroke={WHITE} strokeWidth={1.5}
        points={quad.map(([x, y], j) => `${lerp(x, PAUSE[i][j][0], p).toFixed(2)},${lerp(y, PAUSE[i][j][1], p).toFixed(2)}`).join(" ")} />
    ))}
  </svg>
);

export const Reel: React.FC<CaptionTrackVideoProps> = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const loop = g.beats * g.beat;
  const t = mod(frame / fps, loop);
  const tb = t / g.beat;

  const c = cam(t);
  const w = shapeW(t), h = shapeH(t), r = Math.min(shapeR(t), w / 2, h / 2);
  const si = latest(g, tb, SHAPE_COLORS);
  const sAge = since(g, tb, SHAPE_COLORS[si].b) * g.beat;
  const sT0 = t - sAge;
  const fx = clamp(curX(sT0) + w / 2, 0, w), fy = clamp(curY(sT0) + h / 2, 0, h);
  const fR = Math.hypot(w, h) * step(sAge, { f: 1.7, z: 1 });
  const under = SHAPE_COLORS[(si - 1 + SHAPE_COLORS.length) % SHAPE_COLORS.length].color;

  const layer = (id: string, lw: number, lh: number, body: React.ReactNode) => {
    const v = vis[id](t);
    if (v < 0.002) return null;
    return <div key={id} style={{ ...abs({ left: (w - lw) / 2, top: (h - lh) / 2, width: lw, height: lh, transform: `scale(${lerp(0.96, 1, clamp(v))})` }), ...blurIn(v) }}>{body}</div>;
  };

  // button
  const bh = clamp(buttonHover(t));
  const button = layer("button", 330, 104, (
    <div style={abs({ inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 14, color: WHITE, font: `600 32px ${SANS}`, letterSpacing: -0.6, transform: `scale(${1 + 0.03 * bh})` })}>
      <Icon d="M12 4v12m-5-5 5 5 5-5M5 20h14" size={30} color={WHITE} /> Baixar
    </div>
  ));
  // loader → check
  const spin = (t * 400) % 360;
  const loader = layer("loader", 104, 104, (
    <svg style={abs({ left: 22, top: 22, transform: `rotate(${spin}deg)` })} width={60} height={60} viewBox="0 0 60 60">
      <circle cx={30} cy={30} r={23} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={6} />
      <path d="M30 7a23 23 0 0 1 23 23" fill="none" stroke={WHITE} strokeWidth={6} strokeLinecap="round" />
    </svg>
  ));
  const ck = clamp(step(t - 3.05 * g.beat, { f: 2.4, z: 1 }) * (tb >= 3 && tb < 4.2 ? 1 : 0));
  const check = layer("check", 104, 104, (
    <div style={abs({ left: 26, top: 26, transform: `scale(${1 + 0.12 * bump(t - 3.05 * g.beat, 3)})` })}><Icon d="M20 6 9 17l-5-5" size={52} color={WHITE} draw={ck} width={2.6} /></div>
  ));
  // dynamic island
  const island = layer("island", 400, 76, (
    <>
      <div style={abs({ left: 16, top: 16, width: 44, height: 44, borderRadius: 12, background: "#e9e6e1", display: "grid", placeItems: "center" })}><div style={{ width: 16, height: 16, borderRadius: 8, background: INK }} /></div>
      <div style={abs({ left: 74, top: 23, font: `500 22px ${SANS}`, color: WHITE, letterSpacing: -0.3 })}>Tocando</div>
      {[0, 1, 2, 3].map((i) => {
        const hh = 8 + 22 * Math.abs(Math.sin(t * (7 + i * 1.7) + i));
        return <div key={i} style={abs({ left: 316 + i * 14, top: 38 - hh / 2, width: 6, height: hh, borderRadius: 3, background: WHITE })} />;
      })}
    </>
  ));
  // player
  const pp = clamp(playing(t), 0, 1.1);
  const prog = progressAt(t);
  const secs = Math.round(198 * prog);
  const player = layer("player", 560, 330, (
    <>
      <div style={abs({ left: 36, top: 36, width: 132, height: 132, borderRadius: 26, background: "#e9e6e1", display: "grid", placeItems: "center" })}>
        <div style={{ width: 52, height: 52, borderRadius: 26, border: `12px solid ${INK}`, boxSizing: "border-box", transform: `rotate(${pp * t * 60}deg)` }} />
      </div>
      <div style={abs({ left: 196, top: 58, font: `600 34px ${SANS}`, color: WHITE, letterSpacing: -0.8 })}>Noite clara</div>
      <div style={abs({ left: 196, top: 104, font: `400 22px ${SANS}`, color: MUTED })}>Lua Norte</div>
      <div style={abs({ left: PT.left, top: PT.top, width: PT.w, height: 8, borderRadius: 4, background: DARK2 })} />
      <div style={abs({ left: PT.left, top: PT.top, width: PT.w * prog, height: 8, borderRadius: 4, background: WHITE })} />
      <div style={abs({ left: PT.left + PT.w * prog - 11, top: PT.top - 7, width: 22, height: 22, borderRadius: 11, background: WHITE, transform: `scale(${1 + 0.35 * clamp(cursorDown(t)) * (tb >= 6.8 && tb < 8.8 ? 1 : 0)})` })} />
      <div style={abs({ left: PT.left, top: PT.top + 20, font: `400 17px ${MONO}`, color: MUTED })}>{`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`}</div>
      <div style={abs({ right: 36, top: PT.top + 20, font: `400 17px ${MONO}`, color: MUTED })}>3:18</div>
      <div style={abs({ left: 280 - 110, top: 252, transform: "scale(-1,1)" })}><Icon d="M6 5v14M19 5 9 12l10 7z" size={34} color={WHITE} /></div>
      <div style={abs({ left: 280 - 22, top: 250, transform: `scale(${1 - 0.1 * clamp(cursorDown(t)) * (tb > 5.6 && tb < 6.6 ? 1 : 0)})` })}><PlayPause p={pp} size={44} /></div>
      <div style={abs({ left: 280 + 76, top: 252 })}><Icon d="M18 5v14M5 5l10 7-10 7z" size={34} color={WHITE} /></div>
    </>
  ));
  // volume
  const vol = volumeAt(t);
  const volume = layer("volume", 520, 120, (
    <>
      <div style={abs({ left: 44, top: 38 })}><Icon d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13" size={44} color={INK} /></div>
      <div style={abs({ left: VT.left, top: 54, width: VT.w + vol.stretch, height: 12 - 3 * clamp(vol.stretch / 46), marginTop: 1.5 * clamp(vol.stretch / 46), borderRadius: 6, background: RULE })} />
      <div style={abs({ left: VT.left, top: 54, width: VT.w * vol.v + vol.stretch, height: 12 - 3 * clamp(vol.stretch / 46), marginTop: 1.5 * clamp(vol.stretch / 46), borderRadius: 6, background: INK })} />
      <div style={abs({ left: VT.left + VT.w * vol.v + vol.stretch - 17, top: 43, width: 34, height: 34, borderRadius: 17, background: INK, transform: `scale(${1 + 0.15 * clamp(cursorDown(t)) * (tb >= 9.8 && tb < 11.8 ? 1 : 0)})` })} />
    </>
  ));
  // toggle (the shape is the track)
  const kl = knobL(t), kr = knobR(t);
  const toggle = layer("toggle", 220, 120, <div style={abs({ left: kl, top: 12, width: Math.max(96, kr - kl), height: 96, borderRadius: 48, background: WHITE, boxShadow: "0 2px 8px rgba(17,17,17,0.22)" })} />);
  // tabs
  const tl = tabL(t), tr = tabR(t);
  const TABS = ["Dia", "Semana", "Mês"];
  const tabs = layer("tabs", 540, 104, (
    <>
      <div style={abs({ left: tl, top: 12, width: Math.max(40, tr - tl), height: 80, borderRadius: 40, background: INK })} />
      {TABS.map((lab, i) => {
        const cxl = (TAB[i] + TAB[i + 1]) / 2;
        const on = clamp(1 - Math.abs((tl + tr) / 2 - cxl) / 120);
        return <div key={lab} style={abs({ left: TAB[i], width: TAB[i + 1] - TAB[i], top: 0, height: 104, textAlign: "center", font: `600 26px ${SANS}`, lineHeight: "104px", letterSpacing: -0.4, color: on > 0.5 ? WHITE : INK })}>{lab}</div>;
      })}
    </>
  ));
  // chart
  const CH = { left: 40, top: 150, w: 500, h: 240 };
  const pts = VALUES.map((v, i) => [CH.left + (i / (VALUES.length - 1)) * CH.w, CH.top + CH.h - ((v - 20) / 70) * CH.h]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const hoverX = curX(t) + 290;
  const hi = clamp(Math.round(((hoverX - CH.left) / CH.w) * (VALUES.length - 1)), 0, VALUES.length - 1);
  const tipX = lerp(pts[Math.max(0, hi - 1)][0], pts[hi][0], 1), tipY = pts[hi][1];
  const tv = clamp(tipVis(t));
  const chart = layer("chart", 580, 440, (
    <>
      <div style={abs({ left: 40, top: 38, font: `500 22px ${SANS}`, color: MUTED })}>Visitas · Mês</div>
      <div style={abs({ left: 40, top: 70, font: `600 52px ${SANS}`, color: INK, letterSpacing: -1.8 })}>12.480</div>
      {[0, 1, 2].map((i) => <div key={i} style={abs({ left: CH.left, top: CH.top + (i * CH.h) / 2, width: CH.w, height: 2, background: "#efece8" })} />)}
      <svg style={abs({ left: 0, top: 0 })} width={580} height={440}>
        <path d={d} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp(chartDraw(t))} />
        <circle cx={tipX} cy={tipY} r={9 * tv} fill={WHITE} stroke={INK} strokeWidth={4} />
      </svg>
      <div style={{ ...abs({ left: tipX - 62, top: tipY - 74, width: 124, height: 50, borderRadius: 25, background: INK, color: WHITE, font: `600 22px ${MONO}`, textAlign: "center", lineHeight: "50px" }), ...blurIn(tv, 6) }}>{(VALUES[hi] * 18).toLocaleString("pt-BR")}</div>
    </>
  ));
  // command palette
  const typed = TYPE_AT.filter((b) => tb >= b && tb < 24.2).length;
  const sel = clamp(selectVis(t));
  const cmdk = layer("cmdk", 560, Math.max(96, h), (
    <>
      <div style={abs({ left: 30, top: 30 })}><Icon d="m21 21-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z" size={36} color={INK} /></div>
      <div style={abs({ left: 84, top: 28, font: `500 30px ${SANS}`, color: typed ? INK : "#aaa59f", letterSpacing: -0.5 })}>
        {typed ? QUERY.slice(0, typed) : "Buscar…"}
        {typed && Math.floor(tb * 2) % 2 === 0 ? <span style={{ display: "inline-block", width: 3, height: 32, marginLeft: 3, background: INK, verticalAlign: -5 }} /> : null}
      </div>
      <div style={abs({ right: 26, top: 26, padding: "4px 12px", borderRadius: 12, background: "#efece8", font: `500 22px ${MONO}`, color: MUTED, lineHeight: "36px" })}>⌘K</div>
      <div style={abs({ left: 0, top: 96, width: 560, height: 2, background: "#efece8" })} />
      <div style={{ ...abs({ left: 14, top: 108, width: 532, height: 58, borderRadius: 18, background: "#f2f0ec", transform: `scale(${1 - 0.03 * enterPress(t)})` }), opacity: sel }} />
      {ROWS.map((row, i) => {
        const gone = clamp(rowGone[i](t));
        if (gone > 0.995) return null;
        const y = 108 + 58 * rowSlot[i](t);
        const n = typed && keep[i] ? Math.min(typed, row.length) : 0;
        return (
          <div key={row} style={{ ...abs({ left: 36, top: y, height: 58, font: `400 26px ${SANS}`, lineHeight: "58px", color: INK, letterSpacing: -0.3, transform: `translateX(${-14 * gone}px)` }), ...blurIn(1 - gone, 6) }}>
            <span style={{ fontWeight: 650 }}>{row.slice(0, n)}</span>{row.slice(n)}
          </div>
        );
      })}
    </>
  ));
  // toast
  const toast = layer("toast", 450, 92, (
    <>
      <div style={abs({ left: 24, top: 22, width: 48, height: 48, borderRadius: 24, background: WHITE, display: "grid", placeItems: "center" })}><Icon d="M20 6 9 17l-5-5" size={28} color={INK} width={2.8} /></div>
      <div style={abs({ left: 90, top: 28, font: `500 26px ${SANS}`, color: WHITE, letterSpacing: -0.4 })}>Tema escuro ativado</div>
      <div style={abs({ left: 46, bottom: 0, width: 358 * clamp(toastLeft(t)), height: 3, borderRadius: 2, background: "rgba(255,255,255,0.35)" })} />
    </>
  ));

  const sp = 1 - 0.04 * shapePress(t);
  const cur = { x: CX + curX(t) * c, y: CY + curY(t) * c };
  return (
    <AbsoluteFill style={{ background: CANVAS, overflow: "hidden" }}>
      <div style={abs({ left: CX, top: CY, width: 0, height: 0, transformOrigin: "0 0", transform: `scale(${c.toFixed(5)})` })}>
        <div style={abs({ left: -w / 2, top: -h / 2, width: w, height: h, borderRadius: r, overflow: "hidden", background: under, transform: `scale(${sp.toFixed(4)})`, boxShadow: "0 1px 2px rgba(17,17,17,0.10), 0 24px 48px -20px rgba(17,17,17,0.35)" })}>
          <div style={abs({ left: fx - fR, top: fy - fR, width: 2 * fR, height: 2 * fR, borderRadius: "50%", background: SHAPE_COLORS[si].color })} />
          {button}{loader}{check}{island}{player}{volume}{toggle}{tabs}{chart}{cmdk}{toast}
        </div>
      </div>
      <svg style={abs({ left: 0, top: 0, width: 58, height: 58, transformOrigin: "7px 5px", transform: `translate(${(cur.x - 7).toFixed(2)}px, ${(cur.y - 5).toFixed(2)}px) scale(${(1 - 0.14 * clamp(cursorDown(t))).toFixed(4)})` })} viewBox="0 0 34 34">
        <path d="M4 2.5 L4 26.5 L10.2 20.6 L14.3 30 L18.6 28.1 L14.6 19 L23 19 Z" fill={INK} stroke={WHITE} strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </AbsoluteFill>
  );
};
