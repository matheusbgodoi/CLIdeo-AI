#!/usr/bin/env node
/**
 * Build CaptionTrackVideo props from word timestamps and a short plan spec.
 *
 *   node scripts/make-plan.mjs --words words.json --spec spec.json --out props.json [--media take.mp4]
 *
 * --media: the background video (or audio) file; its duration (ffprobe) becomes
 *   `durationInSeconds`, so the render ends exactly with the take.
 *
 * words.json: [{word, start, end}] in seconds (`clideo transcribe`) or [{word, startMs, endMs}].
 * spec.json:
 *   {
 *     "language": "pt-BR",                   // required: BCP-47 tag of the spoken language
 *     "script": "optional exact script; when its token count matches, it replaces the transcript words",
 *     "fixes": {"atar": "atrai"},           // optional token corrections (exact match, after trim)
 *     "fixesAt": {"26": "Code"},            // optional correction of one word by index
 *     "join": [21],                          // optional: join word i with word i+1 ("super"+"poderes")
 *     "videoSrc": "clideo/take.mp4",         // any other top-level key is passed through to the props
 *     "serifFont": "chamberi",
 *     "blocks": [
 *       {"mode": "hook", "from": 0, "to": 4, "style": "glow", "palette": "violet", "hero": ["Nike"]},
 *       {"mode": "simple", "from": 4, "to": 13},
 *       {"mode": "editorial", "from": 13, "to": 16, "serif": ["passadona,"]},
 *       {"mode": "cta", "from": 20, "to": 24, "accentColor": "#FFD400"}
 *     ]
 *   }
 * `from`/`to`, `fixesAt` and `join` use the transcript's ORIGINAL word indices
 * (to is exclusive); joined words count as one word on screen. `hero`/`serif` list words of
 * the block by text; `slots` maps a word to "above" | "below" | "swap" (hooks).
 * Every block carries the spec's `language` (a block may override it for a
 * line in another language); the engine picks its connector lists from it.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { applyEditingIntent } from "./edit-intent.mjs";

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  if (i < 0 || !args[i + 1]) throw new Error(`Missing ${name}`);
  return args[i + 1];
};
const words = JSON.parse(readFileSync(option("--words"), "utf8"));
const spec = JSON.parse(readFileSync(option("--spec"), "utf8"));
const out = option("--out");
const media = args.includes("--media") ? option("--media") : null;
if (!spec.language) {
  throw new Error('spec.language is required: the BCP-47 tag of the spoken language, e.g. "pt-BR" or "en-US"');
}
const SAFE_ZONES = ["instagram-reels", "tiktok", "youtube-shorts", "all-platforms", "none"]; // lib/safeZones.ts
if (spec.safeZone !== undefined && !SAFE_ZONES.includes(spec.safeZone)) {
  throw new Error(`spec.safeZone "${spec.safeZone}" is not a preset: ${SAFE_ZONES.join(", ")}`);
}

const toMs = (w) => ({
  word: String(w.word).trim(),
  startMs: w.startMs ?? Math.round(Number(w.start) * 1000),
  endMs: w.endMs ?? Math.round(Number(w.end) * 1000),
});
let timed = words.map(toMs).filter((w) => w.word);

if (spec.script) {
  const tokens = spec.script.trim().split(/\s+/);
  if (tokens.length === timed.length) timed = timed.map((w, i) => ({ ...w, word: tokens[i] }));
  else console.warn(`script has ${tokens.length} tokens, transcript ${timed.length}: script ignored, check the words manually`);
}
const fixes = spec.fixes ?? {};
const fixesAt = spec.fixesAt ?? {};
timed = timed.map((w, i) => ({ ...w, word: fixesAt[i] ?? fixes[w.word] ?? w.word }));
// join: word i absorbs word i+1 (text concatenated, end time extended)
const absorbed = new Set();
for (const i of [...(spec.join ?? [])].sort((a, b) => b - a)) {
  if (i + 1 >= timed.length) continue;
  timed[i] = { ...timed[i], word: timed[i].word + timed[i + 1].word, endMs: timed[i + 1].endMs };
  absorbed.add(i + 1);
}

const warnings = [];
let cursor = 0;
const blocks = spec.blocks.map((b, n) => {
  if (b.from !== cursor) warnings.push(`block ${n} starts at word ${b.from}, previous ended at ${cursor} (gap or overlap)`);
  cursor = b.to;
  const slice = timed.slice(b.from, b.to).filter((_, k) => !absorbed.has(b.from + k)).map((w) => {
    const word = { ...w };
    if (b.hero?.includes(w.word)) word.emphasis = "hero";
    if (b.serif?.includes(w.word)) word.emphasis = "serif";
    if (b.slots?.[w.word]) word.slot = b.slots[w.word];
    return word;
  });
  for (const key of [...(b.hero ?? []), ...(b.serif ?? [])]) {
    if (!slice.some((w) => w.word === key)) warnings.push(`block ${n}: "${key}" not found in its words`);
  }
  const block = { mode: b.mode, language: b.language ?? spec.language, words: slice };
  for (const key of ["style", "palette", "accentColor"]) if (b[key] !== undefined) block[key] = b[key];
  return block;
});
if (cursor !== timed.length) warnings.push(`blocks end at word ${cursor}, transcript has ${timed.length} words`);

const { blocks: _b, script: _s, fixes: _f, ...passthrough } = spec;
if (media) {
  const seconds = Number(
    execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", media]).toString()
  );
  passthrough.durationInSeconds = seconds;
  const lastWordMs = timed.length ? timed[timed.length - 1].endMs : 0;
  if (lastWordMs / 1000 > seconds) warnings.push(`last word ends at ${lastWordMs} ms, after the media (${seconds} s)`);
}
const resolved = applyEditingIntent({ safeZone: "instagram-reels", ...passthrough, blocks });
warnings.push(...resolved.warnings);
writeFileSync(out, JSON.stringify(resolved.props, null, 1));
for (const b of resolved.props.blocks) console.log(b.mode.padEnd(9), b.words.map((w) => w.word).join(" "));
for (const w of warnings) console.warn(`WARN ${w}`);
console.log(`wrote ${out}`);
