// node --test tests/*.test.mjs — scripts/beatgrid.py on a click track generated here (120 BPM, first beat at 0.2 s).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TMP = mkdtempSync(join(tmpdir(), "clideo-beatgrid-test-"));
after(() => rmSync(TMP, { recursive: true, force: true }));

test("tempo and first beat of a 120 BPM kick pattern", () => {
  const song = join(TMP, "click.wav");
  // a decaying 60 Hz kick on every beat (0.5 s), starting at 0.2 s, with a noise tick on the off-beats
  const expr = "0.8*sin(2*PI*60*t)*exp(-35*mod(t-0.2,0.5))*gte(t,0.2)+0.15*(random(0)-0.5)*exp(-200*mod(t-0.45,0.5))*gte(t,0.45)";
  const r0 = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `aevalsrc='${expr}':s=22050:d=24`, song]);
  assert.equal(r0.status, 0, String(r0.stderr));
  const [cmd, ...pre] = python();
  const out = join(TMP, "beats.json");
  const r = spawnSync(cmd, [...pre, join(ROOT, "skills/clideo/scripts/beatgrid.py"), song, "--min", "100", "--max", "140", "--json", out], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const b = JSON.parse(readFileSync(out, "utf8"));
  assert.ok(Math.abs(b.bpm - 120) < 0.1, `bpm ${b.bpm}`);
  const off = Math.abs(((b.phase - 0.2) % 0.5 + 0.5) % 0.5);
  assert.ok(Math.min(off, 0.5 - off) < 0.02, `first beat ${b.phase}`);
});
