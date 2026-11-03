// node --test tests/*.test.mjs — the private SFX catalogue (scripts/sfxlib.py) and catalogue cues in the mixer
// (scripts/mix.py): sounds are generated here with ffmpeg, never taken from a real (licensed) library.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { python } from "../skills/clideo/scripts/paths.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "skills/clideo/scripts");
const TMP = mkdtempSync(join(tmpdir(), "clideo-sfxlib-test-"));
const LIB = join(TMP, "lib.json");
after(() => rmSync(TMP, { recursive: true, force: true }));

const ffmpeg = (args) => {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...args]);
  assert.equal(r.status, 0, String(r.stderr));
};
const py = (script, ...args) => {
  const [cmd, ...pre] = python();
  const r = spawnSync(cmd, [...pre, join(SCRIPTS, script), ...args], { encoding: "utf8", cwd: TMP });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};

// a small library: names and folders the way real packs are named
const sounds = {
  // a tone that swells to one clear peak at 0.4 s and dies away (noise would put the peak anywhere on its plateau)
  "Pack/Whoosh e Transicoes/Big Swoosh 1.wav": "sine=f=700:d=1.2,volume='if(lt(t,0.4),t/0.4,max(0,(1.2-t)/0.8))':eval=frame",
  "Pack/UI Cliques/Appear Enter.wav": "sine=f=900:d=0.3,afade=t=out:d=0.25",
  "Pack/Teclado/CMPTKey_Laptop Computer Mouse Button_GENHD1.wav": "sine=f=3000:d=0.05",
  "Pack/Typewriter Opener/Audio/Keys/Key.wav": "sine=f=2500:d=0.08",
  "Pack/Typewriter Opener/Audio/Keys/Ending.wav": "sine=f=1800:d=0.6",
  "Pack/Risers e Drops/Riser Sound.wav": "sine=f=200:d=3,volume='t/3':eval=frame",
  "Pack/Ambientes/cafeteria-ambience-01.wav": "anoisesrc=d=50:c=brown:a=0.1",
};
for (const [rel, src] of Object.entries(sounds)) {
  const out = join(TMP, rel);
  mkdirSync(dirname(out), { recursive: true });
  ffmpeg(["-f", "lavfi", "-i", src, "-ar", "48000", out]);
}
py("sfxlib.py", "index", join(TMP, "Pack"), "--lib", LIB);
const items = JSON.parse(readFileSync(LIB, "utf8")).items;
const byName = Object.fromEntries(items.map((i) => [i.name, i]));

test("names decide first, then the folder; long takes are not music; risers align on their end", () => {
  assert.equal(byName["Big Swoosh 1"].category, "whoosh");
  assert.equal(byName["Big Swoosh 1"].align, "peak");
  assert.equal(byName["Appear Enter"].category, "pop", "file name beats the 'UI Cliques' folder");
  assert.equal(byName["CMPTKey_Laptop Computer Mouse Button_GENHD1"].category, "mouse-click");
  assert.equal(byName["Key"].category, "typewriter", "a typewriter pack's keys are typewriter keys");
  assert.equal(byName["Ending"].category, "typewriter", "'ending' is not a notification 'ding'");
  assert.equal(byName["Riser Sound"].align, "end");
  assert.equal(byName["cafeteria-ambience-01"].category, "ambience");
  assert.notEqual(byName["cafeteria-ambience-01"].kind, "music");
});

test("find honours exclusions and best-only", () => {
  const out = py("sfxlib.py", "find", "typewriter key -ending", "--lib", LIB);
  assert.match(out.split("\n")[0], /Key\.wav/);
  assert.doesNotMatch(out, /Ending\.wav/);
});

test("the mixer lands a catalogue sound's peak on the picture event and sets its loudest moment", () => {
  const whoosh = byName["Big Swoosh 1"];
  const plan = { duration: 4, sfx: [{ sfx: whoosh.id, atS: 2.5, peakDb: -12 }] };
  const planPath = join(TMP, "plan.json");
  writeFileSync(planPath, JSON.stringify(plan));
  const [cmd, ...pre] = python();
  const r = spawnSync(cmd, [...pre, join(SCRIPTS, "mix.py"), planPath, join(TMP, "mix.wav")], {
    encoding: "utf8",
    cwd: TMP,
    env: { ...process.env, CLIDEO_SFX_LIB: LIB },
  });
  assert.equal(r.status, 0, r.stderr);
  const RATE = 16000, WIN = RATE / 100; // 10 ms windows, a rate well above the test tone
  const raw = spawnSync("ffmpeg", ["-v", "error", "-i", join(TMP, "mix.wav"), "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1 << 26 }).stdout;
  const x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  let best = 0, at = 0;
  for (let i = 0; i + WIN <= x.length; i += WIN) {
    const e = x.slice(i, i + WIN).reduce((s, v) => s + v * v, 0);
    if (e > best) [best, at] = [e, i / RATE];
  }
  assert.ok(Math.abs(at - 2.5) < 0.06, `loudest 10 ms at ${at} s, expected 2.5 s`);
  const peakDb = 20 * Math.log10(Math.sqrt(best / WIN)) + 3.01;
  assert.ok(Math.abs(peakDb + 12) < 1.5, `loudest moment at ${peakDb.toFixed(1)} dB, expected -12`);
});
