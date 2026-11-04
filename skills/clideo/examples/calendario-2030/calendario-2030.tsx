/**
 * Reel "calendário 2030" v3 (Matheus, 2026-11-02): robot animation made by Claude vs a horse made
 * six months earlier. After the hook the two animations play alone for 3 s (the speaker leaves);
 * from then on something drawn or shown always explains the line: split panels that open with
 * their content, sketchbook animations (code -> robot, results chart, trophy, calendar), the model
 * logos, full-screen b-roll, and a brush-painted "estado da arte" over the blurred frame.
 * Cut timeline: the v3 cut (54.85 s): breaths trimmed off the block heads, the story reordered (robot ->
 * horse -> "seis meses" -> video/image AIs -> code -> 2027) and a 3.003 s gap after the hook; see artifacts.
 *
 * The face in this take is large (hair 300, chin 1040 at zoom 1): full mode keeps the face as low
 * as the caption room allows (stage.ts), split mode tucks the hair under the panel (negative headGap).
 * Sides follow his pointing: horse LEFT, robot RIGHT.
 */
import React from "react";
import { AbsoluteFill, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, useCurrentFrame } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { BrushTitle } from "../components/BrushTitle";
import { CaptionTrack } from "../components/CaptionTrack";
import { PaperCard } from "../components/PaperCard";
import { PanelRenderer, SpeakerStage } from "../components/SpeakerStage";
import { resolveAsset } from "../lib/resolveAsset";
import { StageGeometry, StageSegment, captionTopAt } from "../lib/stage";

const A = (f: string) => `clideo/calendario-2030/${f}`;
const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

// Measured on the LUT-graded cut at zoom 1 (100 px grid): hair 300, eyes 705, nose 790, chin 1040.
const GEO: StageGeometry = {
  width: 1080,
  height: 1920,
  face: { x: 480, y: 790, top: 300, bottom: 1040 },
  seamY: 1040,
  fadePx: 230,
  headGap: -265, // split: hair tucked under the panel, eyes at ~1180, chin ~1515
  transitionMs: 450,
  chinGap: 10,
  splitCaptionTop: 640,
  captionRoom: 80,
};

/** v3 cut times (s), from words_cut_v3.json (block starts are cut points). */
export const T = {
  robo: 5.68,
  claude: 6.6,
  codigo: 8.675,
  montage: 11.979,
  historia: 12.32,
  cenas: 13.14,
  camera: 14.24,
  som: 14.94,
  roteiro: 15.74,
  muitoBom: 16.46,
  desenho: 17.885,
  versus: 19.653,
  roboVs: 21.32,
  cavaloVs: 22.6,
  cavaloFull: 23.624,
  sonnet: 26.1,
  estado: 28.5,
  estadoWord: 28.88,
  daArte: 29.2,
  trofeu: 29.8,
  seisMeses: 32.132,
  acostumou: 35.068,
  video: 36.66,
  veo: 38.14,
  imagem: 39.0,
  gptImage: 40.02,
  nano: 41.08,
  soQue: 43.14,
  resultados: 43.61,
  calendario: 47.781,
};
const GAP = 90 / (30000 / 1001); // the two animations alone, after the hook
const DUO0 = 2.102;
const DUO1 = 5.105;

const SEGMENTS: StageSegment[] = [
  { fromMs: 0, mode: "full", zoom: 1.1 },
  { fromMs: DUO0 * 1000, mode: "split", panel: "duo" }, // under the full-screen duo until DUO1
  { fromMs: T.codigo * 1000, mode: "split", panel: "codigo", enter: "cut" },
  { fromMs: T.montage * 1000, mode: "full", zoom: 1.15 }, // under the robot montage
  { fromMs: T.desenho * 1000, mode: "split", panel: "flying" },
  { fromMs: T.versus * 1000, mode: "split", panel: "versus" },
  { fromMs: T.cavaloFull * 1000, mode: "split", panel: "sonnet", enter: "cut" }, // under the horse alone until T.sonnet
  { fromMs: T.estado * 1000, mode: "split", panel: "sonnet", zoom: 1.07 }, // under the brush title
  { fromMs: T.trofeu * 1000, mode: "split", panel: "trofeu", enter: "cut" },
  { fromMs: T.seisMeses * 1000, mode: "split", panel: "trofeu", zoom: 1.07 }, // under the evolution b-roll
  { fromMs: T.acostumou * 1000, mode: "split", panel: "logos", enter: "cut" },
  { fromMs: T.resultados * 1000, mode: "split", panel: "resultados", enter: "cut" },
  { fromMs: T.calendario * 1000, mode: "split", panel: "calendar", enter: "cut" },
];

