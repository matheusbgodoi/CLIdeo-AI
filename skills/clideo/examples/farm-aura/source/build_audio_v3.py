"""Founder-aura v3 soundtrack: cloned voice, CONSTANT music bed (never ducked), hard stop + reverb wash, drop.

Writes assets/audio_v3/{voice,music,ambient,sfx,mix,mix_nomusic}.wav.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_audio as a1

SR, ROOT = a1.SR, a1.ROOT
PLAN = json.loads((ROOT / "artifacts/shots_v3.json").read_text())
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


def build_voice():
    take = a1.load(ROOT / "assets/vo/clone/B_v4_serio_pt.mp3")
    voice = np.zeros((N, 2), np.float32); wet = np.zeros((N + 6 * SR, 2), np.float32)
    ir = a1.impulse()
    for line in PLAN["voice"]:
        a, b = line["src"]
        a1.place(voice, a1.fade(take[int(a * SR): int((b + 0.08) * SR)], 0.004, 0.03), line["at"])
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
    first_voice = PLAN["voice"][0]["at"]
    for s in PLAN["shots"]:
        t0, t1 = s["t"]
        if t0 >= first_voice: break
        src = s["src"]
        p = ROOT / f"assets/trajetoria/{src[5:]}.MOV" if src.startswith("traj:") else A67 / f"{src}.MP4" if src.startswith("C0") else None
        if p is None or not p.exists(): continue
        try: clip = a1.load(p, s["in"], t1 - t0 + 0.12)
        except Exception: continue
        if len(clip): a1.place(amb, a1.fade(clip, 0.03, 0.06), t0)
    rms = np.sqrt(np.mean(amb[: int(first_voice * SR)] ** 2)) + 1e-9
    amb *= (10 ** (-33 / 20)) / rms
    k = int(first_voice * SR); f = int(1.0 * SR)
    amb[k:k + f] *= np.linspace(1, 0, f)[:, None]; amb[k + f:] = 0
    return amb


def build_music(voice):
    m = PLAN["music"]
    track = ROOT / m["file"]
    music = np.zeros((N, 2), np.float32)
    stop, drop = PLAN["stop"], PLAN["drop"]
    a1.place(music, a1.load(track, 0, stop - m["at_a"]), m["at_a"])                      # up to the dead stop
    i0 = int(m["at_a"] * SR); fi = int(2.0 * SR)
    music[i0:i0 + fi] *= np.linspace(0, 1, fi)[:, None] ** 2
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


def build_sfx():
    sfx = np.zeros((N, 2), np.float32)
    pentax = a1.load(ROOT / "assets/sfx/pentax.wav"); cine = a1.load(ROOT / "assets/sfx/cinephoto.wav")
    riser = a1.load(ROOT / "assets/sfx/riser.mp3"); swoop = a1.load(ROOT / "assets/sfx/swoop.wav")
    boom = a1.sub_boom()
    burst = [s for s in PLAN["shots"] if s["fx"] == "shutter" and s["t"][1] - s["t"][0] <= 0.2]
    for s in PLAN["shots"]:
        if s["fx"] in ("shutter", "drop") and s["t"][1] - s["t"][0] > 0.2:
            a1.place(sfx, pentax, s["t"][0] - 0.05, -11)
    motor = cine[int(2.25 * SR): int(3.3 * SR)]
    t = burst[0]["t"][0]
    while t < burst[-1]["t"][1] - 0.05:
        a1.place(sfx, a1.fade(motor, 0.005, 0.02), t - 0.05, -12); t += len(motor) / SR - 0.06
    shots = {s["fx"]: s for s in PLAN["shots"]}
    climax = next(s for s in PLAN["shots"] if s["fx"] == "climax")
    a1.place(sfx, boom, climax["t"][0], -16)
    drop = PLAN["drop"]
    a1.place(sfx, riser, drop - len(riser) / SR, -16)
    a1.place(sfx, boom, drop, -6)
    a1.place(sfx, cine[: int(1.2 * SR)], drop - 0.42, -9)
    paper = next(s for s in PLAN["shots"] if s["fx"] == "papercut")
    a1.place(sfx, swoop, paper["t"][0] - 0.55, -15)
    logo = PLAN["shots"][-1]
    a1.place(sfx, swoop, logo["t"][0] - 0.55, -12)
    a1.place(sfx, boom, logo["t"][0] + 0.9, -14)
    return sfx


def main():
    out = ROOT / "assets/audio_v3"
    voice, wet = build_voice()
    amb = build_ambient()
    music = build_music(voice)
    sfx = build_sfx()
    vtrack = voice + wet * 0.9
    mix, nomusic = vtrack + music + sfx + amb, vtrack + sfx + amb
    peak = max(np.abs(mix).max(), np.abs(nomusic).max())
    if peak > 0.98: mix, nomusic = mix * 0.98 / peak, nomusic * 0.98 / peak
    for name, x in [("voice", vtrack), ("music", music), ("ambient", amb), ("sfx", sfx), ("mix", mix), ("mix_nomusic", nomusic)]:
        a1.write(out / f"{name}.wav", x)
    print("film", END, "s ->", out)


if __name__ == "__main__":
    sys.exit(main())
