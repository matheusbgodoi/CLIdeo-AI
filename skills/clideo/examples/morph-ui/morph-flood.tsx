import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { bump, clamp, flood, hexRgb, latest, lerp, mixHex, mod, presses, since, SPRINGS, step, track, visibility } from "../lib/morph";
import { uiFaces } from "../lib/fonts";
import { CHIP_AT, CLICKS, cursorKeys, DRAG, GRID as g, STATES, TYPED } from "./morph-flood-script";

/**
 * Morph UI · Flood example — "Do comentário ao Direct" ("from the comment to the Direct"), the Keymatic flow. One shape, never cut, 8 bars at 125 BPM, 1080×1920.
 * Props: `variant: "flood"` (each section floods a new canvas colour from the cursor) or `"mono"` (warm-grey canvas,
 * black and white, one accent). Every style is computed from the frame's time; nothing is stored between frames.
 */
type Variant = "flood" | "mono";

const W = 1080, H = 1920, CX = 540, CY = 960;
const INK = "#1c140d", WHITE = "#ffffff", GREY = "#8a8079", LINE = "#ece6df";
const ORANGE = "#e86e2c", PURPLE = "#962fbf", GREEN = "#057f62", RED = "#e1306c";
const FONT = uiFaces().sans;
const EMOJI = '"Apple Color Emoji", sans-serif';

const palette = (v: Variant) =>
  v === "mono"
    ? { canvas: "#ece9e4", accent: ORANGE, heart: ORANGE, bubble: INK, on: ORANGE, deco: "rgba(28,20,13,0.05)" }
    : { canvas: "", accent: ORANGE, heart: RED, bubble: PURPLE, on: GREEN, deco: "rgba(255,255,255,0.16)" };

// ---------- tracks (module scope: built once per worker) ----------
const nextAt = (i: number) => STATES[(i + 1) % STATES.length].at;
const shapeW = track(g, STATES.map((s) => [s.at, s.w]));
const shapeH = track(g, STATES.map((s) => [s.at, s.h]));
const shapeR = track(g, STATES.map((s) => [s.at, s.r]));
const camFor = (w: number, h: number) => Math.min(2.45, 880 / w, 1000 / h);
const cam = track(g, [...STATES.map((s) => [s.at, camFor(s.w, s.h)] as [number, number]), [27, 1.62], [28.2, camFor(470, 116)]], SPRINGS.camera);
const vis = Object.fromEntries(STATES.map((s, i) => [s.id, visibility(g, s.at, nextAt(i))]));
const curX = track(g, cursorKeys(1), SPRINGS.cursor);
const curY = track(g, cursorKeys(2), SPRINGS.cursor);
const cursorPress = track(g, [...presses(CLICKS), [DRAG.from - 0.1, 1, SPRINGS.press], [DRAG.to + 0.1, 0, SPRINGS.enter]]);
const shapePress = track(g, presses([24.6, 29]));

