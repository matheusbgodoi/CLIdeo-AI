"""Grade every A67 (S-Log3) shot of the v4 plan with a fixed LUT straight from the 4K source.

raw / bwflash -> Sony's own S-Log3/SGamut3.Cine -> LC-709 Type A (plain Rec709, no look)
everything else -> Cinema Life "FilmGreens" for S-Log3 (one static LUT: no per-frame keys, no flicker)
Output: grade/v4/<shot id>.mp4 (1920x1080, starts at the shot's in-point).
"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
A67 = Path("/Users/matheusbgodoi/Desktop/A67 4 nov")
LC709 = ROOT / "probe/lc709.cube"
FILMGREENS = ROOT / "grade/v4/FilmGreens_SLG3.cube"
PLAN = json.loads((ROOT / "artifacts/shots_v4.json").read_text())


def grade(shot):
    lut = LC709 if shot["fx"] in ("raw", "bwflash") else FILMGREENS
    dur = shot["t"][1] - shot["t"][0] + 0.3
    out = ROOT / f"grade/v4/{shot['id']}.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{shot['in']:.3f}", "-t", f"{dur:.3f}", "-i", str(A67 / f"{shot['src']}.MP4"),
           "-vf", f"scale=1920:1080:flags=lanczos,lut3d={lut}:interp=tetrahedral,format=yuv420p",
           "-an", "-c:v", "libx264", "-crf", "12", "-preset", "fast", str(out)]
    subprocess.run(cmd, check=True)
    return shot["id"], lut.name


def main():
    shots = [s for s in PLAN["shots"] if s["src"].startswith("C0")]
    with ThreadPoolExecutor(4) as ex:
        for sid, lut in ex.map(grade, shots):
            print(sid, lut)


if __name__ == "__main__":
    sys.exit(main())
