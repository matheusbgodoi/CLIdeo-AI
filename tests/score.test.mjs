// node --test tests/*.test.mjs — `clideo score`: instruments, playing, mix and master, on small synthetic recordings.
// No network and no downloads: every recording is made here.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "skills/clideo/scripts/clideo.mjs");
const SCORE = join(ROOT, "skills/clideo/score");
const TMP = mkdtempSync(join(tmpdir(), "clideo-score-test-"));
const BANK = join(TMP, "bank");
after(() => rmSync(TMP, { recursive: true, force: true }));
const env = { ...process.env, CLIDEO_NO_UPDATE_CHECK: "1" };
const score = (...args) => spawnSync(process.execPath, [CLI, "score", ...args], { encoding: "utf8", env });

const py = (code, ...args) => {
  const [cmd, ...pre] = python();
  const r = spawnSync(cmd, [...pre, "-c", `import sys, json\nsys.path.insert(0, ${JSON.stringify(SCORE)})\nimport numpy as np\nfrom dsp import *\n${code}`, ...args], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
};

let run = 0;
const render = (piece, expected = 0) => {
  const file = join(TMP, `piece-${++run}.json`);
  const out = join(TMP, `out-${run}`);
  writeFileSync(file, JSON.stringify({ room: "dry", human: 0, tail: 1, ...piece }));
  const r = score("render", file, out, "--bank", BANK);
  assert.equal(r.status, expected, r.stderr);
  if (expected) return r.stderr;
  return { out, report: JSON.parse(readFileSync(join(out, "report.json"), "utf8")), notes: JSON.parse(readFileSync(join(out, "notes.json"), "utf8")) };
};
const one = (instrument, notes, beats, more = {}) => ({
  tempo: 120, start: 0.2, sections: [{ name: "A", beats }], parts: [{ name: "solo", instrument, notes: { A: notes } }], ...more,
});

before(() => {
  py(`
from pathlib import Path
root = Path(sys.argv[1])
rng = np.random.default_rng(1)
t = np.arange(int(3.0 * SR)) / SR
def tone(midi, partials):
    f = 440 * 2 ** ((midi - 69) / 12)
    return sum(a * np.sin(2 * np.pi * f * (h + 1) * t + h) for h, a in enumerate(partials))
# the file names say one octave less than what sounds, as in one of the real libraries; levels differ by take
for name, midi in (("A3", 69), ("C4", 72), ("E4", 76)):
    for layer, partials in ((1, (1, .3, .1)), (2, (1, .6, .4, .2))):
        shape = np.clip(t / .05, 0, 1) * np.clip((2.7 - t) / .15, 0, 1)
        x = tone(midi + .13, partials) * shape * 10 ** (rng.uniform(-44, -26) / 20)
        write(root / "reed" / f"Reed_{name}_v{layer}.wav", np.concatenate([np.zeros(2400), x])[:, None])
    for take in (1, 2):
        x = tone(midi - 12, (1, .5, .25)) * np.exp(-3 * t) * np.clip(t / .002, 0, 1) * .1
        write(root / "bell" / f"Bell_{name}_rr{take}.wav", np.concatenate([np.zeros(480 * take), x])[:, None])
for take in (1, 2, 3):
    x = rng.standard_normal(9600) * np.exp(-np.arange(9600) / 700) * .05 * take
    write(root / "tick" / f"Tick_Hit_rr{take}.wav", np.concatenate([np.zeros(1000 * take), x])[:, None])
`, join(TMP, "raw"));
  for (const [name, play, kind] of [["reed", "sus", "held"], ["bell", "ring", "struck"], ["tick", "hit", "drum"]]) {
    const r = score("bank", "index", join(TMP, "raw", name), name, play, kind, "--to", BANK);
    assert.equal(r.status, 0, r.stderr);
  }
});

test("recordings: octaves are measured and voted, pitch is within 5 cents, the attack is found", () => {
  const bank = JSON.parse(readFileSync(join(BANK, "reed", "bank.json"), "utf8"));
  const truth = { A3: 69.13, C4: 72.13, E4: 76.13 };
  for (const row of bank.articulations.sus) {
    const name = row.file.match(/Reed_(\w\d)/)[1];
    assert.ok(Math.abs(row.midi - truth[name]) < 0.05, `${name}: ${row.midi}`);
    assert.ok(row.onset >= 2300 && row.onset <= 2800, `onset ${row.onset}`);
    assert.ok(row.steady[1] - row.steady[0] > 90000);
  }
  assert.deepEqual([...new Set(bank.articulations.sus.map((r) => r.force))].sort(), [0.25, 0.9]);
  const show = JSON.parse(score("bank", "show", "tick", "--to", BANK).stdout);
  assert.deepEqual(show.articulations.hit.strokes, ["hit"]);
});

test("a hit lands on its second, stems add up to the mix sample by sample, no take plays twice in a row", () => {
  const { out, report, notes } = render({
    title: "hits", tempo: 100, human: 1, room: "room", seed: 5,
    sections: [{ name: "A", bars: 2 }, { name: "B", bars: 2 }],
    hits: [{ beat: "B:1", second: 5.25 }, { beat: "B:2:3", second: 9.0 }],
    parts: [
      { name: "drum", instrument: "tick", grid: 1, beats: { A: { hit: "xxxx" }, B: { dyn: "mp < f", hit: "X.x.x.X." } } },
      { name: "keys", instrument: "bell", level: -6, notes: { A: "C4:1 C4 C4 C4 | [A3 E4]:2 C4", B: "@A+2" } },
      { name: "wind", instrument: "reed", level: -3, notes: { A: "p < f (A4:2 C5 | E5:4)", B: "(E5:2 C5 | A4:4)" } },
    ],
  });
  assert.deepEqual(report.hits.map((h) => h.second), [5.25, 9.0]);
  const result = py(`
import wave
def ints(path):
    with wave.open(path) as w:
        raw = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, w.getnchannels(), 3).astype(np.int32)
        assert w.getsampwidth() == 3 and w.getframerate() == SR
    v = raw[..., 0] | raw[..., 1] << 8 | raw[..., 2] << 16
    return np.where(v >= 1 << 23, v - (1 << 24), v)
out, files = sys.argv[1], json.loads(sys.argv[2])
total = sum(ints(f"{out}/{f}") for k, f in files.items() if k not in ("mix", "master"))
drum = np.abs(ints(f"{out}/{files['drum']}")).max(1)
def attack(at):
    a = int((at - .05) * SR); part = drum[a:a + int(.1 * SR)]
    return (a + int(np.argmax(part > .4 * part.max()))) / SR
print(json.dumps(dict(same=bool((total == ints(f"{out}/mix.wav")).all()), attacks=[attack(5.25), attack(9.0)])))
`, out, JSON.stringify(report.files));
  assert.ok(result.same, "the stems do not add up to the mix");
  assert.ok(Math.abs(result.attacks[0] - 5.25) < 0.0025, `attack at ${result.attacks[0]}`);
  assert.ok(Math.abs(result.attacks[1] - 9.0) < 0.0025, `attack at ${result.attacks[1]}`);
  for (const [name, played] of Object.entries(notes)) {
    const events = [...new Set(played.map((n) => n.second))].map((s) => played.filter((n) => n.second === s).map((n) => n.file));
    events.slice(1).forEach((files, i) => assert.ok(!files.some((f) => events[i].includes(f)), `${name}: same recording twice at event ${i + 1}`));
  }
  assert.ok(new Set(notes.drum.map((n) => n.second % 0.6)).size > 3, "people are not a metronome");
  assert.deepEqual(notes, render(JSON.parse(readFileSync(join(TMP, `piece-${run}.json`), "utf8"))).notes, "the same seed plays the same");
});

test("notes are in tune, slurs have no hole and no click, long notes outlast their recording", () => {
  const { out, notes, report } = render(one("reed", "mf (A4:1 C5 E5 D5) | A4:16", 20));
  const result = py(`
from bank import fine_pitch
x = read(sys.argv[1] + "/mix.wav"); mono = x.mean(1); notes = json.loads(sys.argv[2])
cents = []
for i, n in enumerate(notes):
    a = int((n["second"] + .1) * SR); cents.append(100 * (fine_pitch(mono[a:a + int(.35 * SR)], n["midi"]) - n["midi"]))
level = decibels(envelope(mono, 48, 960))
def dips(a, b): part = level[int(a * 1000):int(b * 1000)]; return float(np.median(part) - part.min())
slur = max(dips(n["second"] - .08, n["second"] + .08) for n in notes if n["joined"])
hold = dips(notes[-1]["second"] + .3, notes[-1]["second"] + 7.4)
print(json.dumps(dict(cents=cents, slur=slur, hold=hold)))
`, out, JSON.stringify(notes.solo));
  for (const c of result.cents) assert.ok(Math.abs(c) < 5, `${result.cents}`);
  assert.ok(result.slur < 5, `hole of ${result.slur} dB in a slur`);
  assert.ok(result.hold < 4, `hole of ${result.hold} dB in a held note`);
  assert.ok(notes.solo.at(-1).loops >= 2);
  assert.deepEqual(report.mix.clicks, []);
  assert.deepEqual(report.mix.holes, []);
});

test("under speech the music steps back at most 3 dB, slowly", () => {
  const long = one("reed", "mf A4:40", 40);
  const plain = render(long);
  const spoken = render({ ...long, speech: [[8, 9], [11, 13]], stepBack: 3 });
  assert.equal(spoken.report.speech.deepest, -3);
  const curve = py(`
a, b = (decibels(envelope(read(p + "/mix.wav").mean(1), 480, 4800)) for p in sys.argv[1:3])
d = b - a; d = d - np.median(d[:400]); print(json.dumps([round(float(v), 3) for v in d[100:1900]]))
`, plain.out, spoken.out);
  assert.ok(Math.min(...curve) > -3.2 && Math.min(...curve) < -2.8, `deepest ${Math.min(...curve)}`);
  assert.ok(Math.max(...curve.slice(700, 1190)) < -2.5, "two close lines share one valley");
  curve.slice(5).forEach((v, i) => assert.ok(Math.abs(v - curve[i]) < 0.35, `a jump of ${v - curve[i]} dB in 50 ms`));
  assert.match(render({ ...long, stepBack: 9 }, 1), /stepBack must be a number from 0 to 3/);
});

test("the master reaches its loudness under its true peak, agrees with FFmpeg and does not crush", () => {
  const made = py(`
t = np.arange(12 * SR) / SR; rng = np.random.default_rng(2)
chord = sum(np.sin(2 * np.pi * f * t + f) / (1 + i) for i, f in enumerate((110, 220, 277, 330, 660, 1320, 2640, 5280)))
music = chord * (.55 + .45 * np.cos(2 * np.pi * t / 1.5) ** 8)
write(sys.argv[1], np.stack([music, np.roll(music, 300)], 1) * .02)
spikes = .001 * rng.standard_normal(len(t)); spikes[::SR // 2] = .9
write(sys.argv[2], np.stack([spikes, spikes], 1))
print("{}")
`, join(TMP, "music.wav"), join(TMP, "spikes.wav"));
  assert.deepEqual(made, {});
  const good = JSON.parse(score("master", join(TMP, "music.wav"), join(TMP, "good.wav"), "--lufs", "-14", "--peak", "-1").stdout);
  assert.ok(Math.abs(good.lufs + 14) < 0.3, `${good.lufs} LUFS`);
  assert.ok(good.truePeak <= -1, `${good.truePeak} dBTP`);
  if (good.ffmpeg) {
    assert.ok(Math.abs(good.ffmpeg.lufs - good.lufs) < 0.2);
    assert.ok(good.ffmpeg.truePeak <= -0.9);
  }
  for (const move of Object.values(good.done.tone)) assert.ok(Math.abs(move) <= 2.5);
  const spiky = JSON.parse(score("master", join(TMP, "spikes.wav"), join(TMP, "soft.wav")).stdout);
  assert.ok(spiky.lufs < -15 && spiky.done.limiter <= 3.05, "crushed the peaks to reach a number");
  assert.match(spiky.done.note, /below the target/);
  assert.notEqual(score("master", join(TMP, "music.wav"), join(TMP, "music.wav")).status, 0);
});

test("a wrong score says what is wrong and where", () => {
  const solo = (notes, beats = 4) => one("reed", notes, beats);
  const cases = [
    [solo("A4:1 C5 E5"), /part solo, section A: has 3 beats, the section has 4/],
    [solo("A4:3 | C5:1"), /section A, bar 1: has 3 beats, the meter asks for 4/],
    [solo("A4:2 (C5:2"), /a slur is never closed/],
    [solo("H4:4"), /bar 1: cannot read 'H4:4'/],
    [solo("C2:4"), /C2 is outside reed \/sus, F#4 to G5/],
    [solo("/pizz A4:4"), /reed has no \/pizz; it has sus/],
    [solo("@B"), /points to a section this part does not play/],
    [{ ...solo("A4:4"), speeed: 3 }, /unknown field speeed/],
    [{ ...solo("A4:4"), hits: [{ beat: 0, second: 3 }, { beat: 2, second: 1 }] }, /wrong order|too close/],
    [{ ...solo("A4:4"), hits: [{ beat: 0, second: 0 }, { beat: 4, second: 9 }] }, /the tempo would run .*beats 0 to 4 need 27 bpm/],
    [{ ...solo("A4:4"), parts: [{ instrument: "tick", beats: { A: { boom: "x..." } } }] }, /no stroke 'boom'; it has hit/],
    [{ ...solo("A4:4"), parts: [{ instrument: "tick", beats: { A: { hit: "x....." } } }] }, /6 steps do not fill 16/],
    [{ ...solo("A4:4"), parts: [{ instrument: "theremin", notes: { A: "A4:4" } }] }, /No instrument called theremin/],
  ];
  for (const [piece, message] of cases) assert.match(render(piece, 1), message);
  assert.doesNotMatch(render(solo("H4:4"), 1), /Traceback/);
});

test("the score printed in the guide is valid", () => {
  const guide = readFileSync(join(ROOT, "skills/clideo/references/score-format.md"), "utf8");
  const file = join(TMP, "guide.json");
  writeFileSync(file, guide.match(/```json\n([\s\S]*?)```/)[1]);
  const r = score("check", file);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).sections.B, 9.5);
});

test("the example is a valid score with a form and a locked hit", () => {
  const r = score("check", join(ROOT, "skills/clideo/examples/score/score.json"));
  assert.equal(r.status, 0, r.stderr);
  const outline = JSON.parse(r.stdout);
  assert.ok(outline.seconds >= 25 && outline.seconds <= 35);
  assert.equal(outline.hits[0].second, 18.5);
  assert.equal(outline.sections.together, 18.5);
});
