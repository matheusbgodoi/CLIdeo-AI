"""One room for everybody. Each player has a seat; distance and side are heard in the first reflections, and all share one hall tail."""

import numpy as np

from dsp import SR, convolve, decibels, delay, fast_length, filtered, gain, high_pass, low_pass, read, stereo

SPEED = 343.0
LISTENER = np.array([0.0, 0.0, 1.5])
# width, depth and height in metres, seconds until the mid tones fall by 60 dB, early and late level at 3 metres in dB
ROOMS = {
    "studio": dict(size=(7.5, 9.0, 3.4), decay=0.55, early=-11.0, late=-19.0),
    "room": dict(size=(12.0, 15.0, 6.0), decay=1.15, early=-10.0, late=-14.5),
    "hall": dict(size=(20.0, 28.0, 12.0), decay=2.0, early=-11.0, late=-12.0),
}
# how the decay time changes with pitch: rooms swallow the top first
DECAY_SHAPE = ((90, 1.05), (250, 1.1), (700, 1.0), (2000, 0.85), (5000, 0.58), (11000, 0.32))


def sides(x, y):
    """Level and delay left and right for a sound from this direction."""
    angle = np.arctan2(x, max(y, 0.3))
    turn = 0.62 * np.sin(angle)
    left, right = np.sqrt((1 - turn) / 2), np.sqrt((1 + turn) / 2)
    late = 0.085 * np.sin(angle) / SPEED
    return left * np.sqrt(2), right * np.sqrt(2), max(0.0, late), max(0.0, -late)


def early_reflections(room, seat):
    """Walls, floor and ceiling as mirrors, up to the second order. Energy is set to one."""
    width, depth, height = room["size"]
    source = np.array([seat[0], seat[1], 1.3])
    direct = np.linalg.norm(source - LISTENER)
    impulse = np.zeros((int(0.09 * SR), 2))
    front = 0.35 * depth  # the listener sits in the front third of the room
    for i in range(-1, 2):
        for j in range(-1, 2):
            for k in range(-1, 2):
                for mirror in range(8):
                    flip = [-1 if mirror >> axis & 1 else 1 for axis in range(3)]
                    image = np.array([
                        2 * i * width + flip[0] * (source[0] + width / 2) - width / 2,
                        2 * j * depth + flip[1] * (source[1] + front) - front,
                        2 * k * height + flip[2] * source[2],
                    ])
                    bounces = abs(2 * i - (flip[0] < 0)) + abs(2 * j - (flip[1] < 0)) + abs(2 * k - (flip[2] < 0))
                    if not 1 <= bounces <= 2:
                        continue
                    path = image - LISTENER
                    distance = np.linalg.norm(path)
                    at = (distance - direct) / SPEED * SR
                    left, right, late_left, late_right = sides(path[0], abs(path[1]))
                    for channel, (level, late) in enumerate(((left, late_left), (right, late_right))):
                        place = at + late * SR
                        whole = int(place)
                        if whole + 1 < len(impulse):
                            amount = level * direct / distance * 0.8**bounces
                            impulse[whole, channel] += amount * (1 - place + whole)
                            impulse[whole + 1, channel] += amount * (place - whole)
    soft = filtered(np.pad(impulse, ((64, 0), (0, 0))), low_pass(6500, 1))[64:]
    return soft / np.sqrt((soft**2).sum() / 2 + 1e-12)


def hall_tail(room, seed):
    """The late sound of a room that does not exist: noise that fades at its own speed in every band."""
    rng = np.random.default_rng([seed, 4])
    n = int((room["decay"] * 1.25 + 0.1) * SR)
    size = fast_length(n)
    frequency = np.fft.rfftfreq(size, 1 / SR)
    octave = np.log2(np.maximum(frequency, 20))
    centres = [np.log2(centre) for centre, _ in DECAY_SHAPE]
    second = np.arange(n) / SR
    together = 1 / (1 + (frequency / 280) ** 2)  # low tones reach both ears alike, which keeps the bass in the middle
    shared = np.fft.rfft(rng.standard_normal(size))
    tail = np.zeros((n, 2))
    for channel in range(2):
        noise = np.fft.rfft(rng.standard_normal(size))
        noise = shared * np.sqrt(together) + noise * np.sqrt(1 - together)
        for i, (_, share) in enumerate(DECAY_SHAPE):
            weights = np.interp(octave, centres, np.eye(len(centres))[i])
            band = np.fft.irfft(noise * weights, size)[:n]
            tail[:, channel] += band * np.exp(-6.91 * second / (room["decay"] * share))
    build = np.clip((second - 0.018) / 0.035, 0, 1) ** 1.5  # the first reflections come before it
    tail *= build[:, None]
    tail = filtered(tail, lambda f: high_pass(140)(f) * low_pass(9000, 1)(f))
    fade = SR // 10
    tail[-fade:] *= np.linspace(1, 0, fade)[:, None]
    return tail / np.sqrt((tail**2).sum() / 2)


def measured_tail(path):
    """The late part of a recorded impulse response."""
    impulse = stereo(read(path))[: 6 * SR]
    start = int(np.abs(impulse).max(1).argmax())
    tail = impulse[start:].copy()
    ramp = min(len(tail), int(0.05 * SR))
    tail[:ramp] *= np.linspace(0, 1, ramp)[:, None] ** 2
    tail = filtered(tail, high_pass(140))
    return tail / np.sqrt((tail**2).sum() / 2 + 1e-12)


class Stage:
    def __init__(self, name, wet, seed, impulse=None):
        self.room = ROOMS.get(name)
        self.wet = wet
        self.tail = None
        if self.room:
            self.tail = measured_tail(impulse) if impulse else hall_tail(self.room, seed)

    def seat(self, x, seat, samples):
        """One player on stage: the direct sound from its side, its own first reflections and the shared tail."""
        across, away = seat
        left, right, late_left, late_right = sides(across, away)
        middle = x.mean(1)
        side = (x[:, 0] - x[:, 1]) / 2 * 0.6
        out = np.zeros((samples, 2))
        n = min(samples, len(x))
        out[:n, 0] = (delay(middle, late_left * SR) * left + side)[:n]
        out[:n, 1] = (delay(middle, late_right * SR) * right - side)[:n]
        if not self.room:
            return out
        farther = decibels(np.hypot(across, away) / 3.0)
        early = early_reflections(self.room, seat) * gain(self.room["early"] + 0.5 * farther + self.wet)
        impulse = self.tail * gain(self.room["late"] + farther + self.wet)
        impulse[: len(early)] += early
        send = filtered(middle, high_pass(130))
        wet = convolve(send, impulse)[:samples]
        out[: len(wet)] += wet
        return out
