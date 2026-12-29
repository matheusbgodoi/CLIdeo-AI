"""Runs inside Blender: puts the weights of clideo lips on the shape keys a face already has. Use clideo lips apply."""

import json
import sys

import bpy

args = sys.argv[sys.argv.index("--") + 1 :]
object_name, lips_file, output, map_file, start = args
start = int(start)


def simple(name):
    return name.lower().replace("_", "").replace(".", "").replace(" ", "")


def wanted_keys(blocks, weights, mapping):
    """shape key name -> list of (weight name, scale). Without a map, equal names are used: mouthSmileLeft or mouthSmile_L."""
    found = {}
    known = {}
    for block in blocks:
        name = simple(block.name)
        known[name] = block.name
        if name.endswith(("l", "r")) and not name.endswith(("left", "right")):
            known[name[:-1] + {"l": "left", "r": "right"}[name[-1]]] = block.name
    for weight in weights:
        targets = mapping.get(weight) if mapping else known.get(simple(weight))
        if targets is None:
            continue
        for target in targets if isinstance(targets, list) else [targets]:
            name, scale = (target["key"], float(target.get("scale", 1))) if isinstance(target, dict) else (target, 1.0)
            if name not in blocks:
                raise ValueError(f"The map names {name!r}, which is not a shape key")
            found.setdefault(name, []).append((weight, scale))
    return found


def kept_frames(values, tolerance=0.004):
    """Leaves out keys that lie on the straight line between their neighbours."""
    kept = [0]
    for i in range(1, len(values) - 1):
        a, b = values[i - 1], values[i + 1]
        if abs(values[i] - (a + b) / 2) > tolerance or abs(values[i] - values[kept[-1]]) > 0.2:
            kept.append(i)
    return kept + [len(values) - 1]


def apply():
    lips = json.load(open(lips_file, encoding="utf8"))
    mapping = json.load(open(map_file, encoding="utf8")) if map_file != "-" else None
    item = bpy.data.objects.get(object_name)
    if item is None or getattr(item.data, "shape_keys", None) is None:
        faces = [o.name for o in bpy.data.objects if getattr(o.data, "shape_keys", None)]
        raise ValueError(f"{object_name!r} has no shape keys. Objects that do: {', '.join(faces) or 'none'}")
    blocks = item.data.shape_keys.key_blocks
    if mapping:
        strangers = sorted(set(mapping) - set(lips["weights"]))
        if strangers:
            raise ValueError(f"The map uses unknown weights: {', '.join(strangers)}. Known: {', '.join(lips['weights'])}")
    keys = wanted_keys(blocks, lips["weights"], mapping)
    moved = {weight for uses in keys.values() for weight, _ in uses}
    if "jawOpen" not in moved or not moved & {"mouthClose", "mouthPressLeft"}:
        raise ValueError(
            "A mouth needs at least jawOpen and mouthClose. Write a map such as {\"jawOpen\": \"Open\", \"mouthClose\": \"Closed\"}; "
            f"this object has: {', '.join(b.name for b in blocks)}"
        )
    scene = bpy.context.scene
    rate = scene.render.fps / scene.render.fps_base
    if abs(rate - lips["fps"]) > 0.02:  # keys between frames would leave a closed mouth half open
        raise ValueError(f"The scene runs at {rate:g} frames per second and the lips at {lips['fps']:g}: make them again with --fps {rate:g}")
    count = 0
    for name, uses in keys.items():
        values = [min(1.0, max(0.0, sum(lips["weights"][w][f] * scale for w, scale in uses))) for f in range(lips["frames"])]
        block = blocks[name]
        block.mute = False
        for f in kept_frames(values):
            block.value = values[f]
            block.keyframe_insert("value", frame=start + f)
            count += 1
    scene.frame_end = max(scene.frame_end, start + lips["frames"] - 1)
    linear(item.data.shape_keys)
    bpy.ops.wm.save_as_mainfile(filepath=output, copy=True)
    print("CLIDEO_LIPS " + json.dumps(dict(output=output, shapeKeys=sorted(keys), keyframes=count, unused=sorted(set(lips["weights"]) - moved))))


def linear(shape_keys):
    """Straight lines between keys: curves with handles would swing past a closed mouth."""
    action = shape_keys.animation_data.action
    curves = getattr(action, "fcurves", None)
    if curves is None:  # layered actions
        curves = [c for layer in action.layers for strip in layer.strips for bag in strip.channelbags for c in bag.fcurves]
    for curve in curves:
        for point in curve.keyframe_points:
            point.interpolation = "LINEAR"


apply()
