import React from "react";
import type { ResolvedOpeningHook } from "../lib/openingHook";

/** Complete written copy is present on the first frame; speech remains separate. */
export const OpeningHook: React.FC<{ hook: ResolvedOpeningHook; frame: number; fps: number }> = ({ hook, frame, fps }) => {
  const timeMs = frame / fps * 1000;
  if (timeMs < hook.startMs || timeMs >= hook.endMs) return null;
  const enter = Math.min(1, (timeMs - hook.startMs) / 220);
  const eased = 1 - (1 - enter) ** 3;
  const opacity = Math.min(1, (hook.endMs - timeMs) / 140);
  return (
    <div
      data-clideo-opening-hook="true"
      aria-label={hook.text}
      style={{
        position: "absolute", ...hook.rect, boxSizing: "border-box",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: hook.padding, borderRadius: hook.padding * 0.75,
        backgroundColor: hook.backgroundColor, color: hook.color,
        fontFamily: '"Geist", Arial, sans-serif', fontSize: hook.fontSize,
        fontWeight: 700, lineHeight: 1.08, textAlign: "center",
        opacity, transform: `scale(${0.98 + 0.02 * eased})`,
        transformOrigin: "center", pointerEvents: "none",
      }}
    >
      <div>{hook.lines.map((line, index) => <div key={index} style={{ whiteSpace: "pre" }}>{line || "\u00a0"}</div>)}</div>
    </div>
  );
};
