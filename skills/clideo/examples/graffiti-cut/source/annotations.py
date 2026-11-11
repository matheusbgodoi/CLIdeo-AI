"""Hand-drawn annotations per shot (window pixels, 1080x608). Each function draws one frame:
f(layer, draw, t, k, dur) with t = seconds into the shot, k = boil tick (12 per second), dur = shot length.

Anchors were read off gridded reference frames (source/gridshots.py -> review/grid*.jpg) and every pointing element
(arrow tip, loop) goes through `follow(x, y, t_ref)`, which the compositor replaces with its motion tracker, so the
mark stays on its target while the camera moves. Lettering only repeats words said in that shot; it states nothing new.
"""
import art

O, P, INK = art.ORANGE, art.PAPER, art.INK


def follow(x, y, t_ref=0.0):          # replaced by compose.follow
    return x, y


def on(t, at, dur=0.28):
    return max(0.0, min(1.0, (t - at) / dur))


def a1(lay, d, t, k, dur):                       # "Dá tempo." — the answer, sprayed
    art.spray_frame(lay, "DÁ TEMPO.", 790, 150, 96, t - 5.85, seed=3, rot=-5, drips=5, reveal=0.18)


def c2(lay, d, t, k, dur):                       # the mentors' question, in hand, pointing at them
    if t > 0.45:
        art.hand_text(lay, "vocês resolvem que dor?", 540, 22, 66, seed=200 + k, anchor="ma", progress=on(t, 0.45, 0.9))
    if t > 1.0:
        art.arrow(d, (840, 96), follow(700, 120, 0.6), seed=220 + k, bend=-0.3, progress=on(t, 1.0, 0.3), width=4, head=16)


def c3(lay, d, t, k, dur):                       # the name is born: a thought over Antonio's head, then his verdict
    if 2.35 < t < 5.75:
        x, y = follow(640, 215, 2.35)
        cx, cy = x + 45, max(62, y - 170)                 # straight above his head
        pop = on(t, 2.35, 0.2)
        art.stroke(d, art.loop_pts(cx, cy, 138 * pop, 50 * pop, turns=1.06), seed=300 + k, width=5, color=P)        # the bubble
        for j, (ox, oy, r) in enumerate([(4, 66, 11), (2, 92, 7)]):                                             # its tail, down to the head
            if pop > 0.6:
                art.stroke(d, art.loop_pts(cx + ox, cy + oy, r, r, turns=1.1, n=12), seed=310 + k + j, width=4, color=P, wobble=0.8)
        if t < 3.95:
            art.hand_text(lay, "consta?", cx, cy - 38, 60, seed=320 + k, color=O, anchor="ma", progress=on(t, 2.5, 0.35))
        else:                                                # …thinking: three dots, one after the other, on a loop
            n = 1 + int((t - 3.95) / 0.22) % 4
            for j in range(min(3, n)):
                art.stroke(d, art.loop_pts(cx - 44 + j * 44, cy, 9, 9, turns=1.3, n=12), seed=330 + k + j, width=8, color=O, wobble=0.9)
    art.spray_frame(lay, "CONSTA.", 250, 130, 92, t - 5.85, seed=5, rot=-6, drips=5, reveal=0.2)


def c4(lay, d, t, k, dur):                       # the wordmark on the laptop
    if t > 0.25:
        x, y = follow(690, 390, 0.5)
        art.stroke(d, art.loop_pts(x, y, 150, 135, start=-2.9), seed=400 + k, width=6, color=O, progress=on(t, 0.25, 0.3))


def e1(lay, d, t, k, dur):                       # "24 horas acordado e contando."
    art.spray_frame(lay, "24H", 870, 230, 136, t - 3.75, seed=4, rot=-5, drips=5)


def e2(lay, d, t, k, dur):                       # "O Antônio e o Matheus não dormiram nada."
    if t > 0.9:
        art.arrow(d, (470, 108), follow(335, 242, 1.0), seed=520 + k, bend=0.2, progress=on(t, 0.9, 0.25), width=4, head=16)
    if t > 1.6:
        art.arrow(d, (575, 108), follow(468, 200, 1.0), seed=540 + k, bend=0.2, progress=on(t, 1.6, 0.25), width=4, head=16)
    if t > 1.9:
        art.hand_text(lay, "não dormiram nada", 620, 22, 62, seed=500 + k, anchor="ma", progress=on(t, 1.9, 0.8))


