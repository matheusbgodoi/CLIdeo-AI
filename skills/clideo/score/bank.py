"""Recorded instruments for original music, fetched one at a time and measured before they are played.

bank.py list                                   every instrument, its articulations and size
bank.py fetch NAME[,NAME] [--to DIR]           download only these (CC0, pinned commits)
bank.py index FOLDER NAME ARTICULATION KIND    add recordings of your own; KIND is held, struck or drum

Both libraries are public domain (CC0): VSCO 2 Community Edition and VCSL, by Versilian Studios. The licence text is kept
beside the recordings. File names disagree about octaves, so the pitch of every note is measured.
"""

import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import av
import numpy as np

SR = 48000
HOME = Path.home() / ".cache" / "clideo" / "instruments"
REPOS = {
    "vsco": ("sgossner/VSCO-2-CE", "52ceb8232052f43e60090dbdccc6eff7d0252ac2"),
    "vcsl": ("sgossner/VCSL", "7f9e4b50cf48d03092cbcb8091c77bc67cd81409"),
}
S, W, B, C = "Strings/", "Woodwinds/", "Brass/", "Chordophones/"
I, M, A = "Idiophones/Struck Idiophones/", "Membranophones/Struck Membranophones/", "Aerophones/"
# name: (repository, seat in metres from the listener's centre line and depth, {articulation: (folder, kind, file filter)})
CATALOG = {
    "violin": ("vsco", (-1.6, 3.0), {"sus": (S + "Solo Violin/Arco Vib", "held", ""), "pizz": (S + "Solo Violin/Pizz", "struck", ""), "stac": (S + "Solo Violin/spic", "struck", "")}),
    "violins": ("vsco", (-2.6, 4.2), {"sus": (S + "Violin Section/susVib", "held", ""), "pizz": (S + "Violin Section/Pizz", "struck", ""), "stac": (S + "Violin Section/Spic", "struck", ""), "trem": (S + "Violin Section/Trem", "held", "")}),
    "violas": ("vsco", (1.2, 4.4), {"sus": (S + "Viola Section/susvib", "held", ""), "pizz": (S + "Viola Section/pizz", "struck", ""), "stac": (S + "Viola Section/spic", "struck", ""), "trem": (S + "Viola Section/trem", "held", "")}),
    "cellos": ("vsco", (2.4, 4.0), {"sus": (S + "Cello Section/susvib", "held", ""), "pizz": (S + "Cello Section/pizzT", "struck", ""), "stac": (S + "Cello Section/spic", "struck", ""), "trem": (S + "Cello Section/trem", "held", "")}),
    "bass": ("vsco", (3.0, 4.8), {"sus": (S + "Solo Contrabass/SusVib", "held", ""), "pizz": (S + "Solo Contrabass/Pizz", "struck", ""), "stac": (S + "Solo Contrabass/Spic", "struck", "")}),
    "harp": ("vsco", (-3.0, 4.6), {"ring": (S + "Harp", "struck", "")}),
    "folkharp": ("vcsl", (-2.4, 3.6), {"ring": (C + "Composite Chordophones/Folk Harp", "struck", "Normal")}),
    "flute": ("vsco", (-0.8, 4.6), {"sus": (W + "Flute/susvib", "held", ""), "plain": (W + "Flute/susNV", "held", ""), "stac": (W + "Flute/stac", "struck", "")}),
    "clarinet": ("vsco", (0.8, 5.0), {"sus": (W + "Clarinet/susLong", "held", ""), "stac": (W + "Clarinet/stac", "struck", "")}),
    "oboe": ("vsco", (0.4, 4.7), {"sus": (W + "Oboe/Vib", "held", ""), "stac": (W + "Oboe/Stacc", "struck", "")}),
    "bassoon": ("vsco", (1.4, 5.0), {"sus": (W + "Bassoon/vib", "held", ""), "stac": (W + "Bassoon/stac", "struck", "")}),
    "recorder": ("vcsl", (-0.6, 3.6), {"sus": (A + "Edge-blown Aerophones/Baroque Alto Recorder/SusVib", "held", ""), "stac": (A + "Edge-blown Aerophones/Baroque Alto Recorder/Staccato", "struck", "")}),
    "ocarina": ("vcsl", (-0.4, 3.4), {"sus": (A + "Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib", "held", "")}),
    "harmonica": ("vcsl", (0.6, 3.0), {"sus": (A + "Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Vib", "held", ""), "plain": (A + "Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Normal", "held", "")}),
    "tenorsax": ("vcsl", (0.9, 3.4), {"sus": (A + "Reed Aerophones/Tenor Saxophone/Vibrato", "held", ""), "plain": (A + "Reed Aerophones/Tenor Saxophone/Non-Vibrato", "held", ""), "stac": (A + "Reed Aerophones/Tenor Saxophone/Staccato", "struck", "")}),
    "horn": ("vsco", (-1.8, 6.0), {"sus": (B + "F Horn/sus", "held", ""), "stac": (B + "F Horn/stac", "struck", "")}),
    "trumpet": ("vsco", (1.6, 6.0), {"sus": (B + "Trumpet/susvib", "held", ""), "stac": (B + "Trumpet/stac", "struck", ""), "mute": (B + "Trumpet/harmonM-sus", "held", "")}),
    "trombone": ("vsco", (2.4, 6.2), {"sus": (B + "Tenor Trombone/sus", "held", ""), "stac": (B + "Tenor Trombone/stac", "struck", "")}),
    "tuba": ("vsco", (3.0, 6.2), {"sus": (B + "Tuba/sus", "held", ""), "stac": (B + "Tuba/stac", "struck", "")}),
    "piano": ("vsco", (-0.9, 3.2), {"ring": ("Keys/Upright Nr1", "struck", "")}),
    "harpsichord": ("vcsl", (-0.9, 3.4), {"ring": (C + "Zithers/Harpsichord, English/Sustains/Normal", "struck", "")}),
    "kalimba": ("vcsl", (-0.5, 2.8), {"ring": ("Idiophones/Plucked Idiophones/Kalimba, Kenya", "struck", "")}),
    "marimba": ("vcsl", (1.6, 4.0), {"ring": (I + "Marimba", "struck", "")}),
    "vibraphone": ("vcsl", (1.8, 4.0), {"ring": (I + "Vibraphone/Soft Mallets", "struck", "")}),
    "xylophone": ("vcsl", (1.8, 4.4), {"ring": (I + "Xylophone/Medium Mallets", "struck", "")}),
    "glockenspiel": ("vcsl", (-1.4, 4.4), {"ring": (I + "Glockenspiel", "struck", "")}),
    "chimes": ("vcsl", (-1.0, 4.2), {"ring": (I + "Hand Chimes", "struck", "")}),
    "strumstick": ("vcsl", (-1.2, 2.8), {"ring": (C + "Composite Chordophones/Strumstick/Finger", "struck", "Main")}),
    "timpani": ("vcsl", (2.8, 6.4), {"ring": (M + "Timpani 1/Hit", "struck", "")}),
    "tambourine": ("vcsl", (1.0, 3.8), {"hit": (I + "Tambourine 1", "drum", "")}),
    "shaker": ("vcsl", (-1.6, 3.6), {"hit": (I + "Shaker, Small", "drum", "")}),
    "agogo": ("vcsl", (1.4, 3.8), {"hit": (I + "Agogo Bells", "drum", "")}),
    "triangle": ("vcsl", (-1.8, 4.0), {"hit": (I + "Triangles", "drum", "Hit")}),
    "woodblock": ("vcsl", (1.2, 3.8), {"hit": (I + "Woodblock", "drum", "")}),
    "claves": ("vcsl", (-1.2, 3.8), {"hit": (I + "Claves", "drum", "")}),
    "claps": ("vcsl", (0.2, 3.4), {"hit": (I + "Claps", "drum", "")}),
    "cajon": ("vcsl", (0.0, 3.4), {"hit": (I + "Cajon", "drum", "")}),
    "framedrum": ("vcsl", (0.4, 3.6), {"hit": (M + "Frame Drum", "drum", "")}),
    "conga": ("vcsl", (1.0, 3.6), {"hit": (M + "Conga", "drum", "")}),
    "bongos": ("vcsl", (-0.8, 3.6), {"hit": (M + "Bongos", "drum", "Hit")}),
    "bassdrum": ("vcsl", (0.0, 6.0), {"hit": (M + "Bass Drum 1", "drum", "")}),
    "snare": ("vcsl", (-0.4, 4.6), {"hit": (M + "Snare Drum, Modern 1", "drum", "")}),
    "cymbal": ("vcsl", (0.8, 6.0), {"hit": (I + "Suspended Cymbal 1", "drum", "")}),
}
NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
FORCE = {"ppp": 0.05, "pp": 0.15, "p": 0.3, "mp": 0.42, "mf": 0.58, "f": 0.78, "ff": 0.92, "fff": 1.0, "quiet": 0.25, "soft": 0.3, "medium": 0.55, "med": 0.55, "loud": 0.85, "hard": 0.85}


