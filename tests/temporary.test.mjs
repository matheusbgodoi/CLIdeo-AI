import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { python } from "../skills/clideo/scripts/paths.mjs";

test("transcribe removes the sound it extracts", () => {
  const dir = mkdtempSync(join(tmpdir(), "clideo-temporary-"));
  const temp = join(dir, "temp");
  mkdirSync(temp);
  writeFileSync(join(dir, "faster_whisper.py"), `import os
from types import SimpleNamespace as N
class WhisperModel:
    def __init__(self, *a, **k): pass
    def transcribe(self, path, **k):
        assert os.path.getsize(path) > 1000
        return [N(words=[N(word=' oi', start=0.1, end=0.3, probability=0.9)])], None
`);
  execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=d=0.5", join(dir, "take.wav")]);
  const [bin, ...flags] = python();
  execFileSync(bin, [...flags.filter((f) => f !== "-I"), "skills/clideo/scripts/transcribe.py", join(dir, "take.wav"), join(dir, "words.json"), "--lang", "pt"], { env: { ...process.env, PYTHONPATH: dir, TMPDIR: temp } });
  assert.equal(JSON.parse(readFileSync(join(dir, "words.json")))[0].word, "oi");
  assert.deepEqual(readdirSync(temp), []);
});
