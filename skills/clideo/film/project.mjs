import {copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, extname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {localAsset, validateSpec} from './spec.mjs';

export const FILM = dirname(fileURLToPath(import.meta.url));
export const SKILL = resolve(FILM, '..');
export const UPSTREAM = join(SKILL, 'cinetic');
export const MANIFEST = 'clideo-film.json';
export const json = path => JSON.parse(readFileSync(path, 'utf8'));
export const writeJson = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');

export function readProject(directory) {
  const project = realpathSync(directory);
  const spec = validateSpec(json(join(project, MANIFEST)), {project});
  for (const scene of spec.scenes.filter(s => s.assetSource)) {
    const path = localAsset(project, scene.asset);
    if (createHash('sha256').update(readFileSync(path)).digest('hex') !== scene.assetSource.sha256) throw new Error(`Asset changed since import: ${scene.asset}`);
  }
  for (const scene of spec.scenes) for (const event of scene.events ?? []) if (event.sound?.path) {
    const path = resolve(project, event.sound.path);
    if (!existsSync(path) || !statSync(path).isFile()) throw new Error(`Missing local sound in scene ${scene.id}, event ${event.type}: ${event.sound.path}`);
  }
  return {project, spec};
}

export function newFilm(directory, source) {
  const project = resolve(directory);
  const spec = validateSpec(json(source));
  if (existsSync(project)) throw new Error(`Film directory already exists: ${project}`);
  // Resolve every external input before creating the project. No network assets enter the render.
  const assets = spec.scenes.filter(s => s.asset).map(scene => ({scene, path: realpathSync(resolve(dirname(source), scene.asset))}));
  for (const asset of assets) if (!statSync(asset.path).isFile()) throw new Error(`Asset is not a file: ${asset.path}`);
  const sounds = spec.scenes.flatMap(scene => (scene.events ?? []).filter(event => event.sound?.path).map(event => {
    const path = resolve(dirname(source), event.sound.path);
    if (!existsSync(path) || !statSync(path).isFile()) throw new Error(`Missing local sound in scene ${scene.id}, event ${event.type}: ${event.sound.path}`);
    return {event, path: realpathSync(path)};
  }));
  mkdirSync(dirname(project), {recursive: true});
  mkdirSync(project); // exclusive: never merge over another project
  cpSync(join(UPSTREAM, 'assets', 'remotion-starter'), project, {recursive: true});
  cpSync(join(UPSTREAM, 'scripts'), join(project, 'scripts'), {recursive: true});
  cpSync(join(FILM, 'runtime'), project, {recursive: true});
  cpSync(join(FILM, 'template'), join(project, 'src'), {recursive: true});
  copyFileSync(join(SKILL, 'engine', 'remotion', 'clideo', 'lib', 'safeZones.ts'), join(project, 'src', 'clideo-safe.ts'));
  copyFileSync(join(UPSTREAM, 'LICENSE.txt'), join(project, 'CINETIC-LICENSE.txt'));
  const upstream = json(join(UPSTREAM, 'UPSTREAM.json'));
  writeJson(join(project, 'clideo-upstream.json'), {repository: upstream.repository, commit: upstream.commit});
  mkdirSync(join(project, 'public', 'assets'), {recursive: true});
  for (const {scene, path} of assets) {
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
    const asset = `assets/${hash}${extname(path)}`;
    copyFileSync(path, join(project, 'public', asset));
    scene.asset = asset;
    scene.assetSource = {path, sha256: hash};
  }
  mkdirSync(join(project, 'audio', 'sources'), {recursive: true});
  for (const {event, path} of sounds) {
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
    const asset = `audio/sources/${hash}${extname(path)}`;
    copyFileSync(path, join(project, asset));
    event.sound.path = asset;
  }
  const config = json(join(project, 'tsconfig.json'));
  config.compilerOptions.resolveJsonModule = true;
  writeJson(join(project, 'tsconfig.json'), config);
  writeJson(join(project, MANIFEST), spec);
  writeFileSync(join(project, 'CLIDEO-DIRECTION.md'), '# CLIdeo direction\n\nCLIdeo owns the brief, profile, clocks, source truth, platform layout and acceptance.\nRead CLIdeo references/direction-motion.md. Upstream house rules are optional style references.\n\nEdit clideo-film.json and src/ClideoFilm.tsx. Render through clideo film.\nA technical check is not visual/editorial acceptance. Final audio belongs to clideo mix.\n');
  validateSpec(spec, {project});
  return {project, manifest: join(project, MANIFEST), installed: false, next: 'clideo film setup DIR, then clideo film check DIR'};
}
