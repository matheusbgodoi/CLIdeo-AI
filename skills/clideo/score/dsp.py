"""Signal helpers shared by the instrument bank, the player, the room and the master. NumPy and PyAV only.

Audio is float64 at 48 kHz with one column per channel. Filters are zero phase and applied in the frequency domain.
"""

import wave
from pathlib import Path

import av
import numpy as np

SR = 48000
EPS = 1e-12


# ---------------------------------------------------------------- files


def read(path):
    """Any recording as samples at 48 kHz, one or two columns."""
    with av.open(str(path)) as media:
        stream = media.streams.audio[0]
        layout = "mono" if stream.layout.nb_channels == 1 else "stereo"
        resampler = av.AudioResampler(format="fltp", layout=layout, rate=SR)
        parts = [piece.to_ndarray() for frame in media.decode(stream) for piece in resampler.resample(frame)]
        parts += [piece.to_ndarray() for piece in resampler.resample(None)]
    if not parts:
        raise ValueError(f"No audio in {path}")
    return np.concatenate(parts, axis=1).T.astype(np.float64)


def stereo(x):
    return np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x[:, :2]


def to_int24(x):
    return np.clip(np.rint(x * 8388608), -8388608, 8388607).astype(np.int32)


def write_int24(path, samples):
    """24-bit WAV from integers, so that sums of stems stay exact."""
    samples = np.ascontiguousarray(samples.astype("<i4"))
    data = samples.view(np.uint8).reshape(samples.shape[0], samples.shape[1], 4)[:, :, :3]
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as out:
        out.setparams((samples.shape[1], 3, SR, samples.shape[0], "NONE", ""))
        out.writeframes(data.tobytes())


def write(path, x):
    write_int24(path, to_int24(x))


# ---------------------------------------------------------------- levels and curves


def gain(db):
    return 10 ** (np.asarray(db, dtype=float) / 20)


def decibels(amplitude):
    return 20 * np.log10(np.maximum(np.abs(amplitude), EPS))


