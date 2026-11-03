#!/usr/bin/env python3
"""
A private, tagged catalogue of the user's own sound-effect library (the files stay where they are and are never
copied into the skill: most packs — Epidemic Sound, commercial libraries — allow use in videos but forbid
redistribution).

  sfxlib.py index DIR [DIR ...] [--lib PATH]       measure + tag every audio file → the catalogue (JSON)
  sfxlib.py find QUERY [--n 8] [--max-dur S] [--lib PATH]   best matches for words like "whoosh fast" or "click soft"
  sfxlib.py pick CATEGORY [--seed N] [--lib PATH]  one file of a category, varied by seed (no repeats in a reel)
  sfxlib.py stats [--lib PATH]                     counts per category

Catalogue: $CLIDEO_SFX_LIB, default ~/.config/clideo/sfx-library.json. Each entry: id, path, category, tags, kind
(one-shot | loop | music), durationS, onsetS (first audible sample, −30 dB re peak), peakS (loudest 10 ms),
align (onset | peak | end: what should land on the picture event), peakDb, brightness (spectral centroid Hz),
attackMs, hits (onsets), source (pack guess). Categories and their use: references/sfx.md.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import unicodedata

LIB = os.environ.get("CLIDEO_SFX_LIB") or os.path.join(os.path.expanduser("~"), ".config", "clideo", "sfx-library.json")
AUDIO = (".wav", ".mp3", ".aac", ".m4a", ".aif", ".aiff", ".flac", ".ogg")
SR = 22050

# category → (keywords in file/folder names, pt or en; align)
TAXONOMY = [
    ("riser", ["riser", "rise", "build", "tension", "suspense", "crawling", "oscill"], "end"),
    ("drop", ["bass drop", "bass-drop", "sub drop", "subdrop", "drop", "boom", "braam", "bwaa"], "onset"),
    ("logo-reveal", ["logo", "reveal"], "peak"),
    ("whoosh", ["whoosh", "swoosh", "swoop", "swipe", "swish", "woosh", "transition", "transicao", "flutter"], "peak"),
    ("glitch", ["glitch", "digital", "quantum", "scifi", "futuristic", "modulated"], "onset"),
    ("typewriter", ["typewriter", "maquina de escrever"], "onset"),
    ("mouse-click", ["mouse", "cmptkey"], "onset"),
    ("keyboard", ["keyboard", "teclado", "typing", "spacebar", "key "], "onset"),
    ("click", ["click", "clique", "button", "tap", "selector", "press"], "onset"),
    ("impact", ["impact", "hit", "punch", "bone", "basketball", "bullet", "glass break", "blood", "thud", "slam"], "onset"),
    ("pop", ["pop", "bubble", "appear", "enter", "jump"], "onset"),
    ("scroll", ["scroll"], "onset"),
    ("notification", ["notification", "notif", "message", " ding", "alert", "alarm", "completion", "celular", "iphone"], "onset"),
    ("cash", ["cash", "coin", "register", "money", "ka-ching"], "onset"),
    ("camera", ["camera", "shutter", "photo", "pentax", "fotografia"], "onset"),
    ("rewind", ["rewind", "fast forward", "cassette", "vhs", "tape", "scratch"], "onset"),
    ("scribble", ["scribble", "marker", "sketch", "pencil", "lapis", "drawing"], "onset"),
    ("spray", ["spray"], "onset"),
    ("paper", ["paper", "papel", "sifting"], "onset"),
    ("water", ["water", "drip", "agua"], "onset"),
    ("crowd", ["crowd", "reaction", "applause", "laugh", "cheer"], "onset"),
    ("voice", ["voice", "voz", "yeah", "vozes"], "onset"),
    ("animal", ["cat", "dog", "animal", "animais"], "onset"),
    ("ambience", ["ambience", "ambiente", "room tone", "cafeteria", "wind", "organic"], "onset"),
    ("fx-special", ["flashback", "echo", "efeitos especiais", "stove", "short, deep", "hollow", "airy"], "peak"),
]
MUSIC_HINTS = re.compile(r"ES_[^,]+ - (?!Epidemic Sound)|instrumental version|soundtrack", re.I)
FOLDER_HINT = {"typewriter": "typewriter", "whoosh": "whoosh", "transic": "whoosh", "risers": "riser", "impactos": "impact", "logo": "logo-reveal", "retro": "rewind",
               "camera": "camera", "alarmes": "notification", "notifica": "notification", "ambientes": "ambience", "animais": "animal",
               "vozes": "voice", "foley": "foley", "celular": "notification", "digital": "glitch", "teclado": "keyboard", "click": "click"}


def norm(s):
    return unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode()


def decode(path):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def measure(path):
    import numpy as np
    x = decode(path)
    if len(x) < SR // 50:
        return None
    dur = len(x) / SR
    hop = SR // 100   # 10 ms frames
    n = len(x) // hop
    env = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(env + 1e-9)
    pk = float(db.max())
    on = int(np.argmax(db > pk - 30))
    peak = int(np.argmax(db))
    i10 = on
    i90 = on + int(np.argmax(db[on:] > pk - 3)) if on < n else on
    # onsets: rises of ≥ 9 dB within 30 ms after a quieter stretch
    d = np.diff(db)
    hits = int(np.sum((d[2:] + d[1:-1] + d[:-2] > 9) & (db[3:] > pk - 24) & (np.r_[0, 0, 0, np.diff(db[:-2])][:len(d) - 2] < 3)))
    # spectral centroid of the loudest 200 ms
    a = max(0, peak * hop - SR // 10); seg = x[a: a + SR // 5]
    if len(seg) > 256:
        spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))); f = np.fft.rfftfreq(len(seg), 1 / SR)
        cen = float((spec * f).sum() / (spec.sum() + 1e-9))
    else:
        cen = 0.0
    rising = peak > 0.7 * n and dur > 1.2
    return {"durationS": round(dur, 3), "onsetS": round(on * hop / SR, 3), "peakS": round(peak * hop / SR, 3),
            "peakDb": round(pk + 3.01, 1), "attackMs": int(max(0, i90 - i10) * 10), "brightness": int(cen),
            "hits": max(1, min(hits, 40)), "rising": bool(rising)}


def classify(rel, m):
    base = " " + norm(os.path.splitext(os.path.basename(rel))[0].replace("_", " ").replace("-", " ")) + " "
    folder = norm(os.path.dirname(rel))
    if MUSIC_HINTS.search(os.path.basename(rel)):
        return "music", "onset"
    if "typewriter" in folder:   # a pack made of one instrument: its keys are typewriter keys, not laptop keys
        return "typewriter", "onset"
    for cat, keys, align in TAXONOMY:   # the file name decides first
        if any(k in base for k in keys):
            return cat, align
    for key, cat in FOLDER_HINT.items():   # then the folder it was filed in
        if key in folder:
            return cat, next((al for c, _, al in TAXONOMY if c == cat), "onset")
    if m["rising"]:   # then the sound itself
        return "riser", "end"
    if m["durationS"] < 0.35:
        return ("click" if m["brightness"] > 2500 else "pop"), "onset"
    if m["durationS"] > 8:
        return "ambience", "onset"
    return "ui", "onset"


def tags_for(cat, m, rel):
    t = [cat]
    d = m["durationS"]
    t.append("very-short" if d < 0.25 else "short" if d < 0.8 else "medium" if d < 2.5 else "long")
    t.append("hard" if m["attackMs"] <= 20 else "soft")
    t.append("bright" if m["brightness"] > 3500 else "dark" if m["brightness"] < 900 else "mid")
    if m["hits"] >= 3:
        t.append("multi-hit")
    if m["rising"]:
        t.append("rising")
    low = norm(rel)
    for word in ("cinematic", "bass", "big", "low", "soft", "subtle", "fast", "long", "glass", "metal", "organic", "retro", "ui", "phone", "laptop"):
        if word in low and word not in t:
            t.append(word)
    return t


def source_for(rel):
    b = os.path.basename(rel)
    for pat, name in ((r"^ES_", "Epidemic Sound"), (r"Mountain Audio", "Mountain Audio"), (r"soundjay", "SoundJay"),
                      (r"_(GENHD|PREM|DIGII|ODC)", "commercial library"), (r"dragon-studio", "Pixabay (Dragon Studio)")):
        if re.search(pat, b, re.I):
            return name
    return "unknown"


def load(lib):
    try:
        return json.load(open(lib))
    except Exception:
        return {"version": 1, "roots": [], "items": []}


def index(dirs, lib):
    cat = load(lib)
    roots = sorted(set(cat.get("roots", []) + [os.path.abspath(d) for d in dirs]))
    items, counts = [], {}
    for root in roots:
        for dp, _, files in os.walk(root):
            for fn in sorted(files):
                if not fn.lower().endswith(AUDIO) or fn.startswith("._"):
                    continue
                path = os.path.join(dp, fn)
                rel = os.path.relpath(path, root)
                m = measure(path)
                if not m:
                    continue
                # the folders above the file say what it is too ("…/Typewriter - AE Opener/Assets/Audio/Keys/Key.wav")
                c, align = classify(os.path.join(*path.split(os.sep)[-6:]), m)
                counts[c] = counts.get(c, 0) + 1
                items.append({"id": f"{c}-{counts[c]:02d}", "path": path, "category": c, "tags": tags_for(c, m, rel),
                              "kind": "music" if c == "music" else "loop" if c == "ambience" else "long-take" if m["durationS"] > 8 else "one-shot", "align": align,
                              "source": source_for(rel), "name": os.path.splitext(fn)[0], **m})
    os.makedirs(os.path.dirname(lib), exist_ok=True)
    json.dump({"version": 1, "roots": roots, "items": items}, open(lib, "w"), indent=1, ensure_ascii=False)
    print(f"{len(items)} sounds from {len(roots)} folder(s) → {lib}")
    stats(lib)


def stats(lib):
    items = load(lib)["items"]
    by = {}
    for it in items:
        by.setdefault(it["category"], []).append(it)
    for c in sorted(by, key=lambda k: -len(by[k])):
        print(f"  {c:13s} {len(by[c]):3d}   e.g. {by[c][0]['name'][:48]}")


def find(query, lib, n=8, max_dur=None, best_only=False):
    """words score 3 on the category, 2 on a tag, 1 anywhere in the name; "-word" excludes; best_only keeps the
    top-scoring matches only (a cue that asks for "typewriter key" must not fall to a laptop key)"""
    raw = [norm(w) for w in query.split()]
    words = [w for w in raw if not w.startswith("-")]
    banned = [w[1:] for w in raw if w.startswith("-") and len(w) > 1]
    scored = []
    for it in load(lib)["items"]:
        if max_dur and it["durationS"] > max_dur:
            continue
        hay = " ".join([it["category"], *it["tags"], norm(it["name"])])
        if any(b in hay for b in banned):
            continue
        s = sum(3 if w == it["category"] else 2 if w in it["tags"] else 1 if w in hay else 0 for w in words)
        if s:
            scored.append((s, -it["durationS"] if "long" in words else it["durationS"], it))
    scored.sort(key=lambda t: (-t[0], t[1]))
    if best_only and scored:
        scored = [t for t in scored if t[0] == scored[0][0]]
    return [t[2] for t in scored[:n]]


def pick(category, lib, seed=0):
    pool = [it for it in load(lib)["items"] if it["category"] == category]
    if not pool:
        sys.exit(f"no sounds in category {category!r} (stats lists them)")
    return pool[seed % len(pool)]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("index"); a.add_argument("dirs", nargs="+")
    a = sub.add_parser("find"); a.add_argument("query"); a.add_argument("--n", type=int, default=8); a.add_argument("--max-dur", type=float)
    a = sub.add_parser("pick"); a.add_argument("category"); a.add_argument("--seed", type=int, default=0)
    sub.add_parser("stats")
    for p in sub.choices.values():
        p.add_argument("--lib", default=LIB)
    args = ap.parse_args()
    if args.cmd == "index":
        index(args.dirs, args.lib)
    elif args.cmd == "stats":
        stats(args.lib)
    elif args.cmd == "find":
        for it in find(args.query, args.lib, args.n, args.max_dur):
            print(f"{it['id']:16s} {it['durationS']:6.2f}s align={it['align']:5s} {' '.join(it['tags'][1:5]):30s} {it['path']}")
    elif args.cmd == "pick":
        print(json.dumps(pick(args.category, args.lib, args.seed), ensure_ascii=False, indent=1))
