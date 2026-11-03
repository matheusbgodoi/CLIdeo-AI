// Dubbing: phrase segments from word timestamps, fitting synthesized clips to their slots, mixing over a bed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { python } from "../skills/clideo/scripts/paths.mjs";

const DUB = "skills/clideo/scripts/dub.py";
const [py, ...pyFlags] = python();
const dub = (args) => spawnSync(py, [...pyFlags, DUB, ...args], { encoding: "utf8" });
const ffmpeg = (args) => spawnSync("ffmpeg", ["-v", "error", "-y", ...args]).status === 0;
const missingNumpy = (r) => r.status !== 0 && /No module named 'numpy'/.test(r.stderr);
const w = (word, start, end) => ({ word: ` ${word}`, start, end, probability: 0.99 });

test("prepare cuts sentences, splits a long one at its comma, glues '5' + '.5' and sizes maxChars", () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-dub-prepare-"));
  if (!ffmpeg(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "14", join(dir, "voice.wav")])) return;
  const words = [
    w("Olha", 0, 0.3), w("isso", 0.3, 0.7), w("aqui.", 0.7, 1.4),                              // sentence 1 (1.4 s)
    w("Foi", 1.6, 1.9), w("o", 1.9, 2.0), w("Fable", 2.0, 2.4), w("5", 2.4, 2.6), w(".5", 2.6, 2.9), w("que", 2.9, 3.1), w("fez.", 3.1, 3.5),
    w("Tem", 3.7, 4.2), w("história,", 4.2, 5.4), w("tem", 5.6, 6.2), w("som,", 6.2, 7.0),             // one 8.6 s sentence…
    w("tem", 7.4, 8.4), w("roteiro", 8.4, 9.6), w("e", 9.6, 10.2), w("câmera.", 10.2, 12.3),           // …split at a comma
    w("Tá?", 12.4, 12.8),                                                                               // too short: merged
  ];
  writeFileSync(join(dir, "words.json"), JSON.stringify(words));
  const r = dub(["prepare", join(dir, "voice.wav"), join(dir, "segments.json"), "--lang", "pt", "--to", "en", "--words", join(dir, "words.json"), "--cps", "10"]);
  if (missingNumpy(r)) return;
  assert.equal(r.status, 0, r.stderr);
  const doc = JSON.parse(readFileSync(join(dir, "segments.json"), "utf8"));
  const texts = doc.segments.map((s) => s.text);
  assert.equal(texts[1], "Foi o Fable 5.5 que fez.");
  assert.ok(texts.every((t) => !t.includes(" .")), texts.join(" | "));
  const long = doc.segments.filter((s) => s.text.includes("história") || s.text.includes("roteiro"));
  assert.equal(long.length, 2, `the 8.6 s sentence becomes two phrases: ${texts.join(" | ")}`);
  assert.match(long[0].text, /,$/, "split right after a comma");
  assert.ok(doc.segments.every((s) => s.duration <= 6 * 1.25 + 1e-9));
  assert.match(doc.segments.at(-1).text, /Tá\?$/, "the 0.4 s 'Tá?' joins the phrase before it");
  for (const s of doc.segments) {
    assert.equal(s.target, "");
    assert.equal(s.maxChars, Math.floor(s.duration * 10));
  }
  assert.equal(doc.segments[0].gapBefore, 0);
  assert.equal(doc.duration, 14);
});

// A fake TTS engine: a 440 Hz tone of 0.1 s per character between 0.2 s of silence (which the fit must trim).
const TONE = `import subprocess, sys
n = len(open(sys.argv[1]).read().strip())
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'sine=f=440:d={n * 0.1}', '-af', 'adelay=200,apad=pad_dur=0.2',
                '-ar', '48000', '-ac', '1', sys.argv[2]], check=True)
`;

