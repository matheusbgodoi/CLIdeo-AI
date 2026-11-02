// node --test tests/
// make-plan runs anywhere; the timeline tests bundle the engine's
// captionTrack.ts with the engine workspace's esbuild and are skipped without it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = join(ROOT, "skills", "clideo");
const ENGINE_DIR = process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine");
const ESBUILD = join(ENGINE_DIR, "node_modules", ".bin", "esbuild");

// "Você sabe quanto custa um vídeo ruim, não sabe? Ninguém conta isso, mas custa clientes. Siga pra mais."
const TEXT = "Você sabe quanto custa um vídeo ruim, não sabe? Ninguém conta isso, mas custa clientes. Siga pra mais.";
const WORDS = TEXT.split(" ").map((word, i) => ({ word: ` ${word}`, start: i * 0.3, end: i * 0.3 + 0.25 }));

const tmp = mkdtempSync(join(tmpdir(), "clideo-test-"));
const write = (name, value) => {
  const p = join(tmp, name);
  writeFileSync(p, JSON.stringify(value));
  return p;
};
const makePlan = (spec, words = WORDS) => {
  const out = join(tmp, `plan-${Math.random().toString(36).slice(2)}.json`);
  const r = spawnSync(process.execPath, [join(SKILL, "scripts", "make-plan.mjs"), "--words", write("w.json", words), "--spec", write("s.json", spec), "--out", out], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return { props: JSON.parse(readFileSync(out, "utf8")), stderr: r.stderr };
};

const SPEC = {
  language: "pt-BR",
  videoSrc: "clideo/x.mp4",
  blocks: [
    { mode: "hook", from: 0, to: 4, style: "glow", palette: "red", hero: ["custa"] },
    { mode: "simple", from: 4, to: 10 },
    { mode: "editorial", from: 10, to: 15, serif: ["clientes."] },
    { mode: "cta", from: 15, to: 18 },
  ],
};

test("make-plan builds blocks, trims words, marks emphasis and passes props through", () => {
  const { props, stderr } = makePlan(SPEC);
  assert.equal(stderr, "");
  assert.equal(props.safeZone, "instagram-reels");
  assert.equal(props.videoSrc, "clideo/x.mp4");
  assert.deepEqual(props.blocks.map((b) => b.mode), ["hook", "simple", "editorial", "cta"]);
  assert.equal(props.blocks[0].palette, "red");
  assert.ok(props.blocks.every((b) => b.language === "pt-BR"), "every block carries the spoken language");
  assert.equal(props.blocks[0].words[0].word, "Você");
  assert.equal(props.blocks[0].words.find((w) => w.word === "custa").emphasis, "hero");
  assert.equal(props.blocks[2].words.find((w) => w.word === "clientes.").emphasis, "serif");
  assert.equal(props.blocks[1].words[0].startMs, 1200);
});

test("make-plan applies fixes and a matching script, and warns on gaps", () => {
  const misheard = WORDS.map((w) => (w.word.trim() === "custa" ? { ...w, word: " costa" } : w));
  const fixed = makePlan({ ...SPEC, fixes: { costa: "custa" } }, misheard).props;
  assert.ok(fixed.blocks.flatMap((b) => b.words).every((w) => w.word !== "costa"));
  const scripted = makePlan({ ...SPEC, script: TEXT.toUpperCase() }).props;
  assert.equal(scripted.blocks[0].words[0].word, "VOCÊ");
  const gap = makePlan({ ...SPEC, blocks: [SPEC.blocks[0], SPEC.blocks[2]] });
  assert.match(gap.stderr, /gap or overlap/);
});

const bundled = () => {
  const out = join(tmp, "captionTrack.cjs");
  const r = spawnSync(ESBUILD, [join(SKILL, "engine", "remotion", "clideo", "lib", "captionTrack.ts"), "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`, "--log-level=warning"]);
  assert.equal(r.status, 0, String(r.stderr));
  return createRequire(import.meta.url)(out);
};
const timelineTest = existsSync(ESBUILD) ? test : test.skip;
const at = (word, startMs, endMs, extra = {}) => ({ word, startMs, endMs, ...extra });

timelineTest("caption track: no overlap, hook hold, cta last", () => {
  const { buildCaptionTrack, HOOK_HOLD_AFTER_KEYWORD_MS } = bundled();
  const cards = buildCaptionTrack(makePlan(SPEC).props.blocks);
  for (let i = 1; i < cards.length; i++) assert.ok(cards[i].showStartMs >= cards[i - 1].endMs, `overlap at ${i}`);
  const hook = cards[0];
  assert.equal(hook.kind, "hook");
  assert.ok(hook.endMs >= 300 + HOOK_HOLD_AFTER_KEYWORD_MS, "hook holds after its keyword (starts at 300 ms)");
  assert.equal(cards.at(-1).mode, "cta");
  assert.equal(cards.at(-1).cutToNext, false);
});

timelineTest("segmentation: presets, orphan rescue keeps its connector", () => {
  const { buildCaptionTrack } = bundled();
  // continuous speech, 1.5 s cap splits "espaço," off; orphan rescue gives "mesmo espaço,"
  const words = [at("dividindo", 0, 500), at("o", 520, 600), at("mesmo", 620, 1100), at("espaço,", 1120, 1700)];
  const texts = buildCaptionTrack([{ mode: "simple", words }]).map((c) => c.caption.words.map((w) => w.word).join(" "));
  assert.deepEqual(texts, ["dividindo o", "mesmo espaço,"]);
  const long = TEXT.split(" ").slice(0, 10).map((w, i) => at(w, i * 200, i * 200 + 180));
  const simple = buildCaptionTrack([{ mode: "simple", words: long }]);
  assert.ok(simple.every((c) => c.caption.words.length <= 4));
  const editorial = buildCaptionTrack([{ mode: "editorial", words: long.slice(0, 8).map((w) => ({ ...w, word: w.word.replace(/[,?]/g, "") })) }]);
  assert.equal(editorial.length, 1, "one idea of 8 words stays one editorial card");
});

timelineTest("editorial roles: payoff hero, serif accent, pronouns are content", () => {
  const { buildCaptionTrack } = bundled();
  const words = [at("Você", 0, 200), at("sabe", 220, 400), at("a", 420, 450), at("diferença", 470, 900), at("de", 920, 980), at("tristeza", 1000, 1500), at("e", 1520, 1560), at("depressão?", 1580, 2200, { emphasis: "serif" })];
  const [card] = buildCaptionTrack([{ mode: "editorial", words }]);
  const role = (w) => card.caption.words.find((x) => x.word === w).role;
  assert.equal(role("tristeza"), "hero");
  assert.equal(role("depressão?"), "serif");
  assert.equal(role("Você"), "content");
  assert.equal(role("de"), "connector");
});

test("make-plan joins split words and fixes words by original index", () => {
  // original indices: 2 "super" + 3 "poderes" joined; 6 "code" fixed only there
  const words = ["Eu", "dei", "super", "poderes", "pro", "meu", "code", "vibe", "code"].map((w, i) => ({ word: w, start: i * 0.3, end: i * 0.3 + 0.25 }));
  const { props, stderr } = makePlan({ language: "pt-BR", fixesAt: { 6: "Code" }, join: [2], blocks: [{ mode: "editorial", from: 0, to: 4, serif: ["superpoderes"] }, { mode: "simple", from: 4, to: 9 }] }, words);
  assert.equal(stderr, "");
  assert.deepEqual(props.blocks[0].words.map((w) => w.word), ["Eu", "dei", "superpoderes"]);
  assert.equal(props.blocks[0].words[2].emphasis, "serif");
  assert.equal(props.blocks[0].words[2].endMs, 1150, "joined word ends with its last part");
  assert.deepEqual(props.blocks[1].words.map((w) => w.word), ["pro", "meu", "Code", "vibe", "code"]);
});

test("make-plan requires the spoken language", () => {
  const { language: _language, ...noLanguage } = SPEC;
  const out = join(tmp, "plan-no-language.json");
  const r = spawnSync(process.execPath, [join(SKILL, "scripts", "make-plan.mjs"), "--words", write("w.json", WORDS), "--spec", write("s.json", noLanguage), "--out", out], { encoding: "utf8" });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /spec\.language is required/);
});

timelineTest("language picks the connector lists", () => {
  const { buildCaptionTrack } = bundled();
  // "no" is a negation in English (content) and a contraction "em + o" in Portuguese (connector)
  const said = ["I", "said", "no", "to", "the", "deal"].map((w, i) => at(w, i * 200, i * 200 + 180));
  const role = (language, w) => buildCaptionTrack([{ mode: "editorial", language, words: said }])[0].caption.words.find((x) => x.word === w).role;
  assert.equal(role("en-US", "no"), "content");
  assert.equal(role("en-US", "the"), "connector");
  assert.equal(role("pt-BR", "no"), "connector");
  // an English trailing connector moves to the next card; Portuguese lists do not know "with"
  const ship = ["Ship", "your", "reel", "with", "captions", "today"].map((w, i) => at(w, i * 300, i * 300 + 250));
  const cards = (language) => buildCaptionTrack([{ mode: "simple", language, words: ship }]).map((c) => c.caption.words.map((w) => w.word).join(" "));
  assert.deepEqual(cards("en"), ["Ship your reel", "with captions today"]);
  assert.deepEqual(cards("pt-BR"), ["Ship your reel with", "captions today"]);
  // a language without lists still captions every word
  assert.equal(cards("ja").join(" "), "Ship your reel with captions today");
});

timelineTest("plans with Clideo 0.2 Portuguese names still render", () => {
  const { buildCaptionTrack } = bundled();
  const words = ["Siga", "pra", "mais"].map((w, i) => at(w, i * 300, i * 300 + 250));
  const [card] = buildCaptionTrack([{ mode: "simples", words }]);
  assert.equal(card.mode, "simple");
  assert.equal(card.variant, "simple");
});
