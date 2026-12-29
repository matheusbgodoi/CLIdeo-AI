"""Reads a score a person or an agent wrote by hand and turns it into timed notes. Every mistake is reported by part, section and bar.

Notes     D5:1 E5:.5 F#5 r:1       pitch and length in beats; a length stays valid until the next one; r is a rest
          [D3 F3 A3]:2             a chord
          D5:4 | -:2               a hold: two more beats of the same note, for ties over a bar line
          (D5:1 E5 F5)             a slur: one bow, one breath, joined tones
          D5. D5> D5_ D5*          short, accented, full length, left ringing; marks can be combined: D5.>:1
          pp p mp mf f ff          dynamics; a lone < or > moves gradually to the next dynamic: p < f
          ,                        a breath: the phrase ends here
          {D4:1 A4 D5 A4}x3        repeats
          /pizz                    another articulation of the same instrument from here on
          |                        a bar line, checked against the meter
"""

import re
from fractions import Fraction

import numpy as np

from bank import STEPS

DYNAMICS = {"ppp": 0.08, "pp": 0.18, "p": 0.31, "mp": 0.44, "mf": 0.58, "f": 0.75, "ff": 0.9, "fff": 1.0}
TOKEN = re.compile(r"\[[^\]]*\][^\s(){}|,]*|\}x\d+|[(){}|,]|[^\s(){}|\[\],]+")
NOTE = re.compile(r"(?P<pitch>[A-G](?:##|bb|#|b)?-?\d|\[[^\]]*\]|r|-)(?P<marks>[.>_*]*)(?::(?P<length>[\d./]+)(?P<late>[>_*]*))?")
REFERENCE = re.compile(r"@(?P<name>[^+\s-][^+\s]*?)(?P<shift>[+-]\d+)?")
SCORE_KEYS = {
    "title", "tempo", "meter", "start", "duration", "tail", "seed", "human", "swing", "room", "wet", "impulse",
    "hits", "speech", "stepBack", "sections", "parts", "master", "about",
}
PART_KEYS = {
    "name", "instrument", "play", "level", "seat", "ring", "strum", "grid", "notes", "beats", "bright", "about",
}


class ScoreError(ValueError):
    pass


def fail(where, message):
    raise ScoreError(f"{where}: {message}" if where else message)


def number(value, low, high, where, name):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= value <= high:
        fail(where, f"{name} must be a number from {low} to {high}, got {value!r}")
    return float(value)


def only_known(item, known, where):
    if not isinstance(item, dict):
        fail(where, "expected an object")
    unknown = sorted(set(item) - known)
    if unknown:
        fail(where, f"unknown field {', '.join(unknown)}; known: {', '.join(sorted(known))}")


def midi(text, where):
    m = re.fullmatch(r"([A-G])(##|bb|#|b)?(-?\d)", text)
    if not m:
        fail(where, f"{text!r} is not a note; write C4, F#3 or Bb5")
    shift = {"#": 1, "##": 2, "b": -1, "bb": -2, None: 0}[m[2]]
    return STEPS[m[1]] + shift + 12 * (int(m[3]) + 1)


def beats(text, where):
    try:
        value = Fraction(text)
    except (ValueError, ZeroDivisionError):
        fail(where, f"{text!r} is not a length in beats; write 1, 0.5 or 1/3")
    if value <= 0:
        fail(where, "a length must be above zero")
    return value


# ---------------------------------------------------------------- time


