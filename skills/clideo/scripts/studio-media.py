"""Local proofs and sample-aligned stems. All time positions are zero-based."""
import json
import math
from pathlib import Path
import subprocess
import sys
import wave


def sheet(video, selection, output):
    from PIL import Image, ImageDraw, ImageFont

    tokens = selection.split(",")
    if not all(t.isdecimal() and len(t) <= 9 for t in tokens):
        raise ValueError("Expected comma-separated display frame numbers")
    frames = sorted(set(map(int, tokens)))
    if len(frames) > 12:
        raise ValueError("Choose up to 12 frames per sheet")
    width, height = 448, 252
    select = "+".join(f"eq(n,{frame})" for frame in frames)
    filters = (f"select='{select}',scale={width}:{height}:force_original_aspect_ratio=decrease,"
               f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2")
    data = subprocess.check_output([
        "ffmpeg", "-v", "error", "-nostdin", "-xerror", "-i", str(Path(video).resolve()), "-map", "0:v:0",
        "-vf", filters, "-fps_mode", "passthrough", "-frames:v", str(len(frames)), "-pix_fmt", "rgb24", "-f", "rawvideo", "-"
    ])
    stride = width * height * 3
    if len(data) != stride * len(frames):
        raise ValueError(f"Missing requested frame(s) {frames[len(data) // stride:]}")
    cols = min(3, len(frames))
    board = Image.new("RGB", (cols * width, math.ceil(len(frames) / cols) * (height + 32)), "#15171c")
    draw = ImageDraw.Draw(board)
    font = ImageFont.load_default(size=16)
    for i, frame in enumerate(frames):
        x, y = i % cols * width, i // cols * (height + 32)
        board.paste(Image.frombytes("RGB", (width, height), data[i * stride:(i + 1) * stride]), (x, y))
        draw.text((x + 12, y + height + 7), f"F {frame:06d}", fill="#ffb372", font=font)
    with open(output, "xb") as dest:
        board.save(dest, "JPEG", quality=88)
    return {"frames": frames, "output": output}


def read_sample(path, limit):
    import numpy as np

    with wave.open(str(path), "rb") as source:
        channels, size, rate, length = source.getparams()[:4]
        if channels not in (1, 2) or size != 2 or rate != 48000 or not 0 < length <= limit:
            raise ValueError(f"Check sample format (48 kHz, mono/stereo PCM16) and tail length: {path.name}")
        samples = np.frombuffer(source.readframes(length), dtype="<i2")
        if samples.size != length * channels:
            raise ValueError("Truncated WAV")
        return samples.reshape(-1, channels).astype(np.float32) / 32768


def source(root, file):
    path = (root / file).resolve()
    if not path.is_relative_to(root) or path.suffix.lower() != ".wav" or not path.is_file():
        raise ValueError("Use local WAV files inside the track directory")
    return path


def number(value, low, high, label, integer=False):
    if type(value) not in ((int,) if integer else (int, float)) or not low <= value <= high:
        raise ValueError(f"Invalid {label}, expected {low}..{high}")
    return value


def transpose(samples, rate):
    if rate == 48000:
        return samples
    import av
    import numpy as np

    layout = "mono" if samples.shape[1] == 1 else "stereo"
    frame = av.AudioFrame.from_ndarray(np.ascontiguousarray(samples.T), format="fltp", layout=layout)
    frame.sample_rate = rate
    resampler = av.AudioResampler(format="fltp", layout=layout, rate=48000)
    parts = resampler.resample(frame) + resampler.resample(None)
    if not parts:
        raise ValueError("Sample too short to transpose")
    return np.concatenate([part.to_ndarray().T for part in parts])


def play_notes(score, cues, root):
    import numpy as np
    from functools import lru_cache

    @lru_cache(maxsize=8)
    def pitched(file, rate):
        return transpose(read_sample(source(root, file), 48000 * 30), rate)

    bank = {}
    if not isinstance(score, dict) or set(score) != {"bank", "notes"}:
        raise ValueError("Score needs bank and notes")
    for sample in score["bank"]:
        if set(sample) != {"part", "file", "hz", "velocity", "attack"}:
            raise ValueError("Invalid bank fields")
        source(root, sample["file"])
        number(sample["hz"], 10, 20000, "recorded pitch")
        number(sample["velocity"], 0, 1, "velocity layer")
        number(sample["attack"], 0, 48000 * 30, "recorded attack", True)
        bank.setdefault(sample["part"], []).append(sample)
    for note in score["notes"]:
        required = {"part", "cue", "hz", "velocity", "length", "release", "db"}
        if not required <= set(note) <= required | {"offset"}:
            raise ValueError("Invalid note fields")
        cue = cues.get(note["cue"])
        if not cue or cue["kind"] != "music" or cue["start"] != cue["sample"]:
            raise ValueError("Use a music cue with the attack specified in the bank only")
        pitch = number(note["hz"], 10, 20000, "note pitch")
        velocity = number(note["velocity"], 0, 1, "velocity")
        choices = [s for s in bank.get(note["part"], []) if 0.5 <= pitch / s["hz"] <= 2]
        if not choices:
            raise ValueError("No sample within one octave for this part")
        take = min(choices, key=lambda s: (abs(velocity - s["velocity"]), abs(math.log2(pitch / s["hz"]))))
        rate = round(48000 * pitch / take["hz"])
        attack = round(take["attack"] * 48000 / rate)
        release = number(note["release"], 2, 48000 * 30, "release", True)
        length = number(note["length"], 1, 48000 * 30, "length", True)
        offset = number(note.get("offset", 0), -28800000, 28800000, "offset", True)
        start = cue["sample"] + offset - attack
        end = attack + length + release
        data = pitched(take["file"], rate)
        if end > len(data):
            raise ValueError("Recorded note too short for sustain and release")
        voice = data[:end].copy()
        voice[-release:] *= np.cos(np.linspace(0, math.pi / 2, release))[:, None] ** 2
        yield start, voice, note["db"]


def placed(layers, cues, root, samples):
    for layer in layers:
        if not isinstance(layer, dict) or set(layer) != {"cue", "file", "db"} or layer["cue"] not in cues:
            raise ValueError("Layer needs an audio cue ID, file and db")
        cue = cues[layer["cue"]]
        start = cue["start"]
        take = read_sample(source(root, layer["file"]), samples - start)
        if start + len(take) <= cue["sample"]:
            raise ValueError("Sample ends before its attack")
        yield start, take, layer["db"]


def stem(track, output, sampler=False):
    import numpy as np

    clock = json.load(sys.stdin)
    cues = {c["id"]: c for c in clock["cues"] if c["kind"] in ("music", "voice", "sfx")}
    if clock["samples"] > 48000 * 600:
        raise ValueError("Build stems in reels up to 10 minutes")
    if Path(track).stat().st_size > 4_194_304:
        raise ValueError("Track exceeds 4 MiB")
    layers = json.loads(Path(track).read_text(encoding="utf8"))
    if not sampler and (not isinstance(layers, list) or not layers):
        raise ValueError("Expected a nonempty array of layers")
    audio = np.zeros((clock["samples"], 2), dtype=np.float32)
    root = Path(track).resolve().parent
    parts = play_notes(layers, cues, root) if sampler else placed(layers, cues, root, len(audio))
    count = 0
    for start, take, gain in parts:
        number(gain, -120, 24, "gain in dB")
        if start < 0 or start + len(take) > len(audio):
            raise ValueError("Note or tail outside the timeline")
        audio[start:start + len(take)] += take * 10 ** (gain / 20)
        count += 1
    peak = float(np.abs(audio).max())
    if not 0 < peak <= 32767 / 32768:
        raise ValueError(f"Silent or clipping stem, sample peak {peak:.5f}. Check gains and overlaps")
    with open(output, "xb") as dest, wave.open(dest, "wb") as wav:
        wav.setparams((2, 2, 48000, len(audio), "NONE", ""))
        wav.writeframes(np.rint(audio * 32768).astype("<i2").tobytes())
    return {"samples": len(audio), "samplePeak": peak, "layers": count, "output": output}


if __name__ == "__main__":
    try:
        task, *args = sys.argv[1:]
        print(json.dumps(sheet(*args) if task == "sheet" else stem(*args, sampler=task == "sample")))
    except (ValueError, TypeError, OSError, wave.Error, EOFError, subprocess.CalledProcessError) as error:
        sys.exit(f"studio: {error}")