def z1(lay, d, t, k, dur):                       # "O cabelo do cara é um boné, mano."
    if t > 0.3:
        art.hand_text(lay, "o cabelo do cara é um boné", 770, 70, 54, seed=560 + k, anchor="ma", progress=on(t, 0.3, 0.9))
    if t > 0.7:
        art.arrow(d, (560, 150), follow(410, 150, 0.3), seed=580 + k, bend=-0.2, progress=on(t, 0.7, 0.25), width=4, head=16)


def z2a(lay, d, t, k, dur):                      # "…como fazer o pitch perfeito"
    art.spray_frame(lay, "PITCH", 820, 110, 96, t - 2.9, seed=7, rot=-5, drips=4, reveal=0.16)
    art.spray_frame(lay, "PERFEITO", 820, 230, 80, t - 3.2, seed=8, rot=-5, drips=4, reveal=0.2)


def z2b(lay, d, t, k, dur):                      # "você fecha seus olhos"
    if t > 0.5:
        art.hand_text(lay, "fecha seus olhos", 815, 150, 60, seed=640 + k, anchor="ma", progress=on(t, 0.5, 0.6))
        art.sparkle(d, 960, 90, 22, seed=650 + k, width=4)


def z2c(lay, d, t, k, dur):                      # "…com cronômetro, de olho fechado."
    if t > 1.5:
        art.hand_text(lay, "cronômetro, de olho fechado", 790, 60, 50, seed=660 + k, anchor="ma", progress=on(t, 1.5, 1.2))


def e4a(lay, d, t, k, dur):                      # the stopwatch, while the phone is in frame
    if 0.08 < t < 0.62:
        x, y = follow(320, 215, 0.2)
        art.stroke(d, art.loop_pts(x, y, 95, 215), seed=700 + k, width=6, color=O, progress=on(t, 0.08, 0.22))


def m1(lay, d, t, k, dur):                       # "…a gente acabou virando aqui à noite"
    if t > 1.6:
        art.hand_text(lay, "virando a noite", 250, 60, 62, seed=760 + k, anchor="ma", progress=on(t, 1.6, 0.6))
        art.squiggle(d, 110, 390, 146, seed=770 + k, progress=on(t, 2.2, 0.25))


def e4(lay, d, t, k, dur):                       # "vai dar muito certo"
    if t > 1.7:
        art.spray_frame(lay, "VAI DAR CERTO", 540, 470, 84, t - 1.7, seed=12, rot=-3, drips=5, reveal=0.25)


def e3(lay, d, t, k, dur):                       # "O produto tá pronto."
    if t > 2.9:
        art.hand_text(lay, "o produto tá pronto", 235, 150, 58, seed=600 + k, anchor="ma", progress=on(t, 2.9, 0.45))
    if t > 3.3:
        art.check(d, 200, 290, 60, seed=620 + k, progress=on(t, 3.3, 0.2))


def z3(lay, d, t, k, dur):                       # "Se não der, só o post no LinkedIn."
    if t > 4.2:
        art.hand_text(lay, "só o post no LinkedIn", 590, 30, 58, seed=680 + k, anchor="ma", progress=on(t, 4.2, 0.7))
    if t > 4.9:
        art.squiggle(d, 420, 760, 112, seed=690 + k, progress=on(t, 4.9, 0.25))


def e5(lay, d, t, k, dur):                       # "…apresentar pra vocês a Consta."
    art.spray_frame(lay, "CONSTA.", 250, 250, 100, t - 1.75, seed=6, rot=-4, drips=4, reveal=0.16)


def f2(lay, d, t, k, dur):                       # the wait
    x, y = follow(540, 270, 0.3)
    art.rays(d, x, y, 255, 325, 15, seed=800 + k, arc=(3.4, 6.02), progress=on(t, 0.1, 0.25))


ART = {"a1": a1, "c2": c2, "c3": c3, "c4": c4, "e1": e1, "e2": e2, "z1": z1, "z2a": z2a, "z2b": z2b, "z2c": z2c,
       "e4a": e4a, "m1": m1, "e3": e3, "z3": z3, "e5": e5, "f2": f2}
