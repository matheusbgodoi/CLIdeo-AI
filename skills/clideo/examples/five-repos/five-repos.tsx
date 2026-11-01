/**
 * Reel "5 repos" (Matheus, 2026-10-31): full-frame talking head that splits
 * when he points up; each repo gets a top panel (b-roll + GitHub badge).
 * Cut timeline (ms) from the 57.06 s cut. Assets are not shipped: point A() at
 * your own public/clideo/<reel-id>/ folder (the author's local project is "cinco-repos").
 */
import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { CaptionTrack } from "../components/CaptionTrack";
import { GitHubBadge } from "../components/GitHubBadge";
import { PageBroll } from "../components/PageBroll";
import { PanelRenderer, SpeakerStage } from "../components/SpeakerStage";
import { resolveAsset } from "../lib/resolveAsset";
import { StageGeometry, StageSegment, captionTopAt } from "../lib/stage";

const A = (f: string) => `clideo/five-repos/${f}`;

// Measured on the cover-fitted cut at zoom 1 (100 px grid): hair 480, chin 970.
const GEO: StageGeometry = {
  width: 1080,
  height: 1920,
  face: { x: 500, y: 725, top: 480, bottom: 970 },
  seamY: 1000,
  fadePx: 230,
  headGap: 18,
  transitionMs: 450,
  chinGap: 26,
  splitCaptionTop: 650,
};

// Mode changes land on the cut points 27 260 and 51 550 ms (hides the jump);
// the other two cuts (39 410, 50 680) get a punch-in inside the split.
const SEGMENTS: StageSegment[] = [
  { fromMs: 0, mode: "full", zoom: 1.15 },
  // split after the hook card leaves (2 980), on "mas na verdade é porque você tá usando ele pelado"
  // ("but really it's because you're using it naked")
  { fromMs: 2980, mode: "split", panel: "naked" },
  { fromMs: 4200, mode: "split", panel: "superman", enter: "cut" },
  { fromMs: 7700, mode: "full", zoom: 1.25 },
  { fromMs: 11450, mode: "split", panel: "antiwebslop" },
  { fromMs: 17800, mode: "split", panel: "webscraping" },
  { fromMs: 25150, mode: "full", zoom: 1.15 },
  { fromMs: 27260, mode: "split", panel: "openmontage" },
  { fromMs: 33300, mode: "full", zoom: 1.25 },
  { fromMs: 37400, mode: "split", panel: "security" },
  { fromMs: 39410, mode: "split", panel: "security", zoom: 1.07 },
  { fromMs: 42000, mode: "full", zoom: 1.15 },
  { fromMs: 44900, mode: "full", zoom: 1.25 },
  { fromMs: 47700, mode: "split", panel: "leis" },
  { fromMs: 50680, mode: "split", panel: "leis", zoom: 1.07 },
  { fromMs: 51550, mode: "full", zoom: 1.32 },
];

const BADGE_TOP = 446; // just under the Reels top dead zone (420)
const CONTENT_CENTER_Y = 650; // visible band of the panel: 420..~880