class Clock:
    """Beats to seconds. The tempo gives the shape; the hits bend it so that their beats land exactly on their seconds."""

    def __init__(self, tempo, start, hits, last_beat):
        points = [[0, tempo]] if isinstance(tempo, (int, float)) and not isinstance(tempo, bool) else tempo
        if not isinstance(points, list) or not points or points[0][0] != 0:
            fail("tempo", "give a number, or a list of [beat, bpm] that starts at beat 0")
        for i, point in enumerate(points):
            if not isinstance(point, list) or len(point) != 2 or (i and point[0] <= points[i - 1][0]):
                fail("tempo", "points are [beat, bpm] in rising order")
            number(point[1], 20, 300, "tempo", "bpm")
        self.last = float(max(last_beat, 1)) + 64
        self.grid = np.linspace(0, self.last, int(self.last * 48) + 1)
        bpm = np.interp(self.grid, [p[0] for p in points], [p[1] for p in points])
        step = np.diff(self.grid) * 60 / ((bpm[1:] + bpm[:-1]) / 2)
        plain = start + np.concatenate([[0], np.cumsum(step)])
        knots = [(0.0, 0.0)] if all(h["beat"] > 0 for h in hits) else []
        knots += [(h["beat"], h["second"] - float(np.interp(h["beat"], self.grid, plain))) for h in hits]
        self.hits = [h["second"] for h in hits]
        self.curve = plain + monotone([k[0] for k in knots], [k[1] for k in knots], self.grid)
        change = np.diff(self.curve) / np.diff(self.grid)
        if change.min() <= 0:
            fail("hits", "two hits are in the wrong order or too close for the beats between them")
        inside = self.grid[1:] <= max(last_beat, 1)
        self.stretch = (change / (np.diff(plain) / np.diff(self.grid)))[inside]
        self.bpm = (60 / change)[inside]
        if self.stretch.max() > 1.45 or self.stretch.min() < 0.69:
            fail("hits", f"the tempo would run from {self.bpm.min():.0f} to {self.bpm.max():.0f} bpm. {self.advice(start, hits)}")

    def advice(self, start, hits):
        """The tempo every stretch between hits asks for."""
        at, now, needed = 0.0, start, []
        for hit in hits:
            if hit["beat"] > at:
                needed.append(f"beats {at:g} to {hit['beat']:g} need {60 * (hit['beat'] - at) / max(1e-3, hit['second'] - now):.0f} bpm")
            at, now = hit["beat"], hit["second"]
        return f"Change the tempo or the bars before a hit: {', '.join(needed)}"

    def seconds(self, beat):
        """Exact on the hits: the grid is fine, and between its points time is a straight line."""
        return float(np.interp(float(beat), self.grid, self.curve))


def monotone(x, y, at):
    """Smooth curve through the points without overshoot (Fritsch and Carlson), constant outside them.

    Its ends keep the slope of their stretch, so one hit changes the tempo before it evenly instead of making it swell and sink.
    """
    x, y = np.asarray(x, dtype=float), np.asarray(y, dtype=float)
    if len(x) == 1:
        return np.full(len(at), y[0])
    width, rise = np.diff(x), np.diff(y)
    slope = rise / width
    tangent = np.zeros(len(x))
    tangent[0], tangent[-1] = slope[0], slope[-1]
    for i in range(1, len(x) - 1):
        if slope[i - 1] * slope[i] > 0:
            tangent[i] = 2 * slope[i - 1] * slope[i] / (slope[i - 1] + slope[i])
    i = np.clip(np.searchsorted(x, at, "right") - 1, 0, len(width) - 1)
    u = np.clip((at - x[i]) / width[i], 0, 1)
    return (
        y[i] * (1 + 2 * u) * (1 - u) ** 2
        + tangent[i] * width[i] * u * (1 - u) ** 2
        + y[i + 1] * u**2 * (3 - 2 * u)
        + tangent[i + 1] * width[i] * u**2 * (u - 1)
    )