test("voice fits clips: as is, sped up ≤ 1.12, shifted into silence, or reported too long", () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-dub-voice-"));
  writeFileSync(join(dir, "tone.py"), TONE);
  const seg = (id, start, end, chars) => ({ id, start, end, duration: end - start, text: "x", target: "a".repeat(chars), maxChars: 0 });
  writeFileSync(join(dir, "segments.json"), JSON.stringify({ duration: 10, segments: [
    seg(1, 0, 2, 15),      // 1.5 s in 2 s → as is
    seg(2, 2.5, 4.5, 21),  // 2.1 s in 2 s → tempo ≈ 1.05
    seg(3, 5, 6, 14),      // 1.4 s in 1 s → 1.12 and 0.25 s into the silence after
    seg(4, 6.4, 6.4, 0),   // empty target: skipped
    seg(5, 8, 8.5, 30),    // 3 s in 0.5 s (+0.6 s each side at most) → too long
  ] }));
  const r = dub(["voice", join(dir, "segments.json"), join(dir, "out"), "--engine", "command", "--cmd", `python3 ${join(dir, "tone.py")} {text} {out}`]);
  if (missingNumpy(r)) return;
  assert.equal(r.status, 3, `exit 3 when a segment is too long\n${r.stdout}\n${r.stderr}`);
  assert.match(r.stdout, /too long: segment 5/);
  const fit = JSON.parse(readFileSync(join(dir, "out", "fit.json"), "utf8"));
  const by = Object.fromEntries(fit.segments.map((s) => [s.id, s]));
  assert.ok(Math.abs(by[1].naturalS - 1.5) < 0.05, `silence trimmed: ${by[1].naturalS}`);
  assert.equal(by[1].status, "fit"); assert.equal(by[1].tempo, 1); assert.equal(by[1].start, 0);
  assert.equal(by[2].status, "tempo"); assert.ok(by[2].tempo > 1.03 && by[2].tempo < 1.08, `${by[2].tempo}`);
  assert.ok(Math.abs(by[2].end - 4.5) < 0.01, "a sped-up clip ends on its slot's end");
  assert.equal(by[3].status, "shifted"); assert.equal(by[3].tempo, 1.12); assert.ok(by[3].end > 6 && by[3].end <= 6.6);
  assert.equal(by[4].status, "empty");
  assert.equal(by[5].status, "too_long"); assert.ok(by[5].overflowS > 0.9, `${by[5].overflowS}`);
  assert.ok(by[5].fitsChars < 30);
  assert.deepEqual(fit.summary.tooLong, [5]);
  assert.equal(fit.summary.tempoChanged, 3);
  // the track keeps the original timeline: 48 kHz, tone where clip 3 was placed, silence in the gap before it
  const probe = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate", "-of", "csv=p=0", join(dir, "out", "dub.wav")], { encoding: "utf8" });
  assert.equal(probe.stdout.trim(), "48000");
  const level = (ss, t) => {
    const e = spawnSync("ffmpeg", ["-hide_banner", "-ss", `${ss}`, "-t", `${t}`, "-i", join(dir, "out", "dub.wav"), "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" }).stderr;
    return Number(/mean_volume: (-?[\d.]+|-inf)/.exec(e)?.[1] ?? -200);
  };
  assert.ok(level(5.2, 0.8) > -30, "tone inside clip 3's placement");
  assert.ok(level(4.6, 0.3) < -60, "silence between clips 2 and 3");
  // a second run re-synthesizes nothing (cached per text and settings)
  const again = dub(["voice", join(dir, "segments.json"), join(dir, "out"), "--engine", "command", "--cmd", `python3 ${join(dir, "tone.py")} {text} {out}`]);
  assert.match(again.stdout, /"synthesized": 0/);
});

test("mix puts the dub over a bed at the reference voice's loudness and normalises to -14 LUFS", () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-dub-mix-"));
  if (!ffmpeg(["-f", "lavfi", "-i", "sine=f=110:d=6", "-af", "volume=-20dB", "-ac", "2", "-ar", "48000", join(dir, "bed.wav")])) return;
  ffmpeg(["-f", "lavfi", "-i", "sine=f=660:d=6", "-af", "volume=-6dB", "-ar", "48000", join(dir, "dub.wav")]);
  ffmpeg(["-f", "lavfi", "-i", "sine=f=330:d=6", "-af", "volume=-12dB", "-ar", "48000", join(dir, "voice.wav")]);
  const r = dub(["mix", join(dir, "bed.wav"), join(dir, "dub.wav"), join(dir, "out.wav"), "--voice-ref", join(dir, "voice.wav")]);
  if (missingNumpy(r)) return;
  assert.equal(r.status, 0, r.stderr);
  const lufs = Number(/(-?[\d.]+) LUFS, true peak/.exec(r.stdout)[1]);
  assert.ok(Math.abs(lufs + 14) <= 0.5, r.stdout);
  assert.match(r.stdout, /dub gain -6\.\d+ dB|dub gain -5\.\d+ dB/, `dub brought down ~6 dB to the reference: ${r.stdout}`);
});
