// node --test tests/*.test.mjs — the post-caption checker (references/post-caption-instagram.md, post-caption-tiktok.md).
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

// TikTok (references/post-caption-tiktok.md): the dossier's acceptance cases a script can check.
const tt = (text, o = {}) => checkCaption(text, { platform: "tiktok", ...o });

test("tiktok: the dossier's safe adaptation of the Instagram caption passes", () => {
  const r = tt("5 repositórios do GitHub para salvar antes do próximo projeto.\n\nTem frontend, scraping, vídeo com IA, segurança e até legislação brasileira. Qual você testaria primeiro?\n\n#GitHub #OpenSource #DevBrasil #Programacao", { search: "repositórios do GitHub" });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
  assert.deepEqual(r.ctas, ["comment", "save"]);
});

test("tiktok: a comment → DM promise is an error unless the automation was tested", () => {
  const text = "5 repositórios do GitHub.\nComenta REPOS que eu te mando os links.\n#GitHub";
  assert.ok(tt(text).errors.some((e) => e.startsWith("promises a comment → DM")));
  assert.deepEqual(tt(text, { dmVerified: true }).errors, []);
  assert.deepEqual(checkCaption(text).errors, [], "Instagram allows it (the automation is documented there)");
});

test("tiktok: hashtag count and length are editorial warnings, not errors; #fyp still fails", () => {
  const many = tt("Uma lista de ferramentas open source.\n#GitHub #OpenSource #DevBrasil #Programacao #Python #Automacao");
  assert.deepEqual(many.errors, []);
  assert.ok(many.warnings.some((w) => w.startsWith("6 hashtags") && w.includes("not a TikTok rule")));
  assert.ok(tt("a".repeat(2300)).warnings.some((w) => w.includes("not verified for TikTok")));
  assert.ok(tt("Um vídeo.\n#fyp #GitHub").errors.some((e) => e.includes("#fyp") && e.includes("no automatic privilege")));
  assert.deepEqual(tt("O que a trend do fyp quer dizer.\n#fyp #GitHub", { allowTrendTag: true }).errors, []);
});

test("tiktok: clickbait, unverifiable claims and bait are flagged; the search term must open the caption", () => {
  const r = tt("PARE TUDO! Essa IA é 100x mais rápida e insana 🤯🔥🚀\nComenta SIM\n#IA");
  assert.ok(r.warnings.some((w) => w.startsWith("unverifiable or template claim")));
  assert.ok(r.warnings.some((w) => w.startsWith("engagement bait")));
  assert.ok(r.warnings.some((w) => w.startsWith("3 emojis")));
  assert.ok(tt("Uma automação útil.\n\nFeita em Python.\n#Python", { search: "web scraping" }).warnings.some((w) => w.includes('"web scraping"')));
  assert.deepEqual(tt("Como fazer web scraping sem quebrar o código.\n#WebScraping", { search: "web scraping" }).warnings, []);
});
