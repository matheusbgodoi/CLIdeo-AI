"""Layered alpine study with generated GP lines, drawings and a compositor group."""

import json
import math
from pathlib import Path
import random
import bpy
from ink import Graph, camera, flat, geometry, keys, rgba, scene_setup
from curves import block, channels


def read_layers(path):
    root = Path(path).resolve().parent
    spec = json.loads(Path(path).read_text())
    if not 2 <= spec["frames"] <= 240 or spec["fps"] != 24 or not 0 < spec["fov"] < 150:
        raise ValueError("Expected a 24 fps camera manifest")
    if not 1 <= spec["overscan"] <= 4 or not 1 <= len(spec["layers"]) <= 32:
        raise ValueError("Invalid overscan or layer count")
    for k in ("width", "height"):
        if type(spec[k]) is not int or not 64 <= spec[k] <= 4096 or spec[k] % 2:
            raise ValueError("Even 64..4096 dimensions required")
    for layer in spec["layers"]:
        image = (root / layer["file"]).resolve()
        if not image.is_relative_to(root) or image.suffix.lower() != ".png" or not image.is_file():
            raise ValueError("Expected PNG in the manifest folder")
        if not max(0, spec["dolly"]) + 0.1 < layer["distance"] < 50 + min(0, spec["dolly"]):
            raise ValueError("Layer outside camera range")
        layer["path"] = str(image)
    return spec


def plate(layer, angle, aspect, margin):
    d = layer["distance"]
    height = 2 * d * math.tan(angle / 2) * margin
    g = Graph(layer["id"])
    tex = g.node("ShaderNodeTexImage", image=bpy.data.images.load(layer["path"]))
    tex.image.pack()
    g.put(tex, "Vector", g.op("TexCoord", output="UV"))
    mat = g.output(g.mask(g.emit(tex.outputs["Color"]), tex.outputs["Alpha"]), d > 6)
    obj = geometry("plane", layer["id"], (0, 0, -d), mat, size=1)
    obj.scale = (height * aspect, height, 1)
    obj.visible_shadow = False
    obj.lineart.usage = "EXCLUDE"
    return mat.surface_render_method


def tram(scene):
    group = bpy.data.collections.new("Cabin")
    scene.collection.children.link(group)
    root = bpy.data.objects.new("Travel", None)
    group.objects.link(root)
    root.location = (-0.2, -0.28, -6)
    ink = flat("Charcoal", "213449")
    clay = Graph("Vermilion")
    normal = clay.op("NewGeometry", output="Normal")
    shade = clay.op("VectorMath", {0: normal, 1: (0.5, 0.7, 0.3)}, output="Value", operation="DOT_PRODUCT")
    lacquer = clay.output(
        clay.emit(clay.ramp(shade, [(0, "ad3841"), (0.24, "ec5532"), (0.55, "ff9854")], "CONSTANT"))
    )
    glass = flat("Windows", "356379")
    cream = flat("Paint", "fff3c2")

    def box(name, point, sizes, mat, bevel=0.03):
        obj = geometry("cube", name, point, mat, size=1)
        for v in obj.data.vertices:
            v.co = tuple(a * b for a, b in zip(v.co, sizes))
        for original in list(obj.users_collection):
            original.objects.unlink(obj)
        group.objects.link(obj)
        obj.parent = root
        m = obj.modifiers.new("Chamfer", "BEVEL")
        m.width, m.segments = bevel, 3
        return obj

    box("Tram", (0, -0.43, 0), (1.18, 0.8, 0.54), lacquer, 0.11)
    box("Roof", (0, -0.04, 0), (1.28, 0.094, 0.62), cream)
    box("Stripe", (0, -0.574, 0.274), (1.1, 0.054, 0.02), cream, 0.005)
    box("Post", (0, 0.105, 0), (0.075, 0.3, 0.07), ink)
    box("Grip", (0, 0.235, 0), (0.33, 0.07, 0.11), ink)
    for x in (-0.35, 0, 0.35):
        box("Window", (x, -0.297, 0.265), (0.295, 0.333, 0.049), glass, 0.024)
    root.rotation_euler.y = -0.19
    for f in range(1, scene.frame_end + 1, 2):
        t = (f - 1) / max(1, scene.frame_end - 1)
        root.location = (-0.65 + 1.2 * t, -0.57, -6)
        root.rotation_euler.z = 0.042 * math.sin(6 * t)
        root.keyframe_insert(data_path="location", frame=f)
        root.keyframe_insert(data_path="rotation_euler", frame=f)
    block(root)
    return group


