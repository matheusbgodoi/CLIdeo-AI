import { readFileSync, statSync } from "node:fs";

function check(ok, message) {
  if (!ok) throw new Error(message);
}

export function readJSON(file) {
  const stat = statSync(file);
  check(stat.isFile() && stat.size <= 4_194_304, "Expected a JSON file up to 4 MiB");
  return JSON.parse(readFileSync(file, "utf8"));
}

function integer(n, label, min, max) {
  check(Number.isSafeInteger(n) && n >= min && n <= max, `${label} must be an integer in ${min}..${max}`);
  return n;
}

function unique(id, ids) {
  check(typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id) && !ids.has(id), `Invalid or duplicate ID: ${id}`);
  ids.add(id);
}

export function plan({ fps, shots }) {
  check(Array.isArray(fps) && fps.length === 2, "fps must be [numerator, denominator]");
  const num = integer(fps[0], "fps numerator", 1, 1_000_000);
  const den = integer(fps[1], "fps denominator", 1, num);
  check(num / den <= 240, "Maximum 240 fps");
  check(Array.isArray(shots) && shots.length, "Expected shots");
  const sampleRate = 48000;
  const at = frame => Math.round(frame * den / num * sampleRate);
  const ranges = [], cues = [], review = new Set(), ids = new Set(), events = new Set();
  let frames = 0;
  for (const shot of shots) {
    const { id, frames: count, key, cues: local = [] } = shot;
    unique(id, ids);
    integer(count, id, 1, 10_000_000 - frames);
    integer(key, id + " key", 0, count - 1);
    ranges.push({ id, first: frames, last: frames + count - 1 });
    for (const n of [0, key, count - 1]) review.add(frames + n);
    check(Array.isArray(local), "Expected cues array");
    for (const cue of local) {
      unique(cue.id, events);
      check(["voice", "music", "sfx", "vfx", "silence"].includes(cue.kind), "Invalid cue kind");
      const frame = frames + integer(cue.frame, cue.id, 0, count - 1);
      const sample = at(frame);
      const start = sample - integer(cue.attack === undefined ? 0 : cue.attack, cue.id + " attack", 0, sample);
      cues.push({ id: cue.id, kind: cue.kind, shot: id, frame, sample, start });
      review.add(frame);
    }
    frames += count;
  }
  cues.sort((a, b) => a.sample - b.sample);
  return { fps, frames, sampleRate, samples: at(frames), ranges, cues, review: [...review].sort((a, b) => a - b) };
}

export function queue({ ranges }, { nodes, completed = [] }) {
  check(nodes && typeof nodes === "object" && !Array.isArray(nodes), "Expected node timings");
  const workers = Object.entries(nodes).map(([node, rate]) => {
    check(/^[A-Za-z0-9_-]{1,80}$/.test(node) && Number.isFinite(rate) && rate > 0 && rate <= 86400,
      "Expected node name and seconds per frame");
    return { node, rate, available: 0 };
  });
  check(workers.length > 0 && workers.length <= 256, "Expected 1..256 nodes");
  const ids = new Set(ranges.map(r => r.id));
  check(Array.isArray(completed) && completed.every(id => ids.has(id)), "Unknown completed shot");
  const done = new Set(completed);
  const pending = ranges.filter(r => !done.has(r.id));
  pending.sort((a, b) => (b.last - b.first) - (a.last - a.first));
  return pending.map(range => {
    const frames = range.last - range.first + 1;
    const finish = worker => worker.available + worker.rate * frames;
    const next = workers.reduce((a, b) => finish(a) <= finish(b) ? a : b);
    next.available = finish(next);
    return { ...range, node: next.node, seconds: frames * next.rate };
  });
}
