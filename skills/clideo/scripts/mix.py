#!/usr/bin/env python3
"""
Mix a reel's audio from a JSON plan with one ffmpeg graph (48 kHz stereo WAV).

  python mix.py plan.json OUT.wav

plan.json
{
  "duration": 57.057,
  "voice": {"path": "cut_voice.wav", "level": true},
  "music": {"path": "track.wav", "offsetS": 3.35, "bedLuUnderVoice": 15, "fadeInS": 0.3, "fadeOutS": 0.8},
  (default: a CONSTANT bed 15 LU under the voice — never ducked; legacy ducking only with an explicit "duck": true)
  "clips": [{"path": "broll.mp4", "atS": 2.98, "fromS": 2.23, "durS": 1.3, "gainDb": -18}],
  "sfx":   [{"path": "whoosh.wav", "atS": 7.68, "gainDb": -14},
            {"sfx": "whoosh-04", "atS": 4.3, "peakDb": -10},              # from the private catalogue (sfxlib.py)
            {"category": "pop", "seed": 3, "atS": 2.0, "align": "onset"}]
}
"voice" is optional (animations, b-roll): without it the mix is the music, clips and sfx alone.
An sfx entry names a file ("path"), a catalogue id ("sfx") or a category + seed ("category", "seed").
"find" (a search, e.g. "typewriter key") picks among the best matches by "seed" and falls back to "category".
"rate" (e.g. 0.96) plays it slower/lower or faster/higher, so repeated cues don't sound identical.
"atS" is the PICTURE EVENT: the sound is shifted so its "align" point lands there — onset (first audible
sample), peak (loudest 10 ms: whooshes) or end (risers end on the drop); the catalogue sets the default.
"peakDb" sets the level of that loudest moment (dBFS, measured), so sounds from different packs sit
together; "gainDb" is a plain gain instead. Optional "durS", "fadeInS", "fadeOutS" (ambiences, long takes).
Field reference (types, defaults, required): references/audio.md. Paths are
relative to the current directory (run it from projects/<reel-id>/).
Optional clipStartS/clipEndS bound the actual playback to an inserted scene's
final-composition interval; audio crossing its head/tail is trimmed accordingly.

Voice "level": high-pass 80 Hz -> breath gate (-12 dB between words) -> gentle
dynaudnorm (max gain 4x) -> 3:1 compressor -> limiter at -1.5 dBFS, so the voice is even and never
clips. Music is a constant bed (rule since 2026-11-04): one gain for the whole mix, measured so it
sits "bedLuUnderVoice" (default 15) LU under the voice; no ducking, no level automation.
An explicit "duck": true keeps the legacy sidechain ducking for old plans.
Loudness normalisation is NOT done here: run finalize.sh on the muxed video
(-14 LUFS, TP <= -1) once, at the end.
"""
import json
import math
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sfxlib  # noqa: E402

VOICE_CHAIN = (
    "highpass=f=80,"
    # breaths and room noise between words go down ~12 dB before anything raises the level
    "agate=threshold=0.02:ratio=3:range=0.12:attack=4:release=180:knee=3:detection=rms,"
    # gentle leveller: max gain 4x (was 8x, which lifted breaths ~10 dB on the calendario-2030 take)
    "dynaudnorm=f=400:g=15:p=0.9:m=4:s=15:t=0.01,"
    "acompressor=threshold=-22dB:ratio=3:attack=8:release=150:makeup=2,"
    "alimiter=limit=0.84:attack=3:release=60:level=disabled"
)


def lufs(path, ss=0.0, t=None):
    """integrated loudness (EBU R128) of a file or a segment of it"""
    cmd = ["ffmpeg", "-hide_banner", "-ss", str(ss), "-i", path] + (["-t", str(t)] if t else []) + ["-af", "ebur128", "-f", "null", "-"]
    err = subprocess.run(cmd, capture_output=True, text=True).stderr
    return float(err[err.rindex("I:"):].split()[1])


def db(g):
    return f"{10 ** (g / 20):.6f}"


def resolve_sfx(fx, lib=sfxlib.LIB):
    """→ (path, start time in the mix, seconds trimmed off the head, gain dB) for one sfx entry"""
    item = None
    if fx.get("sfx"):
        item = next((it for it in sfxlib.load(lib)["items"] if it["id"] == fx["sfx"]), None)
        if not item:
            sys.exit(f"sfx {fx['sfx']!r} is not in the catalogue {lib} (sfxlib.py find/stats)")
    elif fx.get("find") or fx.get("category"):
        hits = sfxlib.find(fx["find"], lib, n=6, best_only=True) if fx.get("find") else []
        if hits:   # vary between the best few matches by seed, so repeated cues don't reuse one file
            item = hits[fx.get("seed", 0) % min(len(hits), 3)]
        elif fx.get("category"):
            item = sfxlib.pick(fx["category"], lib, fx.get("seed", 0))
        else:
            sys.exit(f"no sound matches {fx['find']!r} in {lib} and no category fallback was given")
    path = item["path"] if item else fx["path"]
    plain = not item and "align" not in fx and "peakDb" not in fx   # a bare file: starts at atS, plain gain
    m = {} if plain else (item or sfxlib.measure(path) or {})
    align = fx.get("align") or (item or {}).get("align") or "onset"
    point = 0.0 if plain else {"onset": m.get("onsetS", 0), "peak": m.get("peakS", 0), "end": m.get("durationS", 0)}[align]
    rate = fx.get("rate", 1.0)
    if not isinstance(rate, (int, float)) or not math.isfinite(rate) or rate <= 0:
        sys.exit("sfx rate must be a finite positive number")
    start = fx["atS"] - point / rate
    floor = max(0.0, fx.get("clipStartS", 0.0))
    head = max(0.0, floor - start)
    gain = fx["peakDb"] - m["peakDb"] if "peakDb" in fx and m else fx.get("gainDb", -14)
    return path, max(floor, start), head, gain


