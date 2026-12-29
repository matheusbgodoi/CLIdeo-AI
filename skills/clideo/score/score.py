"""Original music from recorded instruments, written as a score and played, mixed and mastered here.

    clideo score bank list | show NAME | fetch NAME[,NAME] | index FOLDER NAME ARTICULATION held|struck|drum
    clideo score check SCORE.json                         reads the score and prints its clock, without sound
    clideo score render SCORE.json OUT_DIR [--bank DIR]   stems, mix, master and report.json
    clideo score master IN.wav OUT.wav [--lufs -14] [--peak -1] [--limit 3]
    clideo score measure FILE                             loudness, peaks, mono, phone speaker, clicks and holes

The format of a score is in references/score-format.md.
"""

import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np  # noqa: E402

import bank as banks  # noqa: E402
import master as desk  # noqa: E402
from dsp import (  # noqa: E402
    SR, decibels, easing, filtered, gain, high_pass, k_power, loudness, lufs_of, read, to_int24, write, write_int24,
)
from notation import ScoreError, read_score  # noqa: E402
from players import Feel, Instrument, Player, hertz  # noqa: E402
from room import Stage  # noqa: E402

THREADS = 4
DEEP_DRUMS = {"bassdrum", "cajon", "conga", "framedrum", "snare"}
MIX_LUFS, MIX_PEAK = -20.0, -3.0  # room for the master


