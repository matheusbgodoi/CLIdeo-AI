#!/usr/bin/env python3
"""Timeline v3 of the Consta / Hackathon HCFMUSP reel (~2 min): the v1 pace with the v2 story. Writes artifacts/shots.json.

Matheus's direction (2026-11-11): farm aura first, the team talking is the story, narration only on the title, the
result and the ending; the song's drop lands on the cut after "que nome bom"; the timer is shown big in the middle of
the picture on a few shots only, cut hard to that shot's real time; second drop fast, over blurred photos.

The timer counts down to Saturday 12:00 (said on camera in the cold open) from the camera's own clock.
Music: 4X4, 143 BPM. `mus(track, film bar, bars, song bar)` — the song is re-cut on bar lines so both drops land on cuts.
"""
import json, math
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30000 / 1001
BEAT = 60 / 143.0
BAR = 4 * BEAT
SONG_FIRST_BAR = 0.3626          # official track: first downbeat (clideo beatgrid)
INSTR_OFFSET = 0.737             # official time = instrumental time + 0.737 (measured, source/music_map.py)
CUTS = json.loads((ROOT / "artifacts/speech_cuts.json").read_text())
CLIP_T0 = {k: datetime.fromisoformat(v).timestamp() for k, v in json.loads((ROOT / "artifacts/clip_times.json").read_text()).items()}
DEADLINE = datetime.fromisoformat("2026-11-07T12:00:00-03:00").timestamp()
GAP = 0.45


def snap(t):
    return round(t * FPS) / FPS


shots, speech, narration, music, events = [], [], [], [], {}


def shot(sid, t0, t1, src, src_in, fx="look", speed=1.0, **kw):
    s = {"id": sid, "t": [snap(t0), snap(t1)], "src": src, "in": round(src_in, 3), "fx": fx, "speed": speed, **kw}
    if src in CLIP_T0:
        s["clock"] = round(CLIP_T0[src] + src_in, 2)          # wall-clock time of the shot's first frame (shown only with timer=True)
    shots.append(s)


def line(key, at, text, who, caption=True):
    c = CUTS[key]
    speech.append({"id": key, "clip": c["clip"], "src": [c["in"], c["out"]], "at": round(at, 3), "text": text, "who": who, "caption": caption})
    return at + c["out"] - c["in"]


def N(name, at, text):
    heard = json.loads((ROOT / f"assets/voice/heard_{name}.json").read_text())
    narration.append({"id": name, "file": f"assets/voice/{name}.wav", "at": round(at, 3), "dur": round(heard[-1]["end"], 3), "text": text, "caption": True})
    return at + heard[-1]["end"]


def synced(sid, t0, t1, key, at, **kw):
    """A shot whose picture is the line's own take, in sync."""
    shot(sid, t0, t1, CUTS[key]["clip"], CUTS[key]["in"] - (at - t0), **kw)


# ---------------------------------------------------------------- cold open (Fri 16:50, plain Rec709), burst, blackout
a = CUTS["A_prazo"]
A_LEAD = 0.20
A_END = snap(A_LEAD + a["out"] - a["in"] + 0.30)
shot("a1", 0, A_END, "C0136", a["in"] - A_LEAD, fx="raw")
line("A_prazo", A_LEAD, "Até amanhã é meio-dia, tá? Que tem que entregar a solução. Aham. Não dá tempo, pô. Dá tempo.", "time")
t = A_END
for i, (src, sin) in enumerate([("C0165", 11.2), ("C0164", 10.7), ("C0160", 9.0), ("C0162", 5.8), ("C0158", 2.0), ("C0156", 16.6)]):
    shot(f"b{i + 1}", t, t + 0.15, src, sin, fx="bw")
    t += 0.15
BURST_END = snap(t)
M0 = snap(BURST_END + 0.45)                # music starts here: one extra bar of the horns, then the song from bar 0
T0 = snap(M0 + BAR)
shot("black1", BURST_END, M0, "black", 0, fx="black")


def bar(b):
    return snap(T0 + b * BAR)


def mus(track, b0, nbars, song_bar, level=None, t1=None):
    off = SONG_FIRST_BAR - (INSTR_OFFSET if track == "instrumental" else 0)
    music.append({"track": track, "film": [bar(b0), t1 if t1 is not None else bar(b0 + nbars)], "song": off + song_bar * BAR,
                  "level": level or ("bed" if track == "instrumental" else "full")})


