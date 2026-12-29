"""face_scene.py SCENE.json OUT.mp4 — synthetic footage for the face and dead-time tests: drawn heads that the real
detector (YuNet) finds, on plain sets, with a voice-like tone. No footage of real people is kept in this repository.

SCENE = {"width", "height", "fps", "shots": [{"seconds", "wall": [b, g, r],
          "people": [{"x", "y", "w", "to": [x, y], "skin", "shirt", "hair", "away": [from_s, to_s], "talks": true}],
          "box": {"from", "to"}}],                     # a square that moves: picture activity without a voice
         "voice": [[start, end], ...], "bangs": [t, ...], "noise": -62, "hum": 0.0}   # hum: amplitude of a 100 Hz tone
x, y is the centre of the face, w its width, all in pixels; times inside a shot count from its start."""
import json
import subprocess
import sys
import wave
from pathlib import Path

import cv2
import numpy as np

SKIN, HAIR, SHIRT = (140, 170, 215), (30, 40, 60), (120, 60, 40)


def head(picture, x, y, w, skin=SKIN, hair=HAIR, shirt=SHIRT, mouth=0.0):
    """A face about w wide (the detector's box) with its centre at x, y."""
    s = w / 270
    at = lambda px, py: (int(round(x + (px - 220) * s)), int(round(y + (py - 275) * s)))
    size = lambda v: max(1, int(round(v * s)))
    tone = lambda colour, k: tuple(int(min(255, v * k)) for v in colour)
    oval = lambda c, axes, colour, a=0, b=360, t=-1: cv2.ellipse(picture, at(*c), tuple(size(v) for v in axes), 0, a, b, colour, t, cv2.LINE_AA)
    oval((220, 760), (300, 280), shirt)
    oval((220, 230), (170, 205), hair)
    cv2.rectangle(picture, at(170, 400), at(270, 520), tone(skin, 0.8), -1)
    oval((220, 265), (140, 185), skin)
    oval((220, 110), (140, 60), hair)
    for eye in (160, 280):
        oval((eye, 245), (34, 24), tone(skin, 0.8))
        oval((eye, 247), (25, 12), (240, 240, 240))
        cv2.circle(picture, at(eye, 247), size(11), (40, 50, 70), -1, cv2.LINE_AA)
        oval((eye, 215), (34, 9), hair, 180, 360, size(9))
    cv2.line(picture, at(212, 250), at(205, 315), tone(skin, 0.8), size(8), cv2.LINE_AA)
    oval((220, 322), (26, 13), tone(skin, 0.72))
    oval((220, 372), (48, 14 + 16 * mouth), (90, 90, 185))
    cv2.line(picture, at(172, 372), at(268, 372), (50, 50, 110), size(4), cv2.LINE_AA)


def frame(scene, shot, t):
    picture = np.full((scene["height"], scene["width"], 3), shot.get("wall", [120, 110, 100]), np.uint8)
    for person in shot.get("people", []):
        a, b = person.get("away", [0, 0])
        if a <= t < b:
            continue
        u = min(1.0, t / shot["seconds"])
        tx, ty = person.get("to", [person["x"], person["y"]])
        head(picture, person["x"] + (tx - person["x"]) * u, person["y"] + (ty - person["y"]) * u, person["w"],
             **{k: tuple(person[k]) for k in ("skin", "hair", "shirt") if k in person},
             mouth=abs(np.sin(t * 14)) if person.get("talks") else 0.0)
    box = shot.get("box")
    if box and box["from"] <= t < box["to"]:
        side = scene["height"] // 4
        left = int((0.5 + 0.4 * np.sin(t * 5)) * (scene["width"] - side))
        cv2.rectangle(picture, (left, side), (left + side, 2 * side), (60, 200, 240), -1)
    return cv2.GaussianBlur(picture, (3, 3), 0)


def sound(scene, seconds, rate=48000):
    t = np.arange(int(seconds * rate)) / rate
    rng = np.random.default_rng(3)
    out = rng.normal(0, 10 ** (scene.get("noise", -62) / 20), len(t))
    out += scene.get("hum", 0) * np.sin(2 * np.pi * 100 * t)
    for a, b in scene.get("voice", []):
        inside = (t >= a) & (t < b)
        local = t[inside] - a
        syllables = 0.55 + 0.45 * np.sin(2 * np.pi * 4 * local) ** 2
        edges = np.clip(np.minimum(local, (b - a) - local) / 0.03, 0, 1)
        out[inside] += 0.22 * syllables * edges * (np.sin(2 * np.pi * 150 * local) + 0.5 * np.sin(2 * np.pi * 430 * local))
    for at in scene.get("bangs", []):
        inside = (t >= at) & (t < at + 0.35)
        out[inside] += 0.75 * np.exp(-9 * (t[inside] - at)) * rng.normal(0, 0.5, int(inside.sum()))
    return np.clip(out, -1, 1)


def main(scene_file, out):
    scene = json.loads(Path(scene_file).read_text())
    fps, size = scene.get("fps", 30), (scene["width"], scene["height"])
    seconds = sum(s["seconds"] for s in scene["shots"])
    wav = Path(out).with_suffix(".scene.wav")
    with wave.open(str(wav), "wb") as f:
        f.setnchannels(1), f.setsampwidth(2), f.setframerate(48000)
        f.writeframes((sound(scene, seconds) * 32767).astype("<i2").tobytes())
    enc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{size[0]}x{size[1]}", "-r", str(fps),
         "-i", "-", "-i", str(wav), "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-threads", "2",
         "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le" if str(out).endswith(".mov") else "aac", str(out)], stdin=subprocess.PIPE)
    for shot in scene["shots"]:
        for i in range(round(shot["seconds"] * fps)):
            enc.stdin.write(frame(scene, shot, i / fps).tobytes())
    enc.stdin.close()
    wav_status = enc.wait()
    wav.unlink()
    sys.exit(wav_status)


if __name__ == "__main__":
    main(*sys.argv[1:3])