def compatible(left, right):
    """Only pair authored strokes with stable identities and point order."""

    def signature(drawing):
        ids = drawing.attributes.get("stroke_id")
        if ids is None or ids.domain != "CURVE" or len(ids.data) != len(drawing.strokes):
            return None
        values = [i.value for i in ids.data]
        if not values or len(values) != len(set(values)):
            return None
        return [(i, len(s.points), s.cyclic) for i, s in zip(values, drawing.strokes)]

    a, b = signature(left), signature(right)
    return a is not None and a == b


def pencil(scene, collection):
    data = bpy.data.grease_pencils.new("Tram ink")
    obj = bpy.data.objects.new("Ink", data)
    scene.collection.objects.link(obj)
    group = data.layer_groups.new("Tram")
    fill = data.layers.new("Fills", layer_group=group)
    lines = data.layers.new("Lines", layer_group=group)
    lines.use_lights = fill.use_lights = False
    for name, color in [("Outline", "203349"), ("Glints", "ffefae")]:
        mat = bpy.data.materials.new(name)
        bpy.data.materials.create_gpencil_data(mat)
        style = mat.grease_pencil
        style.show_fill = name == "Glints"
        style.show_stroke = not style.show_fill
        style.color = style.fill_color = rgba(color)
        data.materials.append(mat)
    for f in range(1, scene.frame_end + 1, 2):
        d = fill.frames.new(f).drawing
        d.add_strokes([4])
        d.attributes.new("stroke_id", "INT", "CURVE").data[0].value = 1
        stroke = d.strokes[0]
        stroke.material_index, stroke.cyclic = 1, True
        for p, (x, y) in zip(stroke.points, [(0, 0.078), (0.032, 0), (0, -0.078), (-0.032, 0)]):
            p.position = (1.06 + x + 0.014 * f, -0.24 + y + 0.022 * f, -5.4)
            p.radius, p.opacity = 0.01, 1
        d.tag_positions_changed()
    if any(not compatible(a.drawing, b.drawing) for a, b in zip(fill.frames, list(fill.frames)[1:])):
        raise ValueError("Mismatched GP fill stroke identities")
    mod = obj.modifiers.new("Collection contours", "LINEART")
    mod.source_type, mod.source_collection = "COLLECTION", collection
    mod.target_layer, mod.target_material = lines.name, data.materials[0]
    mod.use_crease, mod.use_material, mod.use_intersection = False, False, False
    mod.use_contour, mod.radius = True, 0.012
    glow = obj.shader_effects.new("Warm light", "FX_GLOW")
    glow.mode, glow.blend_mode, glow.threshold = "LUMINANCE", "ADD", 0.75
    glow.size, glow.opacity = (3, 3), 0.18
    rim = obj.shader_effects.new("Sky", "FX_RIM")
    rim.mode, rim.rim_color, rim.offset = "ADD", (0.48, 0.27, 0.12), (-1, 1)
    rim.blur, rim.samples = (2, 2), 4
    blur = obj.shader_effects.new("Ink diffusion", "FX_BLUR")
    blur.size, blur.samples = (0.55, 0.55), 4
    tone = obj.shader_effects.new("Evening", "FX_COLORIZE")
    tone.mode, tone.low_color, tone.factor = "CUSTOM", rgba("ffbe95"), 0.08
    return obj


