"""Word times to mouth shapes, one set per frame.

    clideo lips WORDS.json OUT.json [--audio dry.wav] [--fps 24] [--lang pt|en] [--lead FRAMES] [--duration S]
    clideo lips check LIPS.json

WORDS.json is what clideo create align writes: [{"w": "bom", "s": 0.31, "e": 0.52}]. "say" on a word gives another spelling to
speak by ("say": "náique"). The lips are led by whole syllables: consonants that do not need the lips borrow the vowel around
them, the mouth prepares a little early, and p, b and m always shut it for at least one frame.
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "score"))

import numpy as np  # noqa: E402

from phones import VOWELS, sounds_of  # noqa: E402

PARAMETERS = ("open", "wide", "round", "seal", "bite", "tongue")
# target of each parameter, then how strongly the sound insists on it (0 leaves the lips to its neighbours)
SHAPES = {
    "a": ((0.75, 0.15, 0.0, 0, 0, 0.0), 1.0), "ax": ((0.38, 0.10, 0.0, 0, 0, 0.0), 0.7), "an": ((0.48, 0.10, 0.05, 0, 0, 0.0), 0.9),
    "E": ((0.55, 0.40, 0.0, 0, 0, 0.0), 1.0), "e": ((0.38, 0.45, 0.0, 0, 0, 0.0), 0.9), "en": ((0.36, 0.45, 0.0, 0, 0, 0.0), 0.9),
    "i": ((0.18, 0.65, 0.0, 0, 0, 0.0), 0.9), "in": ((0.18, 0.62, 0.0, 0, 0, 0.0), 0.9),
    "O": ((0.60, 0.0, 0.45, 0, 0, 0.0), 1.0), "o": ((0.40, 0.0, 0.70, 0, 0, 0.0), 1.0), "on": ((0.36, 0.0, 0.70, 0, 0, 0.0), 1.0),
    "u": ((0.18, 0.0, 0.95, 0, 0, 0.0), 1.0), "un": ((0.18, 0.0, 0.90, 0, 0, 0.0), 1.0), "er": ((0.30, 0.0, 0.40, 0, 0, 0.2), 0.8),
    "j": ((0.18, 0.55, 0.0, 0, 0, 0.0), 0.45), "w": ((0.18, 0.0, 0.85, 0, 0, 0.0), 0.6),
    "p": ((0.05, 0.0, 0.0, 1, 0, 0.0), 0.8), "b": ((0.05, 0.0, 0.0, 1, 0, 0.0), 0.8), "m": ((0.05, 0.0, 0.0, 1, 0, 0.0), 0.8),
    "f": ((0.10, 0.12, 0.0, 0, 1, 0.0), 0.7), "v": ((0.10, 0.12, 0.0, 0, 1, 0.0), 0.7),
    "s": ((0.10, 0.35, 0.0, 0, 0, 0.0), 0.35), "z": ((0.10, 0.35, 0.0, 0, 0, 0.0), 0.35),
    "S": ((0.14, 0.0, 0.55, 0, 0, 0.0), 0.55), "Z": ((0.14, 0.0, 0.55, 0, 0, 0.0), 0.55),
    "tS": ((0.13, 0.0, 0.50, 0, 0, 0.0), 0.5), "dZ": ((0.13, 0.0, 0.50, 0, 0, 0.0), 0.5),
    "t": ((0.14, 0.15, 0.0, 0, 0, 0.4), 0.2), "d": ((0.14, 0.15, 0.0, 0, 0, 0.4), 0.2), "n": ((0.16, 0.15, 0.0, 0, 0, 0.5), 0.2),
    "l": ((0.24, 0.10, 0.0, 0, 0, 0.9), 0.3), "L": ((0.22, 0.25, 0.0, 0, 0, 0.7), 0.3), "J": ((0.18, 0.30, 0.0, 0, 0, 0.4), 0.25),
    "r": ((0.24, 0.05, 0.1, 0, 0, 0.5), 0.2), "R": ((0.30, 0.05, 0.0, 0, 0, 0.0), 0.15), "h": ((0.30, 0.05, 0.0, 0, 0, 0.0), 0.1),
    "k": ((0.20, 0.05, 0.0, 0, 0, 0.0), 0.12), "g": ((0.20, 0.05, 0.0, 0, 0, 0.0), 0.12), "N": ((0.20, 0.05, 0.0, 0, 0, 0.0), 0.12),
    "T": ((0.20, 0.15, 0.0, 0, 0, 1.0), 0.45), "D": ((0.20, 0.15, 0.0, 0, 0, 1.0), 0.4),
}
CLOSING = {"p", "b", "m"}
LENGTH = {"vowel": 1.0, "glide": 0.45, "stop": 0.6, "fricative": 0.8, "nasal": 0.6, "liquid": 0.45}
KIND = {
    **{p: "stop" for p in ("p", "b", "t", "d", "k", "g")}, **{p: "fricative" for p in ("f", "v", "s", "z", "S", "Z", "tS", "dZ", "T", "D", "h", "R")},
    **{p: "nasal" for p in ("m", "n", "J", "N")}, **{p: "liquid" for p in ("l", "L", "r")}, "j": "glide", "w": "glide",
}
PAUSE = 0.18  # seconds between words before the face goes back to rest
SEALED, SHUT = 0.95, 0.16  # what a closed mouth means in the check


# ---------------------------------------------------------------- time


def spread(word, lang, last):
    """The sounds of one word over its time: stressed vowels get more of it, and the word before a pause slows down at its end."""
    sounds = sounds_of(word.get("say", word["w"]), lang)
    if not sounds:
        return []
    share = []
    for i, (name, stress) in enumerate(sounds):
        amount = LENGTH[KIND.get(name, "vowel")]
        if stress == 2:
            amount *= 1.6
        if last and i >= len(sounds) - 2 and name in VOWELS:
            amount *= 1.3
        share.append(amount)
    edges = word["s"] + np.concatenate([[0], np.cumsum(share)]) / sum(share) * (word["e"] - word["s"])
    return [dict(p=name, s=float(a), e=float(b), stress=stress) for (name, stress), a, b in zip(sounds, edges[:-1], edges[1:])]


def loudness_steps(path):
    """Speech energy every 5 ms in the band where a closed mouth is silent."""
    from dsp import SR, decibels, envelope, filtered, high_pass, low_pass, read

    mono = read(path).mean(1)
    band = filtered(mono, lambda f: high_pass(250)(f) * low_pass(5000)(f))
    return decibels(envelope(band, SR // 200, SR // 80)), 0.005


def anchor(sounds, level, step):
    """Moves the edges of a word to where the voice starts and stops, and every closure onto its dip in the recording."""
    index = lambda second: int(np.clip(round(second / step), 0, len(level) - 1))
    first, last = sounds[0]["s"], sounds[-1]["e"]
    stretch = level[index(first - 0.04) : index(last + 0.04) + 1]
    if len(stretch) < 6 or stretch.max() < -70:
        return sounds, 0
    speaking = level > max(stretch.max() - 28, -66)
    begin, end = index(first), index(last)
    inside = np.where(speaking[begin : end + 1])[0]
    before, after = [first], [first]
    if len(inside) and sounds[0]["p"] not in CLOSING:
        after[0] = min(first + inside[0] * step, first + 0.3 * (last - first))
    moved = 0
    for i, sound in enumerate(sounds):
        if sound["p"] not in CLOSING:
            continue
        a, b = index(sound["s"] - 0.05), index(sound["e"] + 0.05)
        window = level[a : b + 1]
        if len(window) < 4:
            continue
        low = a + int(window.argmin())
        around = max(level[a], level[b])
        if around - level[low] < 5:
            continue
        rises = np.diff(level[low : min(low + 14, len(level))])
        release = (low + int(rises.argmax()) + 0.5) * step if len(rises) else sound["e"]
        length = min(sound["e"] - sound["s"], 0.09)
        for old, new in ((sound["s"], release - length), (sound["e"], release)):
            if old > before[-1] + 1e-4 and new > after[-1] + 0.008 and new < last - 0.004:
                before.append(old)
                after.append(new)
        moved += 1
    before.append(last)
    tail = last - (end - begin - inside[-1]) * step if len(inside) else last
    after.append(max(tail, after[-1] + 0.012, last - 0.25 * (last - first)))
    for sound in sounds:
        sound["s"], sound["e"] = (float(v) for v in np.interp([sound["s"], sound["e"]], before, after))
    if sounds[0]["p"] in CLOSING:  # aligners start a word where its stop bursts, but the lips met before that
        sounds[0]["s"] = max(0.0, min(sounds[0]["s"], sounds[0]["e"] - 0.06))
    return sounds, moved


def read_words(path):
    words = json.loads(Path(path).read_text(encoding="utf8"))
    if isinstance(words, dict):
        words = words.get("words", [])
    if not isinstance(words, list) or not words:
        raise ValueError("Expected word times: [{\"w\": \"bom\", \"s\": 0.31, \"e\": 0.52}]")
    clean, now = [], 0.0
    for i, word in enumerate(words):
        if not isinstance(word, dict) or not {"w", "s", "e"} <= set(word) or not isinstance(word["w"], str):
            raise ValueError(f"Word {i + 1} needs w, s and e")
        start, end = float(word["s"]), float(word["e"])
        if not 0 <= start < end:
            raise ValueError(f"Word {i + 1}, {word['w']}: its end must come after its start")
        if start < now - 0.25:
            raise ValueError(f"Word {i + 1}, {word['w']}: starts before the word in front of it")
        start = max(start, now)
        if end - start < 0.02:
            end = start + 0.02
        clean.append(dict(word, s=start, e=end))
        now = end
    return clean


# ---------------------------------------------------------------- the mouth


def mouth(sounds, times, lead):
    """Every sound pulls the lips towards its shape, strongest at its middle; the result is their weighted mean at each time."""
    centres = np.array([(s["s"] + s["e"]) / 2 for s in sounds])
    lengths = np.array([max(0.03, s["e"] - s["s"]) for s in sounds])
    targets = np.array([SHAPES[s["p"]][0] for s in sounds], dtype=float)
    insist = np.array([SHAPES[s["p"]][1] * (1.25 if s["stress"] == 2 else 1.0) for s in sounds])
    # an unstressed vowel opens less than the same vowel under stress
    targets[:, 0] *= np.array([0.78 if s["p"] in VOWELS and s["stress"] != 2 else 1.0 for s in sounds])
    moved = times[:, None] + lead - centres[None]
    reach = 0.55 * lengths[None] + 0.022
    pull = insist[None] * np.exp(-((np.abs(moved) / reach) ** 1.6))
    # silence pulls towards rest: it grows with the distance to the nearest sound
    starts, ends = np.array([s["s"] for s in sounds]), np.array([s["e"] for s in sounds])
    away = np.maximum(np.maximum(starts[None] - times[:, None] - lead, times[:, None] + lead - ends[None]), 0).min(1)
    rest = 0.02 + np.clip(away / 0.12, 0, 1) ** 2
    curves = (pull @ targets) / (pull.sum(1) + rest)[:, None]
    curves[:, 3:5] = 0  # seal and bite are placed on their own, frame by frame
    return curves


def place_closures(sounds, curves, times, lead):
    """p, b and m shut the mouth, f and v bring the lip to the teeth. Each gets at least one full frame."""
    shown = times + lead
    closures, taken = [], {}
    for i, sound in enumerate(sounds):
        if sound["p"] not in CLOSING and sound["p"] not in ("f", "v"):
            continue
        frames = [int(k) for k in np.where((shown >= sound["s"]) & (shown <= sound["e"]))[0]]
        if not frames:
            frames = [int(np.abs(shown - (sound["s"] + sound["e"]) / 2).argmin())]
        # two closures with a vowel between them need an open frame in the middle: ma-mãe
        previous = closures[-1] if closures else None
        if previous and frames[0] <= previous["frames"][-1] + 1 and i - previous["at"] > 1:
            if len(frames) > 1 and previous["frames"][-1] + 1 not in frames[1:]:
                frames = frames[1:]
            elif len(previous["frames"]) > 1:
                previous["frames"].pop()
            elif frames[0] <= previous["frames"][-1] + 1 and previous["frames"][-1] + 2 < len(times):
                frames = [previous["frames"][-1] + 2]
        closures.append(dict(p=sound["p"], word=sound["word"], s=round(sound["s"], 3), e=round(sound["e"], 3), frames=frames, at=i))
    for closure in closures:
        column = 3 if closure["p"] in CLOSING else 4
        for frame in closure["frames"]:
            taken[frame] = column
            curves[frame, column] = 1.0
            curves[frame, 0] = min(curves[frame, 0], 0.10 if column == 3 else 0.14)
            curves[frame, 7 - column] = 0.0
    for frame, column in taken.items():  # the lips are on their way one frame earlier and later
        for beside in (frame - 1, frame + 1):
            if 0 <= beside < len(curves) and beside not in taken:
                curves[beside, column] = max(curves[beside, column], 0.25)
                curves[beside, 0] = min(curves[beside, 0], 0.55)
    for closure in closures:
        closure.pop("at")
    return closures


def blendshapes(curves):
    """The names of ARKit, which Faceit, MetaHuman and most face rigs know."""
    jaw, wide, round_, seal, bite, tongue = curves.T
    free = 1 - seal
    half = lambda name, value: {f"{name}Left": value, f"{name}Right": value}
    weights = {
        "jawOpen": jaw * 0.8,
        # with the jaw a little open, mouthClose brings the lips together over it
        "mouthClose": np.where(seal > 0.5, np.maximum(jaw * 0.8, 0.02), 0) * seal,
        "mouthFunnel": np.clip(round_ * (0.35 + 0.6 * jaw), 0, 1) * free,
        "mouthPucker": np.clip(round_ * (0.85 - 0.5 * jaw), 0, 1) * (1 - 0.6 * seal),
        **half("mouthStretch", 0.55 * wide * free),
        **half("mouthSmile", 0.22 * wide),
        **half("mouthLowerDown", np.clip(0.55 * jaw + 0.15 * wide - 0.3 * round_, 0, 1) * free * (1 - bite)),
        **half("mouthUpperUp", np.clip(0.30 * jaw + 0.12 * wide + 0.25 * bite, 0, 1) * free),
        **half("mouthPress", 0.45 * np.where(seal > 0.9, 1.0, 0.0)),
        "mouthRollLower": np.clip(0.75 * bite + 0.15 * seal, 0, 1),
        "tongueOut": np.clip(tongue - 0.85, 0, 1),
    }
    return weights


def letters(curves, talking):
    """The nine drawings of a simple 2D mouth. A closed, B teeth, C open, D wide open, E half round, F small round, G lip on teeth, H tongue, X rest."""
    chosen = []
    for (jaw, wide, round_, seal, bite, tongue), speaking in zip(curves, talking):
        if seal > 0.9:
            letter = "A"
        elif bite > 0.9:
            letter = "G"
        elif not speaking:
            letter = "X"
        elif round_ > 0.38 and jaw < 0.27:
            letter = "F"
        elif round_ > 0.28:
            letter = "E"
        elif tongue > 0.45 and jaw < 0.4:
            letter = "H"
        elif jaw > 0.48:
            letter = "D"
        elif jaw > 0.26:
            letter = "C"
        else:
            letter = "B"
        chosen.append(letter)
    for i in range(1, len(chosen) - 1):  # one-frame drawings flicker, except the closures that must be seen
        alone = chosen[i] != chosen[i - 1] and chosen[i] != chosen[i + 1]
        if alone and chosen[i] not in "AG":
            chosen[i] = chosen[i - 1] if chosen[i - 1] not in "AG" else chosen[i + 1] if chosen[i + 1] not in "AG" else chosen[i]
    return chosen


def build(words, fps=24.0, lang="pt", audio=None, lead_frames=1.25, duration=None):
    level, step = loudness_steps(audio) if audio else (None, None)
    sounds, moved, silent = [], 0, []
    for i, word in enumerate(words):
        last = i + 1 == len(words) or words[i + 1]["s"] - word["e"] > PAUSE
        part = spread(word, lang, last)
        if not part:
            silent.append(word["w"])
            continue
        if level is not None:
            part, found = anchor(part, level, step)
            moved += found
        for sound in part:
            sound["word"] = i
        sounds += part
    if not sounds:
        raise ValueError("No word could be read aloud: is --lang right?")
    count = int(np.ceil((duration or sounds[-1]["e"] + 0.4) * fps))
    times = (np.arange(count) + 0.5) / fps
    lead = lead_frames / fps
    curves = mouth(sounds, times, lead)
    closures = place_closures(sounds, curves, times, lead)
    near = np.array([min(max(s["s"] - t - lead, t + lead - s["e"], 0) for s in sounds) for t in times])
    weights = blendshapes(curves)
    return dict(
        version=1, fps=fps, lang=lang, frames=count, lead=lead_frames,
        parameters={name: [round(float(v), 3) for v in curves[:, k]] for k, name in enumerate(PARAMETERS)},
        weights={name: [round(float(v), 3) for v in values] for name, values in weights.items()},
        shapes=letters(curves, near < 0.06),
        closures=closures,
        sounds=[dict(p=s["p"], s=round(s["s"], 3), e=round(s["e"], 3), word=s["word"], stress=s["stress"]) for s in sounds],
        words=[w["w"] for w in words],
        unread=silent,
        closuresHeard=moved if audio else None,
    )


def check(lips):
    """Every p, b and m must be seen shut, close to where it is heard, and the mouth must open again between two of them."""
    problems = []
    seal, jaw = lips["parameters"]["seal"], lips["parameters"]["open"]
    fps, lead = lips["fps"], lips["lead"] / lips["fps"]
    shut = [s >= SEALED and o <= SHUT for s, o in zip(seal, jaw)]
    # the weights are what reaches the rig, so an edit there counts too
    close, opened = lips["weights"]["mouthClose"], lips["weights"]["jawOpen"]
    shut = [ok and close[f] >= opened[f] - 0.02 for f, ok in enumerate(shut)]
    drawn = lips["shapes"]
    previous = None
    for sound in lips["sounds"]:
        if sound["p"] not in CLOSING:
            continue
        name = f"/{sound['p']}/ of \"{lips['words'][sound['word']]}\" at {sound['s']:.2f} s"
        first = max(0, int((sound["s"] - lead) * fps) - 2)
        last = min(len(shut) - 1, int((sound["e"] - lead) * fps) + 2)
        frames = [f for f in range(first, last + 1) if shut[f]]
        if not frames:
            problems.append(f"{name}: the lips never close")
        elif not any(drawn[f] == "A" for f in frames):
            problems.append(f"{name}: no closed drawing")
        if frames and previous and sound["s"] - previous["e"] > 2.0 / fps and all(shut[previous["frame"] : frames[-1] + 1]):
            problems.append(f"{name}: the mouth does not open after the closure before it")
        previous = dict(e=sound["e"], frame=frames[0]) if frames else None
    changes = sum(1 for a, b in zip(drawn, drawn[1:]) if a != b)
    talking = sum(1 for letter in drawn if letter != "X") / fps
    return dict(
        ok=not problems, closures=sum(1 for s in lips["sounds"] if s["p"] in CLOSING), problems=problems,
        drawingsPerSecond=round(changes / max(talking, 0.1), 1),
    )


def main(args):
    if args and args[0] == "check":
        if len(args) != 2:
            raise SystemExit(__doc__)
        result = check(json.loads(Path(args[1]).read_text(encoding="utf8")))
        print(json.dumps(result, ensure_ascii=False, indent=1))
        sys.exit(0 if result["ok"] else 1)
    options, files = {"--audio": None, "--fps": 24.0, "--lang": "pt", "--lead": 1.25, "--duration": None}, []
    rest = list(args)
    while rest:
        item = rest.pop(0)
        if item in options and rest:
            value = rest.pop(0)
            options[item] = value if item in ("--audio", "--lang") else float(value)
        elif item.startswith("--"):
            raise ValueError(f"Unknown option {item}")
        else:
            files.append(item)
    if len(files) != 2:
        raise SystemExit(__doc__)
    if not 8 <= options["--fps"] <= 120 or not 0 <= options["--lead"] <= 4:
        raise ValueError("--fps goes from 8 to 120 and --lead from 0 to 4 frames")
    lips = build(read_words(files[0]), options["--fps"], options["--lang"], options["--audio"], options["--lead"], options["--duration"])
    result = check(lips)
    Path(files[1]).write_text(json.dumps(lips, ensure_ascii=False))
    print(json.dumps(dict(output=files[1], frames=lips["frames"], fps=lips["fps"], unread=lips["unread"], closuresHeard=lips["closuresHeard"], check=result), ensure_ascii=False))
    sys.exit(0 if result["ok"] else 1)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (ValueError, OSError, KeyError) as error:
        sys.exit(f"lips: {error}")
