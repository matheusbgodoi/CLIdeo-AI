"""Founder-aura soundtrack: placed voice + reverb throws, Over instrumental with drop-out, ducking, SFX.

Writes assets/audio/{voice.wav, music.wav, sfx.wav, mix.wav, mix_nomusic.wav} at 48 kHz stereo.
All times come from artifacts/shots.json (film seconds).
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

SR = 48000
ROOT = Path(__file__).resolve().parents[1]
PLAN = json.loads((ROOT / "artifacts/shots.json").read_text())
FILM_END = PLAN["shots"][-1]["t"][1]
N = int(FILM_END * SR)


def load(path, start=0.0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{start}", "-i", str(path)]
    if dur:
        cmd += ["-t", f"{dur}"]
    cmd += ["-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def place(track, clip, at, gain_db=0.0):
    i = int(round(at * SR))
    if i < 0:
        clip, i = clip[-i:], 0
    j = min(len(track), i + len(clip))
    if j > i:
        track[i:j] += clip[: j - i] * 10 ** (gain_db / 20)


def fade(x, fin=0.005, fout=0.005):
    x = x.copy()
    a, b = int(fin * SR), int(fout * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)[:, None]
    if b:
        x[-b:] *= np.linspace(1, 0, b)[:, None]
    return x


def impulse(seconds=2.8, predelay=0.02, seed=7):
    """Stereo hall IR: decorrelated noise with exponential decay, darker over time."""
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    env = np.exp(-t * 6.9 / seconds)
    ir = rng.standard_normal((n, 2)) * env[:, None]
    # progressive low-pass: one-pole with time-varying coefficient approximated in blocks
    out = np.zeros_like(ir)
    state = np.zeros(2)
    for k in range(0, n, 256):
        c = 0.25 + 0.7 * min(1.0, k / n * 1.6)
        for s in range(k, min(n, k + 256)):
            state = state + (1 - c) * (ir[s] - state)
            out[s] = state
    out = np.concatenate([np.zeros((int(predelay * SR), 2)), out])
    return out / np.sqrt((out ** 2).sum() / 2)


def convolve(x, ir):
    n = len(x) + len(ir) - 1
    nf = 1 << (n - 1).bit_length()
    X = np.fft.rfft(x, nf, axis=0)
    H = np.fft.rfft(ir, nf, axis=0)
    return np.fft.irfft(X * H, nf, axis=0)[:n]


def lowpass(x, hz):
    a = np.exp(-2 * np.pi * hz / SR)
    y = np.zeros_like(x)
    s = np.zeros(2)
    for i in range(len(x)):
        s = (1 - a) * x[i] + a * s
        y[i] = s
    return y


def words():
    return [w for w in json.loads((ROOT / "artifacts/words_will.json").read_text()) if not w["w"].startswith("[")]


def build_voice():
    take = load(ROOT / "assets/vo/will.mp3")
    voice = np.zeros((N, 2), np.float32)
    wet = np.zeros((N + 6 * SR, 2), np.float32)
    ir = impulse()
    ws = words()
    for line in PLAN["voice"]:
        a, b = line["src"]
        seg = fade(take[int(a * SR): int((b + 0.08) * SR)], 0.004, 0.03)
        place(voice, seg, line["at"])
        tail = line.get("reverbTail")
        if tail:
            w = next(x for x in ws if x["w"] == tail and a - 0.05 <= x["s"] <= b)
            word = fade(take[int(w["s"] * SR): int((w["e"] + 0.06) * SR)], 0.004, 0.03)
            throw = convolve(word, ir) * (0.55 if line.get("wow") else 0.38)
            if line.get("wow"):  # beat-synced echo throws (eighth notes at 101.33 BPM)
                d = 60 / PLAN["music"]["bpm"] / 2
                for k, g in enumerate([0.45, 0.28, 0.16], 1):
                    place(wet, word * g, line["at"] + (w["s"] - a) + k * d)
            place(wet, throw.astype(np.float32), line["at"] + (w["s"] - a))
    return voice, wet[:N]


def build_music(voice):
    m = PLAN["music"]
    src = load(ROOT / m["file"], m["offset"], FILM_END + 1)[:N]
    music = np.zeros((N, 2), np.float32)
    music[: len(src)] = src
    # the instrumental breaks down at music 41.3 s (under the tagline): from the bar line at
    # film 38.045 s jump to the next chorus (music bar 23 = 54.59 s), 20 ms crossfade on the downbeat
    bar = 4 * 60 / m["bpm"]
    jump_t = 0.1133 - m["offset"] + 17 * bar
    jump_src = 0.1133 + 23 * bar
    seg = load(ROOT / m["file"], jump_src, FILM_END - jump_t + 0.1)
    k = int(jump_t * SR); xf = int(0.02 * SR)
    seg = seg[: N - k]
    ramp = np.linspace(0, 1, xf)[:, None]
    music[k:k + xf] = music[k:k + xf] * (1 - ramp) + seg[:xf] * ramp
    music[k + xf:k + len(seg)] = seg[xf:]
    music *= 0.42
    # dip under "não para": muffled with low-pass, crossfaded
    d0, d1 = m["dip"]
    i0, i1 = int(d0 * SR), int(d1 * SR)
    pad = int(0.08 * SR)
    lp = lowpass(music[i0 - pad: i1 + pad], 450) * 0.7
    xf = np.ones((len(lp), 1))
    xf[:pad, 0] = np.linspace(0, 1, pad)
    xf[-pad:, 0] = np.linspace(1, 0, pad)
    music[i0 - pad: i1 + pad] = music[i0 - pad: i1 + pad] * (1 - xf) + lp * xf
    # drop-out with a reverb wash of the last half bar before the mute
    s0, s1 = m["mute"]
    j0, j1 = int(s0 * SR), int(s1 * SR)
    grab = fade(music[j0 - int(0.30 * SR): j0], 0.02, 0.01)
    wash = convolve(grab, impulse(3.2, seed=11)) * 0.32
    music[j0:j1] = 0
    music[j0 - int(0.01 * SR): j0] *= np.linspace(1, 0, int(0.01 * SR))[:, None]
    place(music, wash.astype(np.float32), s0 - 0.30)
    # end fade
    e0 = int((FILM_END - 2.2) * SR)
    music[e0:] *= np.linspace(1, 0, N - e0)[:, None] ** 1.5
    # level-aware ducking: under speech the bed sits ~12 dB below the phrase level of the voice
    hop = 480
    def rms_db(x, win):
        p = np.array([np.mean(x[i:i + hop] ** 2) for i in range(0, N, hop)])
        p = np.convolve(p, np.ones(win) / win, "same")
        return 10 * np.log10(p + 1e-12)
    v_db = rms_db(voice.mean(1), 40)                      # ~400 ms phrase level
    m_db = rms_db(music.mean(1), 30)
    lev = np.array([np.abs(voice[i:i + hop]).max() for i in range(0, N, hop)])
    gate = np.convolve((lev > 0.02).astype(float), np.ones(25), "same") > 0   # hold across word gaps
    target = np.where(gate, np.minimum(0, (v_db - 12) - m_db), 0.0)
    g = np.zeros_like(target)
    for i in range(len(target)):
        prev = g[i - 1] if i else 0
        k = 0.30 if target[i] < prev else 0.06               # fast duck, slow recovery
        g[i] = prev + k * (target[i] - prev)
    gain = 10 ** (np.repeat(g, hop)[:N] / 20)
    return music * gain[:, None]


def sub_boom(seconds=2.2):
    t = np.arange(int(seconds * SR)) / SR
    f = 34 + 56 * np.exp(-t * 7)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 2.2)
    click = np.random.default_rng(3).standard_normal(len(t)) * np.exp(-t * 90) * 0.4
    x = np.tanh((body + click) * 1.8) * 0.9
    return np.stack([x, x], 1).astype(np.float32)


def build_sfx():
    sfx = np.zeros((N, 2), np.float32)
    pentax = load(ROOT / "assets/sfx/pentax.wav")
    cine = load(ROOT / "assets/sfx/cinephoto.wav")
    riser = load(ROOT / "assets/sfx/riser.mp3")
    swoop = load(ROOT / "assets/sfx/swoop.wav")
    boom = sub_boom()
    shots = {s["id"]: s for s in PLAN["shots"]}
    # shutter click on every shutter-marked cut (click transient at 0.05 s)
    for s in PLAN["shots"]:
        if s["fx"] == "shutter":
            place(sfx, pentax, s["t"][0] - 0.05, -9)
    # opening flash, burn before Apollo, freeze flash, logo
    place(sfx, cine[: int(1.6 * SR)], 0.15 - 0.42, -8)
    place(sfx, cine[int(2.25 * SR): int(3.3 * SR)], shots["S02"]["t"][0] - 0.05, -14)  # motor-drive burst under the montage
    place(sfx, cine[: int(1.6 * SR)], shots["S08"]["t"][0] - 0.42 - 0.2, -10)
    place(sfx, pentax, shots["S14"]["t"][1] - 0.05, -6)  # freeze-frame capture on "construiu"
    # riser into the drop, sub boom + flash on the drop
    drop = PLAN["music"]["mute"][1]
    place(sfx, riser, drop - len(riser) / SR, -16)
    place(sfx, boom, drop, -7)
    place(sfx, cine[: int(1.2 * SR)], drop - 0.42, -9)
    # soft swoops into the paper-cut and the logo
    place(sfx, swoop, shots["S08"]["t"][0] - 0.55, -14)
    place(sfx, swoop, shots["S22"]["t"][0] - 0.55, -12)
    place(sfx, boom, shots["S22"]["t"][0] + 0.9, -13)
    return sfx


def write(path, x):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_s24le", str(path)], input=x.astype(np.float32).tobytes(), check=True)


def main():
    out = ROOT / "assets/audio"
    voice, wet = build_voice()
    music = build_music(voice)
    sfx = build_sfx()
    vtrack = voice + wet * 0.9
    mix = vtrack * 1.0 + music + sfx
    nomusic = vtrack + sfx
    peak = max(np.abs(mix).max(), np.abs(nomusic).max())
    if peak > 0.98:
        mix, nomusic = mix * 0.98 / peak, nomusic * 0.98 / peak
    for name, x in [("voice", vtrack), ("music", music), ("sfx", sfx), ("mix", mix), ("mix_nomusic", nomusic)]:
        write(out / f"{name}.wav", x)
    print("film", FILM_END, "s ->", out)


if __name__ == "__main__":
    sys.exit(main())
