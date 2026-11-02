/**
 * Template: one reel with bespoke motion-graphic overlays.
 *
 * Copy to <engine workspace>/src/clideo/projects/<reel-id>.tsx ($CLIDEO_ENGINE),
 * replace the example overlay, and register it in projects/index.ts:
 *
 *   import { Reel } from "./<reel-id>";
 *   export const PROJECTS = [{ id: "<reel-id>", component: Reel }];
 *
 * Render: npx remotion render src/clideo/index.ts <reel-id> out.mp4 --props=plan.json
 *
 * Rules (references/motion-overlays.md): one new element per phrase; facts only
 * from the transcript; overlays live in SafeSlot regions and never in the face
 * box; they coexist with `simple` captions only (hook/editorial/cta cards own
 * the screen); entrance ~0.55 s, exit ~0.3 s, exits end before the next entry.
 */
import React from "react";
import { Easing, Sequence, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionTrackVideo, CaptionTrackVideoProps } from "../CaptionTrackVideo";
import { SafeSlot } from "../components/SafeSlot";

const ENTER_S = 0.55;
const EXIT_S = 0.3;

/** Card that rises in and drops out: 48 px rise, scale .94→1, light surface. */
const Card: React.FC<{ durationFrames: number; children: React.ReactNode }> = ({ durationFrames, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = interpolate(frame, [0, ENTER_S * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const exit = interpolate(frame, [durationFrames - EXIT_S * fps, durationFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.7, 0, 0.84, 0),
  });
  return (
    <div
      style={{
        opacity: Math.min(enter, exit),
        transform: `translateY(${(1 - enter) * 48 + (1 - exit) * -18}px) scale(${0.94 + 0.06 * enter})`,
        background: "#F7F5F0",
        color: "#111111",
        borderRadius: 36,
        padding: "36px 44px",
        boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
      }}
    >
      {children}
    </div>
  );
};

/** Count-up that lands on the spoken number at `landFrame` (ease-out-expo). */
const CountUp: React.FC<{ to: number; landFrame: number; suffix?: string }> = ({ to, landFrame, suffix = "" }) => {
  const frame = useCurrentFrame();
  const value = interpolate(frame, [Math.max(0, landFrame - 30), landFrame], [0, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.exp),
  });
  return (
    <span style={{ fontSize: 150, fontWeight: 800, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>
      {Math.round(value)}
      {suffix}
    </span>
  );
};

// Speaker's face box (hair + margin) in frame px, measured on stills at several
// timestamps (references/motion-overlays.md §5). EXAMPLE VALUES — measure yours.
const FACE = { left: 430, top: 470, width: 220, height: 230 };

// Overlay plan in transcript milliseconds (anchor = the spoken word).
// EXAMPLE ONLY — replace with this reel's facts.
const OVERLAYS = [{ fromMs: 3000, toMs: 5200, anchorMs: 3600, to: 3, suffix: "x", label: "mais vendas" }];

export const Reel: React.FC<CaptionTrackVideoProps> = (props) => {
  const { fps } = useVideoConfig();
  const f = (ms: number) => Math.round((ms / 1000) * fps);
  return (
    <CaptionTrackVideo {...props}>
      {OVERLAYS.map((o, i) => {
        const duration = f(o.toMs) - f(o.fromMs);
        return (
          <Sequence key={i} from={f(o.fromMs)} durationInFrames={duration} layout="none">
            <SafeSlot slot="stage" avoid={FACE} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Card durationFrames={duration}>
                <CountUp to={o.to} suffix={o.suffix} landFrame={f(o.anchorMs) - f(o.fromMs)} />
                <div style={{ fontSize: 44, fontWeight: 600, marginTop: 8 }}>{o.label}</div>
              </Card>
            </SafeSlot>
          </Sequence>
        );
      })}
    </CaptionTrackVideo>
  );
};
