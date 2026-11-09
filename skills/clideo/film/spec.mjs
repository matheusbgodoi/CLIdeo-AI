/** CLIdeo owns editorial decisions and frame intervals; renderers consume the resolved plan. */
import {existsSync, realpathSync, statSync} from 'node:fs';
import {isAbsolute, relative, resolve, sep} from 'node:path';

export const CLOCKS = ['voice', 'music', 'reference'];
export const SEAMS = ['cut', 'exitEnter', 'textSwap', 'matchCut', 'velocityCut', 'blurThrough', 'zoomThrough'];
const integer = (v, name, min = 0) => {
  if (!Number.isSafeInteger(v) || v < min) throw new Error(`${name} must be an integer >= ${min}`);
};
const text = (v, name) => {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`${name} must be nonempty text`);
};
export function localAsset(project, asset) {
  text(asset, 'asset');
  const root = resolve(project, 'public'), file = resolve(root, asset);
  const inside = (base, candidate) => {
    const rel = relative(base, candidate);
    return rel && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
  };
  if (!inside(root, file) || !existsSync(file) || !statSync(file).isFile() ||
      !inside(realpathSync(root), realpathSync(file))) throw new Error(`Missing or unsafe public asset: ${asset}`);
  return file;
}

export function validateSpec(spec, {project} = {}) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec) || spec.schemaVersion !== 1) throw new Error('Expected film schemaVersion 1');
  if (!['edit', 'create', 'mixed'].includes(spec.mode)) throw new Error('mode must be edit, create or mixed');
  if (!CLOCKS.includes(spec.clock)) throw new Error('clock must be voice, music or reference');
  for (const key of ['width', 'height', 'fps', 'durationInFrames']) integer(spec[key], key, 1);
  if (spec.width % 2 || spec.height % 2) throw new Error('width and height must be even');
  if (!['none', 'instagram-reels', 'tiktok', 'youtube-shorts', 'all-platforms'].includes(spec.safeZone)) throw new Error('Choose an explicit CLIdeo safeZone');
  for (const key of ['transparent', 'showSafeZones']) if (spec[key] !== undefined && typeof spec[key] !== 'boolean') throw new Error(`${key} must be boolean`);
  if (!Array.isArray(spec.scenes) || !spec.scenes.length) throw new Error('scenes must be a nonempty array');
  const ids = new Set();
  let end = 0;
  for (const scene of spec.scenes) {
    text(scene.id, 'scene.id');
    if (ids.has(scene.id)) throw new Error(`Duplicate scene id: ${scene.id}`);
    ids.add(scene.id);
    integer(scene.from, 'scene.from'); integer(scene.durationInFrames, 'scene.durationInFrames', 1);
    if (scene.from !== end) throw new Error('Scene intervals must cover the film in order without gaps or overlaps');
    end += scene.durationInFrames;
    if (!['title', 'image', 'video', 'custom'].includes(scene.type)) throw new Error(`Unsupported scene type: ${scene.type}`);
    text(scene.purpose, 'scene.purpose'); text(scene.source, 'scene.source');
    if (scene.type === 'title') text(scene.title, 'scene.title');
    for (const key of ['title', 'body']) if (scene[key] !== undefined) text(scene[key], `scene.${key}`);
    if (scene.textPreset !== undefined && !['crisp', 'calm', 'mask', 'build', 'assemble', 'decode', 'punch'].includes(scene.textPreset)) throw new Error('Unsupported adapter textPreset; author other presets in custom source');
    if (['image', 'video'].includes(scene.type)) {
      text(scene.asset, 'scene.asset');
      if (project) localAsset(project, scene.asset);
    }
    if (scene.transition !== undefined && !SEAMS.includes(scene.transition)) throw new Error(`Unsupported transition: ${scene.transition}`);
    if (scene.events !== undefined && !Array.isArray(scene.events)) throw new Error('scene.events must be an array');
    for (const event of scene.events ?? []) {
      integer(event.frame, 'event.frame');
      if (event.frame >= scene.durationInFrames) throw new Error('Event frame lies outside its scene');
      text(event.type, 'event.type');
      if (event.durationInFrames !== undefined) {
        integer(event.durationInFrames, 'event.durationInFrames', 1);
        if (event.frame + event.durationInFrames > scene.durationInFrames) throw new Error('Event duration extends outside its scene');
      }
      if (event.sound !== undefined) {
        const sound = event.sound;
        if (!sound || typeof sound !== 'object' || Array.isArray(sound) ||
            !['path', 'sfx', 'category', 'find'].some(k => typeof sound[k] === 'string' && sound[k].trim())) throw new Error('event.sound needs path, sfx, category or find');
        for (const key of Object.keys(sound)) if (!['path', 'sfx', 'category', 'find', 'align', 'gainDb', 'peakDb', 'rate', 'seed', 'fadeInS', 'fadeOutS'].includes(key)) throw new Error(`Unsupported sound field: ${key}; event timing belongs to the frame plan`);
        for (const key of ['path', 'sfx', 'category', 'find']) if (sound[key] !== undefined) text(sound[key], `sound.${key}`);
        if (sound.align !== undefined && !['onset', 'peak', 'end'].includes(sound.align)) throw new Error('sound.align must be onset, peak or end');
        for (const k of ['gainDb', 'peakDb', 'rate', 'fadeInS', 'fadeOutS']) {
          if (sound[k] !== undefined && (!Number.isFinite(sound[k]) || ((k === 'rate' || k.startsWith('fade')) && sound[k] < (k === 'rate' ? Number.EPSILON : 0)))) throw new Error(`Invalid sound.${k}`);
        }
        if (sound.seed !== undefined) integer(sound.seed, 'sound.seed');
      }
    }
    if (scene.reservedRects !== undefined && !Array.isArray(scene.reservedRects)) throw new Error('reservedRects must be an array');
    for (const rect of [scene.slot, ...(scene.reservedRects ?? [])].filter(Boolean)) {
      for (const k of ['x', 'y', 'width', 'height']) if (!Number.isFinite(rect[k]) || rect[k] < 0) throw new Error(`Invalid rectangle ${k}`);
      if (!rect.width || !rect.height || rect.x + rect.width > spec.width || rect.y + rect.height > spec.height) throw new Error('Rectangle must fit inside the film');
    }
    if (scene.slot && (scene.reservedRects ?? []).some(r => scene.slot.x < r.x + r.width && scene.slot.x + scene.slot.width > r.x && scene.slot.y < r.y + r.height && scene.slot.y + scene.slot.height > r.y)) throw new Error('Scene slot overlaps a protected region');
  }
  if (end !== spec.durationInFrames) throw new Error('Scene intervals must equal durationInFrames');
  return spec;
}

