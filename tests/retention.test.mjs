// node --test tests/*.test.mjs — the retention check (scripts/retention.py) on clips generated here.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TMP = mkdtempSync(join(tmpdir(), "clideo-retention-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));

const check = (video, ...args) => {
  const [cmd, ...pre] = python();
  const out = join(TMP, "r.json");
  const r = spawnSync(cmd, [...pre, join(ROOT, "skills/clideo/scripts/retention.py"), video, "--json", out, ...args], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return Object.fromEntries(JSON.parse(readFileSync(out, "utf8")).rules.map((x) => [x.rule, x]));
};

test("a 6-second hold with no change is flagged; a cut every 2 s is not", () => {
  const still = join(TMP, "still.mp4");
  const cuts = join(TMP, "cuts.mp4");
  spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=320x568:r=30:d=0.4,trim=0:0.4", "-f", "lavfi", "-i", "color=c=0x334455:s=320x568:r=30:d=6",
    "-filter_complex", "[0][1]concat=n=2:v=1[v]", "-map", "[v]", "-pix_fmt", "yuv420p", still]);
  const colors = ["0x223344", "0xaa5533", "0x33aa55", "0xddcc22"].map((c) => `color=c=${c}:s=320x568:r=30:d=2`);
  spawnSync("ffmpeg", ["-v", "error", "-y", ...colors.flatMap((c) => ["-f", "lavfi", "-i", c]),
    "-filter_complex", "[0][1][2][3]concat=n=4:v=1[v]", "-map", "[v]", "-pix_fmt", "yuv420p", cuts]);
  assert.equal(check(still)["longest stretch without an interrupt"].status, "WARN");
  assert.equal(check(cuts)["longest stretch without an interrupt"].status, "PASS");
});

test("speech rules: late start, a generic opener and a long pause are reported", () => {
  const clip = join(TMP, "cuts.mp4");
  const words = [
    { word: "Oi", start: 0.8, end: 1.0 }, { word: "gente,", start: 1.0, end: 1.3 }, { word: "hoje", start: 1.3, end: 1.5 },
    { word: "vou", start: 1.5, end: 1.7 }, { word: "falar", start: 2.6, end: 3.0 },
  ];
  writeFileSync(join(TMP, "w.json"), JSON.stringify(words));
  const r = check(clip, "--words", join(TMP, "w.json"));
  assert.equal(r["speech starts"].status, "WARN");
  assert.equal(r["first 3 s say the topic"].status, "WARN");
  assert.equal(r["pauses over 0.25 s inside speech"].status, "WARN");
});
