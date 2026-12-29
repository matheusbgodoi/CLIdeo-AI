"""Recorded instruments for original music, fetched one at a time and measured before they are played.

    clideo score bank list                                   every instrument, its articulations and state
    clideo score bank show NAME                              range, layers and the strokes of a drum
    clideo score bank fetch NAME[,NAME] [--to DIR]           download only these (CC0, pinned commits)
    clideo score bank index FOLDER NAME ARTICULATION KIND    add recordings of your own; KIND is held, struck or drum

Both libraries are public domain (CC0): VSCO 2 Community Edition and VCSL, by Versilian Studios. The licence text is kept
beside the recordings. The libraries name octaves differently, so the pitch of every note is measured and the octave of
a folder is settled by a vote of all its notes.
"""

import json
import os
import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from dsp import SR, decibels, envelope, filtered, k_weight, read

VERSION = 8  # raise it when measure() changes: banks on disk are then measured again without a download
HOME = Path.home() / ".cache" / "clideo" / "instruments"
AUDIO = (".wav", ".flac", ".aif", ".aiff", ".ogg", ".mp3")
KINDS = ("held", "struck", "drum")
REPOS = {
    "vsco": ("sgossner/VSCO-2-CE", "52ceb8232052f43e60090dbdccc6eff7d0252ac2"),
    "vcsl": ("sgossner/VCSL", "7f9e4b50cf48d03092cbcb8091c77bc67cd81409"),
}
# name: (repository, seat in metres (right of the centre line, depth), {articulation: (folder, kind, file filter)})
# held: a tone that lasts; struck: a tone that decays; drum: no note; tuned: a drum whose loudest partial is its note
CATALOG = {
    "violin": ("vsco", (-1.6, 3.0), {
        "sus": ("Strings/Solo Violin/Arco Vib", "held", ""),
        "pizz": ("Strings/Solo Violin/Pizz", "struck", ""),
        "stac": ("Strings/Solo Violin/spic", "struck", ""),
    }),
    "violins": ("vsco", (-2.6, 4.2), {
        "sus": ("Strings/Violin Section/susVib", "held", ""),
        "pizz": ("Strings/Violin Section/Pizz", "struck", ""),
        "stac": ("Strings/Violin Section/Spic", "struck", ""),
        "trem": ("Strings/Violin Section/Trem", "held", ""),
    }),
    "violas": ("vsco", (1.2, 4.4), {
        "sus": ("Strings/Viola Section/susvib", "held", ""),
        "pizz": ("Strings/Viola Section/pizz", "struck", ""),
        "stac": ("Strings/Viola Section/spic", "struck", ""),
        "trem": ("Strings/Viola Section/trem", "held", ""),
    }),
    "cellos": ("vsco", (2.4, 4.0), {
        "sus": ("Strings/Cello Section/susvib", "held", ""),
        "pizz": ("Strings/Cello Section/pizzT", "struck", ""),
        "stac": ("Strings/Cello Section/spic", "struck", ""),
        "trem": ("Strings/Cello Section/trem", "held", ""),
    }),
    "bass": ("vsco", (3.0, 4.8), {
        "sus": ("Strings/Solo Contrabass/SusVib", "held", ""),
        "pizz": ("Strings/Solo Contrabass/Pizz", "struck", ""),
        "stac": ("Strings/Solo Contrabass/Spic", "struck", ""),
    }),
    "harp": ("vsco", (-3.0, 4.6), {
        "ring": ("Strings/Harp", "struck", ""),
    }),
    "folkharp": ("vcsl", (-2.4, 3.6), {
        "ring": ("Chordophones/Composite Chordophones/Folk Harp", "struck", "Normal"),
    }),
    "flute": ("vsco", (-0.8, 4.6), {
        "sus": ("Woodwinds/Flute/susvib", "held", ""),
        "plain": ("Woodwinds/Flute/susNV", "held", ""),
        "stac": ("Woodwinds/Flute/stac", "struck", ""),
    }),
    "clarinet": ("vsco", (0.8, 5.0), {
        "sus": ("Woodwinds/Clarinet/susLong", "held", ""),
        "stac": ("Woodwinds/Clarinet/stac", "struck", ""),
    }),
    "oboe": ("vsco", (0.4, 4.7), {
        "sus": ("Woodwinds/Oboe/Vib", "held", ""),
        "stac": ("Woodwinds/Oboe/Stacc", "struck", ""),
    }),
    "bassoon": ("vsco", (1.4, 5.0), {
        "sus": ("Woodwinds/Bassoon/vib", "held", ""),
        "stac": ("Woodwinds/Bassoon/stac", "struck", ""),
    }),
    "recorder": ("vcsl", (-0.6, 3.6), {
        "sus": ("Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/SusVib", "held", ""),
        "stac": ("Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/Staccato", "struck", ""),
    }),
    "ocarina": ("vcsl", (-0.4, 3.4), {
        "sus": ("Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib", "held", ""),
    }),
    "harmonica": ("vcsl", (0.6, 3.0), {
        "sus": ("Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Vib", "held", ""),
        "plain": ("Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Normal", "held", ""),
    }),
    "tenorsax": ("vcsl", (0.9, 3.4), {
        "sus": ("Aerophones/Reed Aerophones/Tenor Saxophone/Vibrato", "held", ""),
        "plain": ("Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato", "held", ""),
        "stac": ("Aerophones/Reed Aerophones/Tenor Saxophone/Staccato", "struck", ""),
    }),
    "horn": ("vsco", (-1.8, 6.0), {
        "sus": ("Brass/F Horn/sus", "held", ""),
        "stac": ("Brass/F Horn/stac", "struck", ""),
    }),
    "trumpet": ("vsco", (1.6, 6.0), {
        "sus": ("Brass/Trumpet/susvib", "held", ""),
        "stac": ("Brass/Trumpet/stac", "struck", ""),
        "mute": ("Brass/Trumpet/harmonM-sus", "held", ""),
    }),
    "trombone": ("vsco", (2.4, 6.2), {
        "sus": ("Brass/Tenor Trombone/sus", "held", ""),
        "stac": ("Brass/Tenor Trombone/stac", "struck", ""),
    }),
    "tuba": ("vsco", (3.0, 6.2), {
        "sus": ("Brass/Tuba/sus", "held", ""),
        "stac": ("Brass/Tuba/stac", "struck", ""),
    }),
    "piano": ("vsco", (-0.9, 3.2), {
        "ring": ("Keys/Upright Nr1", "struck", ""),
    }),
    "harpsichord": ("vcsl", (-0.9, 3.4), {
        "ring": ("Chordophones/Zithers/Harpsichord, English/Sustains/Normal", "struck", ""),
    }),
    "kalimba": ("vcsl", (-0.5, 2.8), {
        "ring": ("Idiophones/Plucked Idiophones/Kalimba, Kenya", "struck", ""),
    }),
    "marimba": ("vcsl", (1.6, 4.0), {
        "ring": ("Idiophones/Struck Idiophones/Marimba", "struck", ""),
    }),
    "vibraphone": ("vcsl", (1.8, 4.0), {
        "ring": ("Idiophones/Struck Idiophones/Vibraphone/Soft Mallets", "struck", ""),
    }),
    "xylophone": ("vcsl", (1.8, 4.4), {
        "ring": ("Idiophones/Struck Idiophones/Xylophone/Medium Mallets", "struck", ""),
    }),
    "glockenspiel": ("vcsl", (-1.4, 4.4), {
        "ring": ("Idiophones/Struck Idiophones/Glockenspiel", "struck", ""),
    }),
    "chimes": ("vcsl", (-1.0, 4.2), {
        "ring": ("Idiophones/Struck Idiophones/Hand Chimes", "struck", ""),
    }),
    "strumstick": ("vcsl", (-1.2, 2.8), {
        "ring": ("Chordophones/Composite Chordophones/Strumstick/Finger", "struck", "Main"),
    }),
    "timpani": ("vcsl", (2.8, 6.4), {
        "ring": ("Membranophones/Struck Membranophones/Timpani 1/Hit", "tuned", ""),
    }),
    "tambourine": ("vcsl", (1.0, 3.8), {
        "hit": ("Idiophones/Struck Idiophones/Tambourine 1", "drum", ""),
    }),
    "shaker": ("vcsl", (-1.6, 3.6), {
        "hit": ("Idiophones/Struck Idiophones/Shaker, Small", "drum", ""),
    }),
    "agogo": ("vcsl", (1.4, 3.8), {
        "hit": ("Idiophones/Struck Idiophones/Agogo Bells", "drum", ""),
    }),
    "triangle": ("vcsl", (-1.8, 4.0), {
        "hit": ("Idiophones/Struck Idiophones/Triangles", "drum", "Hit"),
    }),
    "woodblock": ("vcsl", (1.2, 3.8), {
        "hit": ("Idiophones/Struck Idiophones/Woodblock", "drum", ""),
    }),
    "claves": ("vcsl", (-1.2, 3.8), {
        "hit": ("Idiophones/Struck Idiophones/Claves", "drum", ""),
    }),
    "claps": ("vcsl", (0.2, 3.4), {
        "hit": ("Idiophones/Struck Idiophones/Claps", "drum", ""),
    }),
    "cajon": ("vcsl", (0.0, 3.4), {
        "hit": ("Idiophones/Struck Idiophones/Cajon", "drum", ""),
    }),
    "framedrum": ("vcsl", (0.4, 3.6), {
        "hit": ("Membranophones/Struck Membranophones/Frame Drum", "drum", ""),
    }),
    "conga": ("vcsl", (1.0, 3.6), {
        "hit": ("Membranophones/Struck Membranophones/Conga", "drum", ""),
    }),
    "bongos": ("vcsl", (-0.8, 3.6), {
        "hit": ("Membranophones/Struck Membranophones/Bongos", "drum", "Hit"),
    }),
    "bassdrum": ("vcsl", (0.0, 6.0), {
        "hit": ("Membranophones/Struck Membranophones/Bass Drum 1", "drum", ""),
    }),
    "snare": ("vcsl", (-0.4, 4.6), {
        "hit": ("Membranophones/Struck Membranophones/Snare Drum, Modern 1", "drum", ""),
    }),
    "cymbal": ("vcsl", (0.8, 6.0), {
        "hit": ("Idiophones/Struck Idiophones/Suspended Cymbal 1", "drum", ""),
    }),
}