# ---------------------------------------------------------------- bars 0-8 (horn intro): the title, then the name
n_end = N("n_title", M0 + 0.10, "Sexta, quatro e meia da tarde. Quatro amigos, uma ideia sem nome e um prazo: sábado, meio-dia.")   # picture and voice start together
c3_at = bar(8) - 0.30 - (CUTS["C2_nome"]["out"] - CUTS["C2_nome"]["in"])      # back-timed: "que nome bom" ends on the drop
c3_end = line("C2_nome", c3_at, "Mano, eu peguei um nome aqui: Consta. Nada a ver? Consta? Consta. Consta? Nossa, que nome bom.", "time")
c3_t0 = snap(c3_at - 0.50)
assert n_end < c3_t0 - 0.1, "the title narration runs into the name scene"
shot("c1", M0, c3_t0, "photo:A6702165", 0, zoom=[1.0, 1.14], cy=0.45, halftone="op")         # the four of them, at the hackathon backdrop
shot("c3", c3_t0, bar(8), "C0136", CUTS["C2_nome"]["in"] - 0.50)
music.append({"track": "instrumental", "film": [M0, bar(0)], "song": SONG_FIRST_BAR - INSTR_OFFSET, "level": "horns"})
mus("instrumental", 0, 8, 0, level="horns")

# ---------------------------------------------------------------- DROP 1, bars 8-16: Consta, the team, the work (official)
shot("c4", bar(8), bar(9), "C0163", 26.3, zoom=[1.0, 1.25], cx=0.72, cy=0.42, halftone="op", burn=True)     # CONSTA. on the laptop
shot("c5", bar(9), bar(9.5), "C0158", 1.8)                        # Pedro and the first slide
shot("c6", bar(9.5), bar(10), "C0164", 11.8)                      # Pedro presenting
INTROS = [("i1", "C0136", 78.58, "MATHEUS", "Medical Engineer"), ("i2", "C0146", 2.78, "PEDRO", "Software Engineer"),
          ("i3", "C0136", 19.08, "ANTONIO", "Product Engineer"), ("i4", "C0159", 26.18, "NICOLAS", "Software Engineer")]
for i, (sid, src, sin, name, role) in enumerate(INTROS):          # one bar each: 1 beat of motion, 3 beats frozen as a cut-out
    shot(sid, bar(10 + i), bar(11 + i), src, sin, fx="intro", name=name, role=role, play=round(BEAT, 4), freeze=round(3 * BEAT, 4), pace=1.9)
MONT1 = [("d1", "C0138", 100.0, 2, {"speed": 20.0, "timer": [0.0, 9.9]}), ("d2", "C0139", 6.2, 1, {}), ("d2b", "C0140", 8.4, 1, {"halftone": "o"}),
         ("d3", "C0141", 30.0, 2, {"speed": 20.0}), ("d4", "C0145", 9.2, 1, {}), ("d4b", "C0146", 3.9, 1, {"halftone": "p"})]
b = 14.0
for sid, src, sin, beats, kw in MONT1:
    shot(sid, bar(b), bar(b + beats / 4), src, sin, **kw)
    b += beats / 4
mus("official", 8, 8, 8)

# ---------------------------------------------------------------- bars 16-19: the night (wave pool, the avenue), still on the beat
shot("nt1", bar(16), bar(17), "C0147", 3.4, zoom=[1.0, 1.06], burn=True, timer=[0.0, 9.9])
shot("nt2", bar(17), bar(17.75), "C0149", 3.0, zoom=[1.0, 1.05])
shot("nt3", bar(17.75), bar(18.5), "C0148", 4.9, zoom=[1.04, 1.0])
mus("official", 16, 3, 16)

# ---------------------------------------------------------------- Saturday 08:37: "a gente acabou virando aqui à noite" → the puff
dm = lambda k: CUTS[k]["out"] - CUTS[k]["in"]
D = dm("M1_virando") + GAP + dm("M2_puff") + 0.32                  # back-timed: the puff line ends, with its breath, on the next bar
B_M = 19 + math.ceil((D + 0.9) / BAR)
m1_at = bar(B_M) - D
m1_end = line("M1_virando", m1_at, "Aí, eu e o Antônio, a gente acabou virando aqui à noite no hackathon. Não gravei nada, véi, esqueci.", "Matheus")
m2_at = m1_end + GAP
m2_end = line("M2_puff", m2_at, "A gente ficou aqui no puff.", "Matheus")
cut_m = snap((m1_end + m2_at) / 2)
shot("nt4", bar(18.5), snap(m1_at - 0.35), "C0150", 6.0, zoom=[1.0, 1.06])      # the wave pool holds until he speaks
synced("m1", snap(m1_at - 0.35), cut_m, "M1_virando", m1_at, wipe_in=11, burn=True)
synced("m2", cut_m, bar(B_M), "M2_puff", m2_at)
mus("instrumental", 19, B_M - 19, 19)

