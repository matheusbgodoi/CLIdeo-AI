"""Edit plan v2 (build in public): writes artifacts/shots_v2.json.

Music: Over instrumental, 101.33 BPM; its drop (28.534 s) lands on film DROP. Every cut is snapped to the
half-beat grid of that tempo, and the shot lengths shrink act by act (1.8 -> 0.9 -> 0.6 -> 0.44 -> 0.3 -> 0.15 s).
Sources: A67 takes (graded in Resolve), 'traj:' iPhone trajectory clips (tonemapped SDR), 'idol:' archive b-roll.
Each A67 take is used once.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BPM = 101.33
HB = 60 / BPM / 2
DROP = 33.60
MUSIC_DROP = 28.534
MUSIC_AT = DROP - MUSIC_DROP          # film time of music t=0
GRID0 = MUSIC_AT + 0.1133


def snap(t):
    step = HB / 2 if 28.6 < t < 30.2 else HB      # the final burst runs on sixteenth notes
    return round(GRID0 + round((t - GRID0) / step) * step, 3)


# (start, source, in-point s, fx)   fx: none | pushin | shutter | papercut | bw | archive | traj | eye | counter | climax
CUTS = [
    # Act 1 — arrival, ambient sound only (no music yet)
    (0.00, "traj:IMG_0525", 1.0, "traj"),        # feet walking
    (1.18, "traj:IMG_0527", 0.2, "traj"),        # crosswalk light
    (1.78, "traj:IMG_0601", 0.6, "traj"),        # metro station
    (2.66, "C0108", 0.75, "none"),               # walks in with the backpack
    (4.44, "C0110", 2.40, "none"),               # opens the laptop
    (5.62, "C0113", 1.00, "pushin"),             # keys
    (6.22, "C0123", 12.0, "none"),               # typing
    (6.81, "C0131", 1.00, "pushin"),             # code
    # Act 2 — the 0.01 % (music in: horns on the bar)
    (7.55, "idol:jobs", 30.0, "counter"),
    (8.44, "idol:jordan", 227.5, "counter"),
    (9.32, "idol:spacex", 24.0, "counter"),
    (9.92, "idol:apollo", 18.0, "archive"),
    (10.80, "idol:kobe", 29.5, "archive"),
    (11.40, "idol:jordan", 157.5, "archive"),
    (11.99, "idol:jobs", 182.0, "archive"),
    (12.58, "idol:kobe", 23.6, "archive"),
    (13.17, "idol:earth", 60.5, "bw"),
    (13.76, "idol:jordan", 280.0, "papercut"),     # "O resto consome." — the crowd as newsprint
    (15.24, "C0128", 13.3, "eye"),               # eye 1: side, eyebrow
    (17.02, "traj:IMG_7472", 2.0, "traj"),       # building the PC
    (17.91, "traj:D312053B-FE68-4FC8-AD3F-618C2096CF31", 4.0, "traj"),   # the old desk
    (18.80, "traj:IMG_7550", 22.0, "traj"),      # prototyping
    (19.68, "traj:IMG_3184", 4.0, "traj"),       # dusk from the plane
    (20.57, "traj:IMG_3503", 1.0, "traj"),       # Porto, looking at the view
    # Act 3 — build in public, faster
    (21.76, "C0111", 23.5, "none"),
    (22.64, "traj:IMG_7688_crop", 1.8, "none"),
    (23.24, "traj:063ADA31-2B04-4BE2-8E83-67F556B13937", 4.6, "traj"),   # plane window
    (23.83, "C0121", 3.0, "shutter"),
    (24.42, "C0124", 0.3, "shutter"),
    (25.01, "C0134", 2.5, "shutter"),
    (25.46, "C0133", 4.2, "shutter"),
    (26.20, "C0122", 8.0, "shutter"),
    (26.64, "traj:IMG_7550", 66.0, "shutter"),
    (27.08, "C0120", 2.5, "shutter"),
    # build-up: 0.3 s then 0.15 s flashes
    (27.53, "C0119", 1.7, "shutter"),
    (27.82, "idol:jordan", 100.0, "shutter"),
    (28.12, "idol:spacex", 11.4, "shutter"),
    (28.42, "idol:jobs", 68.8, "shutter"),
    (28.71, "idol:kobe", 53.0, "shutter"),
    (28.86, "idol:apollo", 31.0, "shutter"),
    (29.01, "idol:jobs", 258.0, "shutter"),
    (29.16, "idol:jobs", 172.0, "shutter"),
    (29.30, "idol:spacex", 26.0, "shutter"),
    (29.45, "idol:kobe", 47.0, "shutter"),
    (29.60, "idol:spacex", 28.0, "shutter"),
    (29.75, "idol:jordan", 60.0, "shutter"),
    (29.90, "idol:apollo", 45.0, "shutter"),
    (30.04, "idol:jobs", 155.0, "shutter"),
    # climax: eye 2, frontal; music cuts on the bar; reverb
    (30.19, "C0130", 8.0, "climax"),
    (32.95, "black", 0.0, "burn"),
    # DROP
    (33.60, "C0118", 2.2, "shutter"),
    (34.49, "traj:IMG_0526", 0.5, "shutter"),
    (35.38, "C0107", 49.6, "pushin"),
    (38.40, "anim_logo", 0.0, "anim"),
]
END = 44.0

VOICE = [  # (source line from words_will_v2, film start)
    ("Todo dia começa igual.", 0.25), ("Abrir o notebook.", 4.50), ("Escrever a primeira linha.", 5.75),
    ("Zero vírgula zero um por cento.", 7.62), ("Essa é a parte das pessoas que realmente constrói alguma coisa.", 10.00),
    ("O resto consome.", 14.00), ("Dentro da cabeça de um construtor, alguma coisa funciona diferente.", 15.45),
    ("Ele não espera estar pronto.", 19.45), ("Ele começa.", 21.00), ("Eu tô construindo o meu.", 22.05),
    ("Em público.", 23.50), ("Cada erro.", 24.55), ("Cada cliente.", 25.45), ("Cada linha de código.", 26.30),
    ("Eu não sei onde isso vai dar.", 31.25), ("Mas eu vou te mostrar tudo.", 33.62), ("Me segue.", 35.45),
    ("A jornada tá só começando.", 36.25),
]


def main():
    shots = []
    starts = [snap(c[0]) if c[0] > 0 else 0.0 for c in CUTS] + [END]
    for i, (c, t0, t1) in enumerate(zip(CUTS, starts, starts[1:])):
        shots.append({"id": f"V{i:02d}", "t": [t0, t1], "src": c[1], "in": c[2], "fx": c[3]})
    words = [w for w in json.loads((ROOT / "artifacts/words_will_v2.json").read_text()) if not w["w"].startswith("[")]
    voice = []
    for text, at in VOICE:
        toks = text.split()
        for i in range(len(words)):
            if [w["w"] for w in words[i:i + len(toks)]] == toks:
                voice.append({"line": text, "src": [words[i]["s"], words[i + len(toks) - 1]["e"]], "at": at})
                break
        else:
            raise SystemExit(f"line not found in take: {text}")
    plan = {"fps": 29.97, "drop": DROP, "music": {"file": "assets/music/over_instr.wav", "film_at": MUSIC_AT, "bpm": BPM,
            "mute": [snap(31.23), DROP]}, "voice": voice, "shots": shots}
    (ROOT / "artifacts/shots_v2.json").write_text(json.dumps(plan, indent=1, ensure_ascii=False))
    for s in shots:
        print(s["id"], s["t"], round(s["t"][1] - s["t"][0], 3), s["src"], s["fx"])


if __name__ == "__main__":
    main()
