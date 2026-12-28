/**
 * Where CLIdeo keeps its machine state (never inside the skill, which installs replace):
 * - ENGINE: the render workspace — a React project rendered by HyperFrames (package.json, node_modules, src/clideo/, public/).
 *   $CLIDEO_ENGINE, default ~/Developer/clideo-engine.
 * - VENV: the Python environment for transcription, keying and mixing. $CLIDEO_VENV, default ~/.cache/clideo/venv.
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const cache = process.env.XDG_CACHE_HOME || join(homedir(), ".cache");
export const ENGINE = resolve(process.env.CLIDEO_ENGINE || join(homedir(), "Developer", "clideo-engine"));
export const VENV = resolve(process.env.CLIDEO_VENV || join(cache, "clideo", "venv"));
export const venvPython = join(VENV, "bin", "python");
/** The interpreter for CLIdeo's Python scripts: the CLIdeo venv when set up, else python3. */
export const python = () => (existsSync(venvPython) ? [venvPython, "-I"] : ["python3", "-I"]);