# ---------------------------------------------------------------- Saturday 09:33: back to the HC (official, 2 bars)
MONT2 = [("n1", "C0152", 13.9, 2, {"burn": True}), ("n2", "C0154", 4.4, 2, {"timer": [0.0, 9.9]}), ("n3", "C0155", 1.0, 2, {"halftone": "o"}), ("n4", "C0156", 4.2, 2, {})]
b = float(B_M)
for sid, src, sin, beats, kw in MONT2:
    shot(sid, bar(b), bar(b + beats / 4), src, sin, **kw)
    b += beats / 4
B_E = B_M + 2
mus("official", B_M, 2, 12)

# ---------------------------------------------------------------- Saturday 11:48 – 11:51: the interview, the door, the pitch
e1_at = bar(B_E) + 0.20
e1_end = line("E1_24h", e1_at, "E é isso, a gente vai ver o que dá aí. 24 horas acordado e contando.", "Nicolas")
x0 = snap(e1_end + 0.45)
B_P = B_E + math.ceil((x0 + 3.2 + 0.2 + dm("E5_consta") + 0.35 - bar(B_E)) / BAR)
e5_at = bar(B_P) - 0.35 - dm("E5_consta")                         # back-timed: his sentence ends on the bar
x1 = snap(e5_at - 0.20)                                           # the door opens on the room: Pedro at the screen
synced("e1", bar(B_E), x0, "E1_24h", e1_at, wipe_in=9, rec709=True, burn=True)
shot("door", x0, x1, "C0162", 2.9, timer=[0.0, 1.6])
e5_end = line("E5_consta", e5_at, "E hoje eu vim apresentar pra vocês a Consta, a solução que consta em todos os equipamentos hospitalares.", "Pedro")
synced("e5", x1, bar(B_P), "E5_consta", e5_at)
mus("instrumental", B_E, B_P - B_E, B_E)

# ---------------------------------------------------------------- the room fills (official, 1 bar)
shot("crowd", bar(B_P), bar(B_P + 0.5), "C0165", 10.4, halftone="o", burn=True)
shot("crowd2", bar(B_P + 0.5), bar(B_P + 1), "C0160", 8.6)
B_Z = B_P + 1
mus("official", B_P, 1, 15)

# ---------------------------------------------------------------- Pedro's method (14:58): him talking, then his voice over the rehearsal
t = bar(B_Z) + 0.20
pp = []
for key, text in [("Z2a_pitch", "Eu vou passar a call de como fazer o pitch perfeito."), ("Z2b_olhos", "Você fecha seus olhos"),
                  ("Z2c_crono", "e você treina seu pitch com cronômetro, de olho fechado.")]:
    end = line(key, t, text, "Pedro")
    pp.append([t, end])
    t = end + GAP
watch0 = snap(pp[-1][1] + 0.30)
B_S = B_Z + math.ceil((watch0 + 2 * BEAT - bar(B_Z)) / BAR)
synced("z2a", bar(B_Z), snap((pp[0][1] + pp[1][0]) / 2), "Z2a_pitch", pp[0][0], wipe_in=15, burn=True)
shot("z2b", snap((pp[0][1] + pp[1][0]) / 2), snap((pp[1][1] + pp[2][0]) / 2), "C0168", 40.0, mono=True, zoom=[1.0, 1.05])
shot("z2c", snap((pp[1][1] + pp[2][0]) / 2), watch0, "C0168", 70.0, mono=True, zoom=[1.0, 1.10], cx=0.42, cy=0.45)
shot("e4a", watch0, bar(B_S), "C0168", 193.85)                    # the stopwatch: 2:41
mus("instrumental", B_Z, B_S - B_Z, B_Z)

# ---------------------------------------------------------------- the sofa (14:04): friends, the pitch is ready, the podium
t = bar(B_S) + 0.20
sp = []
for key, text, who in [("S1_amigos", "Acho que o mais importante de tudo é que a gente, como um grupo de amigos, a gente manteve essa sinceridade entre nós.", "Nicolas"),
                       ("P1_refinar", "E a gente conseguiu refinar muito bem o pitch.", "Matheus"),
                       ("F_podio", "Eu acredito que a gente consiga almejar esse pódio aí.", "Nicolas")]:
    end = line(key, t, text, who)
    sp.append([t, end])
    t = end + GAP
