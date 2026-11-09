/** Editable CLIdeo scene adapter. Upstream primitives remain in fx/, kit/ and lib/. */
import React from 'react';
import {AbsoluteFill, Freeze, Img, OffthreadVideo, staticFile, useCurrentFrame} from 'remotion';
import {Seam, seamSpan, type SeamRecipe} from './fx/Seam';
import {TypeLine, type TypePresetName} from './fx/TypePresets';
import {FilmProvider} from './lib/film';
import {FontGate} from './lib/FontGate';
import {fitSize} from './lib/measure';
import {PACE} from './lib/pace';
import {safeZoneFor, type SafeZonePreset} from './clideo-safe';

type Rect = {x: number; y: number; width: number; height: number};
type Scene = {id: string; from: number; durationInFrames: number; type: string; title?: string; body?: string;
  asset?: string; transition?: 'cut' | SeamRecipe; textPreset?: TypePresetName; slot?: Rect; reservedRects?: Rect[]};
export type FilmSpec = {width: number; height: number; fps: number; durationInFrames: number;
  safeZone: SafeZonePreset; showSafeZones?: boolean; transparent?: boolean;
  theme?: {background?: string; foreground?: string; accent?: string; fontFamily?: string}; scenes: Scene[]};

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

const ScenePicture: React.FC<{scene: Scene; spec: FilmSpec; frame: number}> = ({scene, spec, frame}) => {
  if (scene.type === 'custom') throw new Error(`Implement custom scene ${scene.id} in src/ClideoFilm.tsx before rendering`);
  const zone = safeZoneFor(spec.safeZone, spec.width, spec.height);
  // Conservative content band: also avoids the rail above its start. Backgrounds may bleed.
  const right = Math.min(zone.right, zone.railLeft);
  const margin = Math.min(spec.width, spec.height) * 0.04;
  const slot = scene.slot ?? {x: zone.left + margin, y: zone.top + margin,
    width: right - zone.left - margin * 2, height: zone.bottom - zone.top - margin * 2};
  if (slot.x < zone.left || slot.y < zone.top || slot.x + slot.width > zone.right || slot.y + slot.height > zone.bottom ||
      (slot.y + slot.height > zone.railTop && slot.x + slot.width > zone.railLeft)) throw new Error(`Scene ${scene.id} enters the platform safe zone`);
  if ((scene.reservedRects ?? []).some(rect => overlap(slot, rect))) throw new Error(`Scene ${scene.id} overlaps a protected region; supply a measured slot`);
  const foreground = spec.theme?.foreground ?? '#F7F7FA';
  const accent = spec.theme?.accent ?? '#8EA8FF';
  const family = spec.theme?.fontFamily ?? '"Inter Variable", sans-serif';
  const title = scene.title ?? '';
  const size = title ? fitSize(title, slot.width * 0.92, Math.min(spec.width, spec.height) * 0.095, 600, -0.02, family) : 0;
  if (title && size < Math.min(spec.width, spec.height) * 0.025) throw new Error(`Title in ${scene.id} is too long; edit the copy or author a multiline scene`);
  const hasMedia = scene.type === 'image' || scene.type === 'video';
  const titleY = slot.y + slot.height * (hasMedia ? 0.12 : scene.body ? 0.43 : 0.5);
  return <AbsoluteFill>
    {hasMedia && <div style={{position: 'absolute', left: slot.x, top: slot.y + (title ? slot.height * 0.26 : 0),
      width: slot.width, height: slot.height * (title ? 0.74 : 1), overflow: 'hidden', borderRadius: margin * 0.5}}>
      {scene.type === 'image' ? <Img src={staticFile(scene.asset!)} style={{width: '100%', height: '100%', objectFit: 'contain'}} /> :
        <Freeze frame={Math.max(0, Math.min(scene.durationInFrames - 1, frame - scene.from))}>
          <OffthreadVideo src={staticFile(scene.asset!)} muted style={{width: '100%', height: '100%', objectFit: 'contain'}} />
        </Freeze>}
    </div>}
    {title && <TypeLine spec={{text: title, preset: scene.textPreset ?? 'crisp', at: scene.from,
      colors: {ink: foreground, accent, mute: foreground, ground: spec.theme?.background ?? '#11131B', tint: foreground}}}
      frame={frame} x={slot.x + slot.width / 2} y={titleY} size={size} weight={600} track={-0.02} family={family} />}
    {scene.body && !hasMedia && <div style={{position: 'absolute', left: slot.x + slot.width * 0.08,
      top: titleY + size, width: slot.width * 0.84, fontFamily: family, color: foreground,
      fontSize: Math.min(spec.width, spec.height) * 0.035, lineHeight: 1.35, textAlign: 'center'}}>{scene.body}</div>}
    {spec.showSafeZones && <>
      <div style={{position: 'absolute', left: zone.left, top: zone.top, width: zone.right - zone.left,
        height: zone.bottom - zone.top, border: '3px solid #FF5678', boxSizing: 'border-box'}} />
      <div style={{position: 'absolute', ...{left: slot.x, top: slot.y, width: slot.width, height: slot.height},
        border: '2px solid #69FFD5', boxSizing: 'border-box'}} />
      {(scene.reservedRects ?? []).map((rect, i) => <div key={i} style={{position: 'absolute', left: rect.x, top: rect.y,
        width: rect.width, height: rect.height, background: '#FF567855'}} />)}
    </>}
  </AbsoluteFill>;
};

const Picture: React.FC<FilmSpec> = spec => {
  const frame = useCurrentFrame();
  const current = spec.scenes.reduce((index, scene, i) => frame >= scene.from ? i : index, 0);
  const context = {fps: spec.fps, width: spec.width, height: spec.height};
  let incoming = current;
  const next = spec.scenes[current + 1];
  if (next && next.transition && next.transition !== 'cut' && frame >= seamSpan({recipe: next.transition, at: next.from}, context)[0]) incoming = current + 1;
  const scene = spec.scenes[incoming];
  const previous = spec.scenes[incoming - 1];
  if (previous && scene.transition && scene.transition !== 'cut') {
    const end = seamSpan({recipe: scene.transition, at: scene.from}, context)[1];
    if (frame < end) return <Seam recipe={scene.transition} at={scene.from}
      from={<ScenePicture scene={previous} spec={spec} frame={frame} />}
      to={<ScenePicture scene={scene} spec={spec} frame={frame} />} />;
  }
  return <ScenePicture scene={spec.scenes[current]} spec={spec} frame={frame} />;
};

export const ClideoFilm: React.FC<FilmSpec> = spec => <FilmProvider value={{fps: spec.fps, width: spec.width, height: spec.height, pace: PACE.calm, copy: []}}>
  <FontGate><AbsoluteFill style={{background: spec.transparent ? 'transparent' : spec.theme?.background ?? '#11131B'}}>
    <Picture {...spec} />
  </AbsoluteFill></FontGate>
</FilmProvider>;