STEPS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
FORCE = {
    "ppp": 0.05, "pp": 0.15, "p": 0.3, "mp": 0.42, "mf": 0.58, "f": 0.78, "ff": 0.92, "fff": 1.0,
    "quiet": 0.25, "soft": 0.3, "medium": 0.55, "med": 0.55, "loud": 0.85, "hard": 0.85,
}
NOT_A_STROKE = {"mid", "main", "sum", "far", "close", "nloop"}


# ---------------------------------------------------------------- what a file name says


def words(stem):
    return [w for w in re.split(r"[_\- ]|\.(?!\d)", stem) if w]


def named_note(stem):
    """The note written in a file name, as a MIDI number, or None."""
    for word in reversed(words(stem)):
        m = re.fullmatch(r"([A-Ga-g])(#|s|b)?(-?\d)", word)
        if m:
            return STEPS[m[1].upper()] + {"#": 1, "s": 1, "b": -1, None: 0}[m[2]] + 12 * (int(m[3]) + 1)
    return None


def named_force(stem):
    """The dynamic written in a file name: ("layer", 2) for v2 or vl2, ("force", 0..1) for pp to ff, or None."""
    for word in words(stem.lower()):
        m = re.fullmatch(r"(?:v|vl|dyn)(\d+)", word)
        if m:
            return ("layer", int(m[1]))
        if re.sub(r"\d+$", "", word) in FORCE:
            return ("force", FORCE[re.sub(r"\d+$", "", word)])
    return None


