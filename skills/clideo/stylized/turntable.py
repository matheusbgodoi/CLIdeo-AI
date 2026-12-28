"""A presentation stage that turns around the subject, so the light stays fixed to the lens."""

import math
import bpy
from mathutils import Vector
from ink import cyclorama, rgba, softbox


def exclude(light, *objects):
    """Light Linking: this light skips the given objects and reaches everything else."""
    receivers = bpy.data.collections.new(light.name + " receivers")
    light.light_linking.receiver_collection = receivers
    for o in objects:
        receivers.objects.link(o)
    for link in receivers.collection_objects:
        link.light_linking.link_state = "EXCLUDE"
    return receivers


def lens(name, point, target, focal):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    bpy.context.scene.collection.objects.link(cam)
    cam.location, cam.data.lens = point, focal
    cam.rotation_euler = (Vector(target) - Vector(point)).to_track_quat("-Z", "Y").to_euler()
    cam.data.clip_start = 0.01
    return cam


def studio(center, size, turn=48, backdrop="4a5670", floor=None, palette=("ffdcb8", "8fb4ff", "ffb98a")):
    """Cameras, lights and backdrop on one Empty. Frame 1 close-up, 2 wide, then one full turn from frame 3.

    `size` is the height of the framed subject. Everything scales with it, light power by its square.
    """
    scene = bpy.context.scene
    c, s = Vector(center), size
    pivot = bpy.data.objects.new("Turntable", None)
    scene.collection.objects.link(pivot)
    pivot.location = c
    stage = cyclorama(backdrop, radius=9 * s, floor=(c.z - s * 0.7) if floor is None else floor, height=9 * s)
    stage.location.x, stage.location.y = c.x, c.y
    watt = s * s
    lights = [
        softbox("Key", c + Vector((-1.9, -2.2, 1.6)) * s, c + Vector((0, -0.2, 0.1)) * s, 1.0 * s, 105 * watt, palette[0], 1.8),
        softbox("Fill", c + Vector((2.6, -2.4, 0.2)) * s, c, 2.4 * s, 22 * watt, palette[1], 2.6),
        softbox("Rim", c + Vector((1.7, 2.3, 1.5)) * s, c + Vector((0, 0, 0.1)) * s, 0.9 * s, 115 * watt, palette[2], 1.6),
        softbox("Backdrop wash", c + Vector((0, 1.5, 1.0)) * s, c + Vector((0, 8, 0.4)) * s, 2.0 * s, 230 * watt, palette[1], 2.4),
    ]
    exclude(lights[2], stage)
    cameras = [
        lens("Close-up", c + Vector((0.35, -3.0, 0.12)) * s, c + Vector((0.0, 0, 0.1)) * s, 95),
        lens("Wide", c + Vector((0.9, -4.6, 0.35)) * s, c, 78),
        lens("Turntable camera", c + Vector((0, -4.4, 0.22)) * s, c, 100),
    ]
    bpy.context.view_layer.update()
    for o in [stage, *lights, *cameras]:
        keep = o.matrix_world.copy()
        o.parent, o.matrix_world = pivot, keep
    for frame, cam in enumerate(cameras, 1):
        marker = scene.timeline_markers.new(cam.name, frame=frame)
        marker.camera = cam
    scene.camera = cameras[0]
    scene.frame_start, scene.frame_end = 1, turn + 2
    pivot.driver_add("rotation_euler", 2).driver.expression = f"max(0,frame-3)*{math.tau / turn}"
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = rgba("10131c")
    return {"pivot": pivot, "backdrop": stage, "lights": lights, "cameras": cameras}