/** Windows (s) where something covers the whole frame. */
const FULL_BROLL: [number, number][] = [
  [DUO0, DUO1],
  [T.montage, T.desenho],
  [T.cavaloFull, T.sonnet],
  [T.seisMeses, T.acostumou],
];
const SKETCH: [number, number][] = [
  [T.codigo, T.montage],
  [T.trofeu, T.seisMeses],
  [T.resultados, 99],
];
/** No caption cards here: the duo has no speech, the brush title is the caption. */
const NO_CAPTIONS: [number, number][] = [
  [DUO0, DUO1],
  [T.estado, T.trofeu],
];
const inside = (w: [number, number][], s: number) => w.some(([a, b]) => s >= a && s < b);
const captionTop = (ms: number) => {
  const s = ms / 1000;
  if (s >= T.seisMeses && s < T.acostumou) return 840;
  if (inside(FULL_BROLL, s)) return 560;
  if (inside(SKETCH, s)) return 870;
  return captionTopAt(SEGMENTS, ms, GEO);
};

const BADGE_TOP = 446;
const smooth = Easing.bezier(0.16, 1, 0.3, 1);
const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const prog = (frame: number, fromS: number, durS: number, easing = smooth) =>
  interpolate(frame, [f(fromS), f(fromS + durS)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });

/** The speaker's own room, enlarged and blurred. */
const RoomBackdrop: React.FC<{ fromS: number }> = ({ fromS }) => (
  <OffthreadVideo
    src={resolveAsset(A("cut_video_v3.mp4"))}
    muted
    startFrom={f(fromS)}
    style={{ position: "absolute", width: 1080, height: 1920, top: -300, objectFit: "cover", transform: "scale(1.35)", filter: "blur(30px) brightness(0.55) saturate(0.9)" }}
  />
);

/** A clip at a source time, cover-fitted into a box. */
const Clip: React.FC<{ src: string; atS: number; style: React.CSSProperties; position?: string }> = ({ src, atS, style, position }) => (
  <OffthreadVideo src={resolveAsset(A(src))} muted startFrom={f(atS)} style={{ objectFit: "cover", objectPosition: position, ...style }} />
);

/** White flash that hides a panel swap. */
const Flash: React.FC<{ peak?: number }> = ({ peak = 1 }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, 2, f(0.45)], [peak * 0.9, peak, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return <AbsoluteFill style={{ background: "#fff", opacity: o }} />;
};

/** Model badge: official mark + name. */
const ModelBadge: React.FC<{ logo: string; name: string; delayS?: number; size?: number }> = ({ logo, name, delayS = 0, size = 44 }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, delayS, 0.45);
  const pop = spring({ frame: frame - f(delayS), fps: FPS, config: { damping: 11, stiffness: 160 } });
  return (
    <div style={{ position: "absolute", top: BADGE_TOP, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          display: "inline-flex", alignItems: "center", gap: size * 0.4, padding: `${size * 0.34}px ${size * 0.62}px`, borderRadius: 999,
          background: "rgba(20,18,16,0.82)", border: "1.5px solid rgba(255,255,255,0.14)", boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
          fontFamily: SANS, whiteSpace: "nowrap", opacity: p, transform: `translateY(${(1 - p) * 22}px) scale(${0.9 + 0.1 * p})`,
        }}
      >
        <Img src={resolveAsset(A(logo))} style={{ width: size * 1.15, height: size * 1.15, transform: `rotate(${(1 - pop) * -90}deg) scale(${0.6 + 0.4 * pop})` }} />
        <span style={{ fontSize: size, fontWeight: 700, color: "#fff", letterSpacing: "-0.02em", lineHeight: 1 }}>{name}</span>
      </div>
    </div>
  );
};

const VsBadge: React.FC<{ x: number; y: number; atS: number; size?: number }> = ({ x, y, atS, size = 140 }) => {
  const frame = useCurrentFrame();
  if (frame < f(atS)) return null;
  const vs = spring({ frame: frame - f(atS), fps: FPS, config: { damping: 9, stiffness: 200 } });
  return (
    <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, background: "#E8825F", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SANS, fontWeight: 900, fontSize: size * 0.43, boxShadow: "0 16px 40px rgba(0,0,0,0.45)", transform: `scale(${vs}) rotate(${(1 - vs) * 30}deg)` }}>
      VS
    </div>
  );
};