def read(path):
    """Any recording as float samples at 48 kHz, one or two channels."""
    with av.open(str(path)) as f:
        stream = f.streams.audio[0]
        to = av.AudioResampler(format="fltp", layout="mono" if stream.layout.nb_channels == 1 else "stereo", rate=SR)
        parts = [p.to_ndarray() for frame in f.decode(stream) for p in to.resample(frame)] + [p.to_ndarray() for p in to.resample(None)]
    return np.concatenate(parts, 1).T.astype(np.float64)


def named(stem):
    """The note written in a file name, as a MIDI number, or None."""
    for word in reversed(re.split(r"[_\-. ]", stem)):
        m = re.fullmatch(r"([A-Ga-g])(#|s|b)?(-?\d)", word)
        if m:
            return NAMES[m[1].upper()] + {"#": 1, "s": 1, "b": -1, None: 0}[m[2]] + 12 * (int(m[3]) + 1)
    return None


def force(stem):
    """The dynamic written in a file name: v2 or vl3 (the layer), or pp to ff."""
    for word in re.split(r"[_\-. ]", stem.lower()):
        m = re.fullmatch(r"(?:v|vl|dyn)(\d)", word)
        if m:
            return ("layer", int(m[1]))
        if re.sub(r"\d+$", "", word) in FORCE:
            return ("force", FORCE[re.sub(r"\d+$", "", word)])
    return ("force", 0.58)