def named_stroke(stem):
    """What kind of stroke a drum recording holds: the words left when dynamics, takes and microphones are removed."""
    kept = []
    for word in words(stem.lower()):
        plain = re.sub(r"\d+$", "", word)
        if plain in FORCE or plain in NOT_A_STROKE or not plain or re.fullmatch(r"(v|vl|rr|r|dyn)\d+", word):
            continue
        kept.append(word)
    return "-".join(kept) or "hit"


# ---------------------------------------------------------------- measuring one recording


def peak_near(spectrum, frequency, width, bin_hz):
    a, b = max(1, int(frequency * (1 - width) / bin_hz)), int(frequency * (1 + width) / bin_hz) + 2
    return spectrum[a:b].max(initial=0)


def octave_score(spectrum, f, bin_hz):
    """How well a harmonic series on f explains the spectrum."""
    partials = [h * f for h in range(1, 11) if h * f < 9000]
    found = sum(peak_near(spectrum, p, 0.015, bin_hz) / (1 + 0.15 * i) for i, p in enumerate(partials))
    # an octave too low leaves the space between its partials empty where the real tone has every other one
    odd = sum(peak_near(spectrum, p, 0.015, bin_hz) for p in partials[0:8:2])
    even = sum(peak_near(spectrum, p, 0.015, bin_hz) for p in partials[1:8:2])
    between = sum(peak_near(spectrum, p + f / 2, 0.015, bin_hz) for p in partials[:6])
    return found - 0.9 * between - 0.8 * max(0.0, even - 4 * odd)