/** A framed video card that glides in. */
const VideoCard: React.FC<{ src: string; atS: number; x: number; y: number; w: number; h: number; p: number; from?: "left" | "right" | "up"; position?: string }> = ({ src, atS, x, y, w, h, p, from = "up", position }) => {
  const dx = from === "left" ? -1 : from === "right" ? 1 : 0;
  const dy = from === "up" ? 1 : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 22, overflow: "hidden", boxShadow: "0 26px 60px rgba(0,0,0,0.5)", border: "3px solid rgba(255,255,255,0.9)", opacity: p, transform: `translate(${(1 - p) * dx * 140}px, ${(1 - p) * dy * 70}px) scale(${0.9 + 0.1 * p})` }}>
      <Clip src={src} atS={atS} position={position} style={{ width: w, height: h }} />
    </div>
  );
};

// ---------------------------------------------------------------- full-screen moments

/** After the hook: the two animations play alone, horse on top, robot below, 3 s. */
const DuoAlone: React.FC = () => {
  const frame = useCurrentFrame();
  const top = prog(frame, 0, 0.5);
  const bot = prog(frame, 0.12, 0.5);
  const push = interpolate(frame, [0, f(GAP)], [1, 1.08]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 952, overflow: "hidden", transform: `translateY(${(1 - top) * -400}px)` }}>
        <Clip src="horse.mp4" atS={0} style={{ width: 1080, height: 952, transform: `scale(${push})` }} position="55% 60%" />
      </div>
      <div style={{ position: "absolute", left: 0, top: 968, width: 1080, height: 952, overflow: "hidden", transform: `translateY(${(1 - bot) * 400}px)` }}>
        <Clip src="robot.mp4" atS={60.42} style={{ width: 1080, height: 952, transform: `scale(${push})` }} position="50% 50%" />
      </div>
      <VsBadge x={540} y={960} atS={0.3} size={150} />
      <Flash peak={0.9} />
    </AbsoluteFill>
  );
};

/** A cut that lands with a small zoom settle (keeps the montage alive). */
const CutIn: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [0, 8], [1.08, 1], { extrapolateRight: "clamp", easing: smooth });
  return <AbsoluteFill style={{ transform: `scale(${z})` }}>{children}</AbsoluteFill>;
};

/** "Ela tem história, … tem roteiro, cara, tá muito bom isso": one scene per item, cut on the word. */
const ROBOT_CUTS: [number, number, string][] = [
  [T.montage, 38.2, "52% 45%"], // walking in the forest
  [T.historia, 42.6, "53% 45%"],
  [T.cenas, 57.4, "50% 50%"], // the ring, from above
  [T.camera, 54.9, "45% 40%"], // arm and jets
  [T.som, 60.45, "50% 60%"], // lift-off
  [T.roteiro, 66.4, "62% 50%"], // above the clouds
  [T.muitoBom, 48.7, "40% 45%"], // close on the robot
];
const RobotMontage: React.FC = () => (
  <AbsoluteFill>
    {ROBOT_CUTS.map(([at, src, pos], i) => {
      const next = i + 1 < ROBOT_CUTS.length ? ROBOT_CUTS[i + 1][0] : T.desenho;
      return (
        <Sequence key={i} from={f(at - T.montage)} durationInFrames={f(next) - f(at)} layout="none">
          <CutIn>
            <Clip src="robot.mp4" atS={src} style={{ width: 1080, height: 1920 }} position={pos} />
          </CutIn>
        </Sequence>
      );
    })}
  </AbsoluteFill>
);

