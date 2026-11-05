"""Founder-aura v2 soundtrack. Reuses the v1 helpers (load/place/fade/impulse/convolve/lowpass/sub_boom/write).

Writes assets/audio_v2/{voice,music,ambient,sfx,mix,mix_nomusic}.wav.
"""
import json, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_audio as a1

SR = a1.SR
ROOT = a1.ROOT
PLAN = json.loads((ROOT / "artifacts/shots_v2.json").read_text())
END = PLAN["shots"][-1]["t"][1]
N = int(END * SR)
A67 = Path("/Users/matheusbgodoi/Desktop/A67 4 nov")
TAKE = [w for w in json.loads((ROOT / "artifacts/words_will_v2.json").read_text()) if not w["w"].startswith("[")]
TAILS = {"O resto consome.": ("consome.", False), "Ele começa.": ("começa.", False),
         "Eu não sei onde isso vai dar.": ("dar.", True), "A jornada tá só começando.": ("começando.", False)}


def build_voice():
    take = a1.load(ROOT / "assets/vo/will_v2.mp3")
    voice = np.zeros((N, 2), np.float32)
    wet = np.zeros((N + 6 * SR, 2), np.float32)
    ir = a1.impulse()
    for line in PLAN["voice"]:
        a, b = line["src"]
        a1.place(voice, a1.fade(take[int(a * SR): int((b + 0.08) * SR)], 0.004, 0.03), line["at"])
        if line["line"] in TAILS:
            word, wow = TAILS[line["line"]]
            w = next(x for x in TAKE if x["w"] == word and a - 0.05 <= x["s"] <= b)
            seg = a1.fade(take[int(w["s"] * SR): int((w["e"] + 0.06) * SR)], 0.004, 0.03)
            at = line["at"] + w["s"] - a
            a1.place(wet, (a1.convolve(seg, ir) * (0.6 if wow else 0.35)).astype(np.float32), at)
            if wow:
                d = 60 / PLAN["music"]["bpm"] / 2
                for k, g in enumerate([0.45, 0.28, 0.16, 0.08], 1):
                    a1.place(wet, seg * g, at + k * d)
    return voice, wet[:N]


def build_ambient():
    """Act 1 uses the takes' own sound (steps, street, the laptop, keys) under the voice."""
    amb = np.zeros((N, 2), np.float32)
    music_in = PLAN["music"]["film_at"] + 2.48          # horns
    for s in PLAN["shots"]:
        t0, t1 = s["t"]
        if t0 >= music_in + 0.6: break
        src = s["src"]
        if src.startswith("traj:"):
            p = ROOT / f"assets/trajetoria/{src[5:]}.MOV"
        elif src.startswith("C0"):
            p = A67 / f"{src}.MP4"
        else:
            continue
        try:
            clip = a1.load(p, s["in"], t1 - t0 + 0.12)
        except Exception:
            continue
        if not len(clip): continue
        a1.place(amb, a1.fade(clip, 0.03, 0.06), t0)
    rms = np.sqrt(np.mean(amb[: int(music_in * SR)] ** 2)) + 1e-9
    amb *= (10 ** (-35 / 20)) / rms                      # ~ -35 dBFS RMS bed
    k = int(music_in * SR); f = int(1.2 * SR)
    amb[k:k + f] *= np.linspace(1, 0, f)[:, None]; amb[k + f:] = 0
    return amb


