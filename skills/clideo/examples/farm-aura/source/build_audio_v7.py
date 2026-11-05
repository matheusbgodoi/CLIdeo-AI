"""Founder-aura v4 soundtrack (from v3): music enters on 0,01 %, raw sound + burst clicks + silent blackout, clean boom, peak limiter.
v3: cloned voice, CONSTANT music bed (never ducked), hard stop + reverb wash, drop.

Writes assets/audio_v7/{voice,music,ambient,sfx,mix,mix_nomusic}.wav.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_audio as a1

SR, ROOT = a1.SR, a1.ROOT
PLAN = json.loads((ROOT / "artifacts/shots_v7.json").read_text())
END = PLAN["shots"][-1]["t"][1]
N = int(END * SR)
A67 = Path("/Users/matheusbgodoi/Desktop/A67 4 nov")
TAKE = [w for w in json.loads((ROOT / "artifacts/words_clone_v3.json").read_text())
        if not (w["w"].startswith("[") or w["w"].endswith("]"))]
TAILS = {"O resto assiste.": ("assiste.", False), "E começa de novo.": ("novo.", False),
         "Ele pergunta: e se der certo?": ("certo?", True), "Ninguém vê os anos.": ("anos.", False),
         "Só o resultado.": ("resultado.", False)}
BED_LU_UNDER_VOICE = 12


def lufs(x):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "ebur128", "-f", "null", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True)
    line = [l for l in r.stderr.decode().splitlines() if l.strip().startswith("I:")][-1]
    return float(line.split()[1])


def quiet_edges(take, a, b, prev_b, next_a):
    """Move a line's cut points out to measured silence (never inside the voice): the aligner's word times can
    end before the last syllable decays or start after the first one. Search back to the previous line and
    forward to the next one; a 20 ms window under -45 dBFS counts as silence."""
    mono = take.mean(1); win = int(0.02 * SR)
    def level(i): return 20 * np.log10(np.sqrt(np.mean(mono[max(0, i):i + win] ** 2)) + 1e-9)
    hold = int(0.15 * SR)
    def quiet(i):      # SUSTAINED silence: a stop consonant's closure (the gap before the "t" of "diferente") is not an edge
        return all(level(j) < -45 for j in range(i, i + hold, win))
    i = int(a * SR); lo = int(max(prev_b, a - 0.35) * SR)
    while i > lo and not quiet(i - hold): i -= win // 2
    if i <= lo and not quiet(i - hold):               # glued to the previous line: cut at the quietest point between
        cand = range(int((prev_b - 0.25) * SR), int(a * SR) + 1, win // 4)
        i = min(cand, key=level) + win // 2
    j = int(b * SR); hi = int(min(next_a, b + 0.9) * SR)
    while j < hi and not quiet(j): j += win // 2
    if j >= hi and not quiet(j):                     # glued to the next line: same quietest point, no overlap
        cand = range(int(b * SR), int((next_a + 0.25) * SR) + 1, win // 4)
        return i / SR, (min(cand, key=level) + win // 2) / SR
    return i / SR, j / SR + 0.04


def build_voice():
    take = a1.load(ROOT / "assets/vo/clone/B_v4_serio_pt.mp3")
    voice = np.zeros((N, 2), np.float32); wet = np.zeros((N + 6 * SR, 2), np.float32)
    ir = a1.impulse()
    lines = PLAN["voice"]
    edges = []
    for n, line in enumerate(lines):
        a, b = line["src"]
        prev_b = lines[n - 1]["src"][1] if n else 0.0
        next_a = lines[n + 1]["src"][0] if n + 1 < len(lines) else len(take) / SR
        edges.append(list(quiet_edges(take, a, b, prev_b, next_a)))
    for n in range(len(edges) - 1):                    # a line never carries the start of the next one
        edges[n][1] = min(edges[n][1], edges[n + 1][0])
    for line, (qa, qb) in zip(lines, edges):
        a = line["src"][0]
        a1.place(voice, a1.fade(take[int(qa * SR): int(qb * SR)], 0.006, 0.04), line["at"] - (a - qa))
        if line["line"] in TAILS:
            word, wow = TAILS[line["line"]]
            w = next(x for x in TAKE if x["w"] == word and a - 0.05 <= x["s"] <= b)
            seg = a1.fade(take[int(w["s"] * SR): int((w["e"] + 0.06) * SR)], 0.004, 0.03)
            at = line["at"] + w["s"] - a
            a1.place(wet, (a1.convolve(seg, ir) * (0.6 if wow else 0.32)).astype(np.float32), at)
            if wow:
                d = 60 / PLAN["music"]["bpm"] / 2
                for k, g in enumerate([0.45, 0.28, 0.16, 0.08], 1): a1.place(wet, seg * g, at + k * d)
    return voice, wet[:N]


def build_ambient():
    amb = np.zeros((N, 2), np.float32)
    first_voice = next(s["t"][0] for s in PLAN["shots"] if s["fx"] == "blackout")   # silence from the blackout on
    for s in PLAN["shots"]:
        t0, t1 = s["t"]
        if t0 >= first_voice: break
        if s["fx"] == "bwflash": continue
        src = s["src"]
        p = ROOT / f"assets/trajetoria/{src[5:]}.MOV" if src.startswith("traj:") else A67 / f"{src}.MP4" if src.startswith("C0") else None
        if p is None or not p.exists(): continue
        try: clip = a1.load(p, s["in"], t1 - t0 + 0.12)
        except Exception: continue
        if len(clip): a1.place(amb, a1.fade(clip, 0.03, 0.06), t0)
    rms = np.sqrt(np.mean(amb[: int(first_voice * SR)] ** 2)) + 1e-9
    amb *= (10 ** (-33 / 20)) / rms
    k = int(first_voice * SR); f = int(0.12 * SR)
    amb[k:k + f] *= np.linspace(1, 0, f)[:, None]; amb[k + f:] = 0
    return amb


def build_music(voice):
    m = PLAN["music"]
    track = ROOT / m["file"]
    music = np.zeros((N, 2), np.float32)
    stop, drop = PLAN["stop"], PLAN["drop"]
    horns = m["at_a"] + 0.1133 + 4 * 60 / m["bpm"]                                    # bar 1 = 0,01 %
    a1.place(music, a1.fade(a1.load(track, horns - m["at_a"], stop - horns), 0.01, 0.0), horns)
    j0 = int(stop * SR)
    tail = a1.fade(music[j0 - int(0.30 * SR): j0], 0.02, 0.01)
    music[j0 - int(0.01 * SR): j0] *= np.linspace(1, 0, int(0.01 * SR))[:, None]
    music[j0:] = 0
    wash = (a1.convolve(tail, a1.impulse(3.4, seed=11)) * 0.34).astype(np.float32)
    a1.place(music, a1.load(track, drop - m["at_b"], END - drop + 0.2), drop)            # the drop returns
    e0 = int((END - 2.4) * SR)
    music[e0:] *= np.linspace(1, 0, N - e0)[:, None] ** 1.5
    # ONE gain for the whole bed (constant-bed rule): measured from the full-energy sections
    gain_db = (lufs(voice) - BED_LU_UNDER_VOICE) - lufs(music)
    music *= 10 ** (gain_db / 20)
    a1.place(music, wash * 10 ** (gain_db / 20), stop - 0.30)
    print(f"music bed: constant {gain_db:+.1f} dB ({BED_LU_UNDER_VOICE} LU under the voice)")
    return music


def clean_boom(seconds=1.8):
    """Sub drop without saturation (the v3 tanh drive clipped)."""
    t = np.arange(int(seconds * SR)) / SR
    f = 38 + 48 * np.exp(-t * 6)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.6)
    x[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
    return (np.stack([x, x], 1) * 0.7).astype(np.float32)


def limit(x, ceiling_db=-1.5, release=0.08):
    """Peak limiter (instant attack, smooth release) so nothing on the master clips."""
    ceil = 10 ** (ceiling_db / 20)
    peak = np.abs(x).max(1)
    need = np.minimum(1.0, ceil / np.maximum(peak, 1e-9))
    g = np.empty_like(need); cur = 1.0; r = 1 - np.exp(-1 / (release * SR))
    for i in range(len(need)):
        cur = need[i] if need[i] < cur else cur + (need[i] - cur) * r
        g[i] = cur
    look = int(0.002 * SR)
    g = np.minimum(g, np.concatenate([g[look:], np.ones(look)]))
    return x * g[:, None]


def build_sfx():
    """v7 SFX review (Matheus, 2026-11-05):
    - every fast cut (build-up, B&W burst, the drop montage) gets ONE quiet, synced shutter (Sonilo single click),
      trimmed so a click never runs into the next cut; the old continuous motor-drive run is gone;
    - the drop is the music's own drop only: no sub boom, no camera hit on it;
    - the climax keeps a softer sub; the old logo swoop/boom are replaced by the approved sting's own sound."""
    sfx = np.zeros((N, 2), np.float32)
    shutter = a1.load(ROOT / "assets/sonilo/shutter_single.wav")
    riser = a1.load(ROOT / "assets/sfx/riser.mp3"); swoop = a1.load(ROOT / "assets/sfx/swoop.wav")
    rng = np.random.default_rng(11)
    onset = 0.022                                             # measured first transient of the Sonilo click
    for s in PLAN["shots"]:
        d = s["t"][1] - s["t"][0]
        if s["fx"] in ("shutter", "bwflash", "drop"):
            clip = shutter[: int(min(0.24, max(0.10, d * 0.85)) * SR)]
            clip = a1.fade(clip, 0.001, 0.03)
            rate = rng.uniform(0.94, 1.08)                    # tiny pitch variation so repeats do not machine-gun
            idx = np.linspace(0, len(clip) - 1, int(len(clip) / rate))
            clip = np.stack([np.interp(idx, np.arange(len(clip)), clip[:, c]) for c in range(2)], 1).astype(np.float32)
            gain = -15 if s["fx"] == "bwflash" else (-19 if d <= 0.2 else -16)
            a1.place(sfx, clip, s["t"][0] - onset, gain)
    climax = next(s for s in PLAN["shots"] if s["fx"] == "climax")
    a1.place(sfx, clean_boom(), climax["t"][0], -21)
    drop = PLAN["drop"]
    a1.place(sfx, riser, drop - len(riser) / SR, -18)      # into the drop; the hit itself is the music's
    paper = next(s for s in PLAN["shots"] if s["fx"] == "papercut")
    a1.place(sfx, swoop, paper["t"][0] - 0.55, -15)
    sting = PLAN["shots"][-1]
    a1.place(sfx, a1.load(ROOT / "assets/sonilo/sting_sfx_engineered.wav"), sting["t"][0], -3)
    return sfx


def main():
    out = ROOT / "assets/audio_v7"
    voice, wet = build_voice()
    amb = build_ambient()
    music = build_music(voice)
    sfx = build_sfx()
    vtrack = voice + wet * 0.9
    mix, nomusic = limit(vtrack + music + sfx + amb), limit(vtrack + sfx + amb)
    for name, x in [("voice", vtrack), ("music", music), ("ambient", amb), ("sfx", sfx), ("mix", mix), ("mix_nomusic", nomusic)]:
        a1.write(out / f"{name}.wav", x)
    print("film", END, "s ->", out)


if __name__ == "__main__":
    sys.exit(main())
