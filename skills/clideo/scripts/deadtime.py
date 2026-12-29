"""
Cut the dead time out of a long recording, with nothing to review by hand.

  python deadtime.py VIDEO OUT.json [--words words.json | --lang pt] [--render OUT.mp4] [--min 1.2]
                     [--pad 0.25] [--max-quiet 30] [--shorts 5]

A silence alone is not dead: somebody may be showing something. Every 0.1 s is scored on up to three signals (the
sound is quiet, the picture is still, nobody says a word), and only stretches where they agree are removed. Kept on
purpose: a breath between sentences, a quiet moment with more movement than while talking, and a loud reaction with
the time around it. A long quiet stretch with movement keeps its busiest part (--max-quiet).

OUT.json: "blocks" (the kept ranges in source seconds, the same shape `clideo silences` writes), "cuts" (each with its
score and reason), "kept" (quiet stretches left in, and why), "chapters", "shorts" (the best candidates with reasons),
"warnings". With words, OUT.words.json holds the same words on the new timeline, ready for `clideo plan`.
--render writes the finished rough cut: frame-exact, with a short crossfade of the room sound at every join, and
chapters. An output that ends in .mov keeps the sound as 24-bit PCM for a later mix.
"""
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from facelib import ffmpeg_threads, probe  # noqa: E402

# Every number here is a heuristic, chosen by judgement and checked on synthetic recordings (references/cutting.md).
CELL = 0.1               # s, the grid everything is scored on
WEIGHTS = {"quiet": 0.45, "still": 0.30, "wordless": 0.25}
DEAD = 0.76              # score that counts as dead: quiet and still is not enough while a word is being said
PICTURE_FPS = 5
PICTURE_WIDTH = 320      # px, wide enough for typing or a cursor on a screen to change something
MOVING = 2.5             # grey levels of change in the busiest tile of the picture that count as movement ...
MOVING_VS_TALK = 1.3     # ... and this many times the movement there is while talking (a person is never still)
FROZEN = 0.95            # with nothing but the picture to go by, only a frozen one is dead
BLIP_S = 0.3             # a small noise this short does not end a dead stretch
REACTION_DB = 3          # a sound this much above the loudest speech is a reaction ...
REACTION_AWAY_S = 0.3    # ... and so is one as loud as the voice, this far from any word (laughter, a clap)
REACTION_KEEP = (0.8, 1.2)   # s kept before and after it
LEAD_S = 0.3             # s kept before the first words of the recording
TAIL_S = 0.8             # s kept after the last ones
CROSSFADE_S = 0.02
RATE = 48000
SHORT_S = (20, 60)       # s, length of a short candidate; the best is near 35 (studio default for one idea: 25 to 45)


# ---------------------------------------------------------------- signals