/** "E esse cavalo aqui não é qualquer porcaria": the horse alone, framed on its own blurred copy. */
const HorseAlone: React.FC = () => {
  const frame = useCurrentFrame();
  const push = interpolate(frame, [0, f(T.sonnet - T.cavaloFull)], [1, 1.07]);
  return (
    <AbsoluteFill>
      <Clip src="horse.mp4" atS={0.5} style={{ position: "absolute", width: 1080, height: 1920, filter: "blur(36px) brightness(0.5)", transform: "scale(1.2)" }} />
      <div style={{ position: "absolute", left: 20, top: 430, width: 1040, height: 602, borderRadius: 26, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.6)", transform: `scale(${push})` }}>
        <Clip src="horse.mp4" atS={0.5} style={{ width: 1040, height: 602 }} />
      </div>
    </AbsoluteFill>
  );
};

/** "essa evolução foi em seis meses?": six months earlier (horse) over now (robot). */
const Evolution: React.FC = () => {
  const frame = useCurrentFrame();
  const pBot = prog(frame, 0.35, 0.5);
  const tag = (txt: string, p: number) => (
    <div style={{ position: "absolute", left: 18, top: 16, padding: "10px 22px", borderRadius: 999, background: "rgba(0,0,0,0.66)", color: "#fff", fontFamily: SANS, fontWeight: 800, fontSize: 40, opacity: p }}>{txt}</div>
  );
  return (
    <AbsoluteFill style={{ background: "#0d0c0b" }}>
      <div style={{ position: "absolute", left: 190, top: 440, width: 700, height: 380, borderRadius: 24, overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,0.6)", filter: "saturate(0.8)" }}>
        <Clip src="horse.mp4" atS={3.0} style={{ width: 700, height: 380 }} />
        {tag("6 meses atrás", 1)}
      </div>
      <div style={{ position: "absolute", left: 40, top: 1060, width: 1000, height: 540, borderRadius: 24, overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,0.6)", opacity: pBot, transform: `translateY(${(1 - pBot) * 90}px)` }}>
        <Clip src="robot.mp4" atS={67.0} style={{ width: 1000, height: 540 }} position="60% 50%" />
        {tag("agora", pBot)}
      </div>
    </AbsoluteFill>
  );
};

/** "e é do estado da arte": the frame blurs, dirty brush strokes paint in, the words land cinematic. */
const EstadoDaArte: React.FC = () => (
  <BrushTitle
    durationS={T.trofeu - T.estado}
    words={[
      { text: "estado", atS: T.estadoWord - T.estado, size: 190 },
      { text: "da arte", atS: T.daArte - T.estado, size: 150 },
    ]}
  />
);

/** Full-screen window: glides in (scale, blur, fade), leaves on a hard cut. */
const FullBroll: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp", easing: smooth });
  return <AbsoluteFill style={{ opacity: p, transform: `scale(${1.12 - 0.12 * p})`, filter: p < 1 ? `blur(${(1 - p) * 16}px)` : undefined, background: "#000" }}>{children}</AbsoluteFill>;
};

// ---------------------------------------------------------------- split panels

/** "Então, essa aqui do robô foi o Claude Fable 5.5": both side by side (horse left, robot right); the robot takes the panel. */
const DuoPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const t0 = DUO0; // mounted under the full-screen duo; visible from DUO1
  const grow = prog(frame, T.robo - t0, 0.55, inOut);
  const rx = interpolate(grow, [0, 1], [550, 0]);
  const ry = interpolate(grow, [0, 1], [520, 0]);
  const rw = interpolate(grow, [0, 1], [500, 1080]);
  const rh = interpolate(grow, [0, 1], [290, 1040]);
  const push = interpolate(frame, [f(T.robo - t0), f(T.codigo - t0)], [1, 1.12], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <RoomBackdrop fromS={t0} />
      {grow < 1 ? <VideoCard src="horse.mp4" atS={GAP} x={30 - grow * 160} y={520} w={500} h={290} p={1 - grow} from="left" /> : null}
      <div style={{ position: "absolute", left: rx, top: ry, width: rw, height: rh, borderRadius: interpolate(grow, [0, 1], [22, 0]), overflow: "hidden", boxShadow: grow < 1 ? "0 26px 60px rgba(0,0,0,0.5)" : undefined, border: grow < 0.9 ? "3px solid rgba(255,255,255,0.9)" : undefined }}>
        <Clip src="robot.mp4" atS={38.0} style={{ width: "100%", height: "100%", transform: `scale(${push})` }} position="52% 45%" />
      </div>
      {grow < 0.5 ? <VsBadge x={540} y={665} atS={0} size={110} /> : null}
      <ModelBadge logo="claude.svg" name="Claude Fable 5.5" delayS={T.claude - t0} />
    </AbsoluteFill>
  );
};

/** A drawn panel (clideo animate, sketchbook) taped over the blurred room, entering on a flash. */
const sketchPanel = (src: string, hits: number[]): PanelRenderer => {
  const Panel: PanelRenderer = () => (
    <AbsoluteFill>
      <RoomBackdrop fromS={0} />
      <PaperCard src={A(src)} hitsS={hits} enterS={0.4} />
      <Flash peak={0.95} />
    </AbsoluteFill>
  );
  return Panel;
};

/** "parece realmente que é um desenho animado": the robot flying above the clouds. */
const FlyingPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [0, f(T.acostumou - T.desenho)], [1, 1.1]);
  return (
    <AbsoluteFill>
      <Clip src="robot.mp4" atS={65.2} style={{ width: 1080, height: 1040, transform: `scale(${z})` }} position="60% 50%" />
    </AbsoluteFill>
  );
};

