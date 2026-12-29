"""The last stage: small, broad moves and an honest report. It lands quieter rather than crush the music."""

import re
import shutil
import subprocess
from pathlib import Path

import numpy as np

from dsp import (
    SR, decibels, easing, envelope, filtered, gain, high_pass, loudness, loudness_curve, loudness_range, oversample,
    decimate, read, smooth, stereo, true_peak, write,
)

# Broad balance of a finished piece in dB against its own average, with the room to differ before anything is touched.
# These are working ranges (heuristics), not a standard.
BALANCE = (
    ("low", 45, 160, -1.0, 5.0),
    ("body", 160, 600, 0.0, 4.0),
    ("middle", 600, 2400, -5.0, 4.0),
    ("presence", 2400, 6500, -12.0, 4.5),
    ("air", 6500, 15000, -21.0, 6.0),
)
MOST = 2.5  # dB, the largest tonal move


def balance(x):
    """How far each broad band is from its range, and the half-way correction that follows, in dB."""
    spectrum = np.zeros(8193)
    window = np.hanning(16384)[:, None]
    for start in range(0, max(1, len(x) - 16384), 16384):
        block = x[start : start + 16384]
        if len(block) == 16384:
            spectrum += (np.abs(np.fft.rfft(block * window, axis=0)) ** 2).sum(1)
    frequency = np.fft.rfftfreq(16384, 1 / SR)
    levels = []
    for _, low, high, target, _ in BALANCE:
        band = (frequency >= low) & (frequency < high)
        levels.append(10 * np.log10(spectrum[band].sum() / np.log2(high / low) + 1e-20) - target)
    levels = np.array(levels) - np.mean(levels[:3])
    return {
        name: round(float(np.clip(-0.5 * (level - np.clip(level, -room, room)), -MOST, MOST)), 2)
        for (name, _, _, _, room), level in zip(BALANCE, levels)
    }


def tone(x, moves):
    centres = np.log2([np.sqrt(low * high) for _, low, high, _, _ in BALANCE])

    def response(f):
        curve = np.interp(np.log2(np.maximum(f, 10)), centres, list(moves.values()))
        return gain(curve) * high_pass(28)(f)

    return filtered(x, response)


def middle_bass(x, cut=110):
    """Below the cut both speakers play the same."""
    side = (x[:, 0] - x[:, 1]) / 2
    side = filtered(side, high_pass(cut))
    middle = x.mean(1)
    return np.stack([middle + side, middle - side], 1)


def follow(target, attack, release, step):
    """A curve in dB that moves down at one speed and up at another."""
    fast, slow = np.exp(-step / attack), np.exp(-step / release)
    out = np.empty(len(target))
    now = 0.0
    for i, wanted in enumerate(target):
        rate = fast if wanted < now else slow
        now = wanted + (now - wanted) * rate
        out[i] = now
    return out


