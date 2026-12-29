#!/usr/bin/env node
/**
 * Validate a caption plan before rendering: prints the card timeline and
 * fails on contract violations.
 *
 *   node scripts/check-plan.mjs props.json
 *
 * Uses the installed engine (<engine workspace>/src/clideo, scripts/paths.mjs) so the
 * timeline printed is exactly what the render will show.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ENGINE } from "./paths.mjs";
import { applyEditingIntent } from "./edit-intent.mjs";
import { checkStageFaces } from "./stage-faces.mjs";

const args = process.argv.slice(2);
const propsPath = args.find((a) => !a.startsWith("--"));
if (!propsPath) throw new Error("usage: check-plan.mjs props.json");
const composer = ENGINE;
const temporary = mkdtempSync(join(tmpdir(), "clideo-plan-"));
process.on("exit", () => rmSync(temporary, { recursive: true, force: true }));
const bundle = join(temporary, "captionTrack.cjs");

const esbuild = spawnSync(
  join(composer, "node_modules", ".bin", "esbuild"),
  [join(composer, "src", "clideo", "lib", "captionTrack.ts"), "--bundle", "--platform=node", "--format=cjs", `--outfile=${bundle}`, "--log-level=warning"],
  { stdio: "inherit" }
);
if (esbuild.status !== 0) throw new Error("esbuild failed — run scripts/setup.mjs first");

const { buildCaptionTrack, hasWordLists, HOOK_HOLD_AFTER_KEYWORD_MS } = createRequire(import.meta.url)(bundle);
const props = JSON.parse(readFileSync(propsPath, "utf8"));
const cards = buildCaptionTrack(props.blocks);
const errors = [];
const warnings = [];

try {
  const intent = applyEditingIntent(props);
  warnings.push(...intent.warnings);
  if (intent.props.blocks.some((block, index) => block.mode !== props.blocks[index]?.mode)) {
    throw new Error("Plan caption modes contradict its hook strategy; rebuild with clideo plan before checking or rendering");
  }
  if (props.openingHook) {
    const source = join(composer, "src", "clideo", "lib", "openingHook.ts");
    if (!existsSync(source)) throw new Error("The engine lacks openingHook support; refresh this engine from the matching skill before rendering");
    const target = join(temporary, "openingHook.cjs");
    const compiled = spawnSync(join(composer, "node_modules", ".bin", "esbuild"), [source, "--bundle", "--platform=node", "--format=cjs", `--outfile=${target}`, "--log-level=warning"], { encoding: "utf8" });
    if (compiled.status !== 0) throw new Error(compiled.stderr || "openingHook validation bundle failed");
    const { resolveOpeningHook } = createRequire(import.meta.url)(target);
    const headline = resolveOpeningHook(props.openingHook, {
      width: 1080, height: 1920, safeZone: props.safeZone, captions: cards,
      language: props.language ?? props.blocks[0]?.language,
      heroSize: props.heroSize, sansFont: props.sansFont, captionBaselineY: props.anchor?.baselineY,
      captionHeight: props.captionReservedHeight,
    });
    console.log(`headline     ${headline.startMs} -> ${headline.endMs} ms  ${headline.text}`);
    console.log(`headline slot ${JSON.stringify(headline.rect)}; font ${headline.fontSize}px; ${headline.lines.length} lines`);
    warnings.push("Headline placement uses supplied final-frame exclusions; inspect the actual face, proof, glyphs and crop in a safe-zone render");
  }
} catch (error) { errors.push(error.message); }

if (props.stage) {
  const load = (name) => {
    const target = join(temporary, `${name}.cjs`);
    const done = spawnSync(join(composer, "node_modules", ".bin", "esbuild"), [join(composer, "src", "clideo", "lib", `${name}.ts`), "--bundle", "--platform=node", "--format=cjs", `--outfile=${target}`, "--log-level=warning"], { encoding: "utf8" });
    if (done.status !== 0) throw new Error(done.stderr || `${name} bundle failed`);
    return createRequire(import.meta.url)(target);
  };
  errors.push(...checkStageFaces(props.stage, props.safeZone, { ...load("stage"), ...load("safeZones") }));
} else if (props.safeZone !== "none") {
  console.log('face         no "stage" in this plan: check the finished video with clideo faces');
}

const text = (c) => (c.kind === "hook" ? c.spec.words : c.caption.words).map((w) => w.word).join(" ");
for (const c of cards) {
  const label = c.kind === "hook" ? `hook:${c.spec.style}` : c.mode;
  console.log(`${label.padEnd(11)} ${String(c.showStartMs).padStart(6)} -> ${String(c.endMs).padStart(6)} ms  ${c.cutToNext ? "cut " : "fade"}  ${text(c)}`);
}

cards.forEach((c, n) => {
  if (c.endMs <= c.showStartMs) errors.push(`card ${n} is empty`);
  if (n > 0 && c.showStartMs < cards[n - 1].endMs) errors.push(`cards ${n - 1} and ${n} overlap`);
  if (c.showStartMs - c.startMs > 1500) warnings.push(`card ${n} appears ${c.showStartMs - c.startMs} ms after its first word (a hold pushed it; shorten the hook/editorial block)`);
  if (c.kind === "caption" && c.variant === "simple" && c.caption.words.length === 1 && n < cards.length - 1) warnings.push(`card ${n} is a one-word running caption: "${text(c)}"`);
});
for (const c of cards.filter((c) => c.kind === "hook")) {
  const keyword = c.spec.words.find((w) => w.emphasis === "hero");
  if (!keyword) warnings.push(`hook "${text(c)}" has no keyword marked "hero" (last word used)`);
  else if (c.endMs < keyword.startMs + HOOK_HOLD_AFTER_KEYWORD_MS) errors.push(`hook "${text(c)}" holds less than ${HOOK_HOLD_AFTER_KEYWORD_MS} ms after its keyword`);
}
for (const language of new Set(props.blocks.map((b) => b.language))) {
  if (language === undefined) warnings.push("blocks have no language (plan from Clideo <= 0.2): read as pt-BR; rebuild with make-plan");
  else if (!hasWordLists(language)) warnings.push(`no connector lists for "${language}": captions render, connector rules are off (add them in lib/language.ts)`);
}
if (cards.length && cards[0].kind !== "hook" && !props.openingHook && props.hookStrategy !== "none") warnings.push("plan does not open with a hook");
const last = cards[cards.length - 1];
if (!last || last.kind !== "caption" || last.mode !== "cta") warnings.push("plan does not end with a cta block (CTA is always editorial)");

for (const w of warnings) console.warn(`WARN  ${w}`);
for (const e of errors) console.error(`ERROR ${e}`);
console.log(errors.length ? `FAILED: ${errors.length} error(s)` : `OK: ${cards.length} cards`);
process.exit(errors.length ? 1 : 0);
