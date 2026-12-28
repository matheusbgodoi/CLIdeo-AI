"""Every side of a character on one sheet, before anyone calls it done.

blender -b FILE.blend -P angles.py -- SUBJECT OUT [--close A,B] [--size PIXELS]

SUBJECT is an object or a collection. Eight sides, one from above and one from below, then three views of each --close
object. The lamps turn with the camera, so a fault cannot hide in a shadow. Nothing in the file is saved.
"""

import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

AROUND = [("front", 0, 0), ("left 45", 45, 0), ("left 90", 90, 0), ("left 135", 135, 0), ("back", 180, 0), ("right 135", -135, 0), ("right 90", -90, 0), ("right 45", -45, 0), ("above", 0, 35), ("below", 0, -25)]
NEAR = [("", 0, 0), (" left", 50, 5), (" right", -50, 5)]


def members(name):
    if name in bpy.data.collections:
        return [o for o in bpy.data.collections[name].all_objects if not o.hide_render]
    if name in bpy.data.objects:
        o = bpy.data.objects[name]
        return [o, *o.children_recursive]
    raise ValueError(f"No object or collection named {name}")


def bounds(objects):
    graph = bpy.context.evaluated_depsgraph_get()
    corners = []
    for o in objects:
        if o.type in {"MESH", "CURVES", "CURVE"}:
            e = o.evaluated_get(graph)
            corners += [e.matrix_world @ Vector(c) for c in e.bound_box]
    if not corners:
        raise ValueError("Nothing to frame")
    low, high = np.min(corners, 0), np.max(corners, 0)
    return Vector((low + high) / 2), float(np.linalg.norm(high - low) / 2)


def sheet(files, path, across, size):
    rows = math.ceil(len(files) / across)
    page = np.zeros((rows * size, across * size, 4), "f4")
    page[..., 3] = 1
    for i, f in enumerate(files):
        im = bpy.data.images.load(str(f))
        px = np.empty(size * size * 4, "f4")
        im.pixels.foreach_get(px)
        r, c = rows - 1 - i // across, i % across
        page[r * size : (r + 1) * size, c * size : (c + 1) * size, :3] = px.reshape(size, size, 4)[..., :3]
        bpy.data.images.remove(im)
    out = bpy.data.images.new("Angles", across * size, rows * size)
    out.pixels.foreach_set(page.ravel())
    out.filepath_raw, out.file_format = str(path), "PNG"
    out.save()


def main(subject, out, *flags):
    started = time.perf_counter()
    opts = dict(zip(flags[::2], flags[1::2]))
    scene = bpy.context.scene
    size = int(opts.get("--size", 480))
    out = Path(out)
    whole, reach = bounds(members(subject))
    views = [(n, whole, reach, a, e) for n, a, e in AROUND]
    for name in [n for n in opts.get("--close", "").split(",") if n]:
        c, r = bounds(members(name))
        views += [(name + n, c, max(r * 1.6, reach * 0.06), a, e) for n, a, e in NEAR]
    # Front is where the scene camera stands
    seen = scene.camera.matrix_world.translation - whole if scene.camera else Vector((0, -1, 0))
    front = math.atan2(seen.x, -seen.y)
    out.mkdir(parents=True)
    rig = bpy.data.objects.new("Turning lamps", None)
    scene.collection.objects.link(rig)
    rig.location = whole
    bpy.context.view_layer.update()
    for lamp in [o for o in scene.objects if o.type == "LIGHT"]:
        keep = lamp.matrix_world.copy()
        lamp.parent, lamp.matrix_world = rig, keep
    camera = bpy.data.objects.new("Angle camera", bpy.data.cameras.new("Angle camera"))
    scene.collection.objects.link(camera)
    camera.data.lens, camera.data.clip_start, camera.data.clip_end = 85, reach * 0.01, reach * 200
    scene.camera = camera
    for marker in scene.timeline_markers:
        marker.camera = None
    render = scene.render
    render.resolution_x = render.resolution_y = size
    render.resolution_percentage = 100
    render.image_settings.file_format = "PNG"
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = min(scene.cycles.samples, 32)
    files = []
    for i, (name, center, radius, around, above) in enumerate(views):
        turn = Matrix.Rotation(front + math.radians(around), 3, "Z") @ Matrix.Rotation(-math.radians(above), 3, "X")
        camera.location = center + turn @ Vector((0, -radius / math.tan(camera.data.angle / 2) * 1.12, 0))
        camera.rotation_euler = (turn @ Matrix.Rotation(math.pi / 2, 3, "X")).to_euler()
        rig.rotation_euler.z = math.radians(around)
        files.append(out / f"{i:02}_{name.replace(' ', '_')}.png")
        render.filepath = str(files[-1])
        bpy.ops.render.render(write_still=True)
    sheet(files, out / "angles.png", 5, size)
    report = dict(mode="angles", blender=bpy.app.version_string, engine=render.engine, frames=[f.name for f in files], seconds=time.perf_counter() - started, details={"views": [v[0] for v in views]})
    (out / "report.json").write_text(json.dumps(report, indent=2))
    print("CLIDEO_STYLE", json.dumps(report))


if __name__ == "__main__":
    main(*sys.argv[sys.argv.index("--") + 1 :])
