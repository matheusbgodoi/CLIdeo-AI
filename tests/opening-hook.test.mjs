import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENGINE = process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine");
const ESBUILD = join(ENGINE, "node_modules/.bin/esbuild");
const t = existsSync(ESBUILD) ? test : test.skip;
const temp = mkdtempSync(join(tmpdir(), "clideo-opening-hook-"));
symlinkSync(join(ENGINE, "node_modules"), join(temp, "node_modules"), "dir");
after(() => rmSync(temp, { recursive: true, force: true }));
const require = createRequire(join(ENGINE, "package.json"));
let serial = 0;
function load(relative) {
  const out = join(temp, `${serial++}.cjs`);
  const source = join(ROOT, "skills/clideo/engine/remotion/clideo", relative);
  const result = spawnSync(ESBUILD, [source, "--bundle", "--platform=node", "--format=cjs", `--alias:react=${join(ENGINE, "node_modules/react")}`, `--outfile=${out}`, "--log-level=warning"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return require(out);
}
const opts = { width: 1080, height: 1920, safeZone: "instagram-reels" };
const hook = { text: "A decisão que muda tudo", avoidRects: [] };
const intersects = (a, b) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;

t("an independent headline preserves its text and fits platform geometry at both resolutions", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const { safeZoneFor } = load("lib/safeZones.ts");
  for (const preset of ["instagram-reels", "tiktok", "youtube-shorts", "all-platforms", "none"]) {
    for (const scale of [1, 0.5]) {
      const options = { width: 1080 * scale, height: 1920 * scale, safeZone: preset };
      const result = resolveOpeningHook(hook, options);
      const z = safeZoneFor(preset, options.width, options.height);
      assert.equal(result.text, hook.text);
      assert.equal(result.lines.join(" "), hook.text);
      assert.ok(result.fontSize >= 64 * scale);
      assert.ok(result.lines.length <= 3);
      assert.ok(result.rect.left >= z.left && result.rect.top >= z.top);
      assert.ok(result.rect.left + result.rect.width <= z.right && result.rect.top + result.rect.height <= z.bottom);
      assert.ok(!intersects(result.rect, { left: z.railLeft, top: z.railTop, width: options.width - z.railLeft, height: options.height - z.railTop }));
      assert.ok(!intersects(result.rect, result.captionRect));
    }
  }
});

t("multiple measured obstacles retain a valid stable slot regardless of input order", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const avoidRects = [{ left: 48, top: 420, width: 250, height: 180 }, { left: 800, top: 560, width: 232, height: 200 }];
  const result = resolveOpeningHook({ text: "Escolha melhor", avoidRects }, opts);
  const reverse = resolveOpeningHook({ text: "Escolha melhor", avoidRects: [...avoidRects].reverse() }, opts);
  assert.deepEqual(result, reverse);
  for (const obstacle of avoidRects) assert.ok(!intersects(result.rect, obstacle));
});

t("a normal seven-word Portuguese headline stays readable beside measured face protection and wrapped speech", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const avoidRects = [{ left: 280, top: 1040, width: 520, height: 650 }];
  const captions = [{ kind: "caption", variant: "simple", showStartMs: 0, endMs: 3000, caption: { words: [{ word: "primeiro" }, { word: "teste" }, { word: "resultados" }] } }];
  const text = "Teste antes de jogar seu trabalho fora";
  const result = resolveOpeningHook({ text, avoidRects }, { ...opts, safeZone: "all-platforms", captions });
  assert.equal(result.lines.join(" "), text);
  assert.ok(result.fontSize >= 80, `readable headline: ${result.fontSize}px`);
  assert.ok(result.lines.length <= 3);
  assert.ok(result.captionRect.height > 244, "speech wraps beyond the minimum caption reservation");
  assert.ok(!intersects(result.rect, avoidRects[0]));
  assert.ok(!intersects(result.rect, result.captionRect));
});