const LOGOS: { at: number; logo: string; name: string; maker: string; col: number; row: number }[] = [
  { at: T.veo, logo: "veo-icon.svg", name: "Veo 3", maker: "Google", col: 0, row: 0.5 },
  { at: T.gptImage, logo: "openai.svg", name: "GPT Image", maker: "OpenAI", col: 1, row: 0 },
  { at: T.nano, logo: "nano-banana-icon.svg", name: "Nano Banana", maker: "Google", col: 1, row: 1 },
];
const COL_X = [40, 560];
const rowY = (row: number) => 530 + row * 182;
/** Two columns (VÍDEO, IMAGEM) with empty slots from the first frame; each header lights on its word, each logo lands on its name; greyed on "só que". */
const LogosPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const t0 = T.acostumou;
  const dim = prog(frame, T.soQue - t0, 0.35);
  const head = (txt: string, x: number, on: number, p: number) => (
    <div style={{ position: "absolute", left: x, top: 452, width: 480, textAlign: "center", fontFamily: SANS, fontWeight: 900, fontSize: 46, letterSpacing: "0.12em", color: `rgba(255,255,255,${0.35 + 0.65 * on})`, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>{txt}</div>
  );
  return (
    <AbsoluteFill>
      <RoomBackdrop fromS={t0} />
      {head("VÍDEO", COL_X[0], 0.35 + 0.65 * prog(frame, T.video - t0, 0.3), prog(frame, 0, 0.4))}
      {head("IMAGEM", COL_X[1], prog(frame, T.imagem - t0, 0.3), prog(frame, 0.1, 0.4))}
      {LOGOS.map((l, i) => {
        const x = COL_X[l.col] + 10, y = rowY(l.row);
        const slot = prog(frame, 0.15 + i * 0.06, 0.4);
        const on = frame >= f(l.at - t0);
        const s = spring({ frame: frame - f(l.at - t0), fps: FPS, config: { damping: 13, stiffness: 170 } });
        const shine = interpolate(frame - f(l.at - t0), [4, 18], [-120, 520], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <React.Fragment key={i}>
            <div style={{ position: "absolute", left: x, top: y, width: 460, height: 166, borderRadius: 28, border: "3px dashed rgba(255,255,255,0.7)", opacity: slot * (on ? 1 - s : 1) }} />
            {on ? (
              <div
                style={{
                  position: "absolute", left: x, top: y, width: 460, height: 166, borderRadius: 28, background: "#fff", overflow: "hidden",
                  boxShadow: "0 24px 60px rgba(0,0,0,0.45)", display: "flex", alignItems: "center", gap: 22, padding: "0 26px", boxSizing: "border-box",
                  transform: `translateY(${(1 - s) * 60}px) scale(${0.75 + 0.25 * s}) rotate(${(1 - s) * (l.col ? 5 : -5)}deg)`,
                  opacity: Math.min(1, s * 1.4) * (1 - 0.55 * dim), filter: dim > 0 ? `grayscale(${dim})` : undefined,
                }}
              >
                <Img src={resolveAsset(A(l.logo))} style={{ width: 96, height: 96, flexShrink: 0, transform: `rotate(${(1 - s) * -120}deg) scale(${0.5 + 0.5 * s})` }} />
                <div style={{ fontFamily: SANS, lineHeight: 1.05 }}>
                  <div style={{ fontSize: 28, color: "#6b6b6b", fontWeight: 500 }}>{l.maker}</div>
                  <div style={{ fontSize: l.name.length > 8 ? 46 : 56, color: "#111", fontWeight: 800, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>{l.name}</div>
                </div>
                <div style={{ position: "absolute", top: 0, bottom: 0, left: shine, width: 90, background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.85), transparent)", transform: "skewX(-18deg)" }} />
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

/** "essa animação do robô com o contraste desse cavalo": horse left, robot right (where he points). */
const VersusPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const t0 = T.versus;
  const pr = prog(frame, 0, 0.45);
  const ph = prog(frame, T.cavaloVs - t0 - 0.15, 0.45);
  return (
    <AbsoluteFill>
      <RoomBackdrop fromS={t0} />
      <VideoCard src="horse.mp4" atS={1.0} x={30} y={500} w={500} h={300} p={ph} from="left" />
      <VideoCard src="robot.mp4" atS={41.5} x={550} y={500} w={500} h={300} p={pr} from="right" position="53% 45%" />
      <VsBadge x={540} y={650} atS={T.cavaloVs - t0} />
    </AbsoluteFill>
  );
};

/** "Foi o Claude Sonnet 4.6 que fez": the horse in the panel, with the model badge. */
const SonnetPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const t0 = T.cavaloFull;
  const push = interpolate(frame, [f(T.sonnet - t0), f(T.trofeu - t0)], [1, 1.1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Clip src="horse.mp4" atS={2.0} style={{ position: "absolute", width: 1080, height: 1040, filter: "blur(30px) brightness(0.6)", transform: "scale(1.2)" }} />
      <AbsoluteFill style={{ transform: `scale(${push})` }}>
        <Clip src="horse.mp4" atS={2.0} style={{ position: "absolute", top: 330, width: 1080, height: 710 }} />
      </AbsoluteFill>
      <ModelBadge logo="claude.svg" name="Claude Sonnet 4.6" delayS={T.sonnet - t0 + 0.2} />
    </AbsoluteFill>
  );
};

const PANELS: Record<string, PanelRenderer> = {
  duo: DuoPanel,
  codigo: sketchPanel("codigo-sketch.mp4", [1.97, 2.95]),
  flying: FlyingPanel,
  logos: LogosPanel,
  resultados: sketchPanel("resultados-sketch.mp4", [0.29, 3.63]),
  versus: VersusPanel,
  sonnet: SonnetPanel,
  trofeu: sketchPanel("trofeu-sketch.mp4", [0.38, 1.82]),
  calendar: sketchPanel("calendario-sketch.mp4", [2.14, 4.84]),
};

/** Film grain and a soft vignette over the picture (under the captions). */
const FilmLook: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.38) 100%)" }} />
      <svg width={1080} height={1920} style={{ position: "absolute", opacity: 0.07, mixBlendMode: "overlay" }}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency={0.9} numOctaves={2} seed={frame % 24} stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

const Window: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => (
  <Sequence from={f(from)} durationInFrames={f(to) - f(from)} layout="none">{children}</Sequence>
);

/** Caption track; hidden where there is no speech (the duo) or where the brush title is the caption. */
const Captions: React.FC<CaptionTrackVideoProps> = (props) => {
  const frame = useCurrentFrame();
  const ms = frame / FPS * 1000;
  const headlineVisible = props.openingHook && ms >= (props.openingHook.startMs ?? 0) && ms < (props.openingHook.endMs ?? 3000);
  return (
    <AbsoluteFill style={{ opacity: inside(NO_CAPTIONS, frame / FPS) && !headlineVisible ? 0 : 1 }}>
      <CaptionTrack {...props} shadow anchor={{ baselineY: GEO.seamY, minTopAt: captionTop }} />
    </AbsoluteFill>
  );
};

export const Reel: React.FC<CaptionTrackVideoProps> = (props) => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <SpeakerStage src={props.videoSrc ?? A("cut_video_v3.mp4")} segments={SEGMENTS} geometry={GEO} panels={PANELS} />
    <Window from={DUO0} to={DUO1}><DuoAlone /></Window>
    <Window from={T.montage} to={T.desenho}><FullBroll><RobotMontage /></FullBroll></Window>
    <Window from={T.cavaloFull} to={T.sonnet}><FullBroll><HorseAlone /></FullBroll></Window>
    <Window from={T.estado} to={T.trofeu}><EstadoDaArte /></Window>
    <Window from={T.seisMeses} to={T.acostumou}><FullBroll><Evolution /></FullBroll></Window>
    <FilmLook />
    <Captions {...props} />
  </AbsoluteFill>
);

export const STAGE_SEGMENTS = SEGMENTS;
