import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Clean repo label: the official GitHub mark (primer/octicons "mark-github",
 * MIT) + `owner / name`. Never a URL. Pops in with an ease-out after `delayS`.
 */
const MARK =
  "M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943";

export const GitHubMark: React.FC<{ size: number; color?: string }> = ({ size, color = "#FFFFFF" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block", flexShrink: 0 }}>
    <path d={MARK} fill={color} />
  </svg>
);

export const GitHubBadge: React.FC<{
  owner?: string;
  name: string;
  size?: number; // font size of the repo name
  delayS?: number;
}> = ({ owner, name, size = 42, delayS = 0.15 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = interpolate(frame, [delayS * fps, (delayS + 0.45) * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: size * 0.42,
        padding: `${size * 0.36}px ${size * 0.62}px`,
        borderRadius: 999,
        background: "rgba(13,17,23,0.82)",
        border: "1.5px solid rgba(255,255,255,0.14)",
        boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
        backdropFilter: "blur(12px)",
        fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
        whiteSpace: "nowrap",
        opacity: p,
        transform: `translateY(${(1 - p) * 18}px) scale(${0.92 + 0.08 * p})`,
      }}
    >
      <GitHubMark size={size * 1.15} />
      <span style={{ fontSize: size, letterSpacing: "-0.02em", lineHeight: 1 }}>
        {owner ? <span style={{ color: "rgba(255,255,255,0.55)", fontWeight: 400 }}>{owner} / </span> : null}
        <span style={{ color: "#FFFFFF", fontWeight: 700 }}>{name}</span>
      </span>
    </div>
  );
};