def glue(x, ratio=1.5, knee=6.0):
    """One slow compressor for the whole band, reading the loudness and not the peaks."""
    hop = 96
    level = decibels(envelope(filtered(x.mean(1), high_pass(90)), hop, SR // 40))
    over = level - (np.percentile(level[level > level.max() - 40], 70))
    bent = np.where(over < -knee / 2, 0, np.where(over > knee / 2, over, (over + knee / 2) ** 2 / (2 * knee)))
    curve = follow(-bent * (1 - 1 / ratio), 0.030, 0.250, hop / SR)
    at = np.arange(len(curve)) * hop
    return x * gain(np.interp(np.arange(len(x)), at, curve))[:, None], float(-curve.min())


def soften(x, drive=0.55):
    """A little even and odd harmonic warmth, computed at four times the rate. The highest peaks lose under 1 dB."""
    loud = oversample(x)
    scale = drive / max(1e-9, float(np.percentile(np.abs(loud), 99.99)))
    loud *= scale
    bent = np.tanh(loud + 0.05 * loud**2) / scale
    y = decimate(bent)[: len(x)]
    return y - y.mean(0)


HOP = 16  # samples per step of the limiter


def block_peaks(x):
    """True peaks in dB, one per step, read at four times the rate."""
    peak = np.abs(oversample(x)).max(1)
    blocks = int(np.ceil(len(x) / HOP))
    return decibels(np.pad(peak, (0, blocks * HOP * 4 - len(peak))).reshape(blocks, HOP * 4).max(1))


def limit(x, peaks, ceiling):
    """True-peak limiter: looks 4 ms ahead and lets go slowly. Returns the sound, the deepest move and the time spent over 1 dB."""
    hop, ahead, blocks = HOP, 12, len(peaks)
    wanted = np.minimum(0, ceiling - peaks)
    if wanted.min() >= 0:
        return x, 0.0, 0.0
    padded = np.pad(wanted, ahead, constant_values=0)
    lowest = np.lib.stride_tricks.sliding_window_view(padded, 2 * ahead + 1).min(1)
    held = follow(lowest, 1e-6, 0.09, hop / SR)
    ramp = smooth(held, 2 * ahead - 3)
    curve = np.interp(np.arange(len(x)), (np.arange(blocks) + 0.5) * hop, ramp)
    return x * gain(curve)[:, None], float(-ramp.min()), float((ramp < -1).mean())


def clicks(x):
    """Times of single bursts in the top octave with quiet before and after: a cut in a wave, not the start of a note."""
    top = filtered(x.mean(1), high_pass(9000, 4))
    hop = SR // 1000
    level = decibels(envelope(top, hop, hop))
    found = []
    for i in range(14, len(level) - 14):
        around = max(level[i - 12 : i - 2].max(), level[i + 3 : i + 13].max(), -96)
        if level[i] > around + 22 and level[i] > -72 and level[i] >= level[i - 1 : i + 2].max():
            found.append(round(i * hop / SR, 3))
    return found


def holes(x, floor=-65.0, shortest=0.25):
    """Silences inside the music."""
    hop = SR // 100
    quiet = decibels(envelope(x.mean(1), hop, SR // 50)) < floor
    sounding = np.where(~quiet)[0]
    if not len(sounding):
        return [[0.0, round(len(x) / SR, 2)]]
    found, start = [], None
    for i in range(sounding[0], sounding[-1] + 1):
        if quiet[i] and start is None:
            start = i
        elif not quiet[i] and start is not None:
            if (i - start) / 100 >= shortest:
                found.append([start / 100, i / 100])
            start = None
    return found


def second_opinion(path):
    """The same numbers from FFmpeg, when it is installed."""
    if not shutil.which("ffmpeg"):
        return None
    command = ["ffmpeg", "-hide_banner", "-nostdin", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"]
    text = subprocess.run(command, capture_output=True, text=True).stderr
    text = text[text.rfind("Summary:") :]
    value = lambda label: next((float(m) for m in re.findall(label + r"\s*(-?[\d.]+)", text)), None)
    return dict(lufs=value("I:"), range=value("LRA:"), truePeak=value("Peak:"))


def measure(x):
    x = stereo(x)
    whole = loudness(x)
    mono = np.repeat(x.mean(1)[:, None], 2, axis=1)
    phone = filtered(x, high_pass(200, 4))
    energy = np.sqrt((x[:, 0] ** 2).sum() * (x[:, 1] ** 2).sum())
    return dict(
        seconds=round(len(x) / SR, 3),
        lufs=round(whole, 2),
        range=round(loudness_range(x), 1),
        loudest=round(float(loudness_curve(x).max()), 1),
        truePeak=round(true_peak(x), 2),
        monoLoss=round(whole - loudness(mono), 2),
        correlation=round(float((x[:, 0] * x[:, 1]).sum() / (energy + 1e-12)), 2),
        phoneLoss=round(whole - loudness(phone), 2),
        clicks=clicks(x),
        holes=holes(x),
        dc=round(float(np.abs(x.mean(0)).max()), 6),
    )


def master(x, lufs=-14.0, peak=-1.0, most=3.0):
    """Returns the finished sound and what was done to it. most: the deepest the limiter may reach, in dB."""
    x = stereo(x)
    before, before_peak = loudness(x), true_peak(x)
    if before < -70:
        raise ValueError("There is no music to master: the file is silent")
    moves = balance(x)
    y = middle_bass(tone(x, moves))
    y, held = glue(y)
    y = soften(y)
    peaks = block_peaks(y)
    push, wanted = lufs - loudness(y), None
    for _ in range(8):
        z, depth, busy = limit(y * gain(push), peaks + push, peak - 0.15)
        if depth > most:
            wanted = "quieter"
            push -= max(0.1, depth - most)
            continue
        short = lufs - loudness(z)
        if wanted == "quieter" or abs(short) < 0.08:
            break
        push += short
    fade = min(len(z), SR // 100)
    z[:fade] *= easing(np.linspace(0, 1, fade))[:, None]
    z[-fade:] *= easing(np.linspace(1, 0, fade))[:, None]
    over = true_peak(z) - peak
    if over > 0:
        z = z * gain(-over - 0.01)
    reached = loudness(z)
    done = dict(
        tone=moves, glue=round(held, 2), limiter=round(depth, 2), limiterBusy=round(busy, 4),
        peaksLowered=round((before_peak - before) - (true_peak(z) - reached), 2),  # all stages together, against the loudness
        before=round(before, 2), target=lufs, reached=round(reached, 2),
    )
    if reached < lufs - 0.5:
        done["note"] = (
            f"Kept {lufs - reached:.1f} LU below the target: more would need over {most:g} dB of limiting. "
            "Even out the loudest notes in the score, or accept the quieter master."
        )
    return z, done


def main(args):
    options = {"--lufs": -14.0, "--peak": -1.0, "--limit": 3.0}
    files = []
    while args:
        item = args.pop(0)
        if item in options and args:
            options[item] = float(args.pop(0))
        else:
            files.append(item)
    if len(files) != 2 or not files[1].lower().endswith(".wav"):
        raise SystemExit("usage: clideo score master IN.wav OUT.wav [--lufs -14] [--peak -1] [--limit 3]")
    if Path(files[0]).resolve() == Path(files[1]).resolve():
        raise ValueError("Write the master to a new file")
    finished, done = master(read(files[0]), options["--lufs"], options["--peak"], options["--limit"])
    write(files[1], finished)
    return dict(output=files[1], **measure(finished), done=done, ffmpeg=second_opinion(files[1]))