def composite(scene, focus):
    tree = bpy.data.node_groups.new("Ghibli_Anime_Comp", "CompositorNodeTree")
    tree.interface.new_socket(name="Image", in_out="INPUT", socket_type="NodeSocketColor")
    tree.interface.new_socket(name="Depth", in_out="INPUT", socket_type="NodeSocketFloat")
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    g = Graph("", tree)
    source = g.node("NodeGroupInput")

    def apply(kind, image, **params):
        n = g.node("CompositorNode" + kind)
        g.put(n, "Image", image)
        for k, v in params.items():
            g.put(n, k, v)
        return n.outputs[0]

    original = source.outputs["Image"]
    soft = apply("Blur", original, Size=(1.6, 1.6))
    bleed = g.mix(original, soft, 0.44, "COLOR")
    bloom = apply("Glare", bleed, Type="Bloom", Threshold=0.72, Strength=0.17, Size=0.36)
    lens = apply("Lensdist", bloom, Type="Horizontal", Dispersion=0.002)
    noise = bpy.data.images.new(
        "Grain", width=scene.render.resolution_x, height=scene.render.resolution_y, float_buffer=True
    )
    rng = random.Random(35)
    noise.pixels.foreach_set(
        [v for _ in range(noise.size[0] * noise.size[1]) for v in [rng.uniform(0.15, 0.85)] * 3 + [1]]
    )
    noise.pack()
    tex = g.node("CompositorNodeImage", image=noise)
    grain = g.mix(lens, tex.outputs[0], 0.13, "OVERLAY")
    sharp = apply("Filter", grain, Type="Box Sharpen", Factor=0.07)
    dof = apply("Defocus", sharp, Z=source.outputs["Depth"])
    dof.node.use_zbuffer, dof.node.blur_max = True, 4
    keys(dof.node, "f_stop", [(1, 5.6), (scene.frame_end, 3.5)])
    dof.node.mute = not focus
    g.put(g.node("NodeGroupOutput"), 0, dof)
    master = bpy.data.node_groups.new("Final", "CompositorNodeTree")
    scene.compositing_node_group = master
    master.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    graph = Graph("", master)
    src = graph.node("CompositorNodeRLayers", scene=scene)
    group = graph.node("CompositorNodeGroup", node_tree=tree)
    for key in ("Image", "Depth"):
        graph.put(group, key, src.outputs[key])
    graph.put(graph.node("NodeGroupOutput"), 0, group.outputs[0])


def build(path, variant="hero"):
    spec = read_layers(path)
    scene = scene_setup()
    scene.view_layers[0].use_pass_z = True
    scene.render.resolution_x, scene.render.resolution_y = spec["width"], spec["height"]
    scene.frame_end = spec["frames"]
    angle = math.radians(spec["fov"])
    cam = camera((0, 0, 0), (0, 0, -1), None)
    cam.rotation_euler = (0, 0, 0)
    cam.data.sensor_fit = "VERTICAL"
    cam.data.lens = cam.data.sensor_height / (2 * math.tan(angle / 2))
    cam.data.dof.focus_distance = 6
    keys(cam, "location", [(1, (0, 0, 0)), (scene.frame_end, (spec["truck"], 0, -spec["dolly"]))])
    for c in channels(cam):
        for point in c.keyframe_points:
            point.interpolation = "LINEAR"
    modes = [plate(l, angle, spec["width"] / spec["height"], spec["overscan"]) for l in spec["layers"]]
    strokes = []
    if variant != "plates":
        obj = pencil(scene, tram(scene))
        scene.frame_set(1)
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        strokes = [len(f.drawing.strokes) for f in evaluated.data.layers["Lines"].frames]
        if not sum(strokes):
            raise RuntimeError("No Line Art output. Check occluders and collection membership")
        composite(scene, variant == "focus")
    return {
        "layers": modes,
        "lineStrokes": strokes,
        "variant": variant,
        "effects": [fx.type for fx in obj.shader_effects] if variant != "plates" else [],
        "depth": scene.view_layers[0].use_pass_z,
    }
