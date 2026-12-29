"""The players: recorded notes put together the way a person plays them.

A held part is one continuous sound per voice. A tongued note keeps the real attack of its recording, slurred notes are joined
inside the steady parts of two recordings with their waves lined up, a note longer than its recording goes back inside the
steady part, and the end of a phrase uses the recorded release. A struck part takes a string or key per note, by force, and damps it.
Loudness follows the written force and the shape of the phrase; the tone gets brighter with force.
"""

from functools import lru_cache

import numpy as np

from bank import note_name
from dsp import SR, easing, envelope, filtered, gain, high_pass, read, repitch, rise, slow_noise, smooth
from notation import ScoreError, swung

REACH = 5  # semitones a recording may be moved while another one is nearer
EDGE = 3  # semitones allowed beyond the lowest and highest recording
DRUM_LEVEL = -8.0  # dB: a short stroke measures quiet but its attack is heard, so drums sit lower at level 0
RINGING = {"harp", "folkharp", "marimba", "vibraphone", "xylophone", "glockenspiel", "chimes", "kalimba", "timpani", "strumstick"}
BOWED = {"violin", "violins", "violas", "cellos", "bass"}


def level_of(force):
    """Written force to loudness in dB: about 16 dB from pp to ff, which still reads on a phone."""
    return 22 * np.asarray(force, dtype=float) - 22


# ---------------------------------------------------------------- time as people keep it


class Feel:
    """Players drift together and a little apart. The curves are slow, and they close up on every hit, so hits stay exact."""

    def __init__(self, seed, duration, hits, human):
        self.rate = 4
        self.hits = np.array(hits, dtype=float)
        self.human = human
        self.duration = duration
        self.seed = seed
        self.together = 0.007 * slow_noise(np.random.default_rng([seed, 1]), duration + 4, self.rate)

    def player(self, i):
        rng = np.random.default_rng([self.seed, 2, i])
        lean = rng.uniform(-0.003, 0.003)
        own = lean + 0.0035 * slow_noise(rng, self.duration + 4, self.rate)
        curve = self.human * np.clip(self.together[: len(own)] + own, -0.022, 0.022)
        axis = np.arange(len(curve)) / self.rate

        def moved(second):
            near = np.abs(self.hits - second).min() if len(self.hits) else 9.0
            return second + float(np.interp(second, axis, curve)) * float(easing(near / 0.8))

        return moved


# ---------------------------------------------------------------- choosing recordings


class Instrument:
    def __init__(self, bank):
        self.name = bank["name"]
        self.seat = bank["seat"]
        self.articulations = bank["articulations"]
        self.load = lru_cache(maxsize=12)(lambda path: read(path).astype(np.float32))
        self.tone = lru_cache(maxsize=12)(self._tone)

    def rows(self, play, where):
        if play not in self.articulations:
            raise ScoreError(f"{where}: {self.name} has no /{play}; it has {', '.join(self.articulations)}")
        return self.articulations[play]

    def range(self, play):
        notes = [row["midi"] for row in self.articulations[play]]
        return round(min(notes)) - EDGE, round(max(notes)) + EDGE

    def _tone(self, path, ratio, start, end):
        """Part of a recording at another pitch, two columns, without its constant offset."""
        x = self.load(path)[start:end].astype(np.float64)
        x = np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x
        return repitch(x - x.mean(0), ratio)


