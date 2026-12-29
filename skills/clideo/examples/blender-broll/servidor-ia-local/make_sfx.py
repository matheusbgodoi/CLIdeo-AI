"""Render the 22-second PC assembly sound design with NumPy and SciPy."""

import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import ndimage, signal

RATE = 48_000
DURATION = 22.0
FRAMES = round(DURATION * RATE)
SEED = 812628
STEM_NAMES = ("whoosh", "mechanical", "electric", "air", "impact")

# Frequencies, e-folding times and relative strengths of the loaded parts.
MATERIALS = {
    "nylon": ((415, .0040, .27), (1037, .0034, .17), (2161, .0026, .32),
              (3697, .0021, .29), (5377, .0014, .17)),
    "steel": ((196, .012, .30), (314, .011, .36), (477, .009, .27),
              (1141, .007, .15), (2771, .005, .23), (4216, .004, .19)),
    "aluminium": ((287, .009, .28), (491, .008, .25), (1349, .006, .15),
                  (2393, .005, .31), (3817, .004, .21), (5959, .002, .11)),
    "glass": ((513, .007, .12), (1283, .006, .13), (2317, .007, .24),
              (3749, .005, .38), (5569, .004, .21), (8227, .002, .14)),
    "pcb": ((238, .006, .22), (619, .005, .20), (1471, .004, .12),
            (2633, .003, .32), (4129, .002, .23)),
    "dense": ((77, .018, .30), (195, .012, .36), (321, .009, .31),
              (506, .007, .21), (1523, .004, .10)),
    "seal": ((114, .011, .21), (193, .008, .30), (333, .006, .22),
             (557, .004, .18), (1341, .003, .10)),
}
TRANSIENT_BANDS = {
    "nylon": (950, 6500), "steel": (650, 8200), "aluminium": (850, 8700),
    "glass": (1900, 11500), "pcb": (800, 5900), "dense": (160, 3800),
    "seal": (260, 2800),
}


def frames(seconds):
    return round(seconds * RATE)


def timebase(seconds):
    return np.arange(frames(seconds)) / RATE


def amplitude(db):
    return 10.0 ** (db / 20)


def peak(samples):
    return np.max(np.abs(samples))


def unit_peak(samples):
    return samples / max(peak(samples), 1e-12)