STOP = snap(sp[-1][1] + 0.10)               # the music stops dead here (reverb wash)
c1_ = snap((sp[0][1] + sp[1][0]) / 2)
c2_ = snap((sp[1][1] + sp[2][0]) / 2)
s1a = snap(sp[0][0] + 3.15)
s1b = snap(sp[0][0] + 5.40)
synced("s1a", bar(B_S), s1a, "S1_amigos", sp[0][0], wipe_in=13, burn=True, timer=[0.0, 1.6])
shot("s1b", s1a, s1b, "C0162", 5.6, zoom=[1.0, 1.06])              # the four at work
shot("s1c", s1b, c1_, "C0140", 0.4, zoom=[1.0, 1.05])
synced("p1", c1_, c2_, "P1_refinar", sp[1][0], zoom=[1.3, 1.3], cx=0.42, cy=0.45)
synced("f1", c2_, STOP, "F_podio", sp[2][0])
mus("instrumental", B_S, 0, B_S, t1=STOP)

# ---------------------------------------------------------------- silence, the wait, the result
STARE_END = snap(STOP + 1.25)
shot("f2", STOP, STARE_END, "C0165", 19.45, zoom=[1.0, 1.10], cx=0.5, cy=0.4)
VOICE_AT = snap(STARE_END + 0.12)
DROP2 = snap(N("n_segundo", VOICE_AT, "E conquistamos o segundo lugar. Ficamos no pódio.") + 0.22)
shot("g0", STARE_END, DROP2, "polaroid", 0, fx="polaroid_develop")


def bar2(b):
    return snap(DROP2 + b * BAR)


# DROP 2: 2 bars, one photo per beat over its own blurred blow-up; then 6 bars of slower photos under the last narration
PH = ["assets/photos_extra/1794186868343.jpeg", "assets/photos/A6702165.JPG", "assets/photos/A6702150.JPG", "assets/photos/A6702172.JPG",
      "assets/photos/A6702157.JPG", "assets/photos/A6702168.JPG", "assets/photos_extra/1794186868238.jpeg", "assets/photos/A6702144.JPG",
      "assets/photos/A6702146.JPG"]
events["polaroids"] = [{"photo": PH[0], "at": STARE_END, "develop": [VOICE_AT, VOICE_AT + 1.6]}]
events["polaroids"] += [{"photo": PH[1 + i], "at": bar2(i / 4 * 1.0) if i else DROP2} for i in range(0, 8)]
for i, p in enumerate(events["polaroids"][1:]):
    p["at"] = snap(DROP2 + i * BEAT)                               # pa, pa, pa: 8 beats, every other one in black and white
    p["bw"] = i % 2 == 0
events["medal"] = [bar2(2), bar2(3.5)]                             # the medal is drawn, then pinned on the pile
events["polaroids"] += [{"photo": PH[k], "at": bar2(3.5 + j * 1.5)} for j, k in enumerate([1, 2, 6, 0])]
events["stamp"] = DROP2
N("n_fim", bar2(2) + 0.20, "Segundo lugar no Hackathon Saúde do HC. Entramos sem nome e sem dormir. Saímos com um produto de pé e um pódio. Foi o hackathon da minha vida. E a Consta está só começando.")
shot("g1", DROP2, bar2(9.5), "polaroid", 0, fx="polaroid_stack")
END = bar2(13.5)
shot("h1", bar2(9.5), END, "signature", 0, fx="signature")
music.append({"track": "official", "film": [DROP2, bar2(2)], "song": SONG_FIRST_BAR + 8 * BAR, "level": "full"})
music.append({"track": "instrumental", "film": [bar2(2), END], "song": SONG_FIRST_BAR - INSTR_OFFSET + 10 * BAR, "level": "mid"})
events["deadline"] = DEADLINE

# ---------------------------------------------------------------- sound cues (offsets mirror source/annotations.py)
T = {s["id"]: s["t"][0] for s in shots}
cues = []


def cue(sfx, at, gain=-14, **kw):
    cues.append({"sfx": sfx, "at": round(at, 3), "gain": gain, **kw})


