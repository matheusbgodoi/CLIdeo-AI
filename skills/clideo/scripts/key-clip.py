#!/usr/bin/env python3
"""
Remove a clip's background and write a transparent WebM (VP9 + alpha) that
Remotion plays with <OffthreadVideo transparent />.

  python key-clip.py IN OUT.webm [--mode green|white|black] [--start S] [--end S]
                     [--strength 1.0] [--no-despill] [--preview PNG]
                     [--black-until S [--black-strength 2.0]]

Modes
- green: chroma key by green DOMINANCE (g / max(r, b)), not by hue distance in
  YUV like ffmpeg's chromakey. It removes bright screens AND dark green
  vignettes (low chroma, which YUV keyers miss) while keeping black outlines
  and white highlights. "Aggressive" by default, like Premiere Ultra Key's
  Aggressive preset; lower --strength to keep more edge pixels.
- white / black: luma key for flat white or black backgrounds.

--black-until S: also luma-key near-black for the first S seconds (after
--start), e.g. a transformation flash shot on black before a green screen.
It stays off afterwards so black outlines of the subject survive.

Edges: alpha is a smoothstep, then green spill is clamped to max(r, b).
Needs ffmpeg and numpy. Run with the OpenMontage venv python (-I).
"""
import argparse
import json
import subprocess
import sys

import numpy as np


def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height,r_frame_rate", "-of", "json", path],
        capture_output=True, text=True, check=True).stdout
    s = json.loads(out)["streams"][0]
    num, den = s["r_frame_rate"].split("/")
    return s["width"], s["height"], float(num) / float(den), s["r_frame_rate"]


def smoothstep(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def alpha_for(rgb, mode, strength):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    if mode == "green":
        ratio = g / (np.maximum(r, b) + 8.0)
        # background ratio is ~2+ even in dark vignettes; characters stay < 1.2
        lo = 1.15 / strength
        hi = 1.55 / strength
        return 1.0 - smoothstep(lo, hi, ratio)
    luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if mode == "white":
        return 1.0 - smoothstep(255 - 40 * strength, 255 - 8 * strength, luma)
    return smoothstep(6 * strength, 30 * strength, luma)  # black


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--mode", choices=["green", "white", "black"], default="green")
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--end", type=float, default=None)
    ap.add_argument("--strength", type=float, default=1.0)
    ap.add_argument("--no-despill", dest="despill", action="store_false")
    ap.add_argument("--preview", help="write a PNG of the middle frame over a checkerboard")
    ap.add_argument("--black-until", type=float, default=0.0)
    ap.add_argument("--black-strength", type=float, default=2.0)
    args = ap.parse_args()

    w, h, fps, fps_str = probe(args.input)
    trim = ["-ss", str(args.start)] + (["-to", str(args.end)] if args.end else [])
    dec = subprocess.Popen(["ffmpeg", "-v", "error", *trim, "-i", args.input, "-f", "rawvideo",
                            "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba",
                            "-s", f"{w}x{h}", "-r", fps_str, "-i", "-", "-c:v", "libvpx-vp9",
                            "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "18", "-row-mt", "1",
                            "-auto-alt-ref", "0", args.output], stdin=subprocess.PIPE)
    frame_bytes = w * h * 3
    frames = []
    count = 0
    while True:
        buf = dec.stdout.read(frame_bytes)
        if len(buf) < frame_bytes:
            break
        rgb = np.frombuffer(buf, dtype=np.uint8).reshape(h, w, 3).astype(np.float32)
        a = alpha_for(rgb, args.mode, args.strength)
        if count / fps < args.black_until:
            a = np.minimum(a, alpha_for(rgb, "black", args.black_strength))
        if args.despill and args.mode == "green":
            cap = np.maximum(rgb[..., 0], rgb[..., 2])
            rgb[..., 1] = np.where(a < 1.0, np.minimum(rgb[..., 1], cap), rgb[..., 1])
        out = np.dstack([rgb, a * 255.0]).clip(0, 255).astype(np.uint8)
        enc.stdin.write(out.tobytes())
        if args.preview:
            frames.append(out)
        count += 1
    enc.stdin.close()
    dec.wait()
    if enc.wait() != 0:
        sys.exit("encoder failed")
    if args.preview and frames:
        f = frames[len(frames) // 2].astype(np.float32)
        yy, xx = np.mgrid[0:h, 0:w]
        checker = np.where(((yy // 24 + xx // 24) % 2) == 0, 200, 120)[..., None].astype(np.float32)
        a = f[..., 3:4] / 255.0
        comp = (f[..., :3] * a + checker * (1 - a)).astype(np.uint8)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                        "-s", f"{w}x{h}", "-i", "-", "-frames:v", "1", args.preview],
                       input=comp.tobytes(), check=True)
    print(json.dumps({"output": args.output, "frames": count, "fps": round(fps, 3), "width": w, "height": h}))


if __name__ == "__main__":
    main()
