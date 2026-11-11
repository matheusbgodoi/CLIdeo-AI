#!/usr/bin/env python3
"""Spoken captions on the film timeline. Each captioned line and narration is force-aligned (clideo create align) on
the very audio that is placed in the mix, against the wording checked by ear, so every word appears when it is said.
Writes artifacts/words_film.json + artifacts/captions.spec.json. Alignments are cached in artifacts/align/."""
import json, subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
P = json.loads((ROOT / "artifacts/shots.json").read_text())
CLIDEO = str(Path.home() / ".claude/skills/clideo/scripts/clideo.mjs")
AL = ROOT / "artifacts/align"
AL.mkdir(exist_ok=True)
LEAD = 0.06                                   # the mix places each line 0.06 s before its in-point (build_audio.py)
# the full wording of the cut as spoken (for the aligner), and which of its words are shown
SPOKEN = {"A_prazo": "Ó, até amanhã é meio-dia, tá? Que tem que entregar a solução. Aham. Não dá tempo, pô. Dá tempo."}
HIDE = {"A_prazo": {0, 18, 19}}               # "Ó," is a filler; "Dá tempo." is sprayed on the picture


def align(name, wav_cmd, text):
    out = AL / f"{name}.json"
    key = AL / f"{name}.txt"
    if out.exists() and key.exists() and key.read_text() == text:
        return json.loads(out.read_text())
    subprocess.run(wav_cmd + [str(AL / f"{name}.wav")], check=True)
    key.write_text(text)
    r = subprocess.run(["node", CLIDEO, "create", "align", str(AL / f"{name}.wav"), str(key), str(out), "--lang", "pt"], capture_output=True, text=True)
    print(name, "|", r.stdout.strip().splitlines()[0][:150] if r.stdout.strip() else r.stderr[-200:])
    return json.loads(out.read_text())


segs = []
for s in P["speech"]:
    if not s.get("caption", True):
        continue
    a, b = s["src"]
    text = SPOKEN.get(s["id"], s["text"])
    ws = align(s["id"], ["ffmpeg", "-v", "error", "-y", "-ss", f"{a - LEAD:.3f}", "-t", f"{b - a + LEAD + 0.25:.3f}", "-i",
                         str(ROOT / f"assets/raw/{s['clip']}.MP4"), "-vn", "-ac", "1", "-ar", "16000"], text)
    t0 = s["at"] - LEAD
    out = [{"word": w["w"], "start": round(t0 + w["s"], 3), "end": round(t0 + max(w["e"], w["s"] + 0.08), 3)}
           for i, w in enumerate(ws) if i not in HIDE.get(s["id"], ())]
    segs.append((s["at"], out))
for n in P["narration"]:
    ws = align(n["id"], ["ffmpeg", "-v", "error", "-y", "-i", str(ROOT / n["file"]), "-ac", "1", "-ar", "16000"], n["text"])
    segs.append((n["at"], [{"word": w["w"], "start": round(n["at"] + w["s"], 3), "end": round(n["at"] + max(w["e"], w["s"] + 0.08), 3)} for w in ws]))
words, blocks = [], []
for _, out in sorted(segs, key=lambda x: x[0]):
    for i in range(1, len(out)):                # never let a word start before the previous one
        out[i]["start"] = max(out[i]["start"], out[i - 1]["start"] + 0.04)
        out[i]["end"] = max(out[i]["end"], out[i]["start"] + 0.06)
    n0 = len(words)
    words += out
    if out and out[0]["word"] == "Até":            # the deadline, as an editorial card: "até amanhã é meio-dia"
        blocks += [{"mode": "editorial", "from": n0, "to": n0 + 5, "serif": ["meio-dia,"], "accentColor": "#F97316"},
                   {"mode": "simple", "from": n0 + 5, "to": len(words)}]
    else:
        blocks.append({"mode": "simple", "from": n0, "to": len(words)})
(ROOT / "artifacts/words_film.json").write_text(json.dumps(words, indent=1, ensure_ascii=False))
spec = {"language": "pt-BR", "serifFont": "chamberi", "safeZone": "instagram-reels", "heroSize": 120,
        "durationInSeconds": round(P["end"], 3), "fps": 29.97, "blocks": blocks}
(ROOT / "artifacts/captions.spec.json").write_text(json.dumps(spec, indent=1, ensure_ascii=False))
print(len(words), "words,", len(blocks), "blocks")