def load_score(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf8"))
    except json.JSONDecodeError as error:
        raise ScoreError(f"{path} is not valid JSON: line {error.lineno}, {error.msg}") from None


def outline(piece):
    """What the score says about time, for people and for the report."""
    clock = piece["clock"]
    return dict(
        title=piece["title"],
        seconds=round(piece["duration"], 3),
        tempo=[round(float(clock.bpm.min()), 1), round(float(clock.bpm.max()), 1)],
        sections={s["name"]: round(clock.seconds(s["start"]), 3) for s in piece["sections"]},
        end=round(clock.seconds(piece["last"]), 3),
        hits=[dict(name=h["name"], beat=h["beat"], second=round(clock.seconds(h["beat"]), 4)) for h in piece["hits"]],
        parts={p["name"]: len(p["notes"]) for p in piece["parts"]},
    )


def step_back(piece, samples):
    """One gain for everybody under speech: slow in, slower out, and lines close together share one valley."""
    curve = np.zeros(samples)
    if not piece["speech"] or not piece["step_back"]:
        return curve
    second = np.arange(samples) / SR
    merged = []
    for start, end in piece["speech"]:
        if merged and start - merged[-1][1] < 4:
            merged[-1][1] = max(end, merged[-1][1])
        else:
            merged.append([start, end])
    for start, end in merged:
        valley = easing((second - (start - 1.2)) / 1.2) * easing((end + 2.0 - second) / 2.0)
        curve = np.minimum(curve, -piece["step_back"] * valley)
    return curve


def lowest_tone(part):
    """In Hz: nothing the instrument plays lives below this, so whatever the microphone caught there can go."""
    if part["drum"]:
        return 28.0 if part["instrument"] in DEEP_DRUMS else 110.0
    return max(25.0, 0.6 * hertz(min(min(note["pitches"]) for note in part["notes"])))


def play_part(piece, i, instrument, feel, stage, samples):
    part = piece["parts"][i]
    player = Player(piece, i, instrument, feel, samples)
    dry = player.play()
    dry = filtered(dry, high_pass(lowest_tone(part), 3))
    placed = stage.seat(dry, part["seat"] or instrument.seat, samples)
    return placed * gain(part["level"]), player


def balance_table(piece, stems):
    """Loudness of every part in every section it plays in, to see who leads and who is buried."""
    table = {section["name"]: {} for section in piece["sections"]}
    edges = [piece["clock"].seconds(s["start"]) for s in piece["sections"]] + [piece["clock"].seconds(piece["last"])]
    for part, stem in zip(piece["parts"], stems):
        power = k_power(stem)
        for i, section in enumerate(piece["sections"]):
            stretch = power[int(edges[i] * SR) : int(edges[i + 1] * SR)]
            busy = any(section["start"] <= n["beat"] < section["start"] + section["length"] for n in part["notes"])
            if busy and len(stretch):
                table[section["name"]][part["name"]] = round(float(lufs_of(stretch.mean())), 1)
    return table


def part_report(part, stem, player):
    moves = [abs(entry["moved"]) for entry in player.log if "moved" in entry]
    files = [entry["file"] for entry in player.log]
    report = dict(
        instrument=part["instrument"], notes=len(player.log), recordings=len(set(files)), loops=player.loops,
        lufs=round(loudness(stem), 1), peak=round(float(decibels(np.abs(stem).max())), 1),
    )
    if moves:
        report["farthest"] = round(max(moves), 1)  # semitones a recording was moved
    return report


def render(path, out, bank_home=None):
    began = time.time()
    source = load_score(path)
    piece = read_score(source)
    out = Path(out)
    names = sorted({part["instrument"] for part in piece["parts"]})
    home = Path(bank_home).expanduser() if bank_home else banks.HOME
    for name in names:
        if name in banks.CATALOG and not (home / name / "bank.json").exists():
            print(f"score: fetching {name} (CC0)", file=sys.stderr)
    instruments = {name: Instrument(banks.load(name, home)) for name in names}
    samples = round(piece["duration"] * SR)
    impulse = piece["impulse"] and (Path(path).resolve().parent / piece["impulse"])
    feel = Feel(piece["seed"], piece["duration"], piece["clock"].hits, piece["human"])
    stage = Stage(piece["room"], piece["wet"], piece["seed"], impulse)
    with ThreadPoolExecutor(THREADS) as pool:
        jobs = [pool.submit(play_part, piece, i, instruments[p["instrument"]], feel, stage, samples) for i, p in enumerate(piece["parts"])]
        played = [job.result() for job in jobs]

    under_speech = step_back(piece, samples)
    shape = gain(under_speech)
    fade = min(samples, int(min(1.5, max(0.05, piece["duration"] - piece["clock"].seconds(piece["last"]))) * SR))
    shape[samples - fade :] *= easing(np.linspace(1, 0, fade))
    stems = [stem * shape[:, None] for stem, _ in played]
    mix = np.sum(stems, axis=0)
    level = loudness(mix)
    if level < -70:
        raise ScoreError("The score is silent")
    lift = gain(min(MIX_LUFS - level, MIX_PEAK - float(decibels(np.abs(mix).max()))))
    whole = [to_int24(stem * lift) for stem in stems]
    mix24 = np.sum(whole, axis=0, dtype=np.int64)

    files = {}
    for i, (part, stem) in enumerate(zip(piece["parts"], whole)):
        files[part["name"]] = f"stems/{i + 1:02d}_{part['name'].replace(' ', '_')}.wav"
        write_int24(out / files[part["name"]], stem)
    write_int24(out / "mix.wav", mix24)
    wanted = piece["master"]
    finished, done = desk.master(mix24 / 8388608, wanted.get("lufs", -14.0), wanted.get("peak", -1.0), wanted.get("limit", 3.0))
    write(out / "master.wav", finished)

    report = outline(piece)
    report.update(
        parts={p["name"]: part_report(p, stem * lift, player) for p, stem, (_, player) in zip(piece["parts"], stems, played)},
        balance=balance_table(piece, [stem * lift for stem in stems]),
        speech=dict(windows=len(piece["speech"]), deepest=round(float(under_speech.min()), 2)),
        mix=desk.measure(mix24 / 8388608),
        master=dict(desk.measure(finished), done=done, ffmpeg=desk.second_opinion(out / "master.wav")),
        instruments={name: banks.summary(banks.load(name, home))["licence"] or "your own recordings" for name in names},
        files=dict(files, mix="mix.wav", master="master.wav"),
        renderSeconds=round(time.time() - began, 1),
        listened="no: measured only, a person still has to listen",
    )
    (out / "report.json").write_text(json.dumps(report, indent=1))
    notes = {p["name"]: player.log for p, (_, player) in zip(piece["parts"], played)}
    (out / "notes.json").write_text(json.dumps(notes, indent=0))
    return report


def main(args):
    task, *rest = args or [None]
    if task == "bank":
        banks.main(rest)
        return
    if task == "check" and len(rest) == 1:
        result = outline(read_score(load_score(rest[0])))
    elif task == "render" and len(rest) in (2, 4):
        if len(rest) == 4 and rest[2] != "--bank":
            raise SystemExit(__doc__)
        result = render(rest[0], rest[1], rest[3] if len(rest) == 4 else None)
    elif task == "master" and rest:
        result = desk.main(rest)
    elif task == "measure" and len(rest) == 1:
        result = dict(desk.measure(read(rest[0])), ffmpeg=desk.second_opinion(rest[0]))
    else:
        raise SystemExit(__doc__)
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except (ValueError, OSError) as error:
        sys.exit(f"score: {error}")