def swung(beat, swing):
    """Moves the second half of every beat later: 0 is straight, 1 is a triplet feel."""
    whole = int(beat // 1)
    part = float(beat - whole)
    half = 0.5 + swing / 6
    return whole + (part * half / 0.5 if part <= 0.5 else half + (part - 0.5) * (1 - half) / 0.5)


# ---------------------------------------------------------------- notes


class Dynamics:
    """The written dynamics of a part as one curve of force over beats."""

    def __init__(self):
        self.points = [(0.0, DYNAMICS["mf"])]
        self.moving = False

    def mark(self, beat, name):
        beat = float(beat)
        if not self.moving:
            self.points.append((beat - 1e-6, self.points[-1][1]))
        self.points.append((beat, DYNAMICS[name]))
        self.moving = False

    def move(self, beat):
        self.points.append((float(beat), self.points[-1][1]))
        self.moving = True

    def at(self, beat):
        return float(np.interp(float(beat), [p[0] for p in self.points], [p[1] for p in self.points]))


def expand(tokens, where):
    """Writes out {...}x3."""
    out, open_at = [], None
    for token in tokens:
        if token == "{":
            if open_at is not None:
                fail(where, "repeats cannot be nested")
            open_at = len(out)
        elif token.startswith("}"):
            if open_at is None or token == "}":
                fail(where, "a repeat looks like {D4:1 E4}x2")
            passage = out[open_at:]
            out += passage * (int(token[2:]) - 1)
            open_at = None
        else:
            out.append(token)
    if open_at is not None:
        fail(where, "a { is never closed")
    return out


def read_passage(text, start, total, meter, shift, dynamics, where):
    """One section of one part. Returns its notes with beats counted from the start of the piece."""
    leftovers = TOKEN.sub("", text).strip()
    if leftovers:
        fail(where, f"cannot read {leftovers[:20]!r}")
    at, length, slur, joined, play = Fraction(0), Fraction(1), False, False, None
    notes, last, bar, bar_start = [], None, 1, Fraction(0)
    for token in expand(TOKEN.findall(text), where):
        here = f"{where}, bar {bar}"
        if token == "|":
            if at - bar_start != meter:
                fail(here, f"has {float(at - bar_start):g} beats, the meter asks for {float(meter):g}")
            bar, bar_start = bar + 1, at
        elif token == "(":
            if slur:
                fail(here, "a slur is already open")
            slur, joined = True, False
        elif token == ")":
            if not slur:
                fail(here, "a slur closes that never opened")
            slur, joined = False, False
        elif token == ",":
            if last:
                last["breath"] = True
        elif token in ("<", ">"):
            dynamics.move(start + at)
        elif token in DYNAMICS:
            dynamics.mark(start + at, token)
        elif token.startswith("/") and len(token) > 1:
            play = token[1:]
        else:
            m = NOTE.fullmatch(token)
            if not m:
                fail(here, f"cannot read {token!r}")
            if m["length"]:
                length = beats(m["length"], here)
            pitch, marks = m["pitch"], m["marks"] + (m["late"] or "")
            if pitch == "-":
                if last is None or last["beat"] + last["length"] != start + at:
                    fail(here, "a hold (-) needs a note right before it")
                last["length"] += length
            elif pitch == "r":
                joined, last = False, None
            else:
                tones = pitch[1:-1].split() if pitch.startswith("[") else [pitch]
                if not tones:
                    fail(here, "an empty chord")
                last = dict(
                    beat=start + at, length=length, pitches=sorted(midi(t, here) + shift for t in tones), slurred=joined, slur=slur,
                    short="." in marks, accent=">" in marks, full="_" in marks, free="*" in marks, play=play, breath=False, where=here,
                )
                notes.append(last)
                joined = slur
            at += length
    if slur:
        fail(where, "a slur is never closed")
    if at != total:
        fail(where, f"has {float(at):g} beats, the section has {float(total):g}")
    return notes


def passage_of(passages, name, where, depth=0):
    """The text of a section, following references such as @A+5 (section A, five semitones up)."""
    text = passages[name]
    if isinstance(text, list):
        text = " ".join(text)
    if not isinstance(text, str):
        fail(where, "write the notes as text")
    m = REFERENCE.fullmatch(text.strip())
    if not m:
        return text, 0
    if m["name"] not in passages or depth > 8:
        fail(where, f"@{m['name']} points to a section this part does not play")
    source, shift = passage_of(passages, m["name"], where, depth + 1)
    return source, shift + int(m["shift"] or 0)


# ---------------------------------------------------------------- drums


STROKES = {"X": 0.2, "x": 0.0, "o": -0.2}


def read_pattern(pattern, start, total, grid, where):
    """x...X.o. with one character per grid step, repeated until the section is full."""
    if not isinstance(pattern, str):
        fail(where, "write a pattern such as x...X.o.")
    steps = re.sub(r"[\s|]", "", pattern)
    if not steps or set(steps) - set("Xxo.-"):
        fail(where, "a pattern uses X (accent), x, o (soft) and . (rest)")
    room = total / grid
    if room % len(steps):
        fail(where, f"{len(steps)} steps do not fill {float(room):g} steps a whole number of times")
    return [(start + i * grid, STROKES[steps[i % len(steps)]]) for i in range(int(room)) if steps[i % len(steps)] in STROKES]


def read_drums(passages, name, start, total, grid, where, depth=0):
    passage = passages[name]
    if isinstance(passage, str):
        m = REFERENCE.fullmatch(passage.strip())
        if not m or m["shift"] or m["name"] not in passages or depth > 8:
            fail(where, "give strokes with patterns, or @NAME of another section of this part")
        return read_drums(passages, m["name"], start, total, grid, where, depth + 1)
    if not isinstance(passage, dict):
        fail(where, "give strokes with patterns: {\"hit\": \"x...X...\"}")
    words = str(passage.get("dyn", "mf")).split()
    if not words or words[0] not in DYNAMICS or (len(words) > 1 and (len(words) != 3 or words[1] not in "<>" or words[2] not in DYNAMICS)):
        fail(where, "dyn is a dynamic (mf) or a change (p < f)")
    first, final = DYNAMICS[words[0]], DYNAMICS[words[-1]]
    notes = []
    for stroke, pattern in passage.items():
        if stroke == "dyn":
            continue
        for beat, accent in read_pattern(pattern, start, total, grid, f"{where}, {stroke}"):
            force = first + (final - first) * float((beat - start) / total) + accent
            notes.append(dict(beat=beat, stroke=stroke, force=float(np.clip(force, 0.05, 1.0)), where=where))
    return sorted(notes, key=lambda n: n["beat"])


# ---------------------------------------------------------------- the whole score


def read_sections(score, meter):
    sections, at = [], Fraction(0)
    listed = score.get("sections")
    if not isinstance(listed, list) or not listed:
        fail("sections", "list the form, for example [{\"name\": \"A\", \"bars\": 4}]")
    for item in listed:
        only_known(item, {"name", "bars", "beats", "about"}, "sections")
        name = item.get("name")
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*", name) or any(s["name"] == name for s in sections):
            fail("sections", f"{name!r}: give every section its own name in letters and digits")
        if ("bars" in item) == ("beats" in item):
            fail(f"section {name}", "give bars or beats")
        given = item.get("bars", item.get("beats"))
        number(given, 0.25, 2000, f"section {name}", "length")
        length = Fraction(str(given)) * (meter if "bars" in item else 1)
        sections.append(dict(name=name, start=at, length=length))
        at += length
    return sections, at


def beat_of(place, sections, meter, where):
    """A beat number from the start, or SECTION:BAR or SECTION:BAR:BEAT counted from one, as in B:3:2."""
    if isinstance(place, (int, float)) and not isinstance(place, bool):
        return float(place)
    m = re.fullmatch(r"([A-Za-z][A-Za-z0-9_]*):(\d+)(?::([\d.]+))?", str(place))
    section = m and next((s for s in sections if s["name"] == m[1]), None)
    if not section:
        fail(where, f"{place!r} is not a beat; write a number or SECTION:BAR:BEAT")
    return float(section["start"] + (int(m[2]) - 1) * meter + Fraction(m[3] or "1") - 1)


def read_hits(score, sections, meter):
    hits = []
    for i, item in enumerate(score.get("hits", [])):
        where = f"hit {i + 1}"
        only_known(item, {"beat", "second", "name"}, where)
        if "beat" not in item or "second" not in item:
            fail(where, "needs beat and second")
        beat = beat_of(item["beat"], sections, meter, where)
        hits.append(dict(beat=beat, second=number(item["second"], 0, 7200, where, "second"), name=item.get("name", where)))
    return sorted(hits, key=lambda h: h["beat"])


def read_speech(score):
    windows = []
    for item in score.get("speech", []):
        if not isinstance(item, list) or len(item) != 2 or not 0 <= item[0] < item[1]:
            fail("speech", "windows are [start, end] in seconds")
        windows.append((float(item[0]), float(item[1])))
    return sorted(windows)


def read_part(part, i, sections, meter):
    where = f"part {i + 1}"
    only_known(part, PART_KEYS, where)
    if not isinstance(part.get("instrument"), str):
        fail(where, "name an instrument")
    name = part.get("name", part["instrument"])
    if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _-]*", name):
        fail(where, "a name uses letters, digits, spaces, - and _")
    where = f"part {name}"
    if ("notes" in part) == ("beats" in part):
        fail(where, "give notes, or beats for a drum")
    passages = part.get("notes", part.get("beats"))
    if not isinstance(passages, dict) or not passages:
        fail(where, "write one passage per section it plays in")
    strangers = sorted(set(passages) - {s["name"] for s in sections})
    if strangers:
        fail(where, f"no section called {', '.join(strangers)}")
    seat = part.get("seat")
    if seat is not None and (not isinstance(seat, list) or len(seat) != 2):
        fail(where, "seat is [metres to the right, metres away]")
    if seat:
        number(seat[0], -8, 8, where, "seat, metres to the right")
        number(seat[1], 1, 14, where, "seat, metres away")
    if part.get("ring", "held") not in ("held", "bar", "free"):
        fail(where, "ring is held (damped after its length), bar (until the next bar) or free")
    grid = beats(str(part.get("grid", "1/4")), where)
    dynamics, notes = Dynamics(), []
    for section in sections:
        if section["name"] not in passages:
            continue
        here = f"{where}, section {section['name']}"
        if "beats" in part:
            notes += read_drums(passages, section["name"], section["start"], section["length"], grid, here)
        else:
            text, shift = passage_of(passages, section["name"], here)
            notes += read_passage(text, section["start"], section["length"], meter, shift, dynamics, here)
    if not notes:
        fail(where, "never plays")
    return dict(
        name=name, instrument=part["instrument"], play=part.get("play"), seat=seat, drum="beats" in part,
        level=number(part.get("level", 0), -40, 20, where, "level"), ring=part.get("ring"),
        strum=number(part.get("strum", 0), 0, 1, where, "strum"), bright=number(part.get("bright", 0), -9, 9, where, "bright"),
        notes=notes, dynamics=dynamics,
    )