export function filmEvents(spec, {at = 0, trimFrames = 0} = {}) {
  validateSpec(spec);
  if (!Number.isFinite(at)) throw new Error('Composition offset must be finite');
  integer(trimFrames, 'trimFrames');
  if (trimFrames >= spec.durationInFrames) throw new Error('trimFrames must be inside the film');
  return spec.scenes.flatMap(scene => (scene.events ?? []).map(event => ({...event, scene: scene.id,
    frame: scene.from + event.frame, atS: at + (scene.from + event.frame - trimFrames) / spec.fps,
    ...(event.durationInFrames === undefined ? {} : {durationS: event.durationInFrames / spec.fps})})));
}

/** Raw existing mixer SFX entries. No automatic sound is invented for a visual event. */
export function filmCues(spec, options) {
  const {at = 0, trimFrames = 0} = options ?? {};
  const clipStartS = Math.max(0, at);
  const filmEndS = at + (spec.durationInFrames - trimFrames) / spec.fps;
  return filmEvents(spec, options).filter(e => e.sound &&
    (e.frame >= trimFrames || e.frame + (e.durationInFrames ?? 0) > trimFrames) &&
    (e.atS >= 0 || e.atS + (e.durationS ?? 0) > 0)).map(event => {
    const {path, sfx, category, find, align, peakDb, gainDb, rate, seed, fadeInS, fadeOutS} = event.sound;
    return {...Object.fromEntries(Object.entries({path, sfx, category, find, align, peakDb, gainDb, rate, seed, fadeInS, fadeOutS}).filter(([, v]) => v !== undefined)),
      atS: event.atS, ...(event.durationS === undefined ? {} : {durS: event.durationS}),
      clipStartS, clipEndS: Math.min(filmEndS, event.durationS === undefined ? filmEndS : event.atS + event.durationS)};
  });
}
