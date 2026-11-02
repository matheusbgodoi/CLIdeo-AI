// node --test tests/*.test.mjs — the post-caption checker (references/post-caption.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checkCaption } from "../skills/clideo/scripts/post-caption.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("the posted calendário 2030 caption passes with one CTA and five topical tags", () => {
  const r = checkCaption(readFileSync(join(ROOT, "skills/clideo/examples/calendario-2030/post-caption.txt"), "utf8"));
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
  assert.equal(r.hashtags.length, 5);
  assert.deepEqual(r.ctas, ["comment"]);
});

test("more than five hashtags, empty tags and repeats are errors", () => {
  const r = checkCaption("5 repositórios do GitHub.\n\n#GitHub #viral #fyp #DevBrasil #Programacao #GitHub");
  assert.ok(r.errors.some((e) => e.startsWith("6 hashtags")));
  assert.ok(r.errors.some((e) => e.includes("#viral #fyp")));
  assert.ok(r.errors.some((e) => e.includes("repeated hashtags: #github")));
});

test("Markdown and reach promises are errors; stacked CTAs and emojis are warnings", () => {
  const r = checkCaption("**Olha isso** 🚀🚀🚀\nSalva, comenta REPOS, compartilha e segue. Garantido 100 mil views.\n#GitHub", { keyword: "REPOS" });
  assert.ok(r.errors.some((e) => e.startsWith("Markdown")));
  assert.ok(r.errors.some((e) => e.startsWith("promises reach")));
  assert.ok(r.warnings.some((w) => w.includes("kinds of call to action")));
  assert.ok(r.warnings.some((w) => w.startsWith("3 emojis")));
});

test("length limits: 2200 characters is an error, a long first line a warning", () => {
  assert.ok(checkCaption("a".repeat(2201)).errors.some((e) => e.startsWith("2201 characters")));
  assert.ok(checkCaption(`${"palavra ".repeat(20)}\n#GitHub`).warnings.some((w) => w.startsWith("first line")));
});

test("a promised comment keyword must be in the text; English CTAs are recognised", () => {
  assert.ok(checkCaption("5 repos.\nComenta aí.\n#GitHub", { keyword: "REPOS" }).warnings.some((w) => w.includes("REPOS")));
  assert.deepEqual(checkCaption("Five repos.\nSave this for your next project.\n#GitHub", { lang: "en" }).ctas, ["save"]);
});