// comment
const liked = track(g, [[1, 1, SPRINGS.snap], [2.2, 0, SPRINGS.exit]]);
const heartHover = track(g, [[31.2, 1, SPRINGS.enter], [1.5, 0, SPRINGS.enter]]);
// keyword
const chip = track(g, [[CHIP_AT, 1, SPRINGS.snap], [5, 0, SPRINGS.exit]]);
// trigger: the knob's edges ride different springs (the leading one runs ahead)
const knobL = track(g, [[6, 46, SPRINGS.trail], [8, 6, SPRINGS.exit]]);
const knobR = track(g, [[6, 90, SPRINGS.lead], [8, 50, SPRINGS.exit]]);
const onLabel = track(g, [[7, 1, SPRINGS.enter], [8, 0, SPRINGS.exit]]);
// dm
const bubbleIn = track(g, [[8.4, 1, SPRINGS.snap], [11, 0, SPRINGS.exit]]);
const buttonIn = track(g, [[9, 1, SPRINGS.snap], [11, 0, SPRINGS.exit]]);
const buttonPress = track(g, presses([10]));
const seen = track(g, [[10.6, 1, SPRINGS.enter], [11, 0, SPRINGS.exit]]);
// buttons: three drop in, a liquid highlight walks down them
const BTN_TOP = [64, 148, 232];
const btnIn = BTN_TOP.map((_, i) => track(g, [[11.15 + 0.2 * i, 1, SPRINGS.snap], [14, 0, SPRINGS.exit]]));
const hiTop = track(g, [[11.6, 64, SPRINGS.enter], [12, 148, SPRINGS.trail], [13, 232, SPRINGS.trail], [14.2, 64, SPRINGS.exit]]);
const hiBot = track(g, [[11.6, 136, SPRINGS.enter], [12, 220, SPRINGS.lead], [13, 304, SPRINGS.lead], [14.2, 136, SPRINGS.exit]]);
const hiVis = track(g, [[11.6, 1, SPRINGS.enter], [14, 0, SPRINGS.exit]]);
// carousel
const CARD = 250, GAP = 20;
const dotL = track(g, [[17, 1, SPRINGS.trail], [18.2, 0, SPRINGS.exit]]);
const dotR = track(g, [[17, 1, SPRINGS.lead], [18.2, 0, SPRINGS.exit]]);
// activation
const progress = track(g, [[18.3, 0, SPRINGS.exit], [18.55, 0.42, SPRINGS.slow], [19.4, 0.78, SPRINGS.slow], [20.2, 1, SPRINGS.trail]]);
const ringVis = track(g, [[18.3, 1, SPRINGS.enter], [21, 0, SPRINGS.exit]]);
const checkDraw = track(g, [[21.05, 1, { f: 2.6, z: 1 }], [22, 0, SPRINGS.exit]]);
// notifications
const nA = track(g, [[25.14, 1, SPRINGS.enter], [26, 0, SPRINGS.exit]]);
const nB = track(g, [[26.1, 1, SPRINGS.enter], [30, 0, SPRINGS.exit]]);
const backs = [track(g, [[25.35, 1, SPRINGS.enter], [29.15, 0, SPRINGS.morph]]), track(g, [[25.5, 1, SPRINGS.enter], [29.15, 0, SPRINGS.morph]])];
const fan = track(g, [[27, 1, SPRINGS.lead], [28.25, 0, SPRINGS.morph]]);

const blurIn = (v: number, max = 10): React.CSSProperties => {
  const c = clamp(v);
  return { opacity: c, filter: c < 0.995 ? `blur(${((1 - c) * max).toFixed(2)}px)` : undefined, visibility: c < 0.002 ? "hidden" : "visible" };
};
const abs = (s: React.CSSProperties): React.CSSProperties => ({ position: "absolute", ...s });