def smooth(values, width):
    """Moving average with a Hann window that keeps the ends in place."""
    width = int(width) | 1
    if width < 3 or len(values) < 2:
        return np.asarray(values, dtype=float)
    window = np.hanning(width + 2)[1:-1]
    padded = np.pad(np.asarray(values, dtype=float), width // 2, mode="edge")
    return np.convolve(padded, window / window.sum(), "valid")


def envelope(mono, hop, width):
    """RMS every hop samples over a window of width samples."""
    total = np.concatenate([[0.0], np.cumsum(mono**2)])
    centres = np.arange(0, len(mono), hop)
    first = np.maximum(0, centres - width // 2)
    last = np.minimum(len(mono), centres + width - width // 2)
    return np.sqrt(np.maximum(0, total[last] - total[first]) / np.maximum(1, last - first))


def rise(n):
    """Equal-power fade in; reverse it for the fade out."""
    return np.sin(np.linspace(0, np.pi / 2, max(1, n)))


def easing(x):
    """0 to 1 with a soft start and a soft end."""
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def slow_noise(rng, seconds, rate, slowest=8.0):
    """1/f noise with unit variance: neighbouring values belong together, as in a person's timing or breath."""
    n = max(16, int(seconds * rate) + 2)
    frequency = np.fft.rfftfreq(2 * n, 1 / rate)
    shape = 1 / np.sqrt(np.maximum(frequency, 1 / slowest))
    shape[0] = 0
    spectrum = shape * (rng.standard_normal(len(shape)) + 1j * rng.standard_normal(len(shape)))
    curve = np.fft.irfft(spectrum)[:n]
    return (curve - curve.mean()) / (curve.std() + EPS)


# ---------------------------------------------------------------- frequency domain


def fast_length(n):
    """The next length with only small factors, which the FFT handles quickly."""
    best = 1 << int(np.ceil(np.log2(max(2, n))))
    for odd in (3, 5, 9, 15, 25, 27, 45, 75, 81, 125, 135, 225, 243):
        size = odd
        while size < n:
            size *= 2
        best = min(best, size)
    return best


def filtered(x, response, pad=4800):
    """x through a zero-phase filter; response maps frequencies in Hz to linear gains."""
    size = fast_length(len(x) + 2 * pad)
    curve = response(np.fft.rfftfreq(size, 1 / SR))
    if x.ndim > 1:
        curve = curve[:, None]
    return np.fft.irfft(np.fft.rfft(x, size, axis=0) * curve, size, axis=0)[: len(x)]


def high_pass(cut, order=2):
    return lambda f: 1 / np.sqrt(1 + (cut / np.maximum(f, 1e-3)) ** (2 * order))


def low_pass(cut, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / cut) ** (2 * order))


def shelf(cut, db):
    """High shelf: 0 dB far below cut, db far above, one octave wide on each side."""
    return lambda f: gain(db * (0.5 + 0.5 * np.tanh(np.log2(np.maximum(f, 1.0) / cut))))


def bell(centre, db, octaves):
    return lambda f: gain(db * np.exp(-0.5 * (np.log2(np.maximum(f, 1.0) / centre) / octaves) ** 2))


def convolve(x, impulse):
    """Every column of the impulse with the mono signal x, full length."""
    n = len(x) + len(impulse) - 1
    size = fast_length(n)
    spectrum = np.fft.rfft(x, size)
    return np.stack([np.fft.irfft(spectrum * np.fft.rfft(column, size), size)[:n] for column in impulse.T], 1)


def repitch(x, ratio, margin=2048):
    """Play x faster (ratio above 1) or slower by exact band-limited resampling."""
    if abs(ratio - 1) < 1e-7:
        return x.copy()
    padded = np.pad(x, ((margin, margin), (0, 0)))
    size = fast_length(len(padded))
    target = max(2, round(size / ratio))
    # the target length must also be quick to transform and keep the ratio to a twentieth of a cent
    for extra in range(0, 4000, 2):
        candidate = round((size + extra) / ratio)
        if smooth_number(candidate) and smooth_number(size + extra) and abs(candidate * ratio / (size + extra) - 1) < 3e-5:
            size, target = size + extra, candidate
            break
    spectrum = np.fft.rfft(padded, size, axis=0)
    bins = target // 2 + 1
    if bins <= len(spectrum):
        spectrum = spectrum[:bins]
        edge = max(1, bins // 50)
        spectrum[-edge:] *= np.cos(np.linspace(0, np.pi / 2, edge))[:, None]
    y = np.fft.irfft(spectrum, target, axis=0) * (target / size)
    lead = margin * target / size
    shift = lead - int(lead)
    if shift > 1e-6:  # keep the start of the sound exact to a fraction of a sample
        y = delay(y, -shift)
    start = int(lead)
    return y[start : start + int(len(x) * target / size)]


def smooth_number(n):
    for factor in (2, 3, 5, 7, 11):
        while n % factor == 0:
            n //= factor
    return n == 1


def delay(x, samples):
    """Shift by any fraction of a sample (positive is later); the ends are expected to be quiet."""
    size = fast_length(len(x) + 64)
    turn = np.exp(-2j * np.pi * np.fft.rfftfreq(size) * samples)
    turn = turn[:, None] if x.ndim > 1 else turn
    return np.fft.irfft(np.fft.rfft(x, size, axis=0) * turn, size, axis=0)[: len(x)]


def oversample(x, times=4):
    size = fast_length(len(x) + 4096)
    spectrum = np.fft.rfft(x, size, axis=0)
    return np.fft.irfft(spectrum, size * times, axis=0)[: len(x) * times] * times


def decimate(x, times=4):
    size = fast_length(len(x) // times + 4096)
    spectrum = np.fft.rfft(x, size * times, axis=0)[: size // 2 + 1]
    spectrum[-1] = 0
    return np.fft.irfft(spectrum, size, axis=0)[: len(x) // times] / times


# ---------------------------------------------------------------- loudness (ITU-R BS.1770, EBU R128)


def k_weight(f):
    """Magnitude of the two K-weighting filters at 48 kHz."""
    z = np.exp(-2j * np.pi * f / SR)
    head = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z**2) / (1 - 1.69065929318241 * z + 0.73248077421585 * z**2)
    low = (1 - 2 * z + z**2) / (1 - 1.99004745483398 * z + 0.99007225036621 * z**2)
    return np.abs(head * low)


def k_power(x):
    """Weighted power per sample, summed over the channels. Expects two columns."""
    return (filtered(x, k_weight) ** 2).sum(1)


def windows(power, length, hop):
    total = np.concatenate([[0.0], np.cumsum(power)])
    width = int(length * SR)
    if len(power) <= width:
        return np.array([total[-1] / max(1, len(power))])
    first = np.arange(0, len(power) - width + 1, int(hop * SR))
    return (total[first + width] - total[first]) / width


def lufs_of(power):
    return -0.691 + 10 * np.log10(np.maximum(power, 1e-20))


def loudness(x):
    """Integrated loudness in LUFS with both gates."""
    blocks = windows(k_power(stereo(x)), 0.4, 0.1)
    loud = blocks[lufs_of(blocks) > -70]
    if not len(loud):
        return -120.0
    kept = loud[lufs_of(loud) > lufs_of(loud.mean()) - 10]
    return float(lufs_of(kept.mean()))


def loudness_curve(x, length=0.4, hop=0.1):
    return lufs_of(windows(k_power(stereo(x)), length, hop))


def loudness_range(x):
    blocks = windows(k_power(stereo(x)), 3.0, 0.1)
    loud = blocks[lufs_of(blocks) > -70]
    if len(loud) < 2:
        return 0.0
    kept = lufs_of(loud[lufs_of(loud) > lufs_of(loud.mean()) - 20])
    return float(np.percentile(kept, 95) - np.percentile(kept, 10))


def true_peak(x):
    return float(decibels(np.abs(oversample(x)).max()))