def shape(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def edges(t, fade_in, fade_out):
    return shape(t / fade_in) * shape((t[-1] - t) / fade_out)


def bandpass(source, low, high):
    sos = signal.butter(2, (low, high), btype="bandpass", fs=RATE, output="sos")
    return signal.sosfilt(sos, source)


def butter_filter(samples, cutoff, kind, order=1):
    sos = signal.butter(order, cutoff, btype=kind, fs=RATE, output="sos")
    return signal.sosfilt(sos, samples, axis=0)


def high_shelf(samples, hz, db):
    gain = np.sqrt(amplitude(db))
    angle = 2 * np.pi * hz / RATE
    cosine = np.cos(angle)
    slope = np.sqrt(2 * gain) * np.sin(angle)
    plus, minus = gain + 1, gain - 1
    numerator = gain * np.array([
        plus + minus * cosine + slope, -2 * (minus + plus * cosine),
        plus + minus * cosine - slope,
    ])
    denominator = [plus - minus * cosine + slope, 2 * (minus - plus * cosine),
                   plus - minus * cosine - slope]
    return signal.lfilter(numerator, denominator, samples, axis=0)


def emphasize(samples, low, high, db):
    return samples + (amplitude(db) - 1) * bandpass(samples.T, low, high).T


def panned(mono, pan):
    angle = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return np.column_stack((mono * np.cos(angle), mono * np.sin(angle)))


def phase_from_hz(hz):
    return 2 * np.pi * np.cumsum(hz) / RATE


def lock_peak(samples, index, upper=None):
    """Shift texture onto a cue, preserving the clip boundaries."""
    if upper is None:
        upper = index + frames(.09)
    lower = max(0, index - frames(.09))
    upper = min(len(samples), upper)
    local_index = lower + np.argmax(np.max(np.abs(samples[lower:upper]), axis=1))
    shifted = np.roll(samples, index - local_index, axis=0)
    t = np.arange(len(samples)) / RATE
    shifted *= edges(t, min(.018, t[index] / 2),
                     min(.025, (t[-1] - t[index]) / 2))[:, None]
    ceiling = peak(shifted[index])
    anchor = shifted[index].copy()
    knee = .94 * ceiling
    headroom = .0599 * ceiling
    magnitude = np.abs(shifted)
    above = magnitude > knee
    softened = knee + headroom * np.tanh((magnitude[above] - knee) / headroom)
    shifted[above] = np.copysign(softened, shifted[above])
    shifted[index] = anchor
    return shifted


class SoundDesign:
    def __init__(self):
        self.rng = np.random.default_rng(SEED)
        self.stems = {
            name: np.zeros((FRAMES, 2), dtype=np.float64) for name in STEM_NAMES
        }
        self.events = []
        self.whoosh_duck = np.zeros(FRAMES)
        self.room = self.make_room()

    def noise(self, count, low, high):
        raw = bandpass(self.rng.standard_normal(count), low, high)
        return raw / max(np.sqrt(np.mean(raw * raw)), 1e-12)

    def make_room(self):
        t = timebase(.218)
        channels = []
        for delays in ((.006, .014, .023, .039), (.008, .017, .029, .043)):
            late = self.noise(len(t), 270, 5100)
            late *= np.exp(-t / .041) * edges(t, .008, .055)
            impulse = .27 * late / np.linalg.norm(late)
            for delay, level in zip(delays, (.19, -.115, .085, -.06)):
                impulse[frames(delay)] += level
            channels.append(impulse)
        return channels

    def mark(self, stem, name, time, cue="onset", end=None):
        event = {"time": time, "name": name, "stem": stem, "cue": cue}
        if end is not None:
            event["end"] = end
        self.events.append(event)

    def add(self, stem, name, time, samples, db, *, anchor=None, pre_roll=0, end=None):
        if anchor is None:
            start = frames(time) - pre_roll
        else:
            start = frames(time) - anchor
        stop = min(FRAMES, start + len(samples))
        self.stems[stem][start:stop] += unit_peak(samples)[:stop - start] * amplitude(db)
        self.mark(stem, name, time, "peak" if anchor is not None else "onset", end)

    def contact(self, material, pan, *, weight=1.0, room=.22, snap=0, thump=0):
        t = timebase(.23)
        mono = np.zeros(len(t))
        tuning = self.rng.uniform(.90, 1.10) / weight ** .22
        decay = self.rng.uniform(.82, 1.18)
        for hz, duration, level in MATERIALS[material]:
            hz *= tuning * self.rng.uniform(.94, 1.06)
            phase = self.rng.uniform(-.65, .65)
            mode = np.sin(2 * np.pi * hz * t + phase)
            damp = amplitude(-5) if 600 <= hz <= 1800 else 1
            mono += (mode * np.exp(-t / (duration * decay)) *
                     shape(t / .00048) * level * damp * self.rng.uniform(.75, 1.20))
        low, high = TRANSIENT_BANDS[material]
        tick = timebase(self.rng.uniform(.0017, .0038))
        click = self.noise(len(tick), low * tuning, high * tuning)
        click = emphasize(click, 2500, 5000, snap)
        mono[:len(tick)] += unit_peak(click * edges(tick, .00016, .0011))
        grain = self.noise(len(t), max(160, low * .52), high * .76)
        mono += .28 * np.tanh(grain) * shape(t / .00035) * np.exp(-t / .004)
        if thump:
            hz = self.rng.uniform(108, 155) / weight ** .16
            body = self.noise(len(t), hz * .78, hz * 1.22)
            body *= shape(t / .004) * np.exp(-t / self.rng.uniform(.025, .044))
            mono += amplitude(4) * thump * unit_peak(body)
        mono *= shape((t[-1] - t) / .028)
        dry = panned(mono, pan + self.rng.uniform(-.065, .065))
        wet = np.column_stack([
            signal.oaconvolve(mono, impulse)[:len(t)] for impulse in self.room
        ])
        wet *= shape((t[-1] - t) / .028)[:, None]
        return dry + room * wet

    def scrape(self, t, material):
        low, high = TRANSIENT_BANDS[material]
        slow = self.random_gain(t, .014, .042, .8)
        fine = self.noise(len(t), 92, 375)
        pressure = np.maximum(0, .55 + .45 * slow + .32 * fine) ** 2
        grain = self.noise(len(t), max(1100, low), min(7200, high))
        chatter = self.noise(len(t), 440, 1230 + low * .5)
        return (.8 * np.tanh(grain) + .24 * np.tanh(chatter)) * pressure

    def place_contact(self, stem, name, time, samples, db, pan, material, *,
                      scrape_db=None, end=None):
        # Keep the transient on the picture cue and place the approach ahead of it.
        lead = timebase(self.rng.uniform(.005, .015))
        scuff = emphasize(self.scrape(lead, material), 2000, 6000, 5)
        scuff = bandpass(scuff, 2000, 6000) * edges(lead, .002, .0011)
        scuff = unit_peak(panned(scuff, pan))
        level = db - 13 if scrape_db is None else scrape_db
        combined = np.concatenate((scuff * amplitude(level - db), unit_peak(samples)))
        if stem == "mechanical" and db >= -21.5:
            offset = timebase(.133) - .017
            pulse = shape((offset + .017) / .017) * np.exp(-np.maximum(offset, 0) / .022)
            start = frames(time) - frames(.017)
            window = self.whoosh_duck[start:start + len(pulse)]
            np.maximum(window, pulse, out=window)
        self.add(stem, name, time, combined, db, pre_roll=len(lead), end=end)

    def hit(self, time, name, db, pan, material, *, weight=1.0, layers=(),
            stem="mechanical", thump=0, snap=0, secondary=False, scrape_db=None,
            end=None, tail=None):
        if secondary:
            db -= 3.5
            pan = np.clip(pan * 1.55, -.92, .92)
        samples = self.contact(material, pan, weight=weight, snap=snap, thump=thump)
        for delay, other_material, relative_db, other_weight in layers:
            offset = frames(delay)
            extra = self.contact(other_material, pan, weight=other_weight, snap=snap)
            samples[offset:] += amplitude(relative_db) * extra[:len(samples) - offset]
        if secondary:
            samples = butter_filter(samples, 500, "highpass", order=2)
        if tail is not None:
            samples = samples[:frames(tail)]
            samples *= shape((len(samples) - 1 - np.arange(len(samples))) /
                             frames(.018))[:, None]
        self.place_contact(stem, name, time, samples, db, pan, material,
                           scrape_db=scrape_db, end=end)

    def random_gain(self, t, shortest, longest, depth):
        count = int(t[-1] / shortest) + 3
        knots = np.r_[0, np.cumsum(self.rng.uniform(shortest, longest, count))]
        levels = self.rng.uniform(-depth, depth, len(knots))
        segment = np.searchsorted(knots, t, side="right") - 1
        travel = shape((t - knots[segment]) / (knots[segment + 1] - knots[segment]))
        return 1 + levels[segment] * (1 - travel) + levels[segment + 1] * travel

    def turbulence(self, t, focus, width, heft):
        mono = np.zeros(len(t))
        for hz, level in ((112, .66 + heft), (226, .47), (394, .39),
                          (650, .35), (1010, .26), (1670, .19), (2850, .13),
                          (4620, .068), (6700, .036)):
            if hz != 112:
                hz *= self.rng.uniform(.92, 1.08)
            band = self.noise(len(t), hz / 1.44, hz * 1.44)
            motion = np.exp(-.5 * (np.log(hz / focus) / np.log(width)) ** 2)
            gusts = self.random_gain(t, .027, .117, self.rng.uniform(.53, .90))
            mono += level * gusts * (.38 + .62 * motion) * np.tanh(.94 * band)
        flutter_center = self.rng.uniform(450, 640)
        flutter = self.noise(len(t), 300, 800)
        gusts = self.random_gain(t, .017, .069, .83)
        flutter_phase = phase_from_hz(flutter_center * (.84 + .28 * focus / focus.max()))
        mono += .31 * gusts * flutter * (.70 + .30 * np.sin(flutter_phase))
        return emphasize(mono, 80, 160, 2.5)

    def moving_noise(self, t, center, width, pan, stereo=.23):
        # Crossfade logarithmically spaced bands from the same turbulent source.
        source = self.rng.standard_normal(len(t))
        log_center = np.log(center)
        bins = np.linspace(log_center.min() - .015, log_center.max() + .015, 12)
        spacing = bins[1] - bins[0]
        mono = np.zeros(len(t))
        for frequency in bins:
            hz = np.exp(frequency)
            band = bandpass(source, hz / width, hz * width)
            band /= max(np.std(band), 1e-12)
            gain = np.maximum(0, 1 - np.abs(log_center - frequency) / spacing)
            mono += band * gain
        center_level = np.median(center)
        side = self.noise(len(t), max(90, center_level / 2.3), center_level * 2.1)
        spread = .66 + .34 * (1 - np.abs(pan))
        result = panned(np.tanh(.69 * mono), pan)
        result += stereo * np.column_stack((side, -side)) * np.asarray(spread)[..., None]
        return result

    def whoosh(self, time, name, db, start, end, pan, hz, *, width=3.0, heft=.2):
        t = timebase(end - start)
        index = frames(time) - frames(start)
        u = t / (end - start)
        travel = shape(u)
        if len(pan) == 3:
            position = np.interp(u, (0, .53, 1), pan)
            position = signal.savgol_filter(position, 2049, 2)
        else:
            position = pan[0] + (pan[1] - pan[0]) * travel
        # Air speeds up on approach and drops in pitch as the object passes.
        center = np.interp(u, (0, .31, index / len(t), 1), hz)
        mono = self.turbulence(t, center, width, heft)
        side = self.turbulence(t, center * .87, width, heft * .33)
        if len(pan) == 3:
            # A short moving reflection makes a shallow comb while the cabinet turns.
            delay = RATE * (.00125 + .00062 * np.sin(2 * np.pi * u + .34))
            reflection = np.interp(np.arange(len(t)) - delay, np.arange(len(t)), mono, left=0)
            mono = mono + .21 * reflection
        offset = t - index / RATE
        attack = np.exp(-1.8 * (np.minimum(offset, 0) / (time - start)) ** 2)
        release = np.exp(-np.maximum(offset, 0) /
                         ((end - time) * self.rng.uniform(.22, .35)))
        envelope = edges(t, (time - start) * .82, (end - time) * .33) * attack * release
        mid = panned(mono, position)
        wide = panned(side, -.68 * position) * (.16 + .07 * (1 - np.abs(position[:, None])))
        airborne = high_shelf(mid + wide, 3500, -8)
        reduction = 6 if time in (11.10, 13.75) else 5
        if time >= 18:
            airborne = high_shelf(butter_filter(airborne, 2500, "lowpass"), 3100, -3)
            reduction += 4.5
        synced = lock_peak(airborne * envelope[:, None], index)
        self.add("whoosh", name, time, synced, db - reduction, anchor=index, end=end)
        self.events[-1]["start"] = start

    def duck_whooshes(self):
        whoosh = self.stems["whoosh"]
        duck = self.whoosh_duck[:, None]
        upper_mid = bandpass(whoosh.T, 1500, 3000).T
        whoosh += (amplitude(-3.5) - 1) * upper_mid * duck
        whoosh *= amplitude(-4 * duck)

    def friction(self, stem, name, start, end, db, pan, bands, *, texture=1.0):
        t = timebase(end - start)
        u = t / (end - start)
        center = np.interp(u, (0, .32, .64, 1), bands)
        sweep = pan + .16 * np.sin(np.pi * (u - .16))
        pressure = self.random_gain(t, .017, .083, .75)
        base = self.turbulence(t, center, 2.0, .08)
        scrub = panned(np.tanh(base) * pressure, sweep)
        if texture >= 1:
            # Rubber sticks, releases and briefly squeals as pressure builds again.
            slips = np.zeros(len(t))
            cursor = self.rng.uniform(.012, .060)
            while cursor < t[-1]:
                index = frames(cursor)
                tick = timebase(self.rng.uniform(.028, .074))[:len(t) - index]
                hz = self.rng.uniform(580, 1420)
                bend = hz * (1 + .22 * np.sin(np.pi * tick / .07))
                pulse = np.sin(phase_from_hz(bend))
                pulse += .26 * np.sin(2 * phase_from_hz(bend) + .4)
                pulse *= shape(tick / .011) * np.exp(-tick / .016)
                slips[index:index + len(tick)] += self.rng.uniform(.19, .65) * pulse
                cursor += self.rng.uniform(.036, .134)
            scrub += panned(texture * slips, sweep)
        envelope = edges(t, min(.032, t[-1] / 5), min(.14, t[-1] / 2))
        self.add(stem, name, start, scrub * envelope[:, None], db, end=end)

    def slide(self, time, name, db, pan, material, duration=.15):
        t = timebase(duration)
        pressure = edges(t, .0015, .050) * (1 - .54 * t / duration)
        scrape = panned(self.scrape(t, material) * pressure, pan + .12 * t / duration)
        contact = self.contact(material, pan, weight=.88, room=.18) * .69
        contact[:len(t)] += .72 * scrape
        self.place_contact("mechanical", name, time, contact, db, pan, material,
                           scrape_db=-28)

    def bubbles(self, t):
        liquid = np.zeros(len(t))
        cursor = self.rng.uniform(.003, .017)
        while cursor < t[-1]:
            index = frames(cursor)
            bubble = timebase(self.rng.uniform(.012, .043))[:len(t) - index]
            if len(bubble) < 2:
                break
            hz = self.rng.uniform(230, 820)
            # A pressure pulse chirps downward as the air pocket expands.
            phase = phase_from_hz(hz * (.68 + .45 * np.exp(-bubble / .011)))
            displacement = np.sin(phase) + .19 * np.sin(2 * phase + .7)
            displacement += .27 * self.noise(len(bubble), 300, 1560)
            liquid[index:index + len(bubble)] += (
                displacement * edges(bubble, .002, .009) * np.exp(-bubble / .012)
                * self.rng.uniform(.20, 1.0))
            cursor += self.rng.uniform(.009, .054) * self.rng.choice((.35, 1))
        return liquid

    def sparks(self, t, initial_rate, final_rate, mains):
        electric = np.zeros(len(t))
        cursor = self.rng.exponential(1 / max(initial_rate, final_rate))
        phase = self.rng.uniform(0, 2 * np.pi)
        while cursor < t[-1]:
            progress = cursor / t[-1]
            rate = initial_rate + (final_rate - initial_rate) * progress ** 1.6
            # Branching discharge: a main snap can be followed by weaker offshoots.
            count = self.rng.choice((1, 2, 3, 5), p=(.52, .23, .18, .07))
            strength = self.rng.uniform(.34, 1) ** 1.5
            for branch in range(count):
                index = frames(cursor)
                length = min(frames(self.rng.uniform(.0003, .001)), len(t) - index)
                if length < 3:
                    break
                burst = self.noise(length, self.rng.uniform(2200, 4100),
                                   self.rng.uniform(6900, 9500))
                burst = emphasize(burst, 4000, 9000, 3.5)
                electric[index:index + length] += (
                    burst * np.hanning(length) * strength * .64 ** branch)
                cursor += self.rng.uniform(.00065, .0034)
            cursor += self.rng.exponential(1 / rate)
        chop = .19 + .81 * ((1 + np.cos(2 * np.pi * mains * t + phase)) / 2) ** 1.55
        return electric * chop

    def hum(self, t):
        wobble = self.random_gain(t, .05, .17, .18)
        return wobble * sum(level * np.sin(2 * np.pi * hz * t + phase)
                            for hz, level, phase in ((50, .72, .2), (100, .24, 1.3),
                                                     (150, .085, .8)))

    def data_hum(self):
        start, swell, end = 5.15, 5.95, 6.75
        t = timebase(end - start)
        fuzzy = np.tanh(.8 * self.noise(len(t), 80, 620))
        load = self.random_gain(t, .023, .091, .72)
        samples = panned(.22 * self.hum(t) + .31 * fuzzy * load, -.06)
        samples += panned(.22 * self.sparks(t, 23, 39, 100), -.29)
        samples += panned(.18 * self.sparks(t, 17, 31, 120), .36)
        index = frames(swell) - frames(start)
        env = np.exp(-1.7 * (t - index / RATE) ** 2) * edges(t, .31, .28)
        self.add("electric", "Zumbido de dados com crepitação", swell,
                 lock_peak(samples * env[:, None], index), -24, anchor=index, end=end)
        self.events[-1]["start"] = start

    def surge(self):
        start, end = 16.07, 17.35
        t = timebase(end - start)
        u = t / (end - start)
        load = self.random_gain(t, .023, .098, .84)
        current = self.noise(len(t), 80, 430) * load
        current += amplitude(-6) * self.noise(len(t), 400, 2000) * load
        env = (.11 + .89 * u ** 1.47) * edges(t, .031, .010)
        hum = unit_peak(self.hum(t) * env) * amplitude(-24)
        electric = self.stems["electric"]
        surge_start = frames(start)
        group = electric[surge_start:frames(end)]
        group += panned(hum * np.sqrt(2), .03)
        group += panned(unit_peak(current * env) * amplitude(-29) * np.sqrt(2), -.06)
        self.mark("electric", "Surto elétrico pelo cabeamento", start, end=end)

        self.hit(16.12, "Relé da fonte", -23.5, -.24, "steel", snap=3,
                 stem="electric", weight=.72, layers=((.004, "nylon", -9, .7),))
        for time, pan, level, chop in ((16.25, -.73, -25, 100),
                                       (16.50, .65, -22, 120),
                                       (16.75, -.38, -20, 100)):
            t = timebase(.145)
            u = t / .145
            sparks = self.sparks(t, 128, 28, chop)
            contact = self.noise(len(t), 1500, 6800)
            trail = .20 * np.tanh(contact) * self.random_gain(t, .003, .018, .93)
            zap = panned(sparks + trail, pan * (1 - 1.72 * u))
            self.add("electric", "Descarga elétrica em trânsito", time,
                     zap * edges(t, .0018, .077)[:, None], level, end=round(time + .145, 3))
        t = timebase(end - 16.45)
        u = t / (end - 16.45)
        left = self.sparks(t, 11, 140, 100)
        right = self.sparks(t, 9, 126, 120)
        env = (.14 + .86 * u ** 1.6) * edges(t, .014, .007)
        arcs = np.column_stack((left + .22 * right, right + .22 * left))
        self.add("electric", "Arcos elétricos de densidade crescente", 16.45,
                 arcs * env[:, None], -16, end=end)
        group *= amplitude(-14) / peak(group)

    def fan_bank(self, start, end, db, preview=False):
        t = timebase(end - start)
        bank = np.zeros((len(t), 2))
        for number, (pan, delay, spinup, blade_pass, blades) in enumerate((
                (-.54, 0, .59, 169, 7), (.49, .078, .69, 187, 9),
                (.04, .145, .76, 178, 7)), 1):
            age = np.maximum(0, t - delay)
            speed = shape(age / spinup)
            drift = self.random_gain(t, .047, .163, .031)
            phase = phase_from_hz(speed * blade_pass * drift)
            chop = (1 + np.cos(phase)) * .5
            air = np.tanh(.82 * self.noise(len(t), 200, 3000))
            air *= 1 - speed * (.35 + .17 * (1 - chop)) * (1 - chop ** 3)
            rumble = self.noise(len(t), 77, 336) * (.64 + .36 * np.cos(phase / blades))
            roughness = self.noise(len(t), 510, 1780) * self.random_gain(t, .012, .072, .61)
            bearing = .17 * np.tanh(rumble) + .14 * np.tanh(roughness) * (.7 + .3 * chop)
            sample = (air * (.06 + .94 * speed ** .78) + bearing * speed ** .55)
            env = shape(age / .041)
            if preview:
                env *= shape((t[-1] - t) / .12)
            bank += panned(sample * env, pan)
            self.mark("air", f"Ventoinha {number} acelera" + (" na prévia" if preview else ""),
                      round(start + delay, 3), end=end)
        stop = frames(start) + len(t)
        reference = bank if preview else bank[frames(1.0):]
        bank *= amplitude(db) / peak(reference)
        if not preview:
            dim = shape((t - (18 - start)) / .20)[:, None]
            dark = high_shelf(butter_filter(bank, 2500, "lowpass"), 3100, -3)
            bank = bank * (1 - dim) + dark * amplitude(-4.5) * dim
        self.stems["air"][frames(start):stop] += bank

    def shimmer(self):
        t = timebase(.60)
        u = t / .60
        center = 850 + 4300 * shape(u)
        pan = -.69 + 1.30 * shape(u)
        light = self.moving_noise(t, center, 1.9, pan, stereo=.21)
        grain = .87 + .13 * np.tanh(self.noise(len(t), 22, 51))
        self.add("electric", "Preenchimento luminoso dos LEDs", 16.90,
                 light * (edges(t, .195, .25) * grain)[:, None], -22, end=17.50)

    def bloom(self):
        t = timebase(1.60)
        frequency = 34 + 36 * np.maximum(0, 1 - t / .68) ** 2.1
        sub = np.tanh(1.23 * np.sin(phase_from_hz(frequency)))
        sub *= shape(t / .007) * np.exp(-t / .21) * shape((t[-1] - t) / .26)
        sub = emphasize(sub, 45, 75, 2)
        focus = 210 + 740 * np.exp(-t * 5)
        air_left = self.turbulence(t, focus, 2.65, .50)
        air_right = self.turbulence(t, focus * .86, 2.7, .49)
        air = high_shelf(np.column_stack((air_left, air_right)), 3000, -6)
        air_env = shape(t / .044) * np.exp(-t / .215) * shape((t[-1] - t) / .24)
        samples = panned(1.02 * sub, 0) + .40 * air * air_env[:, None]
        contact = self.contact("dense", 0, weight=1.6, room=.23, thump=.42)
        samples[:len(contact)] += .60 * contact
        lead = timebase(.009)
        pressure = self.scrape(lead, "dense") * edges(lead, .002, .001)
        samples = np.concatenate((
            .054 * peak(samples) * unit_peak(panned(pressure, 0)), samples))
        self.add("impact", "Impacto de ignição com subgrave e expansão de ar",
                 17.40, samples, -7, pre_roll=len(lead), end=19.0)


def arrange(design):
    design.whoosh(.75, "Entrada do gabinete pela esquerda", -12, .09, 1.31,
                  (-.90, .19), (240, 610, 1260, 275), heft=.65)
    design.hit(1.35, "Assentamento metálico do gabinete", -24, -.13, "steel",
               weight=1.42, layers=((.012, "seal", -7, 1.35),))
    design.hit(2.05, "Soltura da trava", -20, .08, "nylon",
               layers=((.014, "steel", -6.5, .83),))
    for time, material, pan in (
            (2.45, "steel", -.46), (2.55, "nylon", -.22), (2.65, "aluminium", .07),
            (2.78, "nylon", .32), (2.88, "steel", .48)):
        design.slide(time, f"Separação das camadas: {material}", -22, pan, material)
    design.friction("air", "Cauda de ar da separação", 2.86, 3.40, -30, .16,
                    (1050, 1530, 950, 420), texture=.24)

    design.whoosh(4.55, "Aproximação de câmera", -15, 4.28, 4.93,
                  (-.27, .15), (440, 930, 1970, 610), width=2.7, heft=.18)
    design.data_hum()
    design.hit(6.20, "Centelha vítrea", -28, .37, "glass", weight=.67, snap=2.5,
               stem="electric", layers=((.0037, "glass", -8, .58),
                                        (.0083, "glass", -13, .83)))
    design.whoosh(6.95, "Sucção de fechamento", -16, 6.44, 7.13,
                  (.43, -.12), (310, 830, 1550, 615), width=2.8, heft=.27)
    for time, pan, level, material in (
            (7.25, -.36, -24, "nylon"), (7.33, -.12, -23, "steel"),
            (7.42, .19, -22, "nylon"), (7.52, .32, -21, "aluminium")):
        design.hit(time, "Contato das camadas ao fechar", level, pan, material)
    design.hit(7.70, "Batida sólida de fechamento", -14, 0, "dense", weight=1.56, thump=.68,
               layers=((0, "steel", -3, 1.32), (.021, "nylon", -10, .96)))

    design.fan_bank(8.60, 9.60, -20, preview=True)
    design.hit(8.75, "Acionamento do LED", -26, .29, "nylon", stem="electric")
    design.whoosh(9.85, "Saída para a esquerda", -14, 9.48, 10.20,
                  (.35, -.95), (440, 1070, 1810, 360), heft=.32)
    design.whoosh(10.25, "Passagem curta da placa-mãe", -16, 10.04, 10.45,
                  (-.29, .26), (480, 1160, 1960, 540), heft=.19)
    design.hit(10.56, "Placa-mãe toca o suporte", -14, -.16, "pcb", thump=.75,
               layers=((.003, "dense", -1.5, 1.38), (.015, "steel", -13, .77)))
    design.whoosh(11.10, "Entrada da fonte pela direita", -17, 10.77, 11.37,
                  (.95, .14), (160, 400, 890, 235), heft=.70)
    design.hit(11.17, "CPU entra no soquete", -20, -.13, "aluminium", weight=.69)
    design.slide(11.40, "SSD desliza no guia", -24, .31, "aluminium", .135)
    for number, time in enumerate((11.45, 11.49, 11.526, 11.559, 11.59, 11.618,
                                   11.644, 11.668, 11.695, 11.725, 11.763, 11.811), 1):
        level = -27 if number == 9 else design.rng.uniform(-32, -28)
        design.hit(time, f"Dente {number} da catraca da chave", level, .43, "steel",
                   weight=.63, secondary=True, tail=.045,
                   end=11.86 if number == 12 else None)
    design.hit(11.50, "Estrutura de aço encaixa", -17, -.34, "steel", weight=1.09)
    design.hit(11.55, "Trava do SSD", -21, .30, "nylon")
    for time, delay, pan in ((11.67, .028, -.16), (11.87, .023, .13)):
        design.hit(time, "Primeira trava do módulo de memória", -15, pan, "nylon", snap=2.7,
                   layers=((.002, "pcb", -9, .9),))
        design.hit(round(time + delay, 3), "Segunda trava do módulo de memória",
                   -16.1, pan + .17, "nylon", weight=.84, snap=2.4)
    design.hit(11.76, "Mola da alavanca do soquete", -18, -.10, "steel", weight=.78,
               layers=((.010, "steel", -8, .58),))
    design.slide(12.20, "Bandeja de aço desliza", -18, -.28, "steel", .155)
    design.hit(12.30, "Bandeja de aço encosta no trilho", -18, -.19, "steel",
               layers=((.006, "seal", -5, 1.04),))
    design.hit(12.40, "Fonte assenta atrás da bandeja", -18, .29, "dense", weight=1.61, thump=.68,
               layers=((.008, "steel", -7, 1.38),))
    design.friction("mechanical", "Feixe de cabos atravessa o passa-fios", 12.27,
                    13.07, -26, -.07, (550, 1260, 850, 420), texture=1.12)
    for time, pan, level in (
            (12.97, -.45, -24.8), (13.03, -.32, -23.9), (13.10, .52, -25),
            (13.13, .42, -22.8), (13.17, -.08, -21), (13.27, .24, -24.3),
            (13.33, -.20, -22.2), (13.37, .34, -23.6), (13.47, .49, -24.4)):
        design.hit(time, "Conector de pinos da placa", level, pan, "nylon", weight=.68, secondary=True)
    design.hit(13.07, "Conector principal de 24 pinos", -14, -.08, "nylon",
               weight=1.44, snap=2.8, layers=((.004, "pcb", -5, 1.18), (.019, "nylon", -9, .88)))
    design.hit(13.23, "Conector de alimentação de 8 pinos", -16, .29, "nylon",
               weight=1.14, layers=((.007, "pcb", -7, .86),))

    design.hit(13.67, "Bloco do cooler assenta", -15, -.13, "dense", weight=1.33, thump=.68,
               layers=((.009, "seal", -7, 1.11), (.033, "seal", -15, .68)))
    cooler_liquid = design.bubbles(timebase(.085))
    wet_seat = frames(13.67)
    design.stems["mechanical"][wet_seat:wet_seat + len(cooler_liquid)] += (
        panned(unit_peak(cooler_liquid), -.04) * amplitude(-31))
    design.friction("mechanical", "Rangido das mangueiras de borracha", 13.75, 14.40,
                    -28, -.34, (410, 925, 720, 360), texture=1.2)
    t = timebase(.65)
    liquid = panned(design.bubbles(t), .34 - .32 * t / .65)
    liquid += panned(.25 * design.bubbles(t), -.19)
    design.add("mechanical", "Fluxo do líquido refrigerante", 13.75,
               liquid * edges(t, .027, .14)[:, None], -30, end=14.40)
    design.hit(13.93, "Radiador de alumínio toca o suporte", -16, .27, "aluminium",
               weight=1.25, layers=((.009, "seal", -6, 1.0),))
    design.hit(14.03, "Clique pequeno do cooler", -25, -.18, "nylon", weight=.75, secondary=True)
    design.whoosh(13.75, "Passagem da placa de vídeo", -15, 13.48, 14.08,
                  (-.52, .32), (230, 600, 1360, 420), width=3.15, heft=.48)
    design.hit(14.13, "Placa de vídeo trava no slot", -10, .06, "steel", weight=1.25, thump=1.10, snap=2.9,
               scrape_db=-28,
               layers=((0, "pcb", -1.6, 1.45), (.004, "dense", -3, 1.51),
                       (.024, "nylon", -4.0, 1.21)))

    for time, pan, material in (
            (14.60, -.50, "nylon"), (14.70, -.19, "aluminium"),
            (14.80, .26, "nylon"), (14.90, .56, "pcb")):
        design.hit(time, "Ventoinha assenta no gabinete", -20, pan, material, secondary=True,
                   layers=((.006, "seal", -4.5, .84),))
    for time, pan, weight in ((14.80, -.17, 1.19), (14.87, -.04, 1.10)):
        design.hit(time, "Conector de 8 pinos da placa de vídeo", -16, pan, "nylon",
                   weight=weight, layers=((.006, "pcb", -8, .9),))
    for time, name, pan, weight, second in (
            (15.10, "Painel lateral de aço", -.38, 1.20, "steel"),
            (15.20, "Fundo de aço", .04, 1.61, "dense"),
            (15.33, "Tampa superior de aço", .34, .94, "aluminium"),
            (15.50, "Porta de aço", .16, 1.39, "seal")):
        design.hit(time, name, -17, pan, "steel", weight=weight, thump=.63 * weight,
                   layers=((.007, second, -4.0, weight),))
    for time, pan, weight in ((15.67, -.34, 1.22), (15.80, .30, 1.03)):
        design.hit(time, "Vidro temperado assenta sobre a vedação", -15, pan, "glass",
                   weight=weight, snap=2.6, layers=((.005, "seal", -2.6, 1.28),))
    design.hit(16.00, "Botão liga/desliga", -12, -.08, "nylon", weight=1.10, snap=2.6,
               layers=((.002, "pcb", -3.5, .86), (.013, "steel", -8, .76)))

    design.surge()
    design.fan_bank(16.87, 22.0, -26)
    design.shimmer()
    design.bloom()
    design.whoosh(19.37, "Giro de 360 graus do gabinete", -16, 18.0, 20.8,
                  (-.85, .78, -.82), (260, 690, 1070, 420), width=3.2, heft=.36)

    design.duck_whooshes()
    pre_button = design.stems["mechanical"]
    pre_button[frames(15.825):frames(15.85)] *= (
        1 - shape(np.linspace(0, 1, frames(.025))))[:, None]
    pre_button[frames(15.85):frames(15.98)] = 0
    design.mark("mechanical", "Pausa antes de ligar", 15.85, "silence", 15.98)
    fade = 1 - shape(np.linspace(0, 1, frames(.80)))
    for name, stem in design.stems.items():
        stem[frames(21.20):] *= fade[:, None]
    design.mark("air", "Ar das ventoinhas se dissolve em silêncio", 21.20, "fade", 22.0)


def integrated_loudness(stereo):
    # The 48 kHz K-weighting sections and 400 ms blocks of BS.1770.
    k_sections = np.array([
        [1.53512485958697, -2.69169618940638, 1.19839281085285,
         1, -1.69065929318241, .73248077421585],
        [1, -2, 1, 1, -1.99004745483398, .99007225036621],
    ])
    weighted = signal.sosfilt(k_sections, stereo, axis=0)
    energy = np.sum(weighted ** 2, axis=1)
    blocks = np.lib.stride_tricks.sliding_window_view(energy, frames(.4))[::frames(.1)]
    powers = np.mean(blocks, axis=1)
    absolute = powers[powers > amplitude(-70 + .691) ** 2]
    relative = absolute[absolute > np.mean(absolute) * .1]
    return -.691 + 10 * np.log10(np.mean(relative))


def true_peak(stereo):
    return peak(signal.resample_poly(stereo, 4, 1, axis=0, window=("kaiser", 8.6)))


def master(stereo):
    ceiling = amplitude(-1.18)
    # Limit the unity-gain sum in its own level domain. The makeup gain
    # translates the output ceiling into that domain, then sets delivery level.
    # A linked lookahead envelope keeps loud transients in the stereo image.
    envelope = np.max(np.abs(stereo), axis=1)
    neighborhoods = ndimage.maximum_filter1d(envelope, size=frames(.024) + 1)
    neighborhoods = ndimage.gaussian_filter1d(neighborhoods, sigma=frames(.0025))
    target = -18.0
    gain = amplitude(target - integrated_loudness(stereo))
    for _ in range(6):
        input_ceiling = ceiling / gain
        attenuation = np.minimum(1, input_ceiling / np.maximum(neighborhoods, 1e-12))
        result = (stereo * attenuation[:, None]) * gain
        measured = true_peak(result)
        result *= min(1, ceiling / measured)
        error = target - integrated_loudness(result)
        if abs(error) < .025:
            break
        gain *= amplitude(error)
    return result


def main():
    directory = Path(__file__).resolve().parent
    design = SoundDesign()
    arrange(design)
    stems_dir = directory / "stems"
    stems_dir.mkdir(exist_ok=True)
    pre_limit = np.zeros((FRAMES, 2), dtype=np.float64)
    for name, samples in design.stems.items():
        stem_path = stems_dir / f"{name}.wav"
        sf.write(stem_path, samples, RATE, subtype="PCM_24")
        # Decode the delivered PCM so the limiter receives the exact stem sum.
        pre_limit += sf.read(stem_path, dtype="float64")[0]
    mix = master(pre_limit)
    sf.write(directory / "sfx_master.wav", mix, RATE, subtype="PCM_24")
    events = sorted(design.events, key=lambda event: event["time"])
    (directory / "events.json").write_text(
        json.dumps(events, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