t("the packaged dual-hook example plans and fits its actual caption track without rewriting speech", () => {
  const example = join(ROOT, "skills/clideo/examples/dual-hook");
  const destination = join(temp, "example-plan.json");
  const run = spawnSync(process.execPath, [
    join(ROOT, "skills/clideo/scripts/make-plan.mjs"),
    "--words", join(example, "words.json"), "--spec", join(example, "spec.json"), "--out", destination,
  ], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const plan = JSON.parse(readFileSync(destination, "utf8"));
  const words = JSON.parse(readFileSync(join(example, "words.json"), "utf8"));
  const spec = JSON.parse(readFileSync(join(example, "spec.json"), "utf8"));
  assert.equal(words.length, 21);
  assert.deepEqual(plan.blocks.flatMap((block) => block.words).map(({ word, startMs, endMs }) => ({ word, startMs, endMs })), words.map(({ word, start, end }) => ({ word, startMs: start * 1000, endMs: end * 1000 })));
  const { buildCaptionTrack } = load("lib/captionTrack.ts");
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const result = resolveOpeningHook(plan.openingHook, {
    width: 1080, height: 1920, safeZone: plan.safeZone,
    language: plan.language ?? plan.blocks[0]?.language,
    captions: buildCaptionTrack(plan.blocks), heroSize: plan.heroSize,
    sansFont: plan.sansFont, captionHeight: plan.captionReservedHeight,
    captionBaselineY: plan.anchor?.baselineY,
  });
  assert.equal(result.text, spec.openingHook.text);
  assert.equal(result.lines.join(" "), spec.openingHook.text);
  assert.ok(result.fontSize >= 64 && result.lines.length <= 3);
  assert.ok(!intersects(result.rect, result.captionRect));
});

t("automatic PT and EN heading wraps keep connectors with their following word", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  for (const [language, text, grouped] of [
    ["pt-BR", "Teste antes de descartar", "de descartar"],
    ["en-US", "Think before the conclusion", "the conclusion"],
  ]) {
    const result = resolveOpeningHook({ text }, { ...opts, safeZone: "tiktok", language });
    assert.equal(result.lines.join(" "), text);
    assert.equal(result.lines.length, 2, `${language}: ${result.lines.join(" / ")}`);
    assert.ok(result.lines.some((line) => line.includes(grouped)));
    assert.ok(result.fontSize >= 64 && result.fontSize < 104);
    assert.ok(result.lines.every((line) => !/\b(de|the)$/.test(line)));
  }
});

t("explicit heading newlines remain intentional while automatic connector chains stay together", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const manual = "Teste antes\nde\ndescartar";
  const result = resolveOpeningHook({ text: manual }, { ...opts, safeZone: "tiktok", language: "pt-BR" });
  assert.equal(result.lines.join("\n"), manual);
  const chain = resolveOpeningHook({ text: "Uma chance para o futuro" }, { ...opts, safeZone: "tiktok", language: "pt-BR" });
  assert.ok(chain.lines.some((line) => line.includes("para o futuro")));
});

t("explicit placement must also avoid captions, faces and platform UI", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const explicit = { text: "Agora", placement: { left: 200, top: 440, width: 640, height: 250 } };
  assert.equal(resolveOpeningHook(explicit, opts).rect.left, 200);
  for (const placement of [{ left: 120, top: 900, width: 720, height: 220 }, { left: 850, top: 1120, width: 200, height: 200 }, { left: 120, top: 10, width: 720, height: 200 }]) {
    assert.throws(() => resolveOpeningHook({ ...explicit, placement }, opts), /placement|safe|caption/i);
  }
  assert.throws(() => resolveOpeningHook({ ...explicit, avoidRects: [explicit.placement] }, opts), /placement|protected/i);
});

t("no room, oversized words and malformed geometry fail without tiny or clipped text", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  assert.throws(() => resolveOpeningHook({ ...hook, avoidRects: [{ left: 0, top: 0, width: 1080, height: 1920 }] }, opts), /reframe|cover|shorten/i);
  assert.throws(() => resolveOpeningHook({ text: "W".repeat(65) }, opts), /reframe|cover|shorten/i);
  for (const invalid of [{ text: " " }, { text: "Oi", startMs: 4000, endMs: 3000 }, { text: "Oi", avoidRects: [{ left: 0, top: 0, width: -1, height: 30 }] }, { text: "Oi", placement: "center" }]) {
    assert.throws(() => resolveOpeningHook(invalid, opts), /openingHook/);
  }
});

t("spoken hook/editorial cards cannot overlap an independent headline", () => {
  const { resolveOpeningHook, validateOpeningHookTrack } = load("lib/openingHook.ts");
  const resolved = resolveOpeningHook(hook, opts);
  for (const card of [{ kind: "hook", showStartMs: 0, endMs: 2000 }, { kind: "caption", variant: "editorial", showStartMs: 2000, endMs: 4000 }]) {
    assert.throws(() => validateOpeningHookTrack(resolved, [card]), /simple/);
  }
  assert.doesNotThrow(() => validateOpeningHookTrack(resolved, [{ kind: "caption", variant: "simple", showStartMs: 0, endMs: 4000 }, { kind: "hook", showStartMs: 3000, endMs: 5000 }]));
});

t("caption reservation grows for actual wrapped spoken captions without changing their words", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const captions = [{ kind: "caption", variant: "simple", showStartMs: 0, endMs: 3000, caption: { words: [{ word: "importante" }, { word: "diferentes" }, { word: "resultados" }] } }];
  const original = JSON.stringify(captions);
  const resolved = resolveOpeningHook({ text: "Por quê?" }, { ...opts, captions });
  assert.ok(resolved.captionRect.height > 220);
  assert.equal(JSON.stringify(captions), original);
  assert.ok(!intersects(resolved.rect, resolved.captionRect));
});