def spectrum_of(mono):
    size = 1 << 18
    n = min(len(mono), int(2.0 * SR))
    spectrum = np.abs(np.fft.rfft(mono[:n] * np.hanning(n), size))
    return spectrum / (spectrum.max() + 1e-12), SR / size


def find_octave(mono, guess):
    """The best octave shift from the named note, and how much better it is than the next one."""
    spectrum, bin_hz = spectrum_of(mono)
    scores = {}
    for shift in (-24, -12, 0, 12, 24):
        f = 440 * 2 ** ((guess + shift - 69) / 12)
        if 24 < f < 5000:
            scores[shift] = octave_score(spectrum, f, bin_hz)
    order = sorted(scores, key=scores.get, reverse=True)
    lead = scores[order[0]] - (scores[order[1]] if len(order) > 1 else 0)
    return order[0], float(max(0.0, lead))


def fine_pitch(mono, note, partials=6):
    """The sounding pitch around a known note. The centre of each partial is used, so vibrato averages out."""
    spectrum, bin_hz = spectrum_of(mono)
    f = 440 * 2 ** ((note - 69) / 12)
    power = spectrum**2
    votes = []
    for h in range(1, partials + 1):
        if h * f > 9000:
            break
        a, b = int(h * f * 2 ** (-0.6 / 12) / bin_hz), int(h * f * 2 ** (0.6 / 12) / bin_hz) + 2
        k = a + int(power[a:b].argmax())
        reach = max(3, int(h * f * 0.011 / bin_hz))
        part = slice(max(1, k - reach), k + reach + 1)
        weight = power[part].sum()
        centre = (np.arange(part.start, part.stop) * power[part]).sum() / (weight + 1e-20) * bin_hz / h
        votes.append((centre, np.sqrt(weight)))
    votes = np.array(votes)
    middle = float((votes[:, 0] * votes[:, 1]).sum() / votes[:, 1].sum())
    return 69 + 12 * float(np.log2(middle / 440))


def right_name(mono, note):
    """A few files carry the name of the key beside theirs. Move by one semitone when nearly all the sound is there."""
    spectrum, bin_hz = spectrum_of(mono)

    def energy(candidate):
        f = 440 * 2 ** ((candidate - 69) / 12)
        return sum(peak_near(spectrum, h * f, 0.023, bin_hz) ** 2 for h in range(1, 5) if h * f < 9000)

    best = max((note, note - 1, note + 1), key=energy)
    return best if energy(best) > 10 * energy(note) else note


