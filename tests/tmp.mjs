// Loaded before the suite: every temporary folder of a run lives in one place, and that place goes when the run ends.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

if (!process.env.CLIDEO_TEST_TMP) {
  const root = mkdtempSync(join(tmpdir(), "clideo-suite-"));
  process.env.CLIDEO_TEST_TMP = process.env.TMPDIR = root;
  process.on("exit", () => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
}
