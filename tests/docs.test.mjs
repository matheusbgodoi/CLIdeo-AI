// node --test tests/*.test.mjs — the documentation agents rely on stays complete and navigable:
// every CLI command documented, every reference reachable from SKILL.md, every relative link alive.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = join(ROOT, "skills", "clideo");
const read = (p) => readFileSync(p, "utf8");

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".git", "animate", "paint", "cinetic"].includes(name)) continue; // vendored kits keep their own docs
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".md")) out.push(p);
  }
  return out;
};

const commands = () => {
  const src = read(join(SKILL, "scripts", "clideo.mjs"));
  const block = src.slice(src.indexOf("const commands = {"));
  return [...block.slice(0, block.indexOf("\n};")).matchAll(/^\s+"?([a-z][a-z-]*)"?:/gm)].map((m) => m[1]);
};

test("every CLI command is in the engine.md CLI table and the human CLI guide", () => {
  const engine = read(join(SKILL, "references", "engine.md"));
  const guide = read(join(ROOT, "docs", "guide", "cli.md"));
  const skip = new Set(["install", "uninstall", "version", "update"]); // documented together as rows/lines of their own
  for (const c of commands()) {
    if (skip.has(c)) continue;
    assert.ok(engine.includes(`| \`${c}\``), `engine.md has no row for \`${c}\``);
    assert.ok(new RegExp(`clideo ${c}\\b`).test(guide), `docs/guide/cli.md does not list clideo ${c}`);
  }
});

test("every reference is reachable from SKILL.md's Read-when table", () => {
  const skill = read(join(SKILL, "SKILL.md"));
  for (const f of readdirSync(join(SKILL, "references"))) {
    if (f === "sources.md") continue; // linked from the table too, but checked by name below
    assert.ok(skill.includes(`references/${f}`) || skill.includes(f), `SKILL.md never points to references/${f}`);
  }
  assert.ok(skill.includes("references/sources.md"));
});

test("SKILL.md stays a short router", () => {
  const lines = read(join(SKILL, "SKILL.md")).split("\n").length;
  assert.ok(lines <= 115, `SKILL.md has ${lines} lines (keep ≈ 100: details go to references/)`);
});

test("every relative link and image in the Markdown resolves", () => {
  const broken = [];
  for (const file of walk(ROOT)) {
    const text = read(file).replace(/```[\s\S]*?```/g, "");
    for (const m of text.matchAll(/(?:\]\(|src=")([^)"\s#]+)/g)) {
      const target = m[1];
      if (/^(https?:|mailto:)/.test(target) || target.startsWith("<")) continue;
      if (!existsSync(resolve(dirname(file), target))) broken.push(`${file.slice(ROOT.length + 1)} → ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test("every section link in the README lands on a heading", () => {
  const slug = (h) => h.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, "").trim().replace(/ /g, "-");
  const headings = (file) => [...read(file).replace(/```[\s\S]*?```/g, "").matchAll(/^#{1,6} (.+)$/gm)].map((m) => slug(m[1]));
  const readme = join(ROOT, "README.md");
  const lost = [...read(readme).matchAll(/(?:\]\(|href=")(?!https?:)([^)"\s#]*)#([^)"\s]+)/g)]
    .filter(([, file, anchor]) => !headings(file ? join(ROOT, file) : readme).includes(anchor))
    .map((m) => m[1] + "#" + m[2]);
  assert.deepEqual(lost, []);
});

test("the README gallery matches its manifest", () => {
  const folder = join(ROOT, "docs/assets");
  const manifest = JSON.parse(read(join(folder, "showcase.json")));
  const listed = Object.values(manifest).flatMap((piece) => Object.entries(piece.files));
  assert.deepEqual(readdirSync(folder).filter((f) => f !== "showcase.json").sort(), listed.map(([f]) => f).sort());
  const readme = read(join(ROOT, "README.md"));
  for (const [file, { bytes }] of listed) {
    assert.equal(statSync(join(folder, file)).size, bytes, `${file}: rebuild it with scripts/build_readme_showcase.mjs`);
    assert.ok(bytes <= 4 << 20, `${file} is too heavy for the README`);
    assert.ok(readme.includes(`docs/assets/${file}`), `${file} is not in the README`);
  }
  assert.ok(!JSON.stringify(manifest).includes(homedir()), "a machine path reached the manifest");
});
