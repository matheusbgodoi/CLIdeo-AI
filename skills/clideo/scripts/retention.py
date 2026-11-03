"""retention.py VIDEO [--words words.json] [--lang pt] [--json OUT.json]
Retention check of a finished reel against the content-engineering rules in references/retention.md: measured numbers,
each rule tagged with where it comes from ([P] platform or published study, [H] creator heuristic). It reports; it
does not judge taste. Pass the final cut's words (clideo transcribe) for the speech rules; without them only the
picture and the length are checked. Shot and change detection come from analyze.py.
"""
import argparse
import json
import re
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import analyze  # noqa: E402

PIVOTS = {
    "pt": r"\b(mas|só que|so que|o problema|aí que|ai que|acontece que|porém|entretanto|e se|o segredo|na verdade)\b",
    "en": r"\b(but|however|here's the thing|the problem|the catch|turns out|what if|the secret|actually)\b",
    "es": r"\b(pero|el problema|resulta que|y si|el secreto|en realidad)\b",
}
GENERIC_OPENERS = r"^(oi|olá|ola|e aí|e ai|fala galera|hoje (eu )?vou|hey|hi|hello|today i|in this video|hola|hoy (te )?voy)\b"


def interrupts(f, fps, cuts):
    """times of pattern interrupts: cuts plus strong local changes (a graphic, b-roll or panel entering, a punch-in)"""
    signals = analyze.change_signals(f)
    half = round(0.5 * fps)
    soft = []
    for x in signals:
        ratio = x / (analyze.local_baseline(x, half) + 0.02)
        soft.append(np.where((x >= 0.08) & (ratio >= 2.5), x, 0))
    hot = np.maximum.reduce(soft) > 0
    times = sorted({c["frame"] / fps for c in cuts} | {a / fps for a, _ in analyze.runs(hot, bridge=2)})
    # zooms and pans are continuous change: a frame moving faster than 1.5 % of the width per frame counts too
    speed = np.hypot(f["tx"], f["ty"]) + np.abs(f["zoom"])
    moving = [i / fps for i in np.where(speed > 0.015)[0]]
    return sorted(set(round(t, 3) for t in times + moving[::max(1, round(fps / 4))]))


def check(src, words, lang):
    meta = analyze.probe(src)
    fps, dur = meta["fps"], meta["duration"]
    f = analyze.extract_features(src, meta)
    cuts, score = analyze.detect_cuts(f, fps)
    shots = analyze.make_shots(cuts, len(f["hd"]), fps, dur)
    events = interrupts(f, fps, cuts)
    rows = []

    def add(rule, status, measured, target, source):
        rows.append({"rule": rule, "status": status, "measured": measured, "target": target, "source": source})

    first = next((i / fps for i in range(1, len(score)) if score[i] >= 0.06), None)
    add("first visual change", "PASS" if first is not None and first <= 0.5 else "WARN",
        f"{first:.2f} s" if first is not None else "none", "≤ 0.5 s", "[P] Meta 2016 (recall at 0.25 s) + [H] 0.5 s")
    gaps = np.diff([0.0] + events + [dur]) if dur else np.array([dur])
    longest = float(gaps.max()) if len(gaps) else dur
    at = ([0.0] + events)[int(np.argmax(gaps))] if len(gaps) else 0.0
    add("longest stretch without an interrupt", "PASS" if longest <= 3.0 else "WARN",
        f"{longest:.1f} s (from {at:.1f} s)", "≤ 3 s (cut, zoom, b-roll, graphic)", "[P] TikTok creative guide + [H] 3 s")
    lengths = [s["duration"] for s in shots]
    fast_runs = 0
    run = 0
    for L in lengths:
        run = run + 1 if L < 0.8 else 0
        fast_runs += run == 3
    add("median shot", "PASS" if 1.2 <= np.median(lengths) <= 3.5 else "INFO", f"{np.median(lengths):.2f} s ({len(shots)} shots)",
        "≈ 1.5–3 s", "[H] — moderate beats maximal: arXiv 2604.19995 (inverted U)")
    add("bursts of 3+ cuts under 0.8 s", "PASS" if fast_runs == 0 else "WARN", str(fast_runs), "0 (moderate pace)", "[P] arXiv 2604.19995 + [H]")
    add("length", "PASS" if 25 <= dur <= 45 else "INFO" if dur <= 60 else "WARN", f"{dur:.1f} s", "25–45 s talking head", "[H] Hoyos ~34 s")
    hist0, hist1 = f["hist"][min(2, len(f["hist"]) - 1)], f["hist"][-1]
    loop = 1 - analyze.bhattacharyya(hist0, hist1)
    add("loop (last frame like the first)", "INFO", f"similarity {loop:.2f}", "≥ 0.8 for a seamless loop", "[S] YouTube counts replays + [H]")

    if words:
        w0 = words[0]["start"]
        add("speech starts", "PASS" if w0 <= 0.3 else "WARN", f"{w0:.2f} s", "≤ 0.3 s", "[P] Instagram skip rate (first 3 s) + [H]")
        hook3 = " ".join(w["word"].strip() for w in words if w["start"] < 3.0)
        generic = re.search(GENERIC_OPENERS, hook3.strip().lower())
        add("first 3 s say the topic", "WARN" if generic else "CHECK", f"“{hook3}”", "the promise/topic by 3 s; no generic opener",
            "[P] TikTok creative guide (3 s / 6 s)")
        peak = 0
        for i, w in enumerate(words):
            peak = max(peak, sum(1 for v in words[i:] if v["start"] < w["start"] + 1.0))
        add("words per second (captions)", "PASS" if peak <= 10 else "WARN", f"max {peak} in 1 s", "≤ 10", "[P] TikTok 5–10 words/s")
        pauses = [round(b["start"] - a["end"], 2) for a, b in zip(words, words[1:]) if b["start"] - a["end"] > 0.25]
        add("pauses over 0.25 s inside speech", "PASS" if not pauses else "WARN", f"{len(pauses)} (longest {max(pauses):.2f} s)" if pauses else "0",
            "0", "[H]")
        pivot = PIVOTS.get(lang.split("-")[0], PIVOTS["en"])
        mid = [w for w in words if 0.35 * dur <= w["start"] <= 0.6 * dur and re.search(pivot, w["word"].lower())]
        add("re-hook in the middle (a turn: “mas…”, “o problema…”)", "PASS" if mid else "CHECK",
            f"at {mid[0]['start']:.1f} s ({100 * mid[0]['start'] / dur:.0f} %)" if mid else "no turn word at 35–60 %", "≈ 40–55 %", "[H] Kallaway")
        tail = dur - words[-1]["end"]
        add("end after the last word", "PASS" if tail <= 1.5 else "WARN", f"{tail:.2f} s", "≤ 1.5 s, no end card", "[H] Hoyos")
    return {"video": src, "duration": round(dur, 2), "rules": rows}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--words")
    ap.add_argument("--lang", default="pt")
    ap.add_argument("--json")
    a = ap.parse_args()
    words = json.load(open(a.words)) if a.words else None
    if isinstance(words, dict):
        words = words.get("words") or words.get("segments") or []
    out = check(a.video, words, a.lang)
    width = max(len(r["rule"]) for r in out["rules"])
    for r in out["rules"]:
        print(f"{r['status']:5s}  {r['rule']:<{width}}  {r['measured']:<32}  target {r['target']:<36} {r['source']}")
    if a.json:
        json.dump(out, open(a.json, "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