def build_music(voice):
    m = PLAN["music"]
    at = m["film_at"]
    src = a1.load(ROOT / m["file"], 0, END - at + 0.5)
    music = np.zeros((N, 2), np.float32)
    a1.place(music, src, at)
    music *= 0.42
    i0 = int(at * SR); fi = int(2.0 * SR)                 # soft fade-in of the quiet intro bar
    music[i0:i0 + fi] *= np.linspace(0, 1, fi)[:, None] ** 2
    s0, s1 = m["mute"]
    j0, j1 = int(s0 * SR), int(s1 * SR)
    grab = a1.fade(music[j0 - int(0.30 * SR): j0], 0.02, 0.01)
    wash = a1.convolve(grab, a1.impulse(3.4, seed=11)) * 0.34
    music[j0:j1] = 0
    music[j0 - int(0.01 * SR): j0] *= np.linspace(1, 0, int(0.01 * SR))[:, None]
    a1.place(music, wash.astype(np.float32), s0 - 0.30)
    e0 = int((END - 2.4) * SR)
    music[e0:] *= np.linspace(1, 0, N - e0)[:, None] ** 1.5
    # level-aware ducking (bed ~12 dB under the phrase)
    hop = 480
    def rms_db(x, win):
        p = np.array([np.mean(x[i:i + hop] ** 2) for i in range(0, N, hop)])
        return 10 * np.log10(np.convolve(p, np.ones(win) / win, "same") + 1e-12)
    v_db, m_db = rms_db(voice.mean(1), 40), rms_db(music.mean(1), 30)
    lev = np.array([np.abs(voice[i:i + hop]).max() for i in range(0, N, hop)])
    gate = np.convolve((lev > 0.02).astype(float), np.ones(25), "same") > 0
    target = np.where(gate, np.minimum(0, (v_db - 12) - m_db), np.minimum(0, -20 - m_db))   # gaps capped at -20 dB
    g = np.zeros_like(target)
    for i in range(len(target)):
        prev = g[i - 1] if i else 0
        g[i] = prev + (0.30 if target[i] < prev else 0.06) * (target[i] - prev)
    return music * (10 ** (np.repeat(g, hop)[:N] / 20))[:, None]


def build_sfx():
    sfx = np.zeros((N, 2), np.float32)
    pentax = a1.load(ROOT / "assets/sfx/pentax.wav")
    cine = a1.load(ROOT / "assets/sfx/cinephoto.wav")
    riser = a1.load(ROOT / "assets/sfx/riser.mp3")
    swoop = a1.load(ROOT / "assets/sfx/swoop.wav")
    boom = a1.sub_boom()
    shots = {s["id"]: s for s in PLAN["shots"]}
    burst0 = burst1 = None
    for s in PLAN["shots"]:
        d = s["t"][1] - s["t"][0]
        if s["fx"] == "shutter" and d > 0.2:
            a1.place(sfx, pentax, s["t"][0] - 0.05, -10)
        if s["fx"] == "shutter" and d <= 0.2:
            burst0 = s["t"][0] if burst0 is None else burst0; burst1 = s["t"][1]
    motor = cine[int(2.25 * SR): int(3.3 * SR)]
    t = burst0
    while t < burst1 - 0.05:                              # motor drive under the 16th-note flashes
        a1.place(sfx, a1.fade(motor, 0.005, 0.02), t - 0.05, -12); t += len(motor) / SR - 0.06
    a1.place(sfx, cine[: int(1.6 * SR)], shots["V08"]["t"][0] - 0.42, -11)     # horns in
    a1.place(sfx, cine[: int(1.6 * SR)], shots["V48"]["t"][0] - 0.42, -8)      # climax: eye 2
    a1.place(sfx, boom, shots["V48"]["t"][0], -15)
    drop = PLAN["drop"]
    a1.place(sfx, riser, drop - len(riser) / SR, -15)
    a1.place(sfx, boom, drop, -6)
    a1.place(sfx, cine[: int(1.2 * SR)], drop - 0.42, -8)
    a1.place(sfx, swoop, shots["V17"]["t"][0] - 0.55, -15)                    # into the paper cut
    a1.place(sfx, swoop, shots["V53"]["t"][0] - 0.55, -12)                    # into the logo
    a1.place(sfx, boom, shots["V53"]["t"][0] + 0.9, -14)
    return sfx


def main():
    out = ROOT / "assets/audio_v2"
    voice, wet = build_voice()
    amb = build_ambient()
    music = build_music(voice)
    sfx = build_sfx()
    vtrack = voice + wet * 0.9
    mix = vtrack + music + sfx + amb
    nomusic = vtrack + sfx + amb
    peak = max(np.abs(mix).max(), np.abs(nomusic).max())
    if peak > 0.98: mix, nomusic = mix * 0.98 / peak, nomusic * 0.98 / peak
    for name, x in [("voice", vtrack), ("music", music), ("ambient", amb), ("sfx", sfx), ("mix", mix), ("mix_nomusic", nomusic)]:
        a1.write(out / f"{name}.wav", x)
    print("film", END, "s ->", out)


if __name__ == "__main__":
    sys.exit(main())