def main():
    plan_path, out = sys.argv[1], sys.argv[2]
    plan = json.load(open(plan_path))
    dur = plan["duration"]
    inputs, chains, mix = [], [], []

    inputs_list = []

    def inp(path, extra=None):
        inputs_list.append(path)
        inputs.extend((extra or []) + ["-i", path])
        return len(inputs_list) - 1

    fmt = "aformat=sample_rates=48000:channel_layouts=stereo"
    v = plan.get("voice")
    if v:
        vi = inp(v["path"])
        chain = f"[{vi}:a]{fmt},atrim=0:{dur},asetpts=PTS-STARTPTS"
        if v.get("level", True):
            chain += "," + VOICE_CHAIN
        chains.append(chain + ",asplit=2[voice][key]")
        mix.append("[voice]")
    else:   # silent base track of the full duration, so amix keeps the length
        si = inp(f"anullsrc=r=48000:cl=stereo:d={dur}", ["-f", "lavfi"])
        chains.append(f"[{si}:a]{fmt},asplit=2[base][key]")
        mix.append("[base]")

    m = plan.get("music")
    if m:
        mi = inp(m["path"], ["-ss", str(m.get("offsetS", 0))])
        if v and not m.get("duck") and "gainDb" not in m and m.get("bedLuUnderVoice") is None:
            m["bedLuUnderVoice"] = 15                  # default constant bed (never ducked)
        if m.get("bedLuUnderVoice") is not None:   # constant bed: no ducking, level set once from measured loudness
            m["duck"] = False
            if not v:
                sys.exit("bedLuUnderVoice needs a voice; set music gainDb instead")
            m["gainDb"] = round(lufs(v["path"]) - m["bedLuUnderVoice"] - lufs(m["path"], m.get("offsetS", 0), dur), 2)
            print(f"music bed gain {m['gainDb']} dB ({m['bedLuUnderVoice']} LU under the voice)")
        fade_out_start = max(0, dur - m.get("fadeOutS", 0.8))
        c = (f"[{mi}:a]{fmt},atrim=0:{dur},asetpts=PTS-STARTPTS,volume={db(m.get('gainDb', -7))},"
             f"afade=t=in:d={m.get('fadeInS', 0.3)},afade=t=out:st={fade_out_start}:d={m.get('fadeOutS', 0.8)}")
        if m.get("duck", False):
            chains.append(c + "[mus]")
            chains.append(f"[mus][key]sidechaincompress=threshold={m.get('duckThreshold', 0.05)}:ratio={m.get('duckRatio', 3)}"
                          ":attack=40:release=450:makeup=1[musd]")
        else:
            chains.append(c + "[musd]")
            chains.append("[key]anullsink")
        mix.append("[musd]")
    else:
        chains.append("[key]anullsink")

    for k, clip in enumerate(plan.get("clips", [])):
        ci = inp(clip["path"], ["-ss", str(clip.get("fromS", 0)), "-t", str(clip["durS"])])
        delay = int(round(clip["atS"] * 1000))
        chains.append(f"[{ci}:a]{fmt},volume={db(clip.get('gainDb', -18))},afade=t=in:d=0.08,"
                      f"afade=t=out:st={max(0, clip['durS'] - 0.15)}:d=0.15,adelay={delay}|{delay}[c{k}]")
        mix.append(f"[c{k}]")

    for k, fx in enumerate(plan.get("sfx", [])):
        fx = dict(fx)
        for bound in ("clipStartS", "clipEndS"):
            if bound in fx and (not isinstance(fx[bound], (int, float)) or not math.isfinite(fx[bound]) or fx[bound] < 0):
                sys.exit(f"sfx {bound} must be a finite nonnegative time")
        if "clipStartS" in fx and "clipEndS" in fx and fx["clipEndS"] <= fx["clipStartS"]:
            sys.exit("sfx clipEndS must be after clipStartS")
        path, start, head, gain = resolve_sfx(fx)
        if "clipEndS" in fx:
            remaining = fx["clipEndS"] - start
            if remaining <= 0:
                continue
            fx["durS"] = min(fx.get("durS", remaining), remaining)
        si = inp(path)
        delay = int(round(start * 1000))
        c = f"[{si}:a]{fmt}"
        if fx.get("rate") and abs(fx["rate"] - 1) > 1e-3:   # pitch + speed together (tape-style), back to 48 kHz
            c += f",asetrate={48000 * fx['rate']:.0f},aresample=48000"
        c += f",atrim=start={head:.3f},asetpts=PTS-STARTPTS"
        if fx.get("durS"):
            c += f",atrim=0:{fx['durS']}"
        if fx.get("fadeInS"):
            c += f",afade=t=in:d={fx['fadeInS']}"
        if fx.get("fadeOutS") and fx.get("durS"):
            c += f",afade=t=out:st={max(0, fx['durS'] - fx['fadeOutS'])}:d={fx['fadeOutS']}"
        chains.append(c + f",volume={db(gain)},adelay={delay}|{delay}[s{k}]")
        mix.append(f"[s{k}]")

    graph = ";".join(chains) + ";" + "".join(mix) + \
        f"amix=inputs={len(mix)}:normalize=0:duration=first,atrim=0:{dur},alimiter=limit=0.89:level=disabled[out]"
    cmd = ["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", graph, "-map", "[out]",
           "-c:a", "pcm_s24le", "-ar", "48000", out]
    subprocess.run(cmd, check=True)
    print(out)


if __name__ == "__main__":
    main()
