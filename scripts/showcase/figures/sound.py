"""Spectrogram, waveform and momentary loudness of the PC film for sound.html: sound.py BEFORE AFTER OUTDIR"""
import json
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

before, after, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])
SR, SECONDS, W, H, N = 48000, 22, 1520, 300, 4096
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", after, "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, "<f4")[: SECONDS * SR].astype(float)
hop, window, padded = len(x) / W, np.hanning(N), np.pad(x, (N // 2, N))
edges = np.geomspace(35, 16000, H + 1)
spec = np.stack([np.interp(np.sqrt(edges[1:] * edges[:-1]), np.fft.rfftfreq(N, 1 / SR), np.abs(np.fft.rfft(padded[int(c * hop):int(c * hop) + N] * window)) ** 2) for c in range(W)], 1)
db = 10 * np.log10(spec + 1e-9)
top = np.percentile(db, 99.7)
level = np.clip((db - top + 62) / 62, 0, 1)[::-1]
ramp = np.array([[13, 17, 23], [40, 24, 66], [120, 32, 92], [214, 72, 40], [255, 150, 52], [255, 236, 190]], float)
rgb = np.stack([np.interp(level, [0, .25, .45, .68, .85, 1], ramp[:, i]) for i in range(3)], -1)
cv2.imwrite(str(out / "spec.png"), rgb[..., ::-1].astype("uint8"))


def loudness(path):
    text = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-af", "ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=-", "-f", "null", "-"], capture_output=True, text=True, check=True).stdout
    return [[float(a), float(b)] for a, b in zip(re.findall(r"pts_time:([\d.]+)", text), re.findall(r"r128\.M=(-?[\d.]+)", text))]


peaks = [[float(part.min()), float(part.max())] for part in np.array_split(x, W)]
(out / "data.json").write_text(json.dumps({"peaks": peaks, "before": loudness(before), "after": loudness(after)}))