class Chooser:
    """The nearest note and force, never the recording that was just heard when another one is within reach."""

    def __init__(self, rng):
        self.rng = rng
        self.age = {}
        self.count = 0
        self.previous = set()
        self.current = set()

    def next_event(self):
        self.previous, self.current = self.current, set()
        self.count += 1

    def pick(self, rows, force, midi=None, seconds=0.0):
        def cost(row):
            total = 9 * abs(row["force"] - force) + 0.12 * max(0, 36 - row["clean"])
            if midi is not None:
                shift = abs(row["midi"] - midi)
                total += shift + 3 * max(0, shift - REACH) + 10 * max(0, row["wander"] - 0.12)
            if "steady" in row:
                total += 0.6 * max(0, min(seconds, 3) - (row["steady"][1] - row["steady"][0]) / SR)
            total += 2.0 / (1 + self.count - self.age.get(row["path"], -50))
            return total + 0.05 * self.rng.random()

        heard = self.previous | self.current
        fresh = [row for row in rows if row["path"] not in heard]
        if midi is not None:
            fresh = [row for row in fresh if abs(row["midi"] - midi) <= REACH + 2]
        row = min(fresh or rows, key=cost)
        self.age[row["path"]] = self.count
        self.current.add(row["path"])
        return row


# ---------------------------------------------------------------- joining sounds


def likeness(a, b):
    return float((a * b).sum() / (np.sqrt((a**2).sum() * (b**2).sum()) + 1e-12))


def best_offset(source, wanted, first, last):
    """Where in source[first:last] the wave runs most like the wanted stretch."""
    n = len(wanted)
    last = min(last, len(source) - n)
    if last <= first:
        return max(0, min(first, len(source) - n))
    region = source[first : last + n]
    size = 1 << int(np.ceil(np.log2(len(region) + n)))
    product = np.fft.irfft(np.fft.rfft(region, size) * np.conj(np.fft.rfft(wanted, size)), size)[: last - first + 1]
    power = np.concatenate([[0.0], np.cumsum(region**2)])
    energy = power[n:] - power[:-n]
    return first + int(np.argmax(product / np.sqrt(energy[: len(product)] + 1e-9)))


def join(before, after):
    """Crossfade of two equal stretches that keeps the loudness even, whatever their waves have in common."""
    n = len(before)
    up = rise(n)[:, None]
    down = up[::-1]
    shared = np.clip(likeness(before, after), -0.3, 1.0)
    return (before * down + after * up) / np.sqrt(up**2 + down**2 + 2 * shared * up * down)