def pitch(x, guess):
    """The fundamental near the named pitch class in any octave, refined on a long spectrum. Returns MIDI and how sure it is."""
    n = min(len(x), int(0.8 * SR))
    if n < 4096:
        return float(guess), 0.0
    size = 1 << 18
    spectrum = np.abs(np.fft.rfft(x[:n] * np.hanning(n), size))
    spectrum /= spectrum.max() + 1e-12
    peak = lambda f: spectrum[max(1, int(f * 0.985 * size / SR)) : int(f * 1.015 * size / SR) + 2].max(initial=0)
    best = (0.0, float(guess))
    for octave in (-24, -12, 0, 12, 24):
        f = 440 * 2 ** ((guess + octave - 69) / 12)
        if not 24 < f < 5000:
            continue
        partials = [h * f for h in range(1, 11) if h * f < 9000]
        found = sum(peak(p) / (1 + 0.15 * i) for i, p in enumerate(partials))
        empty = sum(peak(p + f / 2) for p in partials[:6])  # an octave too low leaves every other partial empty
        missing = 0.6 * (peak(f) < 0.02)
        score = found - 0.9 * empty * (found > 0) - missing - 0.12 * abs(octave) / 12
        best = max(best, (score, f))
    f = best[1] if best[0] > 0 else 440 * 2 ** ((guess - 69) / 12)
    votes = []
    for h in range(1, 7):
        a, b = int(h * f * 0.975 * size / SR), int(h * f * 1.025 * size / SR) + 2
        if h * f < 9000 and b < len(spectrum):
            k = a + int(spectrum[a:b].argmax())
            votes.append((k * SR / size / h, spectrum[k]))
    votes = np.array(votes)
    f = float((votes[:, 0] * votes[:, 1]).sum() / (votes[:, 1].sum() + 1e-12))
    return float(69 + 12 * np.log2(f / 440)), float(best[0])


def measure(path, kind):
    """What a player has to know about one recording: where it starts, its pitch, its steady part and how loud it is."""
    x = read(path)
    mono = x.mean(1)
    hop = SR // 200
    level = np.sqrt(np.convolve(mono**2, np.ones(hop) / hop, "same")[::hop] + 1e-14)
    top = level.max()
    if top < 1e-5:
        return None
    onset = int(np.argmax(level > (0.10 if kind == "held" else 0.18) * top)) * hop
    onset = max(0, onset - hop)
    stem = Path(path).stem
    row = dict(file=str(path), kind=kind, onset=onset, samples=len(x), mark=force(stem))
    body = mono[onset : onset + int((1.2 if kind == "held" else 0.35) * SR)]
    row["level"] = float(20 * np.log10(np.sqrt((body**2).mean()) + 1e-9))
    if kind != "drum":
        guess = named(stem)
        if guess is None:
            return None
        start = onset + int((0.35 if kind == "held" else 0.06) * SR)
        row["midi"], row["sure"] = pitch(mono[start:] if len(mono) - start > 8192 else mono[onset:], guess)
    if kind == "held":
        after = level[onset // hop :]
        strong = np.where(after > 0.45 * np.median(after[after > 0.3 * top]))[0]
        end = onset + int(strong[-1]) * hop if len(strong) else len(x)
        row["steady"] = [min(onset + int(0.45 * SR), max(onset, end - SR // 2)), max(end - int(0.25 * SR), onset + SR // 4)]
    return row


def layers(rows):
    """v1, v2, v3 mean soft to loud, but how many there are differs: turn them into 0 to 1 per articulation."""
    known = sorted({r["mark"][1] for r in rows if r["mark"][0] == "layer"})
    for r in rows:
        how, value = r.pop("mark")
        r["force"] = value if how == "force" else 0.6 if len(known) < 2 else 0.25 + 0.65 * known.index(value) / (len(known) - 1)
    return rows


def write(folder, name, seat, parts, source):
    index = dict(name=name, seat=seat, source=source, articulations=parts)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "bank.json").write_text(json.dumps(index, indent=1))
    return index


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "clideo"}), timeout=60) as r:
        return r.read()