for i in range(6):                                         # the burst: a shutter on every cut
    cue("shutter", T[f"b{i + 1}"], -3, pitch=[1.0, 1.06, 0.95, 1.03, 0.98, 1.05][i])
cue("spray", T["a1"] + 5.72, -9)                           # DÁ TEMPO.
cue("pencil2", T["c3"] + 2.4, -13)                         # "consta?"
cue("pencil", T["c3"] + 3.8, -13)                          # ...
cue("spray2", T["c3"] + 5.85, -10)                         # CONSTA.
cue("pencil", events["medal"][0], -9)
cue("pencil2", events["medal"][0] + 0.45, -10)
cue("flash", M0, -10)
cue("whoosh", bar(8) - 0.42, -9)
cue("sub", bar(8), -7)
cue("paper", bar(8), -7)
cue("pencil", T["c4"] + 0.25, -12)
for i in range(4):                                         # introductions: freeze, name
    f0 = bar(10 + i) + BEAT
    cue("shutter", f0, -5, pitch=[1.0, 0.95, 1.04, 0.98][i])
    cue("spray" if i % 2 == 0 else "spray2", f0 + 0.08, -8)
    cue("pencil2", f0 + 0.42, -14)
for s in shots:                                            # page turns, film burns, a shutter on every montage cut
    if s.get("wipe_in"):
        cue("paper", s["t"][0], -8)
    if s.get("burn"):
        cue("whoosh", s["t"][0] - 0.35, -12)
    if s["id"] in ("c3", "c5", "c6", "d1", "d2", "d2b", "d3", "d4", "d4b", "nt1", "nt2", "nt3", "nt4", "m2", "n1", "n2", "n3", "n4", "crowd", "crowd2", "door", "e5", "z2b", "z2c", "e4a", "s1b", "s1c", "p1", "f1", "f2"):
        cue("shutter", s["t"][0], -7, pitch=1.0 + 0.05 * ((len(s["id"]) + int(s["t"][0])) % 3 - 1))
cue("pencil2", T["m1"] + 1.6, -15)
cue("spray", T["e1"] + (e1_at - bar(B_E)) + 3.55, -11)     # 24H
cue("spray2", T["e5"] + 1.95, -11)                         # CONSTA.
cue("spray", T["z2a"] + 2.9, -12)                          # PITCH PERFEITO
cue("pencil2", T["z2b"] + 0.5, -15)
cue("pencil", T["e4a"] + 0.08, -13)
cue("pencil2", T["f2"] + 0.1, -12)
cue("paper", STARE_END, -8)                                # the first polaroid lands
cue("spray", DROP2, -6)                                    # 2º LUGAR
cue("sub", DROP2, -6)
for i, p in enumerate(events["polaroids"][1:]):
    cue("flash" if i < 8 else "shutter", p["at"], -6 if i < 8 else -11, pitch=0.94 + 0.03 * (i % 5))
cue("whoosh", bar2(9.5) - 0.4, -13)
events["cues"] = cues

plan = {"fps": FPS, "beat": BEAT, "bar": BAR, "T0": T0, "stop": STOP, "drop2": DROP2, "end": END,
        "acts": {"abertura": [0, M0], "título+nome": [M0, bar(8)], "drop 1": [bar(8), bar(16)], "noite": [bar(16), bar(19)],
                 "manhã": [bar(19), bar(B_E)], "prazo": [bar(B_E), bar(B_Z)], "Pedro": [bar(B_Z), bar(B_S)], "sofá": [bar(B_S), STOP],
                 "resultado": [STOP, bar2(9.5)], "marca": [bar2(9.5), END]},
        "shots": shots, "speech": speech, "narration": narration, "events": events, "music": music}
(ROOT / "artifacts/shots.json").write_text(json.dumps(plan, indent=1, ensure_ascii=False))

if __name__ == "__main__":
    for k, (a0, a1) in plan["acts"].items():
        print(f"{k:12s} {a0:6.2f} – {a1:6.2f}  ({a1 - a0:5.2f} s)")
    print(f"{len(shots)} shots, {len(speech)} lines, {len(narration)} narrations, end {END:.2f} s")
    v = sorted([(x["at"], x["at"] + x["src"][1] - x["src"][0], x["id"]) for x in speech] + [(x["at"], x["at"] + x["dur"], x["id"]) for x in narration])
    for (a0, a1, i), (b0, b1, j) in zip(v, v[1:]):
        if b0 < a1 + 0.05:
            print(f"  OVERLAP {i} ends {a1:.2f}, {j} starts {b0:.2f}")
