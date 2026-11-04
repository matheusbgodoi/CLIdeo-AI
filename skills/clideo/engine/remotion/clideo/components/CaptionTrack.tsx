import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionBlock, buildCaptionTrack } from "../lib/captionTrack";
import { SafeZonePreset, fullWidthBand, safeZoneFor } from "../lib/safeZones";
import { SerifFont, serifFace, uiFaces } from "../lib/fonts";
import { CaptionCard, CardPlacement, EnterFrom } from "./CaptionCard";
import { HookCard } from "./HookCard";
import { LEGACY_ENTER_FROM, englishName } from "../lib/legacyNames";
import { DEFAULT_CAPTION_SANS, OpeningHookSpec, resolveOpeningHook } from "../lib/openingHook";
import { OpeningHook } from "./OpeningHook";

/**
 * Renders a caption track plan (hook -> simple -> editorial -> cta) inside
 * the platform safe zone. Running captions sit on the bottom of the
 * full-width band (just above the right button rail); editorial blocks, CTAs
 * and hooks are centred in that band and shrink to fit it.
 */
export type CaptionTrackProps = {
  blocks: CaptionBlock[];
  language?: string;
  safeZone?: SafeZonePreset;
  showSafeZones?: boolean;
  heroSize?: number;
  hookKeywordSize?: number;
  color?: string;
  serifFont?: SerifFont;
  sansFont?: string;
  enterFrom?: EnterFrom;
  shadow?: boolean;
  openingHook?: OpeningHookSpec;
  /** Extra measured caption space; never reduces the computed reservation. */
  captionReservedHeight?: number;
  /** "outline" adds a thin dark outline under the words (contrast on light panels); default "soft". */
  contrast?: "soft" | "outline";
  /**
   * Anchored layout (one fixed caption place): every card's bottom edge sits on
   * `baselineY`; editorial/CTA cards may grow up to `minTopAt(showStartMs)` (e.g.
   * just under the chin, from the stage layout). Hooks may cover the face.
   */
  anchor?: { baselineY: number; minTopAt?: (ms: number) => number };
};

const BOTTOM_GAP = 24; // px above the band's bottom edge for running captions

export const SafeZoneOverlay: React.FC<{ preset: SafeZonePreset }> = ({ preset }) => {
  const { width, height } = useVideoConfig();
  const z = safeZoneFor(preset, width, height);
  const dead: React.CSSProperties = { position: "absolute", background: "rgba(229,57,53,0.38)" };
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ ...dead, left: 0, right: 0, top: 0, height: z.top }} />
      <div style={{ ...dead, left: 0, right: 0, top: z.bottom, bottom: 0 }} />
      <div style={{ ...dead, left: z.railLeft, right: 0, top: Math.max(z.railTop, z.top), height: z.bottom - Math.max(z.railTop, z.top) }} />
      {z.sidesDead ? (
        <>
          <div style={{ ...dead, left: 0, width: z.left, top: z.top, height: z.bottom - z.top }} />
          {z.railTop > z.top ? <div style={{ ...dead, left: z.right, right: 0, top: z.top, height: z.railTop - z.top }} /> : null}
        </>
      ) : null}
    </AbsoluteFill>
  );
};

export const CaptionTrack: React.FC<CaptionTrackProps> = ({
  blocks,
  language,
  safeZone = "instagram-reels",
  showSafeZones = false,
  heroSize = 170,
  hookKeywordSize = 230,
  color = "#FFFFFF",
  serifFont = "playfair",
  sansFont = DEFAULT_CAPTION_SANS,
  enterFrom = "bottom",
  shadow = true,
  contrast = "soft",
  anchor,
  openingHook,
  captionReservedHeight,
}) => {
  const { fps, width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const band = fullWidthBand(safeZoneFor(safeZone, width, height), width);
  const serif = serifFace(serifFont);
  const cards = React.useMemo(() => buildCaptionTrack(blocks), [blocks]);
  const effectiveAnchor = anchor ?? (openingHook ? { baselineY: 1000 * height / 1920 } : undefined);
  const headline = React.useMemo(() => openingHook ? resolveOpeningHook(openingHook, {
    width, height, safeZone, captions: cards, heroSize, sansFont, language: language ?? blocks[0]?.language,
    captionBaselineY: effectiveAnchor?.baselineY, captionHeight: captionReservedHeight,
  }) : null, [openingHook, width, height, safeZone, cards, heroSize, sansFont, language, blocks, effectiveAnchor?.baselineY, captionReservedHeight]);
  if (headline) uiFaces(); // Registers the measured Geist face before rendering.

  const running: CardPlacement = {
    y: effectiveAnchor ? effectiveAnchor.baselineY : band.bottom - BOTTOM_GAP * (height / 1920),
    align: "bottom",
    maxWidth: band.width,
    maxHeight: (band.bottom - band.top) * 0.4,
  };
  const centredAt = (showStartMs: number): CardPlacement =>
    effectiveAnchor
      ? {
          y: effectiveAnchor.baselineY,
          align: "bottom",
          maxWidth: band.width * 0.92,
          maxHeight: effectiveAnchor.baselineY - (effectiveAnchor.minTopAt ? effectiveAnchor.minTopAt(showStartMs) : band.top),
        }
      : { y: band.centerY, align: "center", maxWidth: band.width * 0.92, maxHeight: (band.bottom - band.top) * 0.9 };

  return (
    <AbsoluteFill>
      {cards.map((card, i) => {
        const from = Math.round((card.showStartMs / 1000) * fps);
        const duration = Math.max(1, Math.round((card.endMs / 1000) * fps) - from);
        const exitFrame = card.cutToNext ? null : duration;
        return (
          <Sequence key={i} from={from} durationInFrames={duration} layout="none">
            {card.kind === "hook" ? (
              <HookCard
                spec={card.spec}
                serif={serif}
                sansFont={sansFont}
                centerY={band.centerY}
                bottomY={effectiveAnchor?.baselineY}
                maxWidth={band.width * 0.9}
                keywordSize={hookKeywordSize}
                exitFrame={exitFrame ?? duration + fps}
              />
            ) : (
              <CaptionCard
                caption={card.caption}
                variant={card.variant}
                enterFrom={englishName(enterFrom, LEGACY_ENTER_FROM) ?? "bottom"}
                heroSize={heroSize}
                color={color}
                serif={serif}
                sansFont={sansFont}
                placement={card.variant === "simple" ? running : centredAt(card.showStartMs)}
                shadow={shadow}
                contrast={contrast}
                exitFrame={exitFrame}
                originMs={card.showStartMs}
              />
            )}
          </Sequence>
        );
      })}
      {headline ? <OpeningHook hook={headline} frame={frame} fps={fps} /> : null}
      {showSafeZones ? <SafeZoneOverlay preset={safeZone} /> : null}
    </AbsoluteFill>
  );
};
