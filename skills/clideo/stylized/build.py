"""Factory-only entry point. Output folders are exclusive to one run."""

import importlib
import json
from pathlib import Path
import sys
import time
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ink import layout  # noqa: E402

started = time.perf_counter()
mode, directory, selection, *assets = sys.argv[sys.argv.index("--") + 1 :]
module = {
    "pastel": "pastel",
    "anime": "blender_gp_ghibli",
    "vfx": "vfx_2d_library",
    "curves": "curves",
    "painterly": "painterly",
    "brush-normal": "object_normal",
    "voronoi": "blurry_voronoi",
    "character": "character",
    "organic": "organic",
}[mode]
out = Path(directory).resolve()
out.mkdir(parents=True, exist_ok=False)
frames = [int(i) for i in selection.split(",")]
if not frames or min(frames) < 1 or max(frames) > 240 or len(frames) != len(set(frames)):
    raise ValueError("Expected unique Blender frames 1..240")
details = importlib.import_module(module).build(*assets)
scene = bpy.context.scene
if max(frames) > scene.frame_end:
    raise ValueError("Frame exceeds study length")
for material in bpy.data.materials:
    if material.node_tree:
        layout(material.node_tree)
for group in bpy.data.node_groups:
    layout(group)
scene.frame_set(frames[0])
scene.render.filepath = str(out / "f_")
bpy.ops.wm.save_as_mainfile(filepath=str(out / "scene.blend"))
built = time.perf_counter()
times = []
for frame in frames:
    then = time.perf_counter()
    scene.frame_set(frame)
    scene.render.filepath = str(out / f"f_{frame:04}.png")
    if "FINISHED" not in bpy.ops.render.render(write_still=True):
        raise RuntimeError("Render failed")
    times.append(time.perf_counter() - then)
report = dict(
    mode=mode,
    blender=bpy.app.version_string,
    engine=scene.render.engine,
    view=scene.view_settings.view_transform,
    fps=scene.render.fps,
    frames=frames,
    buildSeconds=built - started,
    renderSeconds=times,
    seconds=time.perf_counter() - started,
    details=details,
)
(out / "report.json").write_text(json.dumps(report, indent=2))
print("CLIDEO_STYLE", json.dumps(report))
