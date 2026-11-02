#!/usr/bin/env python3
"""
Mix a reel's audio from a JSON plan with one ffmpeg graph (48 kHz stereo WAV).

  python mix.py plan.json OUT.wav

plan.json
{
  "duration": 57.057,
  "voice": {"path": "cut_voice.wav", "level": true},
  "music": {"path": "track.wav", "offsetS": 3.35, "gainDb": -7, "duck": true,
            "fadeInS": 0.3, "fadeOutS": 0.8, "duckRatio": 3, "duckThreshold": 0.05},
  (constant bed instead: "duck": false, "bedLuUnderVoice": 16 — gain measured so the music sits 16 LU under the voice)
  "clips": [{"path": "broll.mp4", "atS": 2.98, "fromS": 2.23, "durS": 1.3, "gainDb": -18}],
  "sfx":   [{"path": "whoosh.wav", "atS": 7.68, "gainDb": -14}]
}
Field reference (types, defaults, required): references/audio.md. Paths are
relative to the current directory (run it from projects/<reel-id>/).

Voice "level": high-pass 80 Hz -> breath gate (-12 dB between words) -> gentle
dynaudnorm (max gain 4x) -> 3:1 compressor -> limiter at -1.5 dBFS, so the voice is even and never
clips. Music is ducked under the (processed) voice with sidechaincompress.
Aim for the ducked music ~12-14 LU below the voice: with nearly continuous
speech a strong ratio keeps it ducked all the time and it disappears on a
phone (measured: ratio 5 / thr 0.03 left it 19.5 LU under the voice;
gain -7 dB / ratio 3 / thr 0.05 gave ~12.5 LU on a trap bed).
Loudness normalisation is NOT done here: run finalize.sh on the muxed video
(-14 LUFS, TP <= -1) once, at the end.
"""
import json
import subprocess
import sys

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
    v = plan["voice"]
    vi = inp(v["path"])
    chain = f"[{vi}:a]{fmt},atrim=0:{dur},asetpts=PTS-STARTPTS"
    if v.get("level", True):
        chain += "," + VOICE_CHAIN
    chains.append(chain + ",asplit=2[voice][key]")
    mix.append("[voice]")

    m = plan.get("music")
    if m:
        mi = inp(m["path"], ["-ss", str(m.get("offsetS", 0))])
        if m.get("bedLuUnderVoice") is not None:   # constant bed: no ducking, level set once from measured loudness
            m["duck"] = False
            m["gainDb"] = round(lufs(v["path"]) - m["bedLuUnderVoice"] - lufs(m["path"], m.get("offsetS", 0), dur), 2)
            print(f"music bed gain {m['gainDb']} dB ({m['bedLuUnderVoice']} LU under the voice)")
        fade_out_start = max(0, dur - m.get("fadeOutS", 0.8))
        c = (f"[{mi}:a]{fmt},atrim=0:{dur},asetpts=PTS-STARTPTS,volume={db(m.get('gainDb', -7))},"
             f"afade=t=in:d={m.get('fadeInS', 0.3)},afade=t=out:st={fade_out_start}:d={m.get('fadeOutS', 0.8)}")
        if m.get("duck", True):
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
        si = inp(fx["path"])
        delay = int(round(fx["atS"] * 1000))
        chains.append(f"[{si}:a]{fmt},volume={db(fx.get('gainDb', -14))},adelay={delay}|{delay}[s{k}]")
        mix.append(f"[s{k}]")

    graph = ";".join(chains) + ";" + "".join(mix) + \
        f"amix=inputs={len(mix)}:normalize=0:duration=first,atrim=0:{dur},alimiter=limit=0.89:level=disabled[out]"
    cmd = ["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", graph, "-map", "[out]",
           "-c:a", "pcm_s24le", "-ar", "48000", out]
    subprocess.run(cmd, check=True)
    print(out)


if __name__ == "__main__":
    main()
