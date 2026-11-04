"""Cut v2 — the same 11 blocks as v1 (cuts.json) with every pause compressed.

Matheus (2026-11-03): "tem espaços entre algumas palavras... corte os gaps, não precisa me acelerar".
Pauses are measured on a 10 ms RMS envelope of the raw take (artifacts/env10ms.npy): a run of frames under
QUIET_DB lasting >= MIN_GAP s. Inside a block such a pause is cut out leaving KEEP/2 on each side; at block
heads/tails only KEEP/2 is kept, so every join is ~KEEP of quiet. Cut points therefore always sit inside a
measured quiet run (breath/room level, <= -32 dB), never inside a word. Exceptions: the pause after
"Era de Ultron" keeps HOLO_PAUSE s (the holograms play alone there) and the ending keeps END_PAUSE s.

Picture: frame-exact ProRes from source/C0106.MP4. Voice: adeclip per block with context, loudness matched per
BLOCK (all its pieces share one gain), 6 dB headroom, 6 ms fades at every piece edge.
Writes artifacts/cuts_v2.json, assets/cut_log.mov (+ assets/audio/cut_voice.wav).
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "source/C0106.MP4"
SR, CTX = 48000, 0.25
QUIET_DB, MIN_GAP, KEEP = -32.0, 0.14, 0.09
HOLO_PAUSE, END_PAUSE = 1.0, 0.42
FORCED_HEAD = {"hook": 7.0}  # the first word starts at ~7.06 (measured: quiet 6.85-7.06)

env = np.load(ROOT / "artifacts/env10ms.npy")
blocks = json.load(open(ROOT / "artifacts/cuts.json"))["segments"]


def quiet_runs(a: float, b: float):
    i0, i1 = int(round(a * 100)), int(round(b * 100))
    q = env[i0:i1] < QUIET_DB
    runs, i = [], 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]:
                j += 1
            runs.append(((i0 + i) / 100, (i0 + j) / 100, i == 0, j == len(q)))
            i = j
        else:
            i += 1
    return runs


pieces = []
for n, blk in enumerate(blocks):
    a, b = blk["in"], blk["out"]
    if blk["label"] in FORCED_HEAD:
        a = FORCED_HEAD[blk["label"]]
    keep_tail = HOLO_PAUSE if blk["label"] == "vingadores" else END_PAUSE if n == len(blocks) - 1 else KEEP / 2
    start, cur = a, []
    for qs, qe, at_head, at_tail in quiet_runs(a, b):
        if qe - qs < MIN_GAP and not at_tail:
            continue
        if at_head:
            start = max(start, qe - KEEP / 2)
        elif at_tail:
            b = min(b, qs + keep_tail) if qe - qs > keep_tail else b
        else:
            cur.append((start, qs + KEEP / 2))
            start = qe - KEEP / 2
    cur.append((start, b))
    for k, (s, e) in enumerate(cur):
        pieces.append({"block": blk["label"], "piece": k, "in": round(s, 3), "out": round(e, 3)})

t = 0.0
for p in pieces:
    p["reelStart"] = round(t, 3)
    t += p["out"] - p["in"]
json.dump({"source": "source/C0106.MP4", "pieces": pieces, "duration": round(t, 3)}, open(ROOT / "artifacts/cuts_v2.json", "w"), indent=1)
for p in pieces:
    print(f"{p['block']:11s}#{p['piece']} {p['in']:8.3f} → {p['out']:8.3f} ({p['out'] - p['in']:5.2f}s) @ {p['reelStart']:6.2f}")
print(f"total {t:.2f}s (v1 43.30s)")

# ---------------------------------------------------------------- render
tmp = Path(tempfile.mkdtemp(prefix="cut2-", dir=ROOT / "assets"))


def write_wav(path: Path, y: np.ndarray):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "pcm_s24le", str(path)], stdin=subprocess.PIPE)
    p.communicate(y.astype(np.float32).tobytes())


def audio(s: float, e: float) -> np.ndarray:
    a0 = max(0.0, s - CTX)
    out = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a0:.3f}", "-t", f"{e - a0 + CTX:.3f}", "-i", str(SRC), "-map", "0:a:0", "-ac", "1",
                          "-ar", str(SR), "-af", "volume=-1dB,adeclip", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    y = np.frombuffer(out, dtype=np.float32)
    i = int(round((s - a0) * SR))
    return y[i:i + int(round((e - s) * SR))].copy()


def lufs(y: np.ndarray) -> float:
    path = tmp / "probe.wav"
    write_wav(path, y)
    log = subprocess.run(["ffmpeg", "-v", "info", "-i", str(path), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float([l for l in log.splitlines() if l.strip().startswith("I:")][-1].split()[1])


chunks = [audio(p["in"], p["out"]) for p in pieces]
labels = list(dict.fromkeys(p["block"] for p in pieces))
level = {lb: lufs(np.concatenate([c for c, p in zip(chunks, pieces) if p["block"] == lb])) for lb in labels}
median = float(np.median(list(level.values())))
fade = int(0.006 * SR)
voice = []
for c, p in zip(chunks, pieces):
    g = float(np.clip(median - level[p["block"]], -6, 6))
    c = c * 10 ** ((g - 6) / 20)
    c[:fade] *= np.linspace(0, 1, fade)
    c[-fade:] *= np.linspace(1, 0, fade)
    voice.append(c)
write_wav(ROOT / "assets/audio/cut_voice.wav", np.concatenate(voice))

parts = []
for i, p in enumerate(pieces):
    part = tmp / f"p{i:02d}.mov"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{p['in']:.3f}", "-i", str(SRC), "-t", f"{p['out'] - p['in']:.3f}", "-map", "0:v:0",
                    "-vf", "scale=1620:2880:flags=lanczos,fps=30000/1001", "-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le", "-an", str(part)], check=True)
    parts.append(part)
(tmp / "list.txt").write_text("".join(f"file '{x}'\n" for x in parts))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"), "-c:v", "copy", str(ROOT / "assets/cut_log_v.mov")], check=True)
print("tmp", tmp)
