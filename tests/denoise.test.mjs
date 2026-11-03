// node --test tests/*.test.mjs — voice denoising (scripts/denoise.py, references/denoise.md).
// The rnnoise fallback always runs (it fetches its 300 KB model once); DeepFilterNet runs only
// when `clideo denoise --install` has already set it up, so the suite never installs torch.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DENOISE = join(ROOT, "skills/clideo/scripts/denoise.py");
const RATE = 48000;
const TMP = mkdtempSync(join(tmpdir(), "clideo-denoise-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));

const cache = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "clideo");
const dfVenv = process.env.CLIDEO_DENOISE_VENV || join(cache, "venv-denoise");
const deepfilterReady = existsSync(join(dfVenv, ".clideo-denoise")) && existsSync(join(cache, "models/DeepFilterNet3/config.ini"));

function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, r.stderr?.toString());
  return r.stdout;
}

function denoise(...args) {
  const [cmd, ...pre] = python();
  return spawnSync(cmd, [...pre, DENOISE, ...args], { encoding: "utf8" });
}

/** Mono float samples of FILE at 48 kHz. */
function samples(file) {
  const buf = ffmpeg(["-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"]);
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}

const rmsDb = (x, from, to) => {
  let sum = 0;
  for (let i = Math.round(from * RATE); i < Math.round(to * RATE); i++) sum += x[i] * x[i];
  return 10 * Math.log10(sum / ((to - from) * RATE) + 1e-12);
};

/** Mean level of the 1 s pauses (odd seconds) of the synthetic take. */
const pauseDb = (x) => [1, 3, 5].map((s) => rmsDb(x, s + 0.2, s + 0.8)).reduce((a, b) => a + b) / 3;

/** Lag (samples) of B behind A that best lines them up around the tone's 1 s offset edge. */
function lag(a, b, span = 1200) {
  const from = 0.5 * RATE, to = 1.5 * RATE;
  let best = 0, bestScore = -Infinity;
  for (let d = -span; d <= span; d++) {
    let s = 0;
    for (let i = from; i < to; i++) s += a[i] * b[i + d];
    if (s > bestScore) [best, bestScore] = [d, s];
  }
  return best;
}

// A voice-like harmonic tone (150 Hz with harmonics, 4 Hz syllable swell), on for the even
// seconds and silent for the odd ones, over pink room noise ~29 dB below it.
const NOISY = join(TMP, "noisy.wav");
ffmpeg([
  "-f", "lavfi", "-i",
  "aevalsrc='if(lt(mod(t,2),1),0.3*(sin(2*PI*150*t)+0.6*sin(2*PI*300*t)+0.4*sin(2*PI*450*t)+0.2*sin(2*PI*600*t))*(0.6+0.4*sin(2*PI*4*t)),0)':s=48000:d=6",
  "-f", "lavfi", "-i", "anoisesrc=color=pink:amplitude=0.05:seed=3:r=48000:d=6",
  "-filter_complex", "[0][1]amix=inputs=2:normalize=0", "-c:a", "pcm_s16le", NOISY,
]);
const input = samples(NOISY);

function checkEngine(engine) {
  const runs = {};
  for (const strength of [6, 12]) {
    const out = join(TMP, `${engine}-${strength}.wav`);
    const r = denoise(NOISY, out, "--engine", engine, "--strength", String(strength), "--report");
    assert.equal(r.status, 0, r.stderr);
    runs[strength] = { x: samples(out), report: JSON.parse(r.stdout.trim().split("\n").pop()) };
  }
  for (const [strength, { x, report }] of Object.entries(runs)) {
    assert.equal(x.length, input.length, "same length as the input");
    assert.equal(lag(input, x), 0, "voice stays in sync with the picture");
    const drop = pauseDb(input) - pauseDb(x);
    assert.ok(drop >= Number(strength) / 2, `${engine} -${strength}: pauses only ${drop.toFixed(1)} dB quieter`);
    assert.ok(drop <= Number(strength) + 1.5, `${engine} -${strength}: ${drop.toFixed(1)} dB exceeds the attenuation limit`);
    assert.equal(report.clipped_samples_out, 0);
    assert.ok(report.speech_level_change_db > -4, `${engine}: the tone lost ${report.speech_level_change_db} dB`);
  }
  assert.ok(pauseDb(runs[12].x) < pauseDb(runs[6].x) - 2, "a higher --strength removes more");
}

const rnnoiseModel = denoise("--install", "--engine", "rnnoise");

test("rnnoise fallback: quieter pauses within --strength, in sync, same length", (t) => {
  if (rnnoiseModel.status !== 0) return t.skip(`rnnoise model unavailable (offline?): ${rnnoiseModel.stderr.trim()}`);
  checkEngine("rnnoise");
});

test("a video OUT keeps the picture stream-copied and gets the denoised stereo voice", (t) => {
  if (rnnoiseModel.status !== 0) return t.skip("rnnoise model unavailable");
  const clip = join(TMP, "clip.mp4");
  ffmpeg(["-f", "lavfi", "-i", "testsrc=s=160x90:r=25:d=2", "-i", NOISY, "-t", "2", "-ac", "2",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", clip]);
  const out = join(TMP, "clip-clean.mp4");
  const r = denoise(clip, out, "--engine", "rnnoise");
  assert.equal(r.status, 0, r.stderr);
  const probe = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries",
    "stream=codec_type,codec_name,channels,sample_rate", "-of", "json", out], { encoding: "utf8" }).stdout);
  const video = probe.streams.find((s) => s.codec_type === "video");
  const audio = probe.streams.find((s) => s.codec_type === "audio");
  assert.equal(video.codec_name, "h264");
  assert.equal(audio.channels, 2);
  assert.equal(audio.sample_rate, "48000");
});

test("refuses to overwrite its input and rejects a non-positive --strength", () => {
  assert.notEqual(denoise(NOISY, NOISY, "--engine", "rnnoise").status, 0);
  assert.notEqual(denoise(NOISY, join(TMP, "x.wav"), "--strength", "0").status, 0);
});

test("deepfilter (DeepFilterNet3): quieter pauses within --strength, in sync, same length", (t) => {
  if (!deepfilterReady) return t.skip("DeepFilterNet not installed (clideo denoise --install)");
  checkEngine("deepfilter");
});
