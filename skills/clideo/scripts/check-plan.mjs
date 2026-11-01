#!/usr/bin/env node
/**
 * Validate a caption plan before rendering: prints the card timeline and
 * fails on contract violations.
 *
 *   node scripts/check-plan.mjs props.json [--openmontage <dir>]
 *
 * Uses the installed engine (<OpenMontage>/remotion-composer/src/clideo) so the
 * timeline printed is exactly what the render will show.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const propsPath = args.find((a) => !a.startsWith("--"));
if (!propsPath) throw new Error("usage: check-plan.mjs props.json [--openmontage <dir>]");
const i = args.indexOf("--openmontage");
const OM = resolve(i >= 0 ? args[i + 1] : process.env.OPENMONTAGE_DIR || join(homedir(), "Developer", "OpenMontage"));
const composer = join(OM, "remotion-composer");
const bundle = join(mkdtempSync(join(tmpdir(), "clideo-plan-")), "captionTrack.cjs");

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
if (cards.length && cards[0].kind !== "hook") warnings.push("plan does not open with a hook");
const last = cards[cards.length - 1];
if (!last || last.kind !== "caption" || last.mode !== "cta") warnings.push("plan does not end with a cta block (CTA is always editorial)");

for (const w of warnings) console.warn(`WARN  ${w}`);
for (const e of errors) console.error(`ERROR ${e}`);
console.log(errors.length ? `FAILED: ${errors.length} error(s)` : `OK: ${cards.length} cards`);
process.exit(errors.length ? 1 : 0);
