import React, { useEffect, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ease } from "../lib/easeWizz";
import { typewriterFace, TypewriterFont } from "../lib/fonts";
import { rng, typeText, TypeOptions } from "../lib/typewriter";
import { resolveAsset } from "../lib/resolveAsset";

/**
 * B-roll / title: words typed on paper by a typewriter.
 *
 * Two looks:
 * - **pack** (`pack: "clideo/packs/<name>/pack.json"`, made by `clideo typewriter-pack` from the user's licensed template
 *   assets): the photographed machine across the bottom, one of its typebar sequences striking for every letter (the
 *   space bar's own sequence on spaces), the paper bail on top, paper and ink textures, a warm desaturated film grade,
 *   vignette, flicker, grain and gate weave — composed like the After Effects "Typewriter" opener it matches. Letters
 *   appear on the typebar's impact frame at a fixed strike point and the carriage (paper, text, bail) moves one column
 *   left per letter, so the line grows to the left and ends centred; a carriage return slides it back and feeds a line.
 * - **procedural** (no pack): the same layout drawn in code (paper noise, a dark platen, a type guide), for machines
 *   without a pack.
 * Letters strike on a fixed grid (a typewriter advances the same amount for every key), each a little off its baseline,
 * tilted and inked unevenly. Marks afterwards: marker, underline or strike-through.
 *
 * Sound: lib/brollSfx.ts → typewriterCues(typeText(lines, opts)) — a key per strike on the letter's impact, the space
 * bar on spaces, the carriage return between lines and the bell at the end.
 */
export interface TypeMark {
  atS: number;
  line: number;
  from: number; // first character (column)
  to: number; // last character, inclusive
  kind?: "marker" | "underline" | "strike";
  color?: string;
}

export interface TypewriterPack {
  fps: number;
  strikes: string[][]; // frame paths (relative to public/), one list per typebar sequence
  space: string[];
  paper?: string;
  ink?: string;
  bail?: string;
  impactFrame: number; // 0-based frame of a strike sequence where the type meets the paper
  guideX: number; // the strike point, as a fraction of the 16:9 frame width
}

export interface TypewriterProps extends TypeOptions {
  lines: string[];
  pack?: string; // path of a pack.json under public/ (or absolute)
  font?: TypewriterFont; // "cutive" (default) | "special-elite"
  fontPx?: number;
  marks?: TypeMark[];
  paper?: string;
  ink?: string;
  machineSrc?: string; // procedural look only: a picture of the machine's front over the bottom edge
  follow?: boolean; // procedural look: move the carriage so the strike point stays fixed (default true)
  film?: boolean; // grade, flicker, grain, weave (default: on with a pack)
  endBell?: boolean; // the bell after the last letter (sound cue; default true)
}

const NOISE =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.3 0 0 0 0 0.22 0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
const grain = (seed: number) =>
  `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' seed='${seed}' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>")`;

const usePack = (path?: string): TypewriterPack | null => {
  const [pack, setPack] = useState<TypewriterPack | null>(null);
  const [handle] = useState(() => (path ? delayRender(`typewriter pack ${path}`) : null));
  useEffect(() => {
    if (!path || handle === null) return;
    fetch(path.startsWith("/") ? resolveAsset(path) : staticFile(path))
      .then((r) => r.json())
      .then((j: TypewriterPack) => {
        setPack(j);
        continueRender(handle);
      })
      .catch((e) => cancelRender(new Error(`typewriter pack ${path}: ${e}`)));
  }, [path, handle]);
  return pack;
};

export const Typewriter: React.FC<TypewriterProps> = (props) => {
  const pack = usePack(props.pack);
  if (props.pack && !pack) return null;
  return pack ? <PackTypewriter {...props} pack={undefined} data={pack} /> : <ProceduralTypewriter {...props} />;
};

// ---------------------------------------------------------------- pack look (matches the AE opener)