def sound_levels(src):
    """RMS in dB of every 10 ms, read as a stream so that a recording of hours fits in memory."""
    hop, rate = 160, 16000
    dec = subprocess.Popen(["ffmpeg", "-v", "error", *ffmpeg_threads(), "-i", str(src), "-map", "0:a:0", "-af",
                            "aresample=async=1:first_pts=0", "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"],
                           stdout=subprocess.PIPE)
    levels = []
    while buf := dec.stdout.read(hop * 4 * 6000):
        x = np.frombuffer(buf[:len(buf) // (hop * 4) * hop * 4], np.float32).reshape(-1, hop)
        levels.append(20 * np.log10(np.sqrt(np.mean(x ** 2, axis=1)) + 1e-9))
    dec.wait()
    return np.concatenate(levels) if levels else np.zeros(0)


def picture_changes(src, info):
    """Per 1/PICTURE_FPS s: change in the busiest of 60 tiles, and change over the whole picture (grey levels)."""
    w = PICTURE_WIDTH
    h = max(12, round(info["height"] * w / info["width"] / 6) * 6)
    dec = subprocess.Popen(["ffmpeg", "-v", "error", *ffmpeg_threads(), "-i", str(src), "-map", "0:v:0", "-vf",
                            f"fps={PICTURE_FPS}:start_time=0,scale={w}:{h}:flags=area", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
                           stdout=subprocess.PIPE)
    busiest, whole, previous = [0.0], [0.0], None
    while len(buf := dec.stdout.read(w * h)) == w * h:
        now = np.frombuffer(buf, np.uint8).reshape(h, w).astype(np.int16)
        if previous is not None:
            change = np.abs(now - previous)
            busiest.append(float(change.reshape(6, h // 6, 10, w // 10).mean(axis=(1, 3)).max()))
            whole.append(float(change.mean()))
        previous = now
    dec.wait()
    return np.array(busiest), np.array(whole)


def on_grid(values, rate, cells, pick):
    """Resample a curve to the 0.1 s grid (pick = np.max or np.mean over each cell)."""
    out = np.zeros(cells)
    for i in range(cells):
        a = int(i * CELL * rate)
        part = values[a:max(a + 1, int((i + 1) * CELL * rate))]
        out[i] = pick(part) if len(part) else (values[-1] if len(values) else 0.0)
    return out


def smooth(values, cells):
    return np.convolve(np.pad(values, cells // 2, mode="edge"), np.ones(cells) / cells, mode="valid")[:len(values)]


def load_words(file):
    words = json.loads(Path(file).read_text())
    return [{**w, "word": str(w.get("word", "")).strip(), "start": w["start"] if "start" in w else w["startMs"] / 1000,
             "end": w["end"] if "end" in w else w["endMs"] / 1000} for w in words]


def spoken(words, quiet, cells):
    """Cells with a word in them. Transcribers stretch a word over the silence next to it, so a word only counts
    where there is sound; one that is wholly quiet counts when it is short and likely (somebody whispers)."""
    said = np.zeros(cells, bool)
    for w in words:
        a, b = int(w["start"] / CELL), min(cells, int(np.ceil(w["end"] / CELL)))
        if b <= a:
            continue
        loud = ~quiet[a:b]
        if loud.any():
            said[a:b] |= loud
        elif w["end"] - w["start"] <= 0.8 and w.get("probability", 1) >= 0.5:
            said[a:b] = True
    return said


def read_signals(src, info, words):
    duration = info["frames"] / info["fps_value"]
    cells = max(1, int(np.ceil(duration / CELL)))
    levels = sound_levels(src) if info["audio"] else np.zeros(0)
    busiest, whole = picture_changes(src, info)
    warnings, s = [], {"duration": duration, "cells": cells, "levels": levels}

    s["quiet"] = s["loud"] = None
    if len(levels):
        floor, voice = max(-90.0, float(np.percentile(levels, 10))), float(np.percentile(levels, 99)) - 7
        peak = on_grid(levels, 100, cells, np.max)
        s["db"] = peak
        if voice > -60 and voice - floor >= 12:
            s["threshold"] = float(np.clip(floor + 0.35 * (voice - floor), -50, -28))
            s["voice"] = voice
            s["quiet"] = peak < s["threshold"]
        else:
            warnings.append("the sound never gets clearly quieter than the voice (music or noise under it): silence is not used")
    else:
        warnings.append("no sound in this recording")
    quiet = s["quiet"] if s["quiet"] is not None else np.zeros(cells, bool)
    s["said"] = spoken(words, quiet, cells) if words is not None else None

    s["scenes"] = scene_changes(whole)
    for t in s["scenes"]:   # a cut in the recording is one jump, not movement
        busiest[round(t * PICTURE_FPS)] = busiest[round(t * PICTURE_FPS) - 1]
    noise = float(np.percentile(busiest, 10)) if len(busiest) else 0.0
    motion = smooth(on_grid(busiest - noise, PICTURE_FPS, cells, np.max), 9)
    talk = s["said"] if s["said"] is not None and s["said"].any() else ~quiet
    talking = float(np.median(motion[talk])) if s["quiet"] is not None and talk.mean() >= 0.05 else 0.0
    s["moving_at"] = max(MOVING, MOVING_VS_TALK * talking)
    s["motion"] = motion
    s["still"] = 1 - np.clip(motion / s["moving_at"], 0, 1)

    s["reactions"] = []
    if s["quiet"] is not None:
        loud = s["db"] >= s["voice"] + 7 + REACTION_DB
        if s["said"] is not None:
            reach = round(REACTION_AWAY_S / CELL)
            near_word = np.convolve(s["said"], np.ones(2 * reach + 1), mode="same") > 0
            loud = (loud | (s["db"] >= s["voice"])) & ~near_word
        s["reactions"] = [a * CELL for a, _ in runs(loud, 5)]
    return s, warnings


def scene_changes(whole):
    around = np.array([np.median(whole[max(0, i - 5):i + 6]) for i in range(len(whole))]) if len(whole) else whole
    return [i / PICTURE_FPS for i in np.flatnonzero((whole > 12) & (whole > 4 * around + 4))]


def runs(mask, bridge=0):
    """[(first, last + 1)] of every run of True, joined over gaps of up to `bridge` cells."""
    out = []
    for i in np.flatnonzero(mask):
        if out and i - out[-1][1] <= bridge:
            out[-1][1] = int(i) + 1
        else:
            out.append([int(i), int(i) + 1])
    return [tuple(r) for r in out]


# ---------------------------------------------------------------- decisions

def dead_scores(s):
    parts = {"quiet": s["quiet"], "still": s["still"], "wordless": None if s["said"] is None else ~s["said"]}
    parts = {k: v.astype(float) for k, v in parts.items() if v is not None}
    total = sum(WEIGHTS[k] for k in parts)
    return sum(WEIGHTS[k] * v for k, v in parts.items()) / total, parts


def explain(parts, a, b):
    seconds, words = (b - a) * CELL, []
    if "quiet" in parts:
        words.append(f"quiet for {parts['quiet'][a:b].sum() * CELL:.1f} of {seconds:.1f} s")
    words.append("picture still" if parts["still"][a:b].mean() > 0.6 else "little movement")
    if "wordless" in parts:
        words.append("no words" if parts["wordless"][a:b].all() else "almost no words")
    return ", ".join(words)


def decide(s, opts):
    """Which stretches go, and which quiet ones stay. Times in source seconds."""
    cells, duration = s["cells"], s["duration"]
    score, parts = dead_scores(s)
    dead = score >= (DEAD if len(parts) > 1 else FROZEN)
    # a small noise inside a dead stretch (a chair, a click) does not save it
    if s["quiet"] is not None:
        faint = s["db"] < s["threshold"] + 10
        for (_, end), (start, _) in zip(runs(dead), runs(dead)[1:]):
            if (start - end) * CELL <= BLIP_S + 1e-9 and faint[end:start].all() and (s["said"] is None or not s["said"][end:start].any()):
                dead[end:start] = True
    protected = np.zeros(cells, bool)
    for t in s["reactions"]:
        protected[max(0, int((t - REACTION_KEEP[0]) / CELL)):int((t + REACTION_KEEP[1]) / CELL)] = True
    dead &= ~protected

    # one signal is not evidence: without sound and words, only a long still picture goes
    shortest = opts.min if len(parts) > 1 else max(opts.min, 5.0)
    cuts = []
    for a, b in runs(dead):
        if (b - a) * CELL < shortest:
            continue
        cuts.append({"start": a * CELL, "end": b * CELL, "kind": "dead", "score": round(float(score[a:b].mean()), 2),
                     "reason": explain(parts, a, b)})
    talk = s["said"] if s["said"] is not None and s["said"].any() else (None if s["quiet"] is None else ~s["quiet"])
    kept = []
    if talk is not None and talk.any():
        cuts = trim_ends(cuts, talk, protected, s, opts)
        cuts, kept = long_quiet(cuts, talk, protected, s, opts)
    cuts = place(cuts, s, opts)
    return cuts, kept


def trim_ends(cuts, talk, protected, s, opts):
    """Before the first and after the last words there is nothing to lose, moving picture or not."""
    voiced = [r for r in runs(talk, 2) if r[1] - r[0] >= 2] or runs(talk)
    first, last = voiced[0][0], voiced[-1][1]
    for t in s["reactions"]:
        cell = int(t / CELL)
        first, last = min(first, cell), max(last, cell)
    lead, tail = first * CELL - LEAD_S, last * CELL + TAIL_S
    out = [c for c in cuts if c["end"] > lead + 0.01 and c["start"] < tail - 0.01]
    if lead >= 0.7:
        out = [c for c in out if c["start"] >= lead]
        out.insert(0, {"start": 0.0, "end": lead, "kind": "start", "score": 1.0, "reason": f"{first * CELL:.1f} s before the first words"})
    if s["duration"] - tail >= 0.7:
        out = [c for c in out if c["end"] <= tail or c["start"] < tail - TAIL_S - 0.5]
        out = [{**c, "end": min(c["end"], tail)} for c in out if c["start"] < tail - 0.5]
        out.append({"start": tail, "end": s["duration"], "kind": "end", "score": 1.0,
                    "reason": f"{s['duration'] - last * CELL:.1f} s after the last words"})
    return out


def long_quiet(cuts, talk, protected, s, opts):
    """Nobody speaks but the picture moves. Up to --max-quiet stays whole; beyond that, only its busiest part."""
    taken = protected.copy()
    for c in cuts:
        taken[int(round(c["start"] / CELL)):int(round(c["end"] / CELL))] = True
    kept, out = [], list(cuts)
    for a, b in runs(~talk & ~taken, 3):
        seconds = (b - a) * CELL
        if seconds < opts.min:
            continue
        note = {"start": round(a * CELL, 2), "end": round(b * CELL, 2),
                "why": "nobody speaks, but there is movement" if s["still"][a:b].mean() < 0.5 else "sound without words"}
        if opts.max_quiet and seconds > opts.max_quiet + 5:
            window = int(opts.max_quiet / CELL)
            total = np.cumsum(np.r_[0.0, s["motion"][a:b]])
            best = a + int(np.argmax(total[window:] - total[:-window]))
            for x, y in ((a, best), (best + window, b)):
                if (y - x) * CELL >= opts.min:
                    out.append({"start": x * CELL, "end": y * CELL, "kind": "long-quiet", "score": 0.6,
                                "reason": f"{seconds:.0f} s without a word; only the busiest {opts.max_quiet:g} s stay"})
            note = {**note, "start": round(best * CELL, 2), "end": round((best + window) * CELL, 2), "why": "the busiest part of a long quiet stretch"}
        kept.append(note)
    for t in s["reactions"]:
        kept.append({"start": round(max(0, t - REACTION_KEEP[0]), 2), "end": round(t + REACTION_KEEP[1], 2), "why": "a loud reaction"})
    return sorted(out, key=lambda c: c["start"]), sorted(kept, key=lambda k: k["start"])


def place(cuts, s, opts):
    """Leave a breath at each side, then move each edge to the quietest 10 ms nearby. Joins cuts that touch."""
    levels, out = s["levels"], []

    def quietest(t):
        a, b = int((t - 0.06) * 100), int((t + 0.06) * 100)
        if a < 0 or b >= len(levels):
            return t
        return (a + int(np.argmin(levels[a:b + 1])) + 0.5) / 100

    for c in cuts:
        start, end = c["start"], c["end"]
        if start > 0 and c["kind"] != "end":
            start = quietest(start + opts.pad)
        if end < s["duration"] and c["kind"] != "start":
            end = quietest(end - 0.6 * opts.pad)
        if out and start - out[-1]["end"] < 0.4:       # a sliver between two cuts would only flash by
            out[-1].update(end=max(end, out[-1]["end"]), reason=f"{out[-1]['reason']}; {c['reason']}")
        elif end - start >= 0.4:
            out.append({**c, "start": start, "end": min(end, s["duration"])})
    return out


def keep_frames(cuts, frames, fps):
    """The kept ranges in whole frames, [(first, last + 1)]."""
    out, at = [], 0
    for c in cuts:
        first, last = min(frames, round(c["start"] * fps)), min(frames, round(c["end"] * fps))
        if first > at:
            out.append((at, first))
        at = max(at, last)
    if at < frames:
        out.append((at, frames))
    return out


# ---------------------------------------------------------------- the new timeline

class Timeline:
    """Source seconds <-> seconds after the cut."""

    def __init__(self, keeps, fps):
        self.blocks = [(a / fps, b / fps) for a, b in keeps]
        self.starts = np.r_[0.0, np.cumsum([b - a for a, b in self.blocks])]
        self.duration = float(self.starts[-1])

    def after(self, t):
        """New time of a source moment; the join when it was removed."""
        for (a, b), at in zip(self.blocks, self.starts):
            if t < a:
                return float(at)
            if t < b:
                return float(at + t - a)
        return self.duration

    def around(self, start, end):
        """A little air before and after, without reaching over a join into another piece."""
        before = self.starts[self.starts <= start + 0.01].max()
        after = self.starts[self.starts >= end - 0.01].min(initial=self.duration)
        return float(max(before, start - 0.15)), float(min(after, end + 0.3))

    def source(self, start, end):
        """The source ranges behind a stretch of the new timeline."""
        out = []
        for (a, b), at in zip(self.blocks, self.starts):
            x, y = max(start, at), min(end, at + b - a)
            if y - x > 1e-3:
                out.append([round(a + x - at, 2), round(a + y - at, 2)])
        return out


def words_after(words, line):
    out = []
    for w in words:
        middle = (w["start"] + w["end"]) / 2
        if not any(a <= middle < b for a, b in line.blocks):
            continue
        start, end = line.after(w["start"]), line.after(w["end"])
        out.append({**w, "start": round(start, 3), "end": round(max(end, start + 0.02), 3)})
    return out


def phrases(s, words, line):
    """Speech units on the new timeline: sentences when there are words, else stretches of sound."""
    units = []
    if words:
        open_unit = None
        for w in words:   # already on the new timeline
            if open_unit and w["start"] - open_unit["end"] > 0.8:
                units.append(open_unit)
                open_unit = None
            if open_unit is None:
                open_unit = {"start": w["start"], "end": w["end"], "text": w["word"]}
            else:
                open_unit["end"], open_unit["text"] = w["end"], f"{open_unit['text']} {w['word']}"
            if w["word"].endswith((".", "?", "!", "…")):
                units.append(open_unit)
                open_unit = None
        return units + ([open_unit] if open_unit else [])
    if s["quiet"] is None:
        return []
    for a, b in runs(~s["quiet"], 4):
        x, y = line.after(a * CELL), line.after(b * CELL)
        if y - x >= 0.3:
            units.append({"start": x, "end": y, "text": ""})
    return units


def find_chapters(units, scenes, cuts, line):
    """A chapter starts at a phrase that follows a scene change or a long removed pause, evenly enough apart."""
    if line.duration < 120 or len(units) < 3:
        return []
    apart = max(20.0, line.duration / 12)
    strength = []
    for u in units[1:]:
        gap = max([c["end"] - c["start"] for c in cuts if abs(line.after(c["end"]) - u["start"]) < 1.0], default=0.0)
        scene = 6.0 if any(-0.5 < u["start"] - t < 2.0 for t in scenes) else 0.0
        strength.append((min(gap, 10.0) + scene, u))
    chosen = [units[0]]
    for value, u in sorted(strength, key=lambda v: -v[0]):
        if value >= 1.5 and all(abs(u["start"] - c["start"]) >= apart for c in chosen) and line.duration - u["start"] >= 10:
            chosen.append(u)
    chosen.sort(key=lambda u: u["start"])
    if len(chosen) < 3:   # players show chapters only from three on
        return []
    out = []
    for i, u in enumerate(chosen):
        at = 0.0 if i == 0 else round(max(0.0, u["start"] - 0.2), 2)
        words = u["text"].split()
        title = " ".join(words[:7]).rstrip(".,;:") + ("…" if len(words) > 7 else "")
        out.append({"at": at, "sourceAt": line.source(at, at + 0.5)[0][0], "title": title or f"Part {i + 1}"})
    return out


def find_shorts(units, s, scenes, line, count):
    """Stretches of whole phrases, 20 to 60 s, that could stand alone. Scores compare candidates of one recording."""
    if not units:
        return []
    reactions = [line.after(t) for t in s["reactions"]]
    speech = np.cumsum([0.0] + [u["end"] - u["start"] for u in units])
    found = []
    for i, first in enumerate(units):
        for j in range(i, len(units)):
            start, end = line.around(first["start"], units[j]["end"])
            length = end - start
            if length > SHORT_S[1]:
                break
            if length < SHORT_S[0]:
                continue
            why, score = [], 0.0
            share = (speech[j + 1] - speech[i]) / length
            score += share
            if share > 0.8:
                why.append(f"dense speech ({share:.0%})")
            hits = sum(start <= t <= end for t in reactions)
            if hits:
                score += 0.5 * min(hits, 2)
                why.append(f"{hits} loud reaction{'s' * (hits > 1)}")
            changes = sum(start < t < end for t in scenes)
            if changes:
                score += 0.15 * min(changes, 3)
                why.append(f"{changes} change{'s' * (changes > 1)} of picture")
            if "?" in first["text"]:
                score += 0.5
                why.append("opens with a question")
            elif any(ch.isdigit() for ch in first["text"]):
                score += 0.3
                why.append("opens with a number")
            pause = first["start"] - units[i - 1]["end"] if i else 9.0
            if pause > 0.3:
                score += 0.2
                why.append("starts after a pause")
            if units[j]["text"].endswith((".", "!", "?")):
                score += 0.2
                why.append("ends on a finished sentence")
            score -= abs(length - 35) / 60
            found.append({"start": round(start, 2), "end": round(end, 2), "seconds": round(length, 1), "score": round(score, 2),
                          "why": why or ["the liveliest stretch of its length"], "opening": " ".join(first["text"].split()[:12])})
    best = []
    for c in sorted(found, key=lambda c: -c["score"]):
        if len(best) < count and all(c["end"] <= b["start"] or c["start"] >= b["end"] for b in best):
            best.append({**c, "source": line.source(c["start"], c["end"])})
    return best


# ---------------------------------------------------------------- render

def joined_sound(src, blocks, out):
    """The kept sound with a crossfade at every join. Each piece reaches half a crossfade into the removed part, so
    the length stays exactly the picture's."""
    half = int(CROSSFADE_S * RATE / 2)
    dec = subprocess.Popen(["ffmpeg", "-v", "error", *ffmpeg_threads(), "-i", str(src), "-map", "0:a:0", "-af",
                            "aresample=async=1:first_pts=0", "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-i", "-",
                            "-c:a", "pcm_s24le", str(out)], stdin=subprocess.PIPE)
    at = 0

    def read(until):
        """Samples from the current place up to `until`, silence once the source has ended."""
        nonlocal at
        want = max(0, until - at)
        buf = dec.stdout.read(want * 8)
        at += want
        x = np.frombuffer(buf[:len(buf) // 8 * 8], np.float32).reshape(-1, 2)
        return np.vstack([x, np.zeros((want - len(x), 2), np.float32)]) if len(x) < want else x

    def skip(until):
        while at < until:
            read(min(until, at + RATE * 10))

    rise = np.sin(np.linspace(0, np.pi / 2, 2 * half, dtype=np.float32))[:, None]
    edge = np.linspace(0, 1, half, dtype=np.float32)[:, None]
    tail = None
    for i, (a, b) in enumerate(blocks):
        first, last = round(a * RATE), round(b * RATE)
        begin = first - half if i else first
        end = last + half if i < len(blocks) - 1 else last
        skip(begin)
        while at < end:   # in pieces, so that an hour without a cut does not fill the memory
            piece_start = at == begin
            stop = min(end, at + RATE * 30)
            if end - stop < 4 * half:
                stop = end
            x = read(stop).copy()
            if piece_start:
                if tail is not None:
                    x[:2 * half] = x[:2 * half] * rise + tail * rise[::-1]
                else:
                    x[:half] *= edge
            if stop == end:
                if i < len(blocks) - 1:
                    tail, x = x[-2 * half:].copy(), x[:-2 * half]
                else:
                    x[-half:] *= edge[::-1]
            enc.stdin.write(x.tobytes())
    dec.kill()   # nothing after the last kept piece is needed
    dec.wait()
    enc.stdin.close()
    if enc.wait() != 0:
        sys.exit("the sound could not be written")


def render(src, out, info, keeps, chapters, duration, crf, preset):
    fps = info["fps"]
    blocks = [(a / info["fps_value"], b / info["fps_value"]) for a, b in keeps]
    with tempfile.TemporaryDirectory(prefix="clideo-deadtime-") as tmp:
        cmd = ["ffmpeg", "-v", "error", "-y", *ffmpeg_threads(), "-i", str(src)]
        maps, index = ["-map", "[v]"], 1
        if info["audio"]:
            sound = Path(tmp) / "sound.w64"
            joined_sound(src, blocks, sound)
            cmd += ["-i", str(sound)]
            pcm = str(out).lower().endswith(".mov")
            maps += ["-map", "1:a", *(["-c:a", "pcm_s24le"] if pcm else ["-c:a", "aac", "-b:a", "256k"])]
            index = 2
        if chapters:
            lines = [";FFMETADATA1"]
            for c, end in zip(chapters, [*(n["at"] for n in chapters[1:]), duration]):
                title = "".join("\\" + ch if ch in "=;#\\\n" else ch for ch in c["title"])
                lines += ["[CHAPTER]", "TIMEBASE=1/1000", f"START={round(c['at'] * 1000)}", f"END={round(end * 1000)}", f"title={title}"]
            meta = Path(tmp) / "chapters.txt"
            meta.write_text("\n".join(lines) + "\n")
            cmd += ["-i", str(meta)]
            maps += ["-map_chapters", str(index)]
        else:
            maps += ["-map_chapters", "-1"]
        chosen = "+".join(f"between(n,{a},{b - 1})" for a, b in keeps)
        graph = Path(tmp) / "graph.txt"
        graph.write_text(f"[0:v:0]fps={fps}:start_time=0,select='{chosen}',setpts=N/({fps})/TB,format=yuv420p[v]")
        cmd += ["-filter_complex_script", str(graph), *maps, "-r", fps, "-c:v", "libx264", *ffmpeg_threads(), "-crf", str(crf),
                "-preset", preset, "-movflags", "+faststart", str(out)]
        done = subprocess.run(cmd, capture_output=True, text=True)
        if done.returncode:
            sys.exit(f"render failed: {done.stderr.strip()[-600:]}")
    made = probe(out)
    expected = sum(b - a for a, b in keeps)
    if abs(made["frames"] - expected) > 1:
        sys.exit(f"render has {made['frames']} frames, the cut list has {expected}")
    return made["frames"]


# ---------------------------------------------------------------- CLI

def parse_args(argv=None):
    ap = argparse.ArgumentParser(description="Remove the dead time of a long recording: cut list, chapters, short candidates, rough cut.")
    ap.add_argument("video")
    ap.add_argument("out", help="JSON with the decisions")
    ap.add_argument("--words", help="word timestamps from `clideo transcribe`")
    ap.add_argument("--lang", help="no words yet: transcribe first in this language (pt, en, ...)")
    ap.add_argument("--model", default="medium", help="Whisper model for --lang")
    ap.add_argument("--render", metavar="OUT.mp4", help="write the finished rough cut (.mp4, or .mov with PCM sound)")
    ap.add_argument("--min", type=float, default=1.2, help="shortest dead stretch that is cut, seconds")
    ap.add_argument("--pad", type=float, default=0.25, help="seconds of room left after a sound (0.6 of it before the next)")
    ap.add_argument("--max-quiet", type=float, default=30, help="a longer stretch without a word keeps only this much, its busiest part; 0 keeps all")
    ap.add_argument("--shorts", type=int, default=5, help="how many short candidates to list")
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--preset", default="medium")
    args = ap.parse_args(argv)
    if not Path(args.video).is_file():
        ap.error(f"no such file: {args.video}")
    if Path(args.video).resolve() in (Path(args.out).resolve(), Path(args.render or args.out).resolve()):
        ap.error("the outputs must not overwrite the recording")
    if Path(args.out).suffix.lower() != ".json":
        ap.error("OUT must end in .json")
    if args.min < 2 * args.pad:
        ap.error("--min must be at least twice --pad")
    return args


def main(argv=None):
    args = parse_args(argv)
    try:
        info = probe(args.video)
    except StopIteration:
        sys.exit("no picture in this file: use `clideo silences` for a sound recording")
    if args.lang and not args.words:
        args.words = str(Path(args.out).with_suffix(".source-words.json"))
        subprocess.run([sys.executable, "-I", str(Path(__file__).with_name("transcribe.py")), args.video, args.words,
                        "--lang", args.lang, "--model", args.model], check=True, stdout=sys.stderr)
    words = load_words(args.words) if args.words else None
    s, warnings = read_signals(args.video, info, words)
    cuts, kept = decide(s, args)
    fps = info["fps_value"]
    for c in cuts:   # what the picture can do: whole frames
        c["start"], c["end"] = round(c["start"] * fps) / fps, round(c["end"] * fps) / fps
    keeps = keep_frames(cuts, info["frames"], fps)
    if not keeps:
        sys.exit("nothing is left: this recording has no sound, words or movement")
    line = Timeline(keeps, fps)
    moved = words_after(words, line) if words else None
    units = phrases(s, moved, line)
    scenes = [line.after(t) for t in s["scenes"]]
    report = {
        "source": str(args.video), "duration": round(s["duration"], 3), "newDuration": round(line.duration, 3),
        "removedPct": round(100 * (1 - line.duration / s["duration"]), 1),
        "blocks": [{"start": round(a, 3), "end": round(b, 3)} for a, b in line.blocks],
        "cuts": [{**c, "start": round(c["start"], 3), "end": round(c["end"], 3), "at": round(line.after(c["end"]), 3)} for c in cuts],
        "kept": kept,
        "chapters": find_chapters(units, scenes, cuts, line),
        "shorts": find_shorts(units, s, scenes, line, args.shorts),
        "warnings": warnings,
        "params": {"min": args.min, "pad": args.pad, "maxQuiet": args.max_quiet, "fps": info["fps"],
                   "quietBelowDb": round(s["threshold"], 1) if s.get("threshold") else None, "movingAbove": round(s["moving_at"], 2),
                   "signals": [k for k, v in (("sound", s["quiet"]), ("picture", s["still"]), ("words", s["said"])) if v is not None]},
    }
    if moved is not None:
        report["words"] = str(Path(args.out).with_suffix(".words.json"))
        Path(report["words"]).write_text(json.dumps(moved, ensure_ascii=False, indent=0))
    if args.render:
        report["render"] = {"file": args.render, "frames": render(args.video, args.render, info, keeps, report["chapters"],
                                                                 line.duration, args.crf, args.preset)}
    Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=1))
    for w in warnings:
        print(f"warning: {w}", file=sys.stderr)
    print(f"{s['duration']:.1f} s -> {line.duration:.1f} s: {len(cuts)} cuts ({report['removedPct']}% removed), "
          f"{len(report['chapters'])} chapters, {len(report['shorts'])} short candidates -> {args.out}"
          + (f", {args.render}" if args.render else ""))


if __name__ == "__main__":
    main()