def read_score(score):
    """Checks everything that can be checked without the instruments."""
    only_known(score, SCORE_KEYS, "score")
    meter = Fraction(str(number(score.get("meter", 4), 1, 16, "score", "meter")))
    sections, last = read_sections(score, meter)
    hits = read_hits(score, sections, meter)
    clock = Clock(score.get("tempo", 96), number(score.get("start", 0.1), 0, 600, "score", "start"), hits, last)
    listed = score.get("parts")
    if not isinstance(listed, list) or not listed:
        fail("parts", "list the players")
    parts = [read_part(part, i, sections, meter) for i, part in enumerate(listed)]
    names = [p["name"] for p in parts]
    if len(set(names)) < len(names):
        fail("parts", "two parts share a name")
    tail = number(score.get("tail", 3), 0, 20, "score", "tail")
    duration = number(score.get("duration", clock.seconds(last) + tail), 0.5, 1200, "score", "duration")
    if hits and hits[-1]["second"] > duration:
        fail("hits", "a hit falls after the end")
    room = score.get("room", "room")
    if room not in ("dry", "studio", "room", "hall"):
        fail("room", "choose dry, studio, room or hall")
    master = score.get("master", {})
    only_known(master, {"lufs", "peak", "limit"}, "master")
    return dict(
        title=str(score.get("title", "untitled")), seed=int(number(score.get("seed", 1), 0, 2**31, "score", "seed")),
        meter=meter, sections=sections, last=last, hits=hits, clock=clock, parts=parts, duration=duration, tail=tail,
        human=number(score.get("human", 1), 0, 3, "score", "human"), swing=number(score.get("swing", 0), 0, 1, "score", "swing"),
        speech=read_speech(score), step_back=number(score.get("stepBack", 2.5), 0, 3, "score", "stepBack"),
        room=room, wet=number(score.get("wet", 0), -20, 12, "score", "wet"), impulse=score.get("impulse"), master=master,
    )