const Badge: React.FC<{ owner: string; name: string }> = ({ owner, name }) => (
  <div style={{ position: "absolute", top: BADGE_TOP, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
    <GitHubBadge owner={owner} name={name} size={40} />
  </div>
);

/** The speaker's own room, enlarged and blurred: a clean stage for keyed clips. */
const RoomBackdrop: React.FC<{ fromMs: number }> = ({ fromMs }) => {
  const { fps } = useVideoConfig();
  return (
    <OffthreadVideo
      src={resolveAsset(A("cut_video.mp4"))}
      muted
      startFrom={Math.round((fromMs / 1000) * fps)}
      style={{ position: "absolute", width: 1080, height: 1920, top: -260, objectFit: "cover", transform: "scale(1.35)", filter: "blur(30px) brightness(0.62) saturate(0.9)" }}
    />
  );
};

const Keyed: React.FC<{ src: string; size: number; y: number; startFromS?: number }> = ({ src, size, y, startFromS = 0 }) => (
  <OffthreadVideo
    src={resolveAsset(src)}
    muted
    transparent
    startFrom={Math.round(startFromS * 30)}
    style={{ position: "absolute", width: size, height: size, left: (1080 - size) / 2, top: y - size / 2, filter: "drop-shadow(0 26px 40px rgba(0,0,0,0.45))" }}
  />
);

const NakedPanel: PanelRenderer = () => (
  <AbsoluteFill>
    <RoomBackdrop fromMs={2980} />
    {/* webm t = cut t - 0.95: clothes burst (webm 2.3 s) on "usando ele" ("using it") 3.25 s, naked on "pelado" ("naked") 3.52 s */}
    <Keyed src={A("claude-naked.webm")} size={640} y={CONTENT_CENTER_Y} startFromS={2.03} />
  </AbsoluteFill>
);

/** Superman enters through a white flash that hides the swap from the naked Claude. */
const SupermanPanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const flash = interpolate(frame, [0, 0.06 * fps, 0.5 * fps], [0.95, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const push = interpolate(frame, [0, 3.8 * fps], [1, 1.06], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <RoomBackdrop fromMs={4200} />
      <AbsoluteFill style={{ transform: `scale(${push})` }}>
        <Keyed src={A("claude-superman.webm")} size={680} y={CONTENT_CENTER_Y} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#FFFFFF", opacity: flash }} />
    </AbsoluteFill>
  );
};

/** Before/after dashboard; the redesign lands on "repaginada" ("makeover", 16.46 s). */
const AntiwebslopPanel: PanelRenderer = () => (
  <AbsoluteFill style={{ background: "#0b0b10" }}>
    <OffthreadVideo
      src={resolveAsset(A("antiwebslop.mp4"))}
      muted
      playbackRate={0.68}
      style={{ position: "absolute", width: 1080, height: 1076, top: 120, objectFit: "cover" }}
    />
    <Badge owner="cesaroeduardo" name="antiwebslop" />
  </AbsoluteFill>
);

const WebscrapingPanel: PanelRenderer = () => (
  <AbsoluteFill>
    <PageBroll
      src={A("page-webscraping.png")}
      view={{ x: 1350, width: 1450 }}
      centerY={CONTENT_CENTER_Y + 40}
      stops={[
        { atS: 0, y: 780 },
        { atS: 4.4, y: 820 },
        { atS: 5.2, y: 1150 },
      ]}
      highlights={[
        { atS: 0.5, y: 832, h: 50, x: 640, w: 1420, holdS: 3.4 },
        { atS: 5.5, y: 1095, h: 110, x: 980, w: 1100 },
      ]}
    />
    <Badge owner="gabrielgreco1" name="webscraping-expert" />
  </AbsoluteFill>
);

/** README hero, then the agent's own render in a phone on "vira seu editor de vídeo" ("becomes your video editor"). */
const OpenMontagePanel: PanelRenderer = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const phone = interpolate(t, [2.55, 3.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  return (
    <AbsoluteFill>
      <PageBroll
        src={A("page-openmontage.png")}
        view={{ x: 780, width: 1500 }}
        centerY={CONTENT_CENTER_Y + 30}
        stops={[
          { atS: 0, y: 4760 },
          { atS: 2.4, y: 5050 },
        ]}
        highlights={[{ atS: 0.9, y: 5180, h: 56, x: 330, w: 900, holdS: 1.7 }]}
      />
      <AbsoluteFill style={{ background: `rgba(0,0,0,${0.55 * phone})` }} />
      <div
        style={{
          position: "absolute",
          left: 540 - 135,
          top: 430 + (1 - phone) * 160,
          width: 270,
          height: 480,
          borderRadius: 34,
          overflow: "hidden",
          border: "6px solid #1c1f26",
          boxShadow: "0 30px 70px rgba(0,0,0,0.55)",
          opacity: phone,
          transform: `scale(${0.92 + 0.08 * phone})`,
        }}
      >
        {t >= 2.5 ? (
          <OffthreadVideo src={resolveAsset(A("openmontage-demo.mp4"))} muted startFrom={Math.round(0.4 * fps)} style={{ width: 270, height: 480, objectFit: "cover" }} />
        ) : null}
      </div>
      <Badge owner="calesthio" name="OpenMontage" />
    </AbsoluteFill>
  );
};

const SecurityPanel: PanelRenderer = () => (
  <AbsoluteFill>
    <PageBroll
      src={A("page-security.png")}
      view={{ x: 1100, width: 2200 }}
      centerY={CONTENT_CENTER_Y + 20}
      stops={[
        { atS: 0, y: 520 },
        { atS: 2.6, y: 560 },
        { atS: 3.4, y: 1300 },
      ]}
      highlights={[
        { atS: 0.85, y: 372, h: 70, x: 60, w: 2090, holdS: 2.3 },
        { atS: 3.6, y: 1318, h: 100, x: 60, w: 1640 },
      ]}
    />
    <Badge owner="cloudflare" name="security-audit-skill" />
  </AbsoluteFill>
);

const LeisPanel: PanelRenderer = () => (
  <AbsoluteFill>
    <PageBroll
      src={A("page-leis.png")}
      view={{ x: 770, width: 1450 }}
      centerY={CONTENT_CENTER_Y + 40}
      stops={[
        { atS: 0, y: 2600 },
        { atS: 2.2, y: 2640 },
        { atS: 2.8, y: 2930 },
      ]}
      highlights={[
        { atS: 1.45, y: 2558, h: 78, x: 80, w: 1300, holdS: 1.4 },
        { atS: 3.0, y: 2918, h: 56, x: 80, w: 1320 },
      ]}
    />
    <Badge owner="ctresb" name="leis" />
  </AbsoluteFill>
);

const PANELS: Record<string, PanelRenderer> = {
  naked: NakedPanel,
  superman: SupermanPanel,
  antiwebslop: AntiwebslopPanel,
  webscraping: WebscrapingPanel,
  openmontage: OpenMontagePanel,
  security: SecurityPanel,
  leis: LeisPanel,
};

export const Reel: React.FC<CaptionTrackVideoProps> = ({ videoSrc, blocks, serifFont, showSafeZones }) => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <SpeakerStage src={videoSrc ?? A("cut_video.mp4")} segments={SEGMENTS} geometry={GEO} panels={PANELS} />
    <CaptionTrack
      blocks={blocks}
      serifFont={serifFont}
      showSafeZones={showSafeZones}
      shadow
      anchor={{ baselineY: GEO.seamY, minTopAt: (ms) => captionTopAt(SEGMENTS, ms, GEO) }}
    />
  </AbsoluteFill>
);

export const STAGE_SEGMENTS = SEGMENTS;