class Tone:
    """One recording at the pitch of one note, evened out, able to last as long as needed."""

    def __init__(self, instrument, row, midi):
        self.ratio = 2 ** ((midi - row["midi"]) / 12)
        place = lambda sample, origin: int(round((sample - origin) / self.ratio))
        first = max(0, row["onset"] - SR // 50)
        last = min(row["steady"][1], row["steady"][0] + 9 * SR)
        self.x = instrument.tone(row["path"], self.ratio, first, min(row["samples"], last + SR // 10))
        self.beat = place(row["beat"], first)
        self.steady = (place(row["steady"][0], first), min(place(last, first), len(self.x) - 64))
        tail_from = max(first, row["release"] - SR // 4)
        self.tail = instrument.tone(row["path"], self.ratio, tail_from, min(row["samples"], row["release"] + SR))
        self.release = min(place(row["release"], tail_from), len(self.tail) - 64)
        self.gain = gain(-row["level"])
        self.even()
        self.mono = self.x.mean(1)

    def even(self):
        """Ride the fader over the steady part, so that the phrase decides the loudness and not the recording session."""
        a, b = self.steady
        hop = SR // 100
        level = smooth(envelope(self.x.mean(1)[a:b], hop, SR // 12), 15)
        if len(level) < 4:
            return
        ride = np.clip((np.median(level) / np.maximum(level, 1e-9)) ** 0.75, 0.4, 2.5)
        at = a + np.arange(len(level)) * hop
        self.x = self.x * np.interp(np.arange(len(self.x)), at, ride)[:, None]
        self.tail = self.tail * ride[-1]

    def body(self, start, n, rng):
        """n samples from start; when the steady part runs out it goes back inside, at a place where the wave matches."""
        a, b = self.steady
        out = self.x[start : max(b, start + 1)][:n]
        width = min(int(0.09 * SR), (b - a) // 4)
        loops = 0
        while len(out) < n:
            wanted = out[-width:]
            room = b - a - 3 * width
            first = a + int(rng.uniform(0, 0.35) * max(0, room))
            found = best_offset(self.mono, wanted.mean(1), first, a + max(1, int(0.7 * room)))
            more = self.x[found:b]
            seam = join(wanted, more[:width])
            out = np.concatenate([out[:-width], seam, more[width:]])
            loops += 1
        return out[:n].copy(), loops

    def finish(self, y, seconds):
        """Replaces the end of y by the recorded release, lined up; the tone ends where y ended."""
        width = min(int(0.05 * SR), len(y) // 2, self.release // 2)
        if width < 32:
            return y
        wanted = y[-width:]
        start = best_offset(self.tail.mean(1), wanted.mean(1), max(0, self.release - 2 * width), self.release - width)
        after = self.tail[start : start + width + int(seconds * SR)]
        if len(after) <= width:
            return y
        after = after.copy()
        level = np.sqrt((wanted**2).mean() / ((after[:width] ** 2).mean() + 1e-12))
        after *= min(level, 2.0)
        after[width:] *= (rise(len(after) - width)[::-1] ** 1.5)[:, None]
        return np.concatenate([y[:-width], join(wanted, after[:width]), after[width:]])


def coloured(y, frequency, decibel_curve):
    """Raises or lowers the upper partials by a curve in dB over the note."""
    if np.abs(decibel_curve).max() < 0.3:
        return y
    upper = filtered(y, high_pass(max(1200.0, 3 * frequency), 1))
    curve = np.interp(np.arange(len(y)), np.linspace(0, len(y) - 1, len(decibel_curve)), gain(decibel_curve) - 1)
    return y + upper * curve[:, None]


def hertz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


# ---------------------------------------------------------------- one part


class Player:
    """Plays part number i of a piece (as notation.read_score returns it) on one instrument."""

    def __init__(self, piece, i, instrument, feel, samples):
        self.piece, self.part, self.instrument = piece, piece["parts"][i], instrument
        self.clock, self.meter, self.moved = piece["clock"], float(piece["meter"]), feel.player(i)
        self.rng = np.random.default_rng([piece["seed"], 3, i])
        self.out = np.zeros((samples, 2))
        self.log = []
        self.loops = 0
        self.fallback = self.part["play"] or next(iter(instrument.articulations))
        self.wander = 0.03 * slow_noise(self.rng, samples / SR + 4, 2)

    def time(self, beat):
        return self.moved(self.clock.seconds(swung(beat, self.piece["swing"])))

    def add(self, y, at):
        at = int(round(at))
        skip = max(0, -at)
        at = max(0, at)
        n = min(len(y) - skip, len(self.out) - at)
        if n > 0:
            self.out[at : at + n] += y[skip : skip + n]

    def note(self, second, row, force, midi=None, **more):
        entry = dict(second=round(second, 5), file=row["path"], force=round(float(force), 3), **more)
        if midi is not None:
            entry.update(midi=midi, moved=round(midi - row["midi"], 3))
        self.log.append(entry)

    def play(self):
        if self.part["drum"]:
            self.drums()
        else:
            held, struck = [], []
            for event in self.shaped(self.part["notes"]):
                (held if event["rows"][0]["kind"] == "held" else struck).append(event)
            self.strike(struck)
            voices = self.voices(held)
            self.cast(voices)
            for voice in voices:
                self.line(voice)
        self.log.sort(key=lambda entry: entry["second"])
        return self.out

    # -------- reading the page

    def articulation(self, event):
        play = event["play"] or self.fallback
        if event["short"] and event["play"] is None and "stac" in self.instrument.articulations:
            play = "stac"
        rows = self.instrument.rows(play, event["where"])
        if rows[0]["kind"] == "drum":
            raise ScoreError(f"{event['where']}: {self.instrument.name} has no notes; write beats")
        low, high = self.instrument.range(play)
        for midi in event["pitches"]:
            if not low <= midi <= high:
                raise ScoreError(
                    f"{event['where']}: {note_name(midi)} is outside {self.instrument.name} /{play}, {note_name(low)} to {note_name(high)}"
                )
        return rows

    def shaped(self, notes):
        """Adds seconds, force and phrase to the written notes."""
        events, phrase = [], []
        dynamics = self.part["dynamics"]

        def close():
            for i, event in enumerate(phrase):
                arch = 0.05 * np.sin(np.pi * (i + 0.7) / (len(phrase) + 0.4)) if len(phrase) > 2 else 0
                for key in ("force", "force_end"):
                    event[key] = float(np.clip(event[key] + arch, 0.05, 1.0))
            phrase.clear()

        for i, written in enumerate(notes):
            event = dict(written, rows=self.articulation(written))
            begin, end = written["beat"], written["beat"] + written["length"]
            event["second"], event["until"] = self.time(begin), self.time(end)
            weight = 0.03 if begin % self.meter == 0 else 0.0 if begin % 1 == 0 else -0.03
            weight += float(np.interp(event["second"] * 2, np.arange(len(self.wander)), self.wander))
            weight += 0.14 if written["accent"] else 0
            event["force"] = dynamics.at(begin) + weight
            event["force_end"] = dynamics.at(end - 1e-4 if end > begin else end) + weight * 0.7
            follower = notes[i + 1] if i + 1 < len(notes) else None
            event["last"] = written["breath"] or follower is None or follower["beat"] > end
            events.append(event)
            phrase.append(event)
            if event["last"]:
                close()
        close()
        return events

    # -------- strings that are struck or plucked, keys, bars

    def strike(self, events):
        chooser = Chooser(self.rng)
        ring = self.part["ring"] or ("free" if self.instrument.name in RINGING else None)
        planned = []
        for event in events:
            spread = self.part["strum"] / max(1, len(event["pitches"]) - 1)
            for k, midi in enumerate(event["pitches"]):
                planned.append((event["second"] + k * spread, midi, event))
        for i, (second, midi, event) in enumerate(planned):
            if not i or planned[i - 1][2] is not event:
                chooser.next_event()
            row = chooser.pick(event["rows"], event["force"], midi)
            until, damp = self.ringing(event, ring, second)
            again = next((s for s, m, _ in planned[i + 1 :] if m == midi and s > second), None)
            if again is not None and again < until:
                until, damp = again, 0.05
            self.struck(second, midi, event["force"], row, until - second, damp)

    def ringing(self, event, ring, second):
        """When the sound is stopped by hand, and how fast."""
        if event["short"]:
            return second + max(0.09, 0.42 * (event["until"] - second)), 0.07
        if event["free"] or ring == "free" or (ring is None and event["rows"][0]["samples"] < 2 * SR):
            return second + 9.0, 0.6
        if ring == "bar":
            bar = float(event["beat"]) // self.meter + 1
            return max(event["until"], self.time(bar * self.meter)), 0.16
        return event["until"], 0.12

    def struck(self, second, midi, force, row, seconds, damp):
        ratio = 2 ** ((midi - row["midi"]) / 12)
        first = max(0, row["onset"] - SR // 200)
        wanted = int((seconds + damp) * SR * ratio) + (row["beat"] - first)
        last = min(row["ends"], first + wanted)
        # a whole second at a time, so that equal notes share one transposition
        block = min(row["ends"], first + int(np.ceil((last - first) / SR)) * SR)
        y = self.instrument.tone(row["path"], ratio, first, block)[: int((last - first) / ratio)].copy()
        before = (row["beat"] - first) / ratio
        lead = min(len(y), int(0.002 * SR))
        y[:lead] *= rise(lead)[:, None]
        fade = min(len(y), int((damp if last < row["ends"] else min(0.4, 0.3 * len(y) / SR)) * SR))
        y[len(y) - fade :] *= (rise(fade)[::-1] ** 2)[:, None]
        y *= gain(level_of(force) - row["level"])
        bright = np.clip(14 * (force - row["force"]), -6, 6) + self.part["bright"]
        y = coloured(y, hertz(midi), np.full(2, bright))
        self.add(y, second * SR - before)
        self.note(second, row, force, midi)

    # -------- drums

    def stroke_rows(self, stroke, where):
        rows = [row for part in self.instrument.articulations.values() for row in part if row["kind"] == "drum"]
        if not rows:
            raise ScoreError(f"{where}: {self.instrument.name} is not a drum; write notes")
        found = [row for row in rows if row["stroke"] == stroke]
        if not found:
            raise ScoreError(f"{where}: no stroke {stroke!r}; it has {', '.join(sorted({r['stroke'] for r in rows}))}")
        return found

    def drums(self):
        """A pattern keeps one small push or delay per step and per bar, as a hand does, instead of loose random jitter."""
        choosers = {}
        habit = 0.003 * self.piece["human"] * np.clip(self.rng.standard_normal(16), -1.5, 1.5)
        notes = self.part["notes"]
        for i, written in enumerate(notes):
            rows = self.stroke_rows(written["stroke"], written["where"])
            on_hit = any(abs(self.clock.seconds(written["beat"]) - hit) < 1e-3 for hit in self.clock.hits)
            second = self.time(written["beat"]) + (0 if on_hit else habit[int(written["beat"] * 4) % 16])
            chooser = choosers.setdefault(written["stroke"], Chooser(self.rng))
            chooser.next_event()
            force = float(np.clip(written["force"] + float(np.interp(second * 2, np.arange(len(self.wander)), self.wander)), 0.05, 1))
            row = chooser.pick(rows, force)
            first = max(0, row["onset"] - SR // 200)
            last, damp = row["ends"], 0.1
            if written["stroke"].startswith(("roll", "bow")) or "-roll" in written["stroke"]:
                following = next((n["beat"] for n in notes[i + 1 :] if n["beat"] > written["beat"]), None)
                if following is not None:
                    last, damp = min(last, row["beat"] + int((self.time(following) - second) * SR)), 0.12
            y = self.instrument.tone(row["path"], 1.0, first, last).copy()
            fade = min(len(y), int(damp * SR))
            y[len(y) - fade :] *= rise(fade)[::-1][:, None]
            y *= gain(level_of(force) + DRUM_LEVEL - row["level"])
            y = coloured(y, 1000, np.full(2, np.clip(12 * (force - row["force"]), -6, 6) + self.part["bright"]))
            self.add(y, second * SR - (row["beat"] - first))
            self.note(second, row, force, stroke=written["stroke"])

    # -------- wind, bow, reed

    def voices(self, events):
        """Chords become lines from the top down, and a slur over a repeated tone becomes one long tone."""
        lines = {}
        for event in events:
            for k, midi in enumerate(reversed(event["pitches"])):
                line = lines.setdefault(k, [])
                before = line[-1] if line else None
                touching = before and event["slurred"] and abs(before["until"] - event["second"]) < 1e-6 and before["rows"] is event["rows"]
                if touching and before["midi"] == midi:
                    before.update(until=event["until"], force_end=event["force_end"], last=event["last"], short=event["short"], breath=event["breath"])
                else:
                    line.append(dict(event, midi=midi, joined=bool(touching)))
        return [lines[k] for k in sorted(lines)]

    def cast(self, voices):
        """Chooses recordings for all voices together, in the order they are heard."""
        chooser = Chooser(self.rng)
        now = None
        for note in sorted((note for voice in voices for note in voice), key=lambda note: note["second"]):
            if note["second"] != now:
                chooser.next_event()
                now = note["second"]
            note["row"] = chooser.pick(note["rows"], note["force"], note["midi"], note["until"] - note["second"])

    def line(self, notes):
        widest = 0.055 if self.instrument.name in BOWED else 0.03
        for i, note in enumerate(notes):
            note["width"] = 0
            if note["joined"]:
                shortest = min(note["until"] - note["second"], notes[i - 1]["until"] - notes[i - 1]["second"])
                note["width"] = int(min(widest, 0.4 * shortest) * SR)
        voice = np.zeros_like(self.out)
        for i, note in enumerate(notes):
            follower = notes[i + 1] if i + 1 < len(notes) else None
            self.held(voice, note, follower, Tone(self.instrument, note["row"], note["midi"]), note["row"])
        self.out += voice

    def held(self, voice, note, follower, tone, row):
        start = int(round(note["second"] * SR))
        length = note["until"] - note["second"]
        linked = follower is not None and follower["joined"]
        if linked:
            end = int(round(follower["second"] * SR)) + follower["width"] // 2
        else:
            sounding = length * (0.45 if note["short"] else 1.0 if note["full"] else 0.95)
            if note["breath"]:
                sounding = max(0.5 * length, sounding - 0.12)
            end = start + max(int(0.06 * SR), int(sounding * SR))
        if note["joined"]:
            at = start - note["width"] // 2
            y, loops = self.continued(voice, tone, at, note["width"], end - at)
        else:
            lead = min(tone.beat, int(min(0.09, 0.35 * length) * SR))
            at = start - lead
            y, loops = tone.body(tone.beat - lead, end - at, self.rng)
            fade = max(int(0.004 * SR), lead // 2)
            y[:fade] *= rise(fade)[:, None]
        self.loops += loops
        if not linked:
            near = follower is not None and follower["second"] - end / SR < 0.15
            y = tone.finish(y, 0.1 if near else 0.7)
        y = self.expressed(y, note, tone, row, start - at, end - at)
        if at < 0:
            y, at = y[-at:], 0
        y = y[: max(0, len(voice) - at)]
        width = min(note["width"], len(y))
        if width > 1:
            voice[at : at + width] = join(voice[at : at + width], y[:width])
            y, at = y[width:], at + width
        voice[at : at + len(y)] += y
        self.note(note["second"], row, note["force"], note["midi"], joined=note["joined"], seconds=round(length, 3), loops=loops)

    def continued(self, voice, tone, at, width, n):
        """A slurred note starts inside the steady part, at the point of the wave that carries on from the note before."""
        a, b = tone.steady
        spare = max(0, b - a - n - SR // 20)
        first = a + int(self.rng.uniform(0, 0.8) * min(spare, 2 * SR))
        wanted = voice[max(0, at) : max(0, at) + width].mean(1)
        found = best_offset(tone.mono, wanted, first, min(b - width - 1, first + SR // 40)) if width > 8 and len(wanted) == width else first
        return tone.body(found, n, self.rng)

    def expressed(self, y, note, tone, row, begin, end):
        """Loudness and colour over one note, from the force at its start to the force at its end."""
        steps = np.linspace(0, 1, 33)
        at = steps * (len(y) - 1)
        inside = np.clip((at - begin) / max(1, end - begin), 0, 1)
        force = note["force"] + (note["force_end"] - note["force"]) * inside
        decibel = level_of(force)
        seconds = (end - begin) / SR
        if seconds > 0.7:  # a long tone blooms and gives way
            decibel = decibel + min(1.5, seconds) * (np.sin(np.pi * np.clip(inside, 0, 1) ** 0.8) - 0.5)
        if note["last"] and not note["short"]:
            decibel = decibel - 2.0 * inside**3
        if note["accent"]:
            decibel = decibel + 2.5 * np.exp(-inside * seconds / 0.18)
        curve = np.interp(np.arange(len(y)), at, decibel)
        y = y * (gain(curve) * tone.gain)[:, None]
        bright = np.clip(14 * (force - row["force"]), -7, 7) + self.part["bright"]
        return coloured(y, hertz(note["midi"]), bright)