const PackTypewriter: React.FC<TypewriterProps & { data: TypewriterPack }> = ({ lines, data, font = "cutive", fontPx, marks = [], film = true, follow = true, ...opts }) => {
  const f = useCurrentFrame();
  const { fps, width: W, height: H, durationInFrames } = useVideoConfig();
  const t = f / fps;
  const face = typewriterFace(font);
  const landscape = W >= H;
  const typed = typeText(lines, { cps: 7, startS: 0.6, ...opts });

  // machine plate: a 16:9 picture whose machine starts at 41.7 % of its height; the template frames it 22.8 % low, so
  // only the ribbon band and the type guide show (measured on the template's render). Landscape fills the width as the
  // template does; portrait scales it up so the visible machine is a band of ~30 % of the frame, the strike point centred
  const MACHINE_TOP = 0.417, CROP = 0.228;
  const scale = landscape ? W / 1920 : Math.max(W / 1920, (0.3 * H) / ((1 - CROP - MACHINE_TOP) * 1080));
  const plateW = 1920 * scale, plateH = 1080 * scale;
  const plateLeft = landscape ? 0 : W / 2 - data.guideX * plateW;
  const plateTop = H - plateH + CROP * plateH;
  const machineTop = plateTop + MACHINE_TOP * plateH;

  // which machine frame: the latest strike whose sequence is still running, else the machine at rest
  const fr = data.fps;
  let src = data.strikes[0][0];
  for (const s of typed.strikes) {
    const isSpace = s.ch === " ";
    const seq = isSpace && data.space.length ? data.space : data.strikes[Math.floor(rng(s.line * 97 + s.col * 13 + 5)() * data.strikes.length)];
    const start = s.atS - (isSpace ? 0 : data.impactFrame / fr);
    const k = Math.floor((t - start) * fr);
    if (k >= 0 && k < seq.length) src = seq[k];
  }

  // text: Cutive Mono on a fixed grid, centred, sitting above the machine; earlier lines feed up on a return
  const longestLine = Math.max(...lines.map((l) => l.length));
  const size = fontPx ?? Math.min(landscape ? 0.047 * W : 0.1 * W, (0.86 * W) / (longestLine * 0.6));
  const adv = size * 0.6;
  const lead = size * 1.55;
  const baseY = landscape ? 0.47 * H : machineTop - 0.13 * H;
  // the carriage, as the template moves it: the paper (text and bail) slides left one column per letter while the
  // machine stays; the line's end is a fixed strike point placed so the finished line is centred — the text grows to
  // the left, readable the whole time. A carriage return slides the paper back and feeds a line. `follow: false` keeps
  // the text still and centred.
  const longest = Math.max(...lines.map((l) => l.length));
  const strikeX = Math.min(0.94 * W, W / 2 + (longest * adv) / 2);
  const last = typed.strikes.filter((s) => s.atS <= t).pop();
  const ret = typed.returns.filter((r) => r.atS <= t).pop();
  let line = 0, col = 0;
  if (last) {
    line = last.line;
    col = last.col + ease("out", (t - last.atS) / 0.07);
  }
  if (ret && (!last || ret.atS >= last.atS)) {
    const from = (typed.strikes.filter((s) => s.line === ret.line).pop()?.col ?? 0) + 1;
    const p = ease("inOut", (t - ret.atS) / 0.45);
    col = from * (1 - p);
    line = ret.line + ease("expoOut", (t - ret.atS) / 0.4);
  }
  // never let a line already typed leave the frame (after a carriage return the paper would carry it off the right edge)
  const typedWidth = Math.max(0, ...typed.strikes.filter((s) => s.atS <= t).map((s) => s.col + 1)) * adv;
  const originX = follow ? Math.min(strikeX - col * adv, 0.96 * W - typedWidth) : W / 2 - (longest * adv) / 2;
  const carriage = follow ? originX - (strikeX - longest * adv) : 0; // how far right of its final place the paper still is
  const fed = follow ? line : typed.returns.reduce((n, r) => n + ease("expoOut", (t - r.atS) / 0.4), 0);
  const lineY = (l: number) => baseY + (l - fed) * lead;

  // a jolt on each impact, a slow push, flicker and gate weave
  const lastKey = typed.strikes.filter((s) => s.atS <= t && s.ch !== " ").pop();
  const since = lastKey ? t - lastKey.atS : 9;
  const jolt = since < 2 / fps ? 1 - since * fps * 0.5 : 0;
  const push = 1 + 0.025 * ease("inOut", t / (durationInFrames / fps));
  const r = rng(f * 7 + 3);
  const flicker = film ? 1 + (r() - 0.5) * 0.05 : 1;
  const weaveX = film ? (r() - 0.5) * 1.2 : 0, weaveY = film ? (r() - 0.5) * 1.2 : 0;

  // the bail across the top, its knob at ~55 % of the width
  const bailW = 1.72 * 1920 * (landscape ? scale : W / 1080);
  const bailLeft = (landscape ? 0.546 : 0.5) * W - 0.4375 * bailW + carriage;
  const bailTop = 100 * (bailW / 3302) - 117 * (bailW / 3302); // the knob's lower edge 100 px down (at 1920 wide)

  const glyphs = typed.strikes.filter((s) => s.atS <= t && s.ch !== " ");
  const textLayer = (ink: boolean) =>
    glyphs.map((s, i) => {
      const age = t - s.atS;
      const hit = age < 2 / fps ? 1.06 : 1;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: originX + (s.col + s.dx) * adv,
            top: lineY(s.line) + s.dy * size - size * 0.8,
            width: adv,
            textAlign: "center",
            fontFamily: face.fontFamily,
            fontSize: size,
            lineHeight: 1,
            transform: `rotate(${s.rot * 0.6}deg) scale(${hit})`,
            ...(ink
              ? { color: `rgba(38,39,34,${(0.5 + 0.25 * s.ink).toFixed(3)})`, WebkitTextStroke: `${(size * 0.006).toFixed(2)}px rgba(38,39,34,0.4)`, textShadow: `0 0 ${(size * 0.014).toFixed(2)}px rgba(38,39,34,0.45)` }
              : data.ink
                ? { backgroundImage: `url(${staticFile(data.ink)})`, backgroundSize: `${W}px auto`, backgroundPosition: `${-(originX + s.col * adv)}px ${-lineY(s.line)}px`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }
                : {}),
          }}
        >
          {s.ch}
        </div>
      );
    });

  return (
    <AbsoluteFill style={{ background: "#0d0c0a", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${weaveX}px, ${weaveY}px) scale(${push})`, filter: `brightness(${flicker})` }}>
        {/* paper (moves a hair on each impact) */}
        <AbsoluteFill style={{ transform: `translateY(${jolt * size * 0.035}px)` }}>
          <AbsoluteFill style={{ background: "#c1c3b8" }} />
          {data.paper ? <Img src={staticFile(data.paper)} style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", mixBlendMode: "multiply", opacity: 0.8 }} /> : null}
          <div style={{ filter: "blur(0.45px)" }}>
            {textLayer(true)}
            <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", opacity: 0.4 }}>{textLayer(false)}</div>
          </div>
          {marks.map((m, i) => {
            const p = ease("out", (t - m.atS) / 0.4);
            if (p <= 0) return null;
            const x = originX + m.from * adv, w = (m.to - m.from + 1) * adv * p, y = lineY(m.line);
            const kind = m.kind ?? "underline";
            const color = m.color ?? (kind === "marker" ? "rgba(180, 40, 30, 0.35)" : "rgba(150, 30, 24, 0.85)");
            if (kind === "marker") return <div key={i} style={{ position: "absolute", left: x - adv * 0.1, top: y - size * 0.85, width: w + adv * 0.2, height: size * 1.05, background: color, mixBlendMode: "multiply", transform: "rotate(-0.6deg)" }} />;
            return <div key={i} style={{ position: "absolute", left: x, top: kind === "strike" ? y - size * 0.32 : y + size * 0.14, width: w, height: Math.max(2, size * 0.05), background: color, transform: "rotate(-0.5deg)" }} />;
          })}
          {data.bail ? <Img src={staticFile(data.bail)} style={{ position: "absolute", left: bailLeft, top: bailTop, width: bailW }} /> : null}
        </AbsoluteFill>
        {/* the machine */}
        <Img src={staticFile(src)} style={{ position: "absolute", left: plateLeft, top: plateTop, width: plateW, height: plateH, filter: "brightness(0.72) contrast(1.08) saturate(0.85) blur(0.7px)" }} />
      </AbsoluteFill>
      {film ? (
        <>
          {/* warm, desaturated grade and a strong lens vignette (measured on the template: corners ~38 % of the centre) */}
          <AbsoluteFill style={{ background: "#e9e8dc", mixBlendMode: "multiply", opacity: 0.5 }} />
          <AbsoluteFill style={{ background: "radial-gradient(ellipse 68% 70% at 50% 44%, rgba(0,0,0,0) 34%, rgba(8,8,6,0.6) 76%, rgba(8,8,6,0.84) 100%)" }} />
          <AbsoluteFill style={{ backgroundImage: grain(f % 24), opacity: 0.13, mixBlendMode: "overlay" }} />
          {/* film lifts the blacks (the template's machine never goes below ~20) */}
          <AbsoluteFill style={{ background: "#16150f", mixBlendMode: "screen" }} />
        </>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- procedural look (no pack)

const ProceduralTypewriter: React.FC<TypewriterProps> = ({ lines, font = "cutive", fontPx, marks = [], paper = "#ece4d2", ink = "#1f1b16", machineSrc, follow = true, film = false, ...opts }) => {
  const f = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const t = f / fps;
  const face = typewriterFace(font);
  const size = fontPx ?? width * 0.09;
  const adv = size * 0.6; // grid advance per character
  const lead = size * 1.45; // line feed
  const typed = typeText(lines, opts);

  // where the carriage is: the last strike (or the start of the next line after a return)
  const done = typed.strikes.filter((s) => s.atS <= t);
  const last = done[done.length - 1];
  const ret = typed.returns.filter((r) => r.atS <= t).pop();
  let line = last ? last.line : 0;
  let col = last ? last.col + 1 : 0;
  if (ret && (!last || ret.atS > last.atS)) {
    // between a carriage return and the next strike: slide back to column 0 and feed one line
    const moveP = ease("expoOut", (t - ret.atS) / 0.45);
    const fromCol = (typed.strikes.filter((s) => s.line === ret.line).pop()?.col ?? 0) + 1;
    col = fromCol * (1 - moveP);
    line = ret.line + moveP;
  }
  const longest = Math.max(...lines.map((l) => l.length));
  const caretX = follow ? width / 2 : width / 2 - (longest * adv) / 2 + col * adv;
  // when the typing is done the carriage glides so the whole text sits centred
  const centred = width / 2 - (longest * adv) / 2;
  const settle = ease("inOut", (t - typed.endS - 0.35) / 0.7);
  const originX = (caretX - col * adv) * (1 - settle) + centred * settle; // x of column 0
  const strikeY = height * 0.6;
  const baseY = strikeY - line * lead; // the strike line stays put; the paper feeds up

  const sinceStrike = last ? t - last.atS : 9;
  const jolt = sinceStrike < 2 / fps ? 1 - sinceStrike * fps * 0.5 : 0;
  const push = 1 + 0.06 * ease("inOut", t / (durationInFrames / fps));
  const flicker = 1 + (rng(f + 1)() - 0.5) * (film ? 0.05 : 0.04);

  return (
    <AbsoluteFill style={{ background: "#16120e", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${push}) translateY(${jolt * size * 0.03}px)`, filter: `brightness(${flicker})` }}>
        <AbsoluteFill style={{ background: paper }} />
        <AbsoluteFill style={{ backgroundImage: NOISE, opacity: 0.55, mixBlendMode: "multiply" }} />
        {typed.strikes
          .filter((s) => s.atS <= t && s.ch !== " ")
          .map((s, i) => {
            const hit = t - s.atS < 2 / fps ? 1.14 : 1;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: originX + (s.col + s.dx) * adv,
                  top: baseY + (s.line + s.dy) * lead - size * 0.8,
                  width: adv,
                  textAlign: "center",
                  fontFamily: face.fontFamily,
                  fontSize: size,
                  lineHeight: 1,
                  color: ink,
                  opacity: s.ink,
                  transform: `rotate(${s.rot}deg) scale(${hit})`,
                  textShadow: `0 0 ${size * 0.02}px ${ink}`,
                }}
              >
                {s.ch}
              </div>
            );
          })}
        {marks.map((m, i) => {
          const p = ease("out", (t - m.atS) / 0.4);
          if (p <= 0) return null;
          const x = originX + m.from * adv;
          const w = (m.to - m.from + 1) * adv * p;
          const y = baseY + m.line * lead;
          const kind = m.kind ?? "marker";
          const color = m.color ?? (kind === "marker" ? "rgba(232, 60, 50, 0.38)" : "#c4302b");
          if (kind === "marker")
            return <div key={i} style={{ position: "absolute", left: x - adv * 0.1, top: y - size * 0.85, width: w + adv * 0.2, height: size * 1.05, background: color, mixBlendMode: "multiply", transform: "rotate(-0.6deg)", borderRadius: size * 0.08 }} />;
          const top = kind === "strike" ? y - size * 0.32 : y + size * 0.14;
          return <div key={i} style={{ position: "absolute", left: x, top, width: w, height: Math.max(3, size * 0.06), background: color, borderRadius: size * 0.04, transform: "rotate(-0.5deg)" }} />;
        })}
        {/* the platen roller under the paper, and the type guide at the strike point */}
        <div style={{ position: "absolute", left: 0, right: 0, top: strikeY + size * 0.55, height, background: "linear-gradient(180deg, #2b2621 0%, #0f0d0b 18%, #1d1915 40%, #070605 100%)" }} />
        <div style={{ position: "absolute", left: width / 2 - adv * 0.9, top: strikeY + size * 0.28, width: adv * 1.8, height: size * 0.5, background: "linear-gradient(180deg, #8e8a83, #3b3833)", clipPath: "polygon(0 0, 38% 0, 50% 45%, 62% 0, 100% 0, 88% 100%, 12% 100%)" }} />
        {machineSrc ? <Img src={resolveAsset(machineSrc)} style={{ position: "absolute", left: 0, bottom: 0, width }} /> : null}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 70% at 50% 45%, transparent 55%, rgba(10,6,2,0.65) 100%)" }} />
    </AbsoluteFill>
  );
};
