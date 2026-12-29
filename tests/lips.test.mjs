// node --test tests/*.test.mjs — `clideo lips`: spelling to sounds, closures, timing and the check.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "skills/clideo/scripts/clideo.mjs");
const LIPS = join(ROOT, "skills/clideo/lips");
const TMP = mkdtempSync(join(tmpdir(), "clideo-lips-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));
const env = { ...process.env, CLIDEO_NO_UPDATE_CHECK: "1" };
const cli = (...args) => spawnSync(process.execPath, [CLI, "lips", ...args], { encoding: "utf8", env });
const py = (code, ...args) => {
  const [cmd, ...pre] = python();
  const r = spawnSync(cmd, [...pre, "-c", `import sys, json\nsys.path[:0] = [${JSON.stringify(LIPS)}, ${JSON.stringify(join(ROOT, "skills/clideo/score"))}]\n${code}`, ...args], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
const read = (word, lang) => py("from phones import sounds_of\nprint(json.dumps([' '.join(p + ('+' if s == 2 else '') for p, s in sounds_of(w, sys.argv[1])) for w in json.loads(sys.argv[2])]))", lang, JSON.stringify(word));
const lipsOf = (words, ...options) => {
  writeFileSync(join(TMP, "words.json"), JSON.stringify(words));
  const r = cli(join(TMP, "words.json"), join(TMP, "lips.json"), ...options);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  return { lips: JSON.parse(readFileSync(join(TMP, "lips.json"), "utf8")), said: JSON.parse(r.stdout) };
};

test("Brazilian Portuguese spelling is read as it is spoken", () => {
  const expected = {
    tio: "tS i+ u", dia: "dZ i+ ax", noite: "n o+ j tS i", cidade: "s i d a+ dZ i", tempo: "t en+ p u", não: "n an+ w", limões: "l i m on+ j s",
    filho: "f i+ L u", ninho: "n i+ J u", carro: "k a+ R u", caro: "k a+ r u", honra: "on+ R ax", coração: "k o r a s an+ w",
    exame: "e z a+ m i", táxi: "t a+ k s i", próximo: "p r O+ s i m u", caixa: "k a+ j S ax", texto: "t e+ s t u",
    queijo: "k e+ j Z u", água: "a+ g w ax", quando: "k w an+ d u", casa: "k a+ z ax", massa: "m a+ s ax", mesmo: "m e+ z m u",
    sol: "s o+ w", raiz: "R a i+ s", saúde: "s a u+ dZ i", também: "t an b en+ j", falam: "f a+ l an w", muito: "m un+ j t u",
    de: "dZ i", os: "u s", escola: "i s k o+ l ax", internet: "in t e R n e+ tS i", 25: "v in+ tS i i s in+ k u",
  };
  const words = Object.keys(expected);
  const heard = read(words, "pt");
  words.forEach((word, i) => assert.equal(heard[i], expected[word], word));
});

test("common English spellings come close", () => {
  const expected = { people: "p i+ p ax l", making: "m a+ k i N", phone: "f o+ w n", night: "n a+ j t", jumped: "dZ a+ m p d", this: "T i+ s", 42: "f O+ r t i t u+" };
  const words = Object.keys(expected);
  read(words, "en").forEach((heard, i) => assert.equal(heard, expected[words[i]], words[i]));
});

const LINE = [
  { w: "Bom", s: 0.3, e: 0.5 }, { w: "dia,", s: 0.5, e: 0.8 }, { w: "mamãe!", s: 0.8, e: 1.1 },
  { w: "Faça", s: 1.7, e: 2.0 }, { w: "um", s: 2.0, e: 2.1 }, { w: "pão", s: 2.1, e: 2.24 }, { w: "pra", s: 2.24, e: 2.32 }, { w: "você", s: 2.32, e: 2.7 },
];

test("p, b and m shut the mouth for a whole frame at every frame rate, a little before the sound", () => {
  for (const fps of [12, 24, 30, 60]) {
    const { lips, said } = lipsOf(LINE, "--fps", String(fps));
    assert.ok(said.check.ok);
    const closed = lips.closures.filter((c) => "pbm".includes(c.p));
    assert.equal(closed.length, 5);
    for (const closure of closed) for (const frame of closure.frames) {
      assert.equal(lips.shapes[frame], "A");
      assert.ok(lips.weights.mouthClose[frame] >= lips.weights.jawOpen[frame] - 0.02);
    }
    const first = closed[0].frames[0] / fps;
    assert.ok(first <= 0.3 + 1 / fps && first >= 0.3 - 3 / fps, `closes at ${first}`);
    for (const values of Object.values(lips.weights)) {
      assert.equal(values.length, lips.frames);
      assert.ok(values.every((v) => v >= 0 && v <= 1));
    }
  }
});

test("the mouth follows syllables, rests in pauses and rounds before a round vowel", () => {
  const { lips, said } = lipsOf(LINE);
  assert.ok(said.check.drawingsPerSecond < 14, `${said.check.drawingsPerSecond} drawings per second`);
  assert.ok(lips.shapes.slice(29, 38).every((s) => s === "X"));
  const { lips: tudo } = lipsOf([{ w: "tudo", s: 0.5, e: 1.0 }]);
  const t = tudo.sounds.find((s) => s.p === "t");
  assert.ok(tudo.parameters.round[Math.round(t.s * 24)] > 0.3, "the t of tudo is already round");
  assert.ok(Math.max(...lips.parameters.bite) === 1);
});

test("the check fails when a closure is missed", () => {
  const { lips } = lipsOf(LINE);
  const target = lips.closures.find((c) => c.p === "p");
  for (let f = target.frames[0] - 1; f <= target.frames.at(-1) + 1; f++) {
    lips.weights.mouthClose[f] = 0;
    lips.weights.jawOpen[f] = 0.3;
  }
  writeFileSync(join(TMP, "broken.json"), JSON.stringify(lips));
  const r = cli("check", join(TMP, "broken.json"));
  assert.equal(r.status, 1);
  const report = JSON.parse(r.stdout);
  assert.equal(report.problems.length, 1);
  assert.match(report.problems[0], /\/p\/ of "pão".*never close/);
});

test("a recording moves the closures onto its own dips", () => {
  py(`
import numpy as np
from dsp import SR, write
t = np.arange(SR * 2) / SR
voice = sum(np.sin(2 * np.pi * 140 * h * t) / h for h in range(1, 30)) * .1
speaking = (t > .5) & (t < 1.3)
closed = ((t > .56) & (t < .63)) | ((t > .95) & (t < 1.03))
gate = np.convolve(speaking & ~closed, np.hanning(480) / np.hanning(480).sum(), "same")
write(sys.argv[1], (voice * gate)[:, None])
print("{}")
`, join(TMP, "voice.wav"));
  const words = [{ w: "apaba", s: 0.5, e: 1.3 }];
  const { lips, said } = lipsOf(words, "--audio", join(TMP, "voice.wav"));
  assert.ok(said.closuresHeard >= 1);
  const second = lips.closures[1];
  assert.ok(Math.abs(second.e - 1.03) < 0.03, `released at ${second.e}`);
});

test("bad word times are refused", () => {
  const refuse = (words, message) => {
    writeFileSync(join(TMP, "bad.json"), JSON.stringify(words));
    const r = cli(join(TMP, "bad.json"), join(TMP, "x.json"));
    assert.equal(r.status, 1);
    assert.match(r.stderr, message);
  };
  refuse([], /Expected word times/);
  refuse([{ w: "oi", s: 1, e: 0.5 }], /end must come after its start/);
  refuse([{ w: "oi", s: 1, e: 2 }, { w: "eu", s: 0.2, e: 0.5 }], /starts before the word/);
  assert.match(cli(join(TMP, "words.json"), join(TMP, "x.json"), "--lang", "fr").stderr, /--lang is pt or en/);
});