t("an oversized nowrap spoken word fails instead of being clamped into the reserved band", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const captions = [{ kind: "caption", variant: "simple", showStartMs: 0, endMs: 3000, caption: { words: [{ word: "W".repeat(40) }] } }];
  assert.throws(() => resolveOpeningHook({ text: "Agora" }, { ...opts, captions }), /spoken caption word.*width|caption.*cannot fit/i);
});

t("accent normalization changes only measurement, and custom caption fonts retain conservative reservation", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const text = "Ação com propósito";
  const composed = resolveOpeningHook({ text }, opts);
  const decomposed = resolveOpeningHook({ text: text.normalize("NFD") }, opts);
  assert.deepEqual(composed.rect, decomposed.rect);
  assert.equal(composed.fontSize, decomposed.fontSize);
  assert.equal(decomposed.lines.join(" "), text.normalize("NFD"));
  const captions = [{ kind: "caption", variant: "simple", showStartMs: 0, endMs: 3000, caption: { words: [{ word: "grande" }, { word: "teste" }, { word: "mundo" }] } }];
  const standard = resolveOpeningHook({ text: "Agora" }, { ...opts, safeZone: "all-platforms", captions });
  const custom = resolveOpeningHook({ text: "Agora" }, { ...opts, safeZone: "all-platforms", captions, sansFont: "Custom Sans" });
  assert.ok(custom.captionRect.height > standard.captionRect.height);
});

t("actual headline component renders complete accented copy from its first frame and respects its interval", () => {
  const { resolveOpeningHook } = load("lib/openingHook.ts");
  const { OpeningHook } = load("components/OpeningHook.tsx");
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const resolved = resolveOpeningHook({ text: "Ação com propósito ✨", startMs: 1000, endMs: 4000 }, opts);
  const render = (frame) => renderToStaticMarkup(React.createElement(OpeningHook, { hook: resolved, frame, fps: 30 }));
  assert.equal(render(29), "");
  const first = render(30);
  assert.match(first, /Ação com propósito ✨/);
  assert.match(first, /data-clideo-opening-hook/);
  assert.match(first, /font-family:&quot;Geist&quot;/);
  assert.notEqual(first, render(40));
  assert.equal(render(120), "");
});

t("the real caption track keeps the independent headline and spoken words when Ink outline is enabled", async () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { Internals } = require("remotion");
  const out = join(temp, "caption-track.cjs");
  // Use the actual pinned Remotion contexts and installed fonts; no hook or
  // component mocks, and no browser or additional dependency is needed.
  await require("esbuild").build({
    entryPoints: [join(ROOT, "skills/clideo/engine/remotion/clideo/components/CaptionTrack.tsx")],
    outfile: out, bundle: true, platform: "node", format: "cjs", logLevel: "silent",
    external: ["react", "react/*", "remotion"], loader: { ".woff2": "dataurl" },
    plugins: [{ name: "installed-fonts", setup(build) {
      build.onResolve({ filter: /\.woff2$/ }, (args) => ({ path: join(ENGINE, "src/clideo/fonts", basename(args.path)) }));
    } }],
  });
  const { CaptionTrack } = require(out);
  const composition = { id: "headline-and-ink", width: 1080, height: 1920, fps: 30, durationInFrames: 180, defaultProps: {} };
  const blocks = [{ mode: "simple", language: "pt-BR", words: [{ word: "Eu", startMs: 0, endMs: 300 }, { word: "quase", startMs: 300, endMs: 1200 }] }];
  const render = (contrast) => renderToStaticMarkup(React.createElement(Internals.CompositionManager.Provider, {
    value: { compositions: [composition], folders: [], canvasContent: { type: "composition", compositionId: composition.id }, currentCompositionMetadata: null },
  }, React.createElement(Internals.TimelineContext.Provider, {
    value: { frame: { [composition.id]: 30 }, playing: false, imperativePlaying: { current: false }, rootId: "test" },
  }, React.createElement(Internals.CanUseRemotionHooksProvider, null,
    React.createElement(CaptionTrack, { blocks, contrast, shadow: true, openingHook: { text: "Teste antes de descartar" } }),
  ))));
  const outline = render("outline");
  const soft = render("soft");
  for (const markup of [outline, soft]) {
    assert.match(markup, /data-clideo-opening-hook="true"/);
    assert.match(markup, /aria-label="Teste antes de descartar"/);
    assert.deepEqual([...markup.matchAll(/<span\b[^>]*>([^<]*)<\/span>/g)].map((match) => match[1]), ["Eu", "quase"]);
  }
  assert.match(outline, /-webkit-text-stroke:0\.045em/);
  assert.doesNotMatch(soft, /-webkit-text-stroke/);
});
