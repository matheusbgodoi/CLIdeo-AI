#!/usr/bin/env node
import {existsSync, lstatSync, mkdirSync, realpathSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {newFilm, readProject, writeJson, json, FILM, MANIFEST} from '../film/project.mjs';
import {filmCues, filmEvents} from '../film/spec.mjs';
import {inspectFilm} from '../film/media.mjs';

const usage = 'clideo film list | new DIR --spec SPEC | setup DIR | check DIR [--manifest-only] | render DIR OUT [--scale N] [--alpha] | still DIR OUT --frame N [--guides] | inspect DIR VIDEO [--scale N] [--alpha] | events|cues DIR [--at S] [--trim-frames N] [--out JSON]';
const output = value => console.log(JSON.stringify(value, null, 2));
function options(args, booleans = []) {
  const result = {};
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (!key.startsWith('--') || key in result) throw new Error(`Unexpected or repeated option: ${key}`);
    if (booleans.includes(key)) result[key] = true;
    else {
      if (args[i + 1] === undefined || args[i + 1].startsWith('--')) throw new Error(`Missing value for ${key}`);
      result[key] = args[++i];
    }
  }
  return result;
}
const allowed = (opts, names) => {for (const key of Object.keys(opts)) if (!names.includes(key)) throw new Error(`Unsupported option: ${key}`);};
function run(command, args, cwd) {
  const result = spawnSync(command, args, {cwd, stdio: ['ignore', 'inherit', 'inherit'], env: {...process.env, CLIDEO_NO_UPDATE_CHECK: '1'}});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.signal})`);
}
function binary(project, name) {
  const file = join(project, 'node_modules', '.bin', name);
  if (!existsSync(file)) throw new Error(`Missing film dependencies; run clideo film setup "${project}"`);
  return file;
}
function check(project, spec, manifestOnly = false) {
  if (!manifestOnly) run(process.execPath, [binary(project, 'tsc'), '--noEmit'], project);
  return {manifest: 'pass', typecheck: manifestOnly ? 'not-run' : 'pass', visual: 'not-reviewed', editorial: 'not-reviewed', clock: spec.clock};
}
function freshOutput(path, inputs = []) {
  const file = resolve(path);
  let present = false;
  try {lstatSync(file); present = true;} catch (error) {if (error.code !== 'ENOENT') throw error;}
  if (present || inputs.some(input => resolve(input) === file)) throw new Error(`Output already exists or is an input: ${file}`);
  mkdirSync(dirname(file), {recursive: true});
  return file;
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'new') {
    if (args.length !== 3 || args[1] !== '--spec') throw new Error('usage: clideo film new DIR --spec SPEC.json');
    if (!existsSync(resolve(args[2]))) throw new Error('Spec file does not exist');
    console.log(JSON.stringify(newFilm(args[0], resolve(args[2])), null, 2));
  } else if (command === 'list') {
    if (args.length) throw new Error(usage);
    output(json(join(FILM, 'capabilities.json')));
  } else {
    if (!args[0]) throw new Error(usage);
    const {project, spec} = readProject(args[0]);
    if (command === 'setup') {
      if (args.length !== 1) throw new Error(usage);
      if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('The isolated film runtime needs Node 22+');
      run('npm', ['ci', '--no-audit', '--no-fund'], project);
      output(check(project, spec));
    } else if (command === 'check') {
      const opts = options(args.slice(1), ['--manifest-only']); allowed(opts, ['--manifest-only']);
      output(check(project, spec, opts['--manifest-only']));
    } else if (command === 'events' || command === 'cues') {
      const opts = options(args.slice(1)); allowed(opts, ['--at', '--trim-frames', '--out']);
      const at = opts['--at'] === undefined ? 0 : Number(opts['--at']);
      const trimFrames = opts['--trim-frames'] === undefined ? 0 : Number(opts['--trim-frames']);
      const value = command === 'events' ? {schemaVersion: 1, fps: spec.fps, durationInFrames: spec.durationInFrames,
        clock: spec.clock, events: filmEvents(spec, {at, trimFrames})} : filmCues(spec, {at, trimFrames});
      if (command === 'cues') for (const cue of value) if (cue.path) {
        cue.path = realpathSync(resolve(project, cue.path));
      }
      if (opts['--out']) {const file = freshOutput(opts['--out'], [join(project, MANIFEST)]); writeJson(file, value); output({output: file});}
      else output(value);
    } else if (['render', 'still', 'inspect'].includes(command)) {
      if (!args[1] || args[1].startsWith('--')) throw new Error(usage);
      const opts = options(args.slice(2), ['--alpha', '--guides']);
      allowed(opts, command === 'still' ? ['--frame', '--guides'] : ['--scale', '--alpha']);
      const scale = opts['--scale'] === undefined ? 1 : Number(opts['--scale']);
      if (!(Number.isFinite(scale) && scale > 0 && scale <= 1)) throw new Error('scale must be > 0 and <= 1');
      const alpha = Boolean(opts['--alpha']);
      let file = resolve(args[1]);
      if (command !== 'inspect') {
        file = freshOutput(file, [join(project, MANIFEST)]);
        if (command === 'render') for (const suffix of ['.events.json', '.qa.json']) freshOutput(file + suffix);
        if (command === 'render' && alpha && (!spec.transparent || !file.endsWith('.mov'))) throw new Error('Alpha render requires transparent: true and a .mov output');
        if (command === 'render' && !alpha && !file.endsWith('.mp4')) throw new Error('Opaque render requires a .mp4 output');
        check(project, spec);
        const remotion = binary(project, 'remotion');
        const flags = ['--log=error'];
        if (command === 'still') {
          const frame = Number(opts['--frame']);
          if (!Number.isSafeInteger(frame) || frame < 0 || frame >= spec.durationInFrames) throw new Error('still --frame must lie inside the film');
          flags.push(`--frame=${frame}`, `--props=${JSON.stringify({...spec, showSafeZones: Boolean(opts['--guides'])})}`);
        } else flags.push('--muted', `--scale=${scale}`, '--color-space=bt709', ...(alpha ?
          ['--codec=prores', '--prores-profile=4444', '--pixel-format=yuva444p10le', '--image-format=png'] : ['--codec=h264', '--pixel-format=yuv420p', '--crf=16']));
        run(process.execPath, [remotion, command === 'still' ? 'still' : 'render', 'src/clideo-index.tsx', 'ClideoFilm', file, ...flags], project);
        if (command === 'still') {output({file, visual: 'not-reviewed', guides: Boolean(opts['--guides'])}); process.exit(0);}
        writeJson(freshOutput(file + '.events.json'), {schemaVersion: 1, fps: spec.fps, durationInFrames: spec.durationInFrames, clock: spec.clock, events: filmEvents(spec)});
      }
      const report = inspectFilm(spec, file, {scale, alpha});
      if (command === 'render') writeJson(freshOutput(file + '.qa.json'), report);
      output(report);
      if (report.technical !== 'pass') process.exitCode = 1;
    } else throw new Error(usage);
  }
} catch (error) {console.error(`clideo film: ${error.message}`); process.exitCode = 1;}