def tree(repo):
    """Every file of a pinned library, kept so that GitHub is asked once."""
    path, commit = REPOS[repo]
    cached = HOME / f"{repo}-{commit[:8]}.json"
    if not cached.exists():
        files = [f["path"] for f in json.loads(get(f"https://api.github.com/repos/{path}/git/trees/{commit}?recursive=1"))["tree"] if f["type"] == "blob"]
        cached.parent.mkdir(parents=True, exist_ok=True)
        cached.write_text(json.dumps(files))
    return json.loads(cached.read_text())


def fetch(name, home=HOME):
    if name not in CATALOG:
        raise ValueError(f"No instrument called {name}. Run: clideo score bank list")
    folder = Path(home) / name
    if (folder / "bank.json").exists():
        return json.loads((folder / "bank.json").read_text())
    repo, seat, articulations = CATALOG[name]
    path, commit = REPOS[repo]
    files = tree(repo)
    raw = f"https://raw.githubusercontent.com/{path}/{commit}/"
    jobs = []
    for articulation, (source, kind, only) in articulations.items():
        for f in files:
            if f.rsplit("/", 1)[0] == source and f.lower().endswith((".wav", ".flac")) and only.lower() in f.rsplit("/", 1)[1].lower():
                jobs.append((articulation, kind, f, folder / articulation / f.rsplit("/", 1)[1]))
    if not jobs:
        raise ValueError(f"The library no longer holds {name}")

    def one(job):
        articulation, kind, source, target = job
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            part = target.with_suffix(".part")
            part.write_bytes(get(raw + urllib.parse.quote(source)))
            part.rename(target)
        return articulation, measure(target, kind)

    with ThreadPoolExecutor(8) as pool:
        done = list(pool.map(one, jobs))
    parts = {a: layers([r for b, r in done if b == a and r]) for a in articulations}
    licence = next((f for f in files if f.lower().startswith("license")), None)
    if licence:
        (folder / "LICENSE.txt").write_bytes(get(raw + urllib.parse.quote(licence)))
    return write(folder, name, seat, {a: r for a, r in parts.items() if r}, dict(library=path, commit=commit, licence="CC0-1.0"))


def index(source, name, articulation, kind, home=HOME):
    """Recordings of your own. Name the note in each file (Reed_A4_v2.wav); drums need no note."""
    if kind not in ("held", "struck", "drum") or not re.fullmatch(r"[a-z0-9-]+", name):
        raise ValueError("Give a short lower-case name, an articulation and held, struck or drum")
    files = sorted(p for p in Path(source).rglob("*") if p.suffix.lower() in (".wav", ".flac", ".aif", ".aiff", ".ogg", ".mp3"))
    rows = layers([r for r in (measure(p.resolve(), kind) for p in files) if r])
    if not rows:
        raise ValueError("No usable recordings: is the note written in each file name?")
    folder = Path(home) / name
    old = json.loads((folder / "bank.json").read_text())["articulations"] if (folder / "bank.json").exists() else {}
    return write(folder, name, (0.0, 3.4), {**old, articulation: rows}, dict(library="your own recordings"))


def main(task="list", *args):
    if task == "list":
        for name, (repo, _, articulations) in CATALOG.items():
            print(f"{name:13} {' '.join(articulations):24} {'ready' if (HOME / name / 'bank.json').exists() else repo}")
    elif task == "fetch" and args:
        home = Path(args[2]) if len(args) == 3 and args[1] == "--to" else HOME
        for name in args[0].split(","):
            b = fetch(name, home)
            print(json.dumps(dict(instrument=name, notes={a: len(r) for a, r in b["articulations"].items()}, licence=b["source"].get("licence"))))
    elif task == "index" and len(args) == 4:
        b = index(*args)
        print(json.dumps(dict(instrument=args[1], notes={a: len(r) for a, r in b["articulations"].items()})))
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main(*sys.argv[1:])
