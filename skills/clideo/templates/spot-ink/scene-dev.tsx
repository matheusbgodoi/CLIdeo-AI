/**
 * Dev harness for ONE Spot Ink scene (references/spot-ink.md §5). Copy to <engine>/src/spotink-dev/<scene>.tsx
 * (outside src/clideo/, so `clideo setup` never touches it), point the import at your scene, then from the engine root:
 *   clideo render dev props.json /path/out.png --frame N --entry src/spotink-dev/<scene>.tsx
 *   clideo render dev props.json /path/out.mp4 --frames A-B --entry src/spotink-dev/<scene>.tsx
 * The canvas is the split panel: 1080 x 1000 (frame y 0..1000). The reel paints paper first (unless the scene exports
 * DARK = true and paints its own ground), clips to the paper sheet whose bottom edge is a wavy ink line at y ~ 900,
 * and lays the speaker below. A faint guide here shows the Instagram top dead zone (y < 420), the caption zone
 * (y > 820) and the sheet edge (y 900): keep the scene's important content inside x 60..1020, y 430..820.
 */
import React, { useCallback } from "react";
import { AbsoluteFill, Composition, registerRoot } from "remotion";
import { SpotCanvas } from "../clideo/components/SpotCanvas";
import { Ctx } from "../clideo/lib/anime/surface";
import { Clock, paper } from "../clideo/lib/spotink";
import * as S from "../clideo/projects/gpt-cirurgia-ia/scenes/hook"; // <- your scene

const Dev: React.FC = () => {
  const paint = useCallback((ctx: Ctx, c: Clock, w: number, h: number) => {
    if (!(S as { DARK?: boolean }).DARK) paper(ctx, w, h);
    S.paint(ctx, c, w, h);
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = "#ff2d55";
    ctx.fillRect(0, 0, w, 420);
    ctx.fillStyle = "#ffcc00";
    ctx.fillRect(0, 820, w, 80);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 900, w, 100);
    ctx.restore();
  }, []);
  return (
    <AbsoluteFill style={{ background: "#333" }}>
      <SpotCanvas height={1000} paint={paint} />
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition id="dev" component={Dev} width={1080} height={1000} fps={30} durationInFrames={Math.ceil(S.DURATION * 30)} />
));