// ---------- icons (one stroke weight: 2.25 at 24 px) ----------
const Heart: React.FC<{ fill: string; stroke: string; size: number }> = ({ fill, stroke, size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block", overflow: "visible" }}>
    <path d="M12 20.5s-7.5-4.4-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.7-7.5 10.1-7.5 10.1z" fill={fill} stroke={stroke} strokeWidth={2.25} strokeLinejoin="round" />
  </svg>
);
const Plane: React.FC<{ color: string; size: number }> = ({ color, size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
    <path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z" />
  </svg>
);
const Vase: React.FC<{ color: string; kind: number }> = ({ color, kind }) => (
  <svg width={120} height={130} viewBox="0 0 120 130" style={{ display: "block" }}>
    {kind === 0 ? <path d="M42 12h36v10c0 8 18 18 18 46 0 30-16 52-36 52S24 98 24 68c0-28 18-38 18-46z" fill={color} /> : null}
    {kind === 1 ? <path d="M20 40h70v58c0 14-12 24-26 24H46c-14 0-26-10-26-24zM90 56h8c10 0 16 8 16 18s-6 18-16 18h-8" fill={color} stroke={color} strokeWidth={8} strokeLinejoin="round" /> : null}
    {kind === 2 ? <ellipse cx={60} cy={84} rx={52} ry={18} fill={color} /> : null}
  </svg>
);

export const Reel: React.FC<CaptionTrackVideoProps> = (props) => {
  const extra = props as unknown as { variant?: Variant; startBeat?: number };
  const variant: Variant = extra.variant ?? "flood";
  // the loop is seamless, so the video may open anywhere on it: open on a morph for a strong first frame
  const startBeat = extra.startBeat ?? 0;
  const P = palette(variant);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const loop = g.beats * g.beat;
  const t = mod(frame / fps + startBeat * g.beat, loop);
  const tb = t / g.beat;

  const c = cam(t);
  const fn = clamp(fan(t), -0.1, 1.1);
  const panY = -112 * fn;
  const cx = curX(t), cy = curY(t);
  const screen = (x: number, y: number, tt: number) => ({ x: CX + x * cam(tt), y: CY + (y - 112 * clamp(fan(tt), -0.1, 1.1)) * cam(tt) });

  // canvas
  let canvasUnder = P.canvas, canvasOver = P.canvas, canvasR = 0, origin = { x: CX, y: CY };
  if (variant === "flood") {
    const f = flood(g, t, STATES.map((s) => ({ b: s.at, color: s.canvas })), 2600);
    canvasUnder = f.under; canvasOver = f.over; canvasR = f.radius;
    origin = screen(curX(f.t0), curY(f.t0), f.t0);
  }

  // shape
  const w = shapeW(t), h = shapeH(t), r = Math.min(shapeR(t), w / 2, h / 2);
  const shapeKeys = [...STATES.map((s) => ({ b: s.at, color: s.dark ? INK : WHITE })), { b: 21, color: P.on }].sort((a, b) => a.b - b.b);
  const si = latest(g, tb, shapeKeys);
  const sAge = since(g, tb, shapeKeys[si].b) * g.beat;
  const sT0 = t - sAge;
  const sx = clamp(curX(sT0) + w / 2, 0, w), sy = clamp(curY(sT0) + h / 2, 0, h);
  const sR = Math.hypot(w, h) * step(sAge, { f: 1.7, z: 1 });
  const shapeUnder = shapeKeys[(si - 1 + shapeKeys.length) % shapeKeys.length].color;

  const layer = (id: string, lw: number, lh: number, children: React.ReactNode) => {
    const v = vis[id](t);
    if (v < 0.002) return null;
    return (
      <div key={id} style={{ ...abs({ left: (w - lw) / 2, top: (h - lh) / 2, width: lw, height: lh, transform: `scale(${lerp(0.96, 1, clamp(v))})` }), ...blurIn(v) }}>
        {children}
      </div>
    );
  };

  // ---------- state contents ----------
  const dHeart = (cx - 196) / 60;
  const heartScale = 1 + 0.25 * Math.exp(-dHeart * dHeart - ((cy - 2) / 50) ** 2) * clamp(heartHover(t)) + 0.35 * bump(t - 1 * g.beat, 3.2) * (tb < 2.5 ? 1 : 0);
  const like = clamp(liked(t));
  const comment = layer("comment", 470, 112, (
    <>
      <div style={abs({ left: 24, top: 24, width: 64, height: 64, borderRadius: 32, background: variant === "mono" ? INK : "#d62976", color: WHITE, font: `700 26px ${FONT}`, textAlign: "center", lineHeight: "64px" })}>B</div>
      <div style={abs({ left: 106, top: 24, font: `700 21px ${FONT}`, color: INK, letterSpacing: -0.2 })}>bia.santos <span style={{ color: GREY, fontWeight: 500 }}>· agora</span></div>
      <div style={abs({ left: 106, top: 54, font: `500 24px ${FONT}`, color: INK })}>QUERO <span style={{ fontFamily: EMOJI }}>🧡</span></div>
      <div style={abs({ left: 470 / 2 + 196 - 18, top: 38, transform: `scale(${heartScale.toFixed(4)})` })}>
        <Heart size={36} fill={like > 0.5 ? P.heart : "none"} stroke={like > 0.5 ? P.heart : INK} />
      </div>
    </>
  ));

  const typedN = [...TYPED.word].filter((_, i) => tb >= TYPED.from + i * TYPED.every && tb < 5).length;
  const ch = clamp(chip(t), 0, 1.2);
  const caretOn = typedN < TYPED.word.length ? true : Math.floor(tb * 2) % 2 === 0;
  const keyword = layer("keyword", 470, 124, (
    <>
      <div style={abs({ left: 34, top: 24, font: `500 18px ${FONT}`, color: "#a89d93", letterSpacing: 0.2 })}>Palavra-chave</div>
      <div style={abs({ left: 26, top: 52, height: 52, width: 150 * ch + 0.01, borderRadius: 26, background: P.accent, transform: `scale(${clamp(ch, 0, 1.2)})`, transformOrigin: "left center", opacity: clamp(ch * 3) })} />
      <div style={abs({ left: 34 + 10 * clamp(ch), top: 54, font: `700 38px ${FONT}`, color: WHITE, letterSpacing: 1 })}>
        {TYPED.word.slice(0, typedN)}
        {ch < 0.5 && caretOn ? <span style={{ display: "inline-block", width: 3, height: 36, marginLeft: 4, background: P.accent, verticalAlign: -4 }} /> : null}
      </div>
    </>
  ));

  const kL = knobL(t), kR = knobR(t);
  const onP = clamp((kL - 6) / 40);
  const onV = clamp(onLabel(t));
  const trigger = layer("trigger", 450, 124, (
    <>
      <div style={abs({ left: 32, top: 30, font: `700 23px ${FONT}`, color: INK, letterSpacing: -0.3 })}>Responder no Direct</div>
      <div style={{ ...abs({ left: 32, top: 66, font: `500 18px ${FONT}`, color: GREY, transform: `translateY(${-14 * onV}px)` }), opacity: 1 - onV }}>quando comentarem QUERO</div>
      <div style={{ ...abs({ left: 32, top: 66, font: `600 18px ${FONT}`, color: P.on, transform: `translateY(${14 * (1 - onV)}px)` }), ...blurIn(onV, 6) }}>● Ligado</div>
      <div style={abs({ left: 450 - 28 - 96, top: 34, width: 96, height: 56, borderRadius: 28, background: mixHex("#d9d3cc", P.on, onP) })}>
        <div style={abs({ left: kL, top: 5, width: Math.max(46, kR - kL), height: 46, borderRadius: 23, background: WHITE, boxShadow: "0 2px 6px rgba(28,20,13,0.25)" })} />
      </div>
    </>
  ));

  const bIn = clamp(bubbleIn(t), 0, 1.15), btIn = clamp(buttonIn(t), 0, 1.15);
  const dm = layer("dm", 470, 340, (
    <>
      <div style={abs({ left: 24, top: 22, width: 48, height: 48, borderRadius: 24, background: ORANGE, color: WHITE, font: `700 18px ${FONT}`, textAlign: "center", lineHeight: "48px" })}>AC</div>
      <div style={abs({ left: 86, top: 22, font: `700 20px ${FONT}`, color: INK })}>Ateliê Coral</div>
      <div style={abs({ left: 86, top: 48, font: `500 17px ${FONT}`, color: GREY })}>Direct</div>
      <div style={abs({ left: 0, top: 88, width: 470, height: 2, background: LINE })} />
      <div style={{ ...abs({ left: 24, top: 108, padding: "16px 22px", borderRadius: "26px 26px 26px 8px", background: P.bubble, color: WHITE, font: `600 21px ${FONT}`, whiteSpace: "nowrap", transform: `scale(${bIn})`, transformOrigin: "0% 100%" }), ...blurIn(bIn, 6) }}>
        Oi, Bia! Aqui está o link <span style={{ fontFamily: EMOJI }}>🧡</span>
      </div>
      <div style={{ ...abs({ left: 24, top: 188, width: 330, height: 64, borderRadius: 20, background: WHITE, border: `2px solid ${LINE}`, boxSizing: "border-box", font: `700 20px ${FONT}`, color: P.accent, textAlign: "center", lineHeight: "60px", transform: `scale(${(btIn * (1 - 0.06 * buttonPress(t))).toFixed(4)})`, transformOrigin: "0% 0%" }), ...blurIn(btIn, 6) }}>Ver produto</div>
      <div style={{ ...abs({ right: 26, top: 274, font: `500 17px ${FONT}`, color: GREY }), ...blurIn(seen(t), 6) }}>Visto agora</div>
    </>
  ));

  const hT = hiTop(t), hB = hiBot(t), hV = clamp(hiVis(t));
  const LABELS = ["Ver produto", "Chamar no WhatsApp", "Tabela de medidas"];
  const buttons = layer("buttons", 430, 344, (
    <>
      <div style={abs({ left: 30, top: 22, font: `500 18px ${FONT}`, color: "#a89d93" })}>Até 3 botões</div>
      <div style={{ ...abs({ left: 30, top: hT, width: 370, height: Math.max(20, hB - hT), borderRadius: 22, background: P.accent }), opacity: hV }} />
      {BTN_TOP.map((top, i) => {
        const v = clamp(btnIn[i](t), 0, 1.2);
        const over = clamp(1 - Math.abs((hT + hB) / 2 - (top + 36)) / 60) * hV;
        return (
          <div key={i} style={{ ...abs({ left: 30, top, width: 370, height: 72, borderRadius: 22, background: `rgba(255,255,255,${(0.08 * (1 - over)).toFixed(3)})`, font: `600 21px ${FONT}`, color: WHITE, lineHeight: "72px", paddingLeft: 28, boxSizing: "border-box", transform: `translateY(${(1 - Math.min(1, v)) * -18}px) scale(${lerp(0.9, 1, Math.min(1, v))})` }), ...blurIn(Math.min(1, v), 6) }}>
            {LABELS[i]}
            <span style={{ position: "absolute", right: 26, opacity: 0.6 }}>›</span>
          </div>
        );
      })}
    </>
  ));

  let strip = 0;
  if (tb >= DRAG.from && tb < 16.6) strip = curX(t) - curX(DRAG.from * g.beat);
  else if (tb >= 16.6 && tb < 18.5) {
    const rel = curX(16.6 * g.beat) - curX(DRAG.from * g.beat);
    const target = -(CARD + GAP);
    strip = target + (rel - target) * (1 - step(t - 16.6 * g.beat, SPRINGS.snap));
  }
  const CARDS = [
    { name: "Vaso Coral", bg: "#fde3d4", fg: ORANGE, kind: 0 },
    { name: "Caneca Areia", bg: "#efe2d2", fg: "#b9895a", kind: 1 },
    { name: "Prato Sal", bg: "#e4e9f7", fg: "#4f5bd5", kind: 2 },
  ];
  const dl = clamp(dotL(t), -0.1, 1.1), dr = clamp(dotR(t), -0.1, 1.1);
  const carousel = layer("carousel", 500, 470, (
    <>
      <div style={abs({ left: 28, top: 24, font: `700 20px ${FONT}`, color: INK })}>Vitrine no Direct</div>
      <div style={abs({ left: 0, top: 68, width: 500, height: 320, overflow: "hidden" })}>
        {CARDS.map((cd, i) => (
          <div key={i} style={abs({ left: 28 + i * (CARD + GAP) + strip, top: 0, width: CARD, height: 316, borderRadius: 24, background: WHITE, border: `2px solid ${LINE}`, boxSizing: "border-box", overflow: "hidden" })}>
            <div style={abs({ left: 0, top: 0, width: CARD, height: 176, background: variant === "mono" ? "#f1eee9" : cd.bg, display: "grid", placeItems: "center" })}>
              <Vase color={variant === "mono" ? INK : cd.fg} kind={cd.kind} />
            </div>
            <div style={abs({ left: 18, top: 190, font: `700 19px ${FONT}`, color: INK })}>{cd.name}</div>
            <div style={abs({ left: 14, top: 240, width: CARD - 32, height: 52, borderRadius: 16, background: variant === "mono" ? INK : ORANGE, color: WHITE, font: `700 17px ${FONT}`, textAlign: "center", lineHeight: "52px" })}>Ver oferta</div>
          </div>
        ))}
      </div>
      {[0, 1, 2].map((i) => <div key={i} style={abs({ left: 220 + i * 24, top: 412, width: 12, height: 12, borderRadius: 6, background: "#d9d3cc" })} />)}
      <div style={abs({ left: 220 + 24 * dl, top: 412, width: 12 + 24 * Math.max(0, dr - dl), height: 12, borderRadius: 6, background: INK })} />
    </>
  ));

  const p = clamp(progress(t)), rv = clamp(ringVis(t)), ck = clamp(checkDraw(t));
  const activate = layer("activate", 250, 250, (
    <>
      <svg style={{ ...abs({ left: 0, top: 0 }), ...blurIn(rv, 8) }} width={250} height={250}>
        <circle cx={125} cy={125} r={90} fill="none" stroke={LINE} strokeWidth={16} />
        <circle cx={125} cy={125} r={90} fill="none" stroke={P.accent} strokeWidth={16} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} transform="rotate(-90 125 125)" />
      </svg>
      <div style={{ ...abs({ left: 0, right: 0, top: 96, textAlign: "center", font: `700 44px ${FONT}`, color: INK, letterSpacing: -1.5 }), ...blurIn(rv, 8) }}>{Math.round(p * 100)}%</div>
      <div style={{ ...abs({ left: 0, right: 0, top: 148, textAlign: "center", font: `500 18px ${FONT}`, color: GREY }), ...blurIn(rv, 8) }}>ativando</div>
      <svg style={abs({ left: 77, top: 77 })} width={96} height={96} viewBox="0 0 24 24" fill="none" stroke={WHITE} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ck} />
      </svg>
    </>
  ));

  const pingAge = (tb >= 23 && tb < 25 ? tb - 23 : 9) * g.beat;
  const ping = pingAge < 2 ? clamp(pingAge / 0.8) : 1;
  const live = layer("live", 440, 112, (
    <>
      <div style={abs({ left: 30, top: 44, width: 24, height: 24, borderRadius: 12, background: P.on, boxShadow: `0 0 0 ${(16 * ping).toFixed(1)}px rgba(${hexRgb(P.on).join(",")},${(0.45 * (1 - ping)).toFixed(3)})` })} />
      <div style={abs({ left: 72, top: 26, font: `700 25px ${FONT}`, color: WHITE, letterSpacing: -0.3 })}>Automação ativa</div>
      <div style={abs({ left: 72, top: 62, font: `500 18px ${FONT}`, color: "#a89d93" })}>responde cada QUERO no Direct</div>
    </>
  ));

  const notifRow = (title: string, sub: string, v: number, dy: number) => (
    <div style={{ ...abs({ left: 0, top: 0, width: 470, height: 116, transform: `translateY(${dy.toFixed(2)}px)` }), ...blurIn(v, 8) }}>
      <div style={abs({ left: 22, top: 26, width: 64, height: 64, borderRadius: 20, background: ORANGE, display: "grid", placeItems: "center" })}><Plane color={WHITE} size={30} /></div>
      <div style={abs({ left: 104, top: 30, font: `700 20px ${FONT}`, color: INK, whiteSpace: "nowrap" })}>{title}</div>
      <div style={abs({ left: 104, top: 60, font: `500 18px ${FONT}`, color: GREY, whiteSpace: "nowrap" })}>{sub}</div>
      <div style={abs({ right: 24, top: 32, font: `500 16px ${FONT}`, color: "#b3aaa2" })}>agora</div>
    </div>
  );
  const aV = clamp(nA(t)), bV = clamp(nB(t));
  const notify = layer("notify", 470, 116, (
    <>
      {notifRow("Link enviado no Direct", "@bia.santos · QUERO", aV, (tb >= 26 ? 1 : -1) * (1 - aV) * (tb >= 26 ? 26 : 10))}
      {notifRow("Link enviado no Direct", "@lucas.m · QUERO", bV, -(1 - bV) * 26)}
    </>
  ));

  // cards behind the notification (outside the shape, in world space)
  const bmp = bump(since(g, tb, 26) * g.beat, 5) * (since(g, tb, 26) < 2 ? 1 : 0);
  const backCards = [0, 1].map((i) => {
    const v = clamp(backs[i](t), -0.05, 1.1);
    if (v < 0.002) return null;
    const k = i + 1;
    const sc = lerp(1 - 0.06 * k, 1, fn) - 0.02 * bmp;
    const y = lerp(13 * k, 124 * k, fn) + 8 * k * bmp;
    return (
      <div key={i} style={abs({ left: -235, top: -58 + y * v, width: 470, height: 116, borderRadius: 32, background: mixHex("#f3ebe4", WHITE, fn), opacity: clamp(v), transform: `scale(${sc.toFixed(4)})`, boxShadow: `0 18px 40px -20px rgba(28,20,13,${(0.4 * v).toFixed(3)})`, zIndex: -k })}>
        <div style={{ opacity: clamp(fn * 1.4 - 0.2) }}>{notifRow(i === 0 ? "Link enviado no Direct" : "Novo comentário: QUERO", i === 0 ? "@bia.santos · QUERO" : "@duda.r · Ateliê Coral", 1, 0)}</div>
      </div>
    );
  });

  // decor drifts once per loop (so the last frame equals the first)
  const ph = (t / loop) * Math.PI * 2;
  const pressScale = 1 - 0.04 * shapePress(t);
  const cur = { x: CX + cx * c, y: CY + (cy + panY) * c };

  return (
    <AbsoluteFill style={{ background: canvasUnder, overflow: "hidden", fontFamily: FONT }}>
      {variant === "flood" ? <div style={abs({ left: origin.x - canvasR, top: origin.y - canvasR, width: 2 * canvasR, height: 2 * canvasR, borderRadius: "50%", background: canvasOver })} /> : null}
      <div style={abs({ left: -240 + 50 * Math.sin(ph), top: 180 + 40 * Math.cos(ph), width: 820, height: 820, borderRadius: "50%", border: `120px solid ${P.deco}`, boxSizing: "border-box" })} />
      <div style={abs({ left: 700 + 40 * Math.cos(ph), top: 1380 + 50 * Math.sin(ph), width: 560, height: 560, borderRadius: 130, background: variant === "mono" ? "rgba(28,20,13,0.04)" : "rgba(0,0,0,0.07)", transform: `rotate(${(t / loop) * 90 + 12}deg)` })} />
      <div style={abs({ left: 880 + 30 * Math.sin(2 * ph), top: 300 + 24 * Math.cos(ph), width: 130, height: 130, borderRadius: "50%", background: P.deco })} />

      <div style={abs({ left: CX, top: CY, width: 0, height: 0, transformOrigin: "0 0", transform: `scale(${c.toFixed(5)}) translateY(${panY.toFixed(3)}px)` })}>
        {backCards}
        <div style={abs({ left: -w / 2, top: -h / 2, width: w, height: h, borderRadius: r, overflow: "hidden", background: shapeUnder, transform: `scale(${pressScale.toFixed(4)})`, boxShadow: "0 1px 2px rgba(28,20,13,0.14), 0 26px 50px -18px rgba(28,20,13,0.45)" })}>
          <div style={abs({ left: sx - sR, top: sy - sR, width: 2 * sR, height: 2 * sR, borderRadius: "50%", background: shapeKeys[si].color })} />
          {comment}
          {keyword}
          {trigger}
          {dm}
          {buttons}
          {carousel}
          {activate}
          {live}
          {notify}
        </div>
      </div>

      <svg style={abs({ left: 0, top: 0, width: 58, height: 58, transformOrigin: "7px 5px", transform: `translate(${(cur.x - 7).toFixed(2)}px, ${(cur.y - 5).toFixed(2)}px) scale(${(1 - 0.14 * clamp(cursorPress(t))).toFixed(4)})` })} viewBox="0 0 34 34">
        <path d="M4 2.5 L4 26.5 L10.2 20.6 L14.3 30 L18.6 28.1 L14.6 19 L23 19 Z" fill={INK} stroke={WHITE} strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </AbsoluteFill>
  );
};
