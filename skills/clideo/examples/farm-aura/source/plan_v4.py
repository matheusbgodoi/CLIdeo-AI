"""Edit plan v4 (from v3): raw Rec709 opening with a Snapchat roast, B&W burst, blackout, then 0,01 %.
v3: cloned voice (third person, reference tone), silent arrival, accelerating cuts, a hard stop, the drop.

Music: Over instrumental, 101.33 BPM. Before the stop the track runs from MUSIC_AT_A (horns on bar 1 = 7.548 s);
it stops dead after "e se der certo?" and comes back with its drop (28.534 s in the track) on DROP, so the
post-drop grid is re-anchored. Cuts snap to half beats (quarter beats in the final burst) of the grid in force.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BPM = 101.33
HB = 60 / BPM / 2
MUSIC_DROP = 28.534
MUSIC_AT_A = 5.066                    # horns (bar 1) land on 7.548
STOP = 31.98                          # dead stop right after "certo?"
DROP = 34.75
MUSIC_AT_B = DROP - MUSIC_DROP
END = 45.0


def snap(t):
    at = MUSIC_AT_A if t < STOP else MUSIC_AT_B
    g0 = at + 0.1133
    step = HB / 2 if (28.5 < t < 30.25 or 6.0 < t < 6.9) else HB
    return round(g0 + round((t - g0) / step) * step, 3)


CUTS = [
    # Act 1 — raw, ungraded Rec709 (Snapchat roast caption), his own sound
    (0.00, "traj:IMG_0525", 1.0, "raw"),
    (1.03, "traj:IMG_0527", 0.2, "raw"),
    (1.63, "traj:IMG_0601", 0.6, "raw"),
    (2.52, "C0108", 7.3, "raw"),                    # at the chair (take 00:07 -> 00:14)
    (4.00, "C0107", 29.2, "raw"),                   # takes the laptop out of the backpack
    (5.18, "C0110", 2.40, "raw"),                   # opens it
    # B&W burst — pa, pa, pa, pa, pa
    (6.07, "C0113", 1.00, "bwflash"),
    (6.22, "C0123", 12.0, "bwflash"),
    (6.36, "C0131", 1.00, "bwflash"),
    (6.51, "C0109", 5.00, "bwflash"),
    (6.66, "traj:D312053B-FE68-4FC8-AD3F-618C2096CF31", 1.0, "bwflash"),
    (6.81, "black", 0.0, "blackout"),               # dramatic blackout, silence
    # 0,01 % (horns)
    (7.55, "idol:jobs", 30.0, "counter"),
    (8.44, "idol:jordan", 227.5, "counter"),
    (9.32, "idol:spacex", 24.0, "counter"),
    (10.21, "idol:apollo", 18.0, "archive"),
    (11.10, "idol:kobe", 29.5, "archive"),
    (11.69, "idol:jordan", 157.5, "archive"),
    (12.28, "idol:jobs", 182.0, "archive"),
    (12.88, "idol:kobe", 23.6, "archive"),
    (13.47, "idol:earth", 60.5, "bw"),
    (14.36, "idol:jordan", 280.0, "papercut"),      # "O resto assiste."
    (16.43, "C0128", 13.3, "eye"),                  # eye 1 — side, eyebrow
    (18.50, "traj:IMG_7472", 2.0, "traj"),
    (19.39, "traj:D312053B-FE68-4FC8-AD3F-618C2096CF31", 4.0, "traj"),
    (20.28, "traj:IMG_7550", 22.0, "traj"),         # "Ele não espera estar pronto."
    (21.47, "traj:IMG_3184", 4.0, "traj"),
    (22.36, "traj:IMG_3503", 1.0, "traj"),          # "Ele não pede permissão."
    (23.54, "traj:IMG_7688_crop", 1.8, "none"),
    (24.13, "C0124", 0.3, "shutter"),               # "Ele erra."
    (24.72, "C0111", 23.5, "none"),                 # "Aprende."
    (25.32, "traj:063ADA31-2B04-4BE2-8E83-67F556B13937", 5.0, "traj", 0.62),
    (25.91, "C0121", 3.0, "shutter"),               # "E começa de novo."
    (26.50, "C0122", 8.0, "shutter"),
    # "Enquanto todo mundo pergunta: e se der errado?" — 0.3 s, then 0.15 s
    (27.09, "traj:IMG_7550", 66.0, "shutter"),
    (27.39, "idol:jordan", 100.0, "shutter"),
    (27.69, "traj:IMG_0526", 0.5, "shutter"),
    (27.98, "idol:spacex", 11.4, "shutter"),
    (28.28, "idol:jobs", 68.8, "shutter"),
    (28.57, "idol:kobe", 53.0, "shutter"),
    (28.72, "idol:apollo", 31.0, "shutter"),
    (28.87, "idol:jobs", 258.0, "shutter"),
    (29.02, "idol:spacex", 26.0, "shutter"),
    (29.16, "idol:kobe", 47.0, "shutter"),
    (29.31, "idol:jordan", 60.0, "shutter"),
    (29.46, "idol:apollo", 45.0, "shutter"),
    (29.61, "idol:jobs", 155.0, "shutter"),
    (29.76, "idol:jordan", 200.0, "shutter"),
    (29.90, "idol:spacex", 30.0, "shutter"),
    # "Ele pergunta: e se der certo?" — eye 2, frontal; the music stops dead
    (30.05, "C0130", 8.0, "climax"),
    (32.70, "idol:earth", 47.0, "years"),           # "Ninguém vê os anos." — silence
    (34.10, "black", 0.0, "burn"),
    # DROP — "Só o resultado."
    (34.75, "C0118", 2.2, "drop"),
    (35.64, "C0134", 2.5, "shutter"),
    (36.23, "C0133", 4.2, "shutter"),
    (36.82, "C0119", 1.7, "shutter"),
    (37.41, "C0120", 2.0, "pushin"),                # rack focus onto the Keymatic logo
    (38.80, "anim_logo", 0.0, "anim"),
]

VOICE = [  # (line as in the take, film start)
    ("Zero vírgula zero um por cento.", 7.60),
    ("Essa é a parte das pessoas que realmente muda alguma coisa.", 10.55),
    ("O resto assiste.", 14.55),
    ("Porque dentro da cabeça de um construtor, alguma coisa funciona diferente.", 16.55),
    ("Ele não espera estar pronto.", 20.85),
    ("Ele não pede permissão.", 22.60),
    ("Ele erra.", 24.15),
    ("Aprende.", 25.20),
    ("E começa de novo.", 25.95),
    ("Enquanto todo mundo pergunta: e se der errado?", 27.20),
    ("Ele pergunta: e se der certo?", 29.95),
    ("Ninguém vê os anos.", 32.80),
    ("Só o resultado.", 34.78),
]
SNAP = {"text": "pov: o cara largou tudo pra programar 💀", "t": [0.45, 6.0]}
TITLES = []


def main():
    words = [w for w in json.loads((ROOT / "artifacts/words_clone_v3.json").read_text())
             if not (w["w"].startswith("[") or w["w"].endswith("]"))]
    voice = []
    for text, at in VOICE:
        toks = text.split()
        for i in range(len(words)):
            if [w["w"] for w in words[i:i + len(toks)]] == toks:
                voice.append({"line": text, "src": [words[i]["s"], words[i + len(toks) - 1]["e"]], "at": at})
                break
        else:
            raise SystemExit(f"line not found in take: {text}")
    starts = [snap(c[0]) if c[0] > 0 else 0.0 for c in CUTS] + [END]
    shots = [{"id": f"X{i:02d}", "t": [a, b], "src": c[1], "in": c[2], "fx": c[3], **({"cy": c[4]} if len(c) > 4 else {})}
             for i, (c, a, b) in enumerate(zip(CUTS, starts, starts[1:]))]
    bad = [s["id"] for s in shots if s["t"][1] - s["t"][0] < 0.1]
    if bad: raise SystemExit(f"collapsed shots: {bad}")
    plan = {"fps": 29.97, "drop": DROP, "stop": STOP, "titles": TITLES, "snap": SNAP,
            "music": {"file": "assets/music/over_instr.wav", "at_a": MUSIC_AT_A, "at_b": MUSIC_AT_B, "bpm": BPM},
            "voice": voice, "shots": shots}
    (ROOT / "artifacts/shots_v4.json").write_text(json.dumps(plan, indent=1, ensure_ascii=False))
    for v in voice: print(f"  voice {v['at']:6.2f}-{v['at'] + v['src'][1] - v['src'][0]:6.2f}  {v['line']}")
    for s in shots: print(s["id"], s["t"], round(s["t"][1] - s["t"][0], 3), s["src"], s["fx"])


if __name__ == "__main__":
    main()