def steady_pitch(mono, note):
    """The usual pitch over a held tone and how far it wanders, in semitones."""
    size = SR // 2
    starts = range(0, max(1, len(mono) - size), max(size, (len(mono) - size) // 8))
    found = [fine_pitch(mono[at : at + size], note) for at in starts]
    return float(np.median(found)), float(np.percentile(found, 90) - np.percentile(found, 10))


def loudest_note(mono):
    """For kettledrums: their partials are not harmonic, and the loudest one is heard as the note."""
    spectrum, bin_hz = spectrum_of(mono)
    a, b = int(50 / bin_hz), int(260 / bin_hz)
    return round(69 + 12 * np.log2((a + spectrum[a:b].argmax()) * bin_hz / 440))


def body_level(mono):
    """Loudness of a stretch as the ear weighs it, in dB."""
    return float(10 * np.log10((filtered(mono, k_weight) ** 2).mean() + 1e-14))


def measure(path, kind):
    """What a player has to know about one recording: where it starts, its note, its steady part, how loud and how clean it is."""
    x = read(path)
    mono = x.mean(1)
    mono = mono - mono.mean()
    hop = SR // 1000
    level = envelope(mono, hop, SR // 250)
    top = level.max()
    if top < 1e-5 or len(mono) < SR // 50:
        return None
    stem = Path(path).stem
    stroke = named_stroke(stem)
    slow = envelope(mono, hop, SR // 20)
    floor = np.percentile(slow, 2)
    onset = int(np.argmax(level > max(0.06 * top, min(4 * floor, 0.3 * top))))
    if kind == "drum" and "cresc" in stroke:
        beat = int(np.argmax(slow))
    else:
        first = level[onset : onset + (400 if kind == "held" else 120)]
        beat = onset + int(np.argmax(level[onset:] > 0.5 * first.max()))
    row = dict(kind=kind, onset=onset * hop, beat=beat * hop, samples=len(x), mark=named_force(stem))
    quiet_from = np.where(slow > max(2.5 * floor, slow.max() * 0.0012))[0]
    row["ends"] = int(min(len(x), (quiet_from[-1] + 1) * hop)) if len(quiet_from) else len(x)
    start = beat * hop
    if kind == "held":
        after = slow[beat:]
        tone_level = np.median(after[after > 0.3 * slow.max()])
        end = start + int(np.where(after > 0.4 * tone_level)[0][-1]) * hop
        first = min(start + int(0.30 * SR), max(start, end - SR // 2))
        row["steady"] = [first, max(end - int(0.20 * SR), first + SR // 5)]
        row["release"] = max(row["steady"][1], start + int(np.where(after > 0.7 * tone_level)[0][-1]) * hop)
        body = mono[row["steady"][0] : row["steady"][1]]
    else:
        body = mono[start : start + int((0.12 if kind == "drum" else 0.3) * SR)]
    row["level"] = body_level(body if len(body) > 480 else mono)
    row["clean"] = float(decibels(np.sqrt((body**2).mean())) - decibels(floor))
    if kind == "drum":
        row["stroke"] = stroke
        return row
    if kind == "tuned":
        guess = loudest_note(mono[start + SR // 10 : start + SR])
        row["kind"], row["stroke"] = "struck", stroke
    else:
        guess = named_note(stem)
    if guess is None:
        return None
    tone = body if kind == "held" else mono[start + int(0.03 * SR) :]
    if len(tone) < 4096:
        tone = mono[onset * hop :]
    row["named"] = guess
    row["octave"], row["sure"] = (0, 1.0) if kind == "tuned" else find_octave(tone, guess)
    row["pitches"], row["wander"] = {}, 0.0
    for octave in (-24, -12, 0, 12, 24):
        if not 26 < guess + octave < 110:
            continue
        if kind == "held":
            note = right_name(tone, guess + octave)
            row["pitches"][str(octave)], wander = steady_pitch(tone, note)
            row["wander"] = wander if octave == row["octave"] else row["wander"]
        elif kind == "tuned":
            row["pitches"][str(octave)] = fine_pitch(tone, guess + octave, 1)
        else:
            row["pitches"][str(octave)] = fine_pitch(tone[: int(1.2 * SR)], right_name(tone, guess + octave))
    return row


# ---------------------------------------------------------------- settling a folder


def settle_octaves(rows):
    """Every file of one articulation names octaves the same way, so the notes vote and strays are corrected."""
    votes = {}
    for row in rows:
        if "octave" in row:
            votes[row["octave"]] = votes.get(row["octave"], 0) + 0.05 + row["sure"]
    if votes:
        shift = max(votes, key=votes.get)
        for row in rows:
            pitches = row.pop("pitches")
            row.pop("sure")
            row["agrees"] = row.pop("octave") == shift
            row["midi"] = pitches.get(str(shift), float(row["named"] + shift))
        groups = {}
        for row in rows:
            named = row.pop("named")
            groups.setdefault(row.get("stroke", named), []).append(row)  # a kettledrum is one drum, whatever was read
        for takes in groups.values():
            settle_tuning(takes)
    return rows


def settle_tuning(takes):
    """Takes of one note agree within a few cents; a take that does not was misread, so it gets the pitch of the others."""
    middle = float(np.median([row["midi"] for row in takes]))
    for row in takes:
        if len(takes) > 2 and abs(row["midi"] - middle) > 0.1:
            row["midi"] = middle


def settle_force(rows):
    """v1, v2, v3 mean soft to loud, but how many there are differs: turn them into 0 to 1."""
    groups = {}
    for row in rows:
        groups.setdefault(row.get("stroke"), []).append(row)
    for group in groups.values():
        known = sorted({r["mark"][1] for r in group if r["mark"] and r["mark"][0] == "layer"})
        for row in group:
            how, value = row.pop("mark") or ("force", 0.58)
            if how == "layer":
                value = 0.58 if len(known) < 2 else 0.25 + 0.65 * known.index(value) / (len(known) - 1)
            row["force"] = round(value, 3)
    return rows


def shorten_strokes(rows):
    """tamb1-hit, tamb1-roll and tamb1-shake become hit, roll and shake."""
    strokes = [r["stroke"].split("-") for r in rows if "stroke" in r]
    while strokes and all(len(s) > 1 and s[0] == strokes[0][0] for s in strokes):
        strokes = [s[1:] for s in strokes]
    for row, stroke in zip([r for r in rows if "stroke" in r], strokes):
        row["stroke"] = "-".join(stroke)
    return rows


def measure_all(jobs):
    """jobs: (articulation, kind, path, name to store). Returns rows per articulation."""
    with ThreadPoolExecutor(4) as pool:
        rows = list(pool.map(lambda job: measure(job[2], job[1]), jobs))
    parts = {}
    for (articulation, _, _, stored), row in zip(jobs, rows):
        if row:
            row["file"] = stored
            parts.setdefault(articulation, []).append(row)
    return {a: shorten_strokes(settle_force(settle_octaves(r))) for a, r in parts.items()}


# ---------------------------------------------------------------- the bank on disk


def save(folder, name, seat, parts, source):
    index = dict(version=VERSION, name=name, seat=seat, source=source, articulations=parts)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "bank.json").write_text(json.dumps(index, indent=1))
    return index


def load(name, home=HOME, fetch_missing=True):
    """One instrument ready to play, with full paths. Catalogue instruments are downloaded when missing."""
    folder = Path(home) / name
    path = folder / "bank.json"
    index = json.loads(path.read_text()) if path.exists() else None
    if index and index.get("version") != VERSION and name not in CATALOG:
        raise ValueError(f"{name} was indexed by an older version: run clideo score bank index again")
    if not index or index.get("version") != VERSION:
        if not fetch_missing:
            raise ValueError(f"{name} is not in {home}: run clideo score bank fetch {name}")
        index = fetch(name, home)
    for rows in index["articulations"].values():
        for row in rows:
            row["path"] = str(folder / row["file"])  # an absolute file name wins over the folder
    return index


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "clideo"})
    with urllib.request.urlopen(request, timeout=60) as reply:
        return reply.read()


def library_files(repo):
    """Every file of a pinned library, kept so that GitHub is asked once."""
    path, commit = REPOS[repo]
    cached = HOME / f"{repo}-{commit[:8]}.json"
    if not cached.exists():
        tree = json.loads(get(f"https://api.github.com/repos/{path}/git/trees/{commit}?recursive=1"))["tree"]
        cached.parent.mkdir(parents=True, exist_ok=True)
        cached.write_text(json.dumps([entry["path"] for entry in tree if entry["type"] == "blob"]))
    return json.loads(cached.read_text())


def download(url, target):
    if target.exists():
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_name(f"{target.name}.{os.getpid()}.part")  # two renders may fetch the same instrument
    part.write_bytes(get(url))
    part.replace(target)


def fetch(name, home=HOME):
    if name not in CATALOG:
        raise ValueError(f"No instrument called {name}. Run: clideo score bank list")
    folder = Path(home) / name
    repo, seat, articulations = CATALOG[name]
    path, commit = REPOS[repo]
    files = library_files(repo)
    raw = f"https://raw.githubusercontent.com/{path}/{commit}/"
    wanted, jobs = [], []
    for articulation, (source, kind, only) in articulations.items():
        for file in files:
            parent, _, leaf = file.rpartition("/")
            if parent == source and leaf.lower().endswith((".wav", ".flac")) and only.lower() in leaf.lower():
                stored = f"{articulation}/{leaf}"
                wanted.append((raw + urllib.parse.quote(file), folder / stored))
                jobs.append((articulation, kind, folder / stored, stored))
    if not jobs:
        raise ValueError(f"The library no longer holds {name}")
    licence = next((f for f in files if f.lower().startswith("license")), None)
    if licence:
        wanted.append((raw + urllib.parse.quote(licence), folder / "LICENSE.txt"))
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda job: download(*job), wanted))
    parts = measure_all(jobs)
    return save(folder, name, seat, parts, dict(library=path, commit=commit, licence="CC0-1.0"))


def index(source, name, articulation, kind, home=HOME):
    """Recordings of your own. Name the note in each file (Reed_A4_v2.wav); drums need no note."""
    if kind not in KINDS or not re.fullmatch(r"[a-z0-9-]+", name) or not re.fullmatch(r"[a-z0-9-]+", articulation):
        raise ValueError("Give a short lower-case name, an articulation and held, struck or drum")
    files = sorted(p for p in Path(source).rglob("*") if p.suffix.lower() in AUDIO)
    parts = measure_all([(articulation, kind, p.resolve(), str(p.resolve())) for p in files])
    if not parts:
        raise ValueError("No usable recordings: is the note written in each file name?")
    folder = Path(home) / name
    old = json.loads((folder / "bank.json").read_text()) if (folder / "bank.json").exists() else {}
    kept = old.get("articulations", {}) if old.get("version") == VERSION else {}
    seat = old.get("seat", (0.0, 3.4))
    return save(folder, name, seat, {**kept, **parts}, dict(library="your own recordings"))


# ---------------------------------------------------------------- reports


def note_name(midi):
    names = "C C# D Eb E F F# G Ab A Bb B".split()
    return f"{names[round(midi) % 12]}{round(midi) // 12 - 1}"


def summary(bank):
    """What a composer needs: the written range, the force layers, takes per note, and drum strokes."""
    parts = {}
    for name, rows in bank["articulations"].items():
        item = dict(kind=rows[0]["kind"], recordings=len(rows), layers=len({r["force"] for r in rows}))
        if rows[0]["kind"] == "drum":
            item["strokes"] = sorted({r["stroke"] for r in rows})
        else:
            notes = sorted(r["midi"] for r in rows)
            item["octavesCorrected"] = sum(not r["agrees"] for r in rows)
            item["recorded"] = f"{note_name(notes[0])} to {note_name(notes[-1])}"
        parts[name] = item
    return dict(instrument=bank["name"], licence=bank["source"].get("licence"), library=bank["source"]["library"], articulations=parts)


def main(args):
    home = HOME
    if "--to" in args:
        at = args.index("--to")
        home = Path(args[at + 1]).expanduser()
        args = args[:at] + args[at + 2 :]
    task, *rest = args or ["list"]
    if task == "list" and not rest:
        for name, (repo, _, articulations) in CATALOG.items():
            print(f"{name:13} {' '.join(articulations):24} {'ready' if (home / name / 'bank.json').exists() else repo}")
        for folder in sorted(home.glob("*/bank.json")):
            if folder.parent.name not in CATALOG:
                print(f"{folder.parent.name:13} {'your own':24} ready")
    elif task == "fetch" and len(rest) == 1:
        for name in rest[0].split(","):
            print(json.dumps(summary(load(name, home) if name in CATALOG else fetch(name, home))))
    elif task == "show" and len(rest) == 1:
        print(json.dumps(summary(load(rest[0], home, fetch_missing=rest[0] in CATALOG)), indent=1))
    elif task == "index" and len(rest) == 4:
        print(json.dumps(summary(index(*rest, home=home))))
    else:
        raise SystemExit(__doc__)
