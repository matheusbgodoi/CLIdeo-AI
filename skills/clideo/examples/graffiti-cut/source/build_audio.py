#!/usr/bin/env python3
"""Soundtrack of the Consta / Hackathon HCFMUSP reel. All times come from artifacts/shots.json (film seconds).

voice     the spoken lines cut from the camera originals (high-pass, per-line level, short fades) + the cloned-voice line
music     4X4: instrumental under speech (intro, spoken block, climax), official with vocals on the two drops; the two
          versions are bar-aligned (official = instrumental + 0.737 s). Two fixed levels, changed only where the version
          changes on a bar line: "bed" under speech, "full" on the drops. Dead stop with a reverb wash at the climax.
sfx       shutters on the burst, spray on the tags, pencil on the sketches, paper on the page turn, stamp on drop 2
Writes assets/audio/{voice,music,sfx,mix,mix_nomusic}.wav at 48 kHz stereo.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
TAIL = 0.28
TAILS = {"S1_amigos": 0.05, "A_prazo": 0.05, "C2_nome": 0.24, "Z2b_olhos": 0.04, "P1_refinar": 0.10, "M2_puff": 0.0}
ROOT = Path(__file__).resolve().parents[1]
PLAN = json.loads((ROOT / "artifacts/shots.json").read_text())
END = PLAN["end"]
N = int((END + 0.6) * SR)
OUT = ROOT / "assets/audio"
SFXLIB = Path.home() / ".config/clideo/sfx-generated"
AV = Path.home() / "Documents/Audio Visual/Audio"
SFX = {
    "shutter": AV / "UI Cliques e Interface/Pentax35MMCameraShutterClicks_mYKHh_03.wav",     # a real 35 mm shutter from his library
    "flash": AV / "Camera e Fotografia/Cinematic Photo.wav",
    "spray": AV / "Foley e Texturas/Spray Paint 14.wav",
    "spray2": AV / "Foley e Texturas/Spray Paint 13.wav",
    "pencil": SFXLIB / "pencil-quick-circle.mp3",
    "pencil2": SFXLIB / "pencil-quick-stroke.mp3",
    "paper": SFXLIB / "km-paper_fold.mp3",
    "stamp": SFXLIB / "stamp-hit-clean.mp3",
    "sub": SFXLIB / "deep-cinematic-impact-short-sub-thump-tight-no-r.wav",
    "whoosh": SFXLIB / "fast-cinematic-air-whoosh-passing-left-to-right-.wav",
}


def load(path, start=0.0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{max(0, start):.4f}", "-i", str(path)]
    if dur:
        cmd += ["-t", f"{dur:.4f}"]
    cmd += ["-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()


def place(track, clip, at, gain_db=0.0):
    i = int(round(at * SR))
    if i < 0:
        clip, i = clip[-i:], 0
    j = min(len(track), i + len(clip))
    if j > i:
        track[i:j] += clip[: j - i] * 10 ** (gain_db / 20)


def fade(x, fin=0.008, fout=0.04):
    x = x.copy()
    a, b = min(len(x), int(fin * SR)), min(len(x), int(fout * SR))
    if a:
        x[:a] *= np.linspace(0, 1, a)[:, None]
    if b:
        x[-b:] *= np.linspace(1, 0, b)[:, None]
    return x


def rms_db(x, gate=-45.0):
    """Level of the active part of a clip (20 ms windows above the gate)."""
    w = int(0.02 * SR)
    fr = x[: len(x) // w * w].reshape(-1, w * 2)
    e = 10 * np.log10(np.mean(fr ** 2, 1) + 1e-12)
    act = e[e > gate]
    return float(10 * np.log10(np.mean(10 ** (act / 10)))) if len(act) else -90.0


def hall(seconds=2.6, seed=7):
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-t * 6.9 / seconds)[:, None]
    ir = sosfilt(butter(2, 5200, "low", fs=SR, output="sos"), ir, axis=0)
    return (ir / np.sqrt((ir ** 2).sum(0))).astype(np.float32)


def build_voice():
    v = np.zeros((N, 2), np.float32)
    hp = butter(2, 95, "high", fs=SR, output="sos")
    levels = {}
    for s in PLAN["speech"]:
        a, b = s["src"]
        tail = TAILS.get(s["id"], TAIL)                              # short where the speaker goes straight on
        x = load(ROOT / f"assets/raw/{s['clip']}.MP4", a - 0.06, b - a + 0.06 + tail)      # keep the word's own decay
        x = sosfilt(hp, x, axis=0).astype(np.float32)
        x = np.repeat(x.mean(1, keepdims=True), 2, 1)                 # camera stereo -> centre
        g = float(np.clip(-20.0 - rms_db(x), -6, 16))
        x = limiter(x * 10 ** (g / 20), ceiling=0.5)                 # tame shouts before the mix: no clipped peaks
        place(v, fade(x, 0.05, max(0.04, tail)), s["at"] - 0.06, 0.0)
        levels[s["id"]] = round(g, 1)
    for amb in PLAN["events"].get("ambience", []):                   # a shot that runs on after its line keeps its own room sound
        x = sosfilt(hp, load(ROOT / f"assets/raw/{amb['clip']}.MP4", amb["src"], amb["dur"]), axis=0).astype(np.float32)
        x = np.repeat(x.mean(1, keepdims=True), 2, 1)
        place(v, fade(x, 0.02, 0.25), amb["at"], float(np.clip(-20.0 - rms_db(x), -6, 16)) + amb["gain"] + 10)
    for nar in PLAN["narration"]:
        x = load(ROOT / nar["file"])
        place(v, fade(x, 0.005, 0.05), nar["at"], -17.0 - rms_db(x))
    return v, levels


def build_music():
    m = np.zeros((N, 2), np.float32)
    tracks = {"official": ROOT / "assets/music/4x4_official.wav", "instrumental": ROOT / "assets/music/4x4_instrumental.wav"}
    ref = rms_db(load(tracks["official"], 20, 20))                    # the song at full level
    gains = {"full": -15.5 - ref, "mid": -23.0 - ref, "bed": -29.0 - ref}
    intro_ref = rms_db(load(tracks["instrumental"], 1, 11))            # the horn intro is mixed far quieter in the song
    for c in PLAN["music"]:
        t0, t1 = c["film"]
        g = -27.0 - intro_ref if c["level"] == "horns" else gains[c["level"]]   # the horn intro is brought up to the bed level
        x = load(tracks[c["track"]], c["song"], t1 - t0 + 0.02)
        place(m, fade(x, 0.004, 0.012), t0, g)
        c["gain_db"] = round(g, 1)
    stop = PLAN["stop"]                                                # dead stop: the last half second rings out in a hall
    i = int(stop * SR)
    tail = fade(m[i - int(0.55 * SR):i].copy(), 0.05, 0.01)
    wash = np.stack([fftconvolve(tail[:, k], hall()[:, k]) for k in (0, 1)], 1).astype(np.float32)
    place(m, wash, stop - 0.55, 9.0)
    j = int((END - 5.0) * SR)                                          # the ending fades out over the wordmark
    m[j:int(END * SR)] *= np.linspace(1, 0, int(END * SR) - j)[:, None] ** 1.5
    m[int(END * SR):] = 0
    return m


def build_sfx():
    s = np.zeros((N, 2), np.float32)
    cache = {}

    def hit(name, at, gain, trim=None, pitch=1.0):
        if name not in cache:
            cache[name] = load(SFX[name], 0, 0.75 if name == "flash" else None)
        x = cache[name]
        if pitch != 1.0:
            idx = np.arange(0, len(x) - 1, pitch)
            x = np.stack([np.interp(idx, np.arange(len(x)), x[:, k]) for k in (0, 1)], 1).astype(np.float32)
        if trim:
            x = x[: int(trim * SR)]
        place(s, fade(x, 0.002, 0.03), at, gain)

    for c in PLAN["events"].get("cues", []):
        hit(c["sfx"], c["at"], c.get("gain", -14), c.get("trim"), c.get("pitch", 1.0))
    return s


def limiter(x, ceiling=0.84, lookahead=0.004, release=0.10):
    """Look-ahead peak limiter: the gain falls before a peak arrives and recovers smoothly after it."""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    peak = maximum_filter1d(np.abs(x).max(1), int(lookahead * SR) * 2 + 1)
    need = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    g = np.empty_like(need)
    k = np.exp(-1 / (release * SR))
    cur = 1.0
    for i, v in enumerate(need):
        cur = v if v < cur else 1 - (1 - cur) * k
        g[i] = cur
    g = np.minimum(need, uniform_filter1d(g, int(lookahead * SR)))
    return x * g[:, None]


def write(name, x):
    p = OUT / name
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_s24le", str(p)],
                   input=x.astype(np.float32).tobytes(), check=True)
    return p


def main():
    OUT.mkdir(exist_ok=True)
    voice, levels = build_voice()
    music = build_music()
    sfx = build_sfx()
    write("voice.wav", voice); write("music.wav", music); write("sfx.wav", sfx)
    write("mix.wav", limiter(voice + music + sfx))
    write("mix_nomusic.wav", limiter(voice + sfx))
    print("voice gains (dB):", levels)
    print("music:", [(c["track"], c["level"], c["gain_db"]) for c in PLAN["music"]])
    print("peak mix:", round(float(20 * np.log10(np.abs(limiter(voice + music + sfx)).max() + 1e-9)), 2), "dBFS")


if __name__ == "__main__":
    sys.exit(main())
