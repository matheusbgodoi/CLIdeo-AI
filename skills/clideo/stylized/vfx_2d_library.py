"""One effect per transparent scene. Use 24 fps and frame 1 as origin."""

import math
import bpy
from curves import channels
from ink import Graph, area, camera, drive, flat, geometry, keys, rgba, scene_setup


def anchor(name, expr):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    drive(obj, "location", expr, 2)
    return obj


def relief(obj, empty, strength, scale, squared=False, kind="VORONOI"):
    tex = bpy.data.textures.new(obj.name, type=kind)
    tex.noise_scale = scale
    if squared:
        tex.distance_metric = "DISTANCE_SQUARED"
    mod = obj.modifiers.new("Breakup", "DISPLACE")
    mod.texture_coords, mod.texture_coords_object = "OBJECT", empty
    mod.texture, mod.strength = tex, strength


def light(g, gloss=False):
    shader = g.op("BsdfAnisotropic", {"Roughness": 0.25}) if gloss else g.op("BsdfDiffuse")
    return g.op("ShaderToRGB", {0: shader})


def fire():
    o = geometry("uv_sphere", "VFX_Fire", (0, 0, -0.06), radius=0.68)
    subdivision = o.modifiers.new("Resolution", "SUBSURF")
    subdivision.levels = 2
    bpy.ops.object.modifier_apply(modifier=subdivision.name)
    for v in o.data.vertices:
        f = v.co.z / 0.68
        v.co.x *= 0.92 - 0.52 * f
        v.co.z *= 1.58
    embers = o.copy()
    embers.data, embers.name, embers.scale = o.data.copy(), "Embers", (1.22, 1.22, 1.22)
    bpy.context.scene.collection.objects.link(embers)
    relief(o, anchor("Lift", "frame/10"), 0.26, 0.44)
    for obj, sparks in [(o, False), (embers, True)]:
        g = Graph(obj.name)
        tex = g.op("TexCoord", output="Generated")

        def slope(direction):
            mapped = g.op(
                "Mapping",
                {
                    0: tex,
                    "Rotation": (0, direction * math.pi / 2, 0),
                    "Location": (int(direction < 0), 0, 0),
                },
            )
            return g.op("TexGradient", {0: mapped})

        color = g.ramp(
            slope(1), [(0, "ffffff"), (0.29, "fff66a"), (0.56, "ff7626"), (0.91, "ee1b46")], "B_SPLINE"
        )
        coords = g.op(
            "TexCoord", output="Object", object=anchor("Heat", "frame/6+5" if sparks else "frame/8")
        )
        cells = g.op("TexVoronoi", {"Vector": coords, "Scale": 4 if sparks else 2})
        strength = g.math("MULTIPLY" if sparks else "ADD", cells, slope(1 if sparks else -1))
        alpha = g.math("GREATER_THAN", strength, 0.68 if sparks else 0.66)
        obj.data.materials.append(g.output(g.mask(g.emit(color, 1.5), alpha), True))


def comic_group():
    tree = bpy.data.node_groups.new("Comic_Halftone_Shader", "ShaderNodeTree")
    for name, default in [
        ("Base Color", "f34983"),
        ("Dot Resolution", 64),
        ("Outline Thickness", 4),
        ("Dot Color", "311548"),
        ("Dot Opacity", 0.91),
        ("Highlight", "ffda8d"),
        ("Highlight Opacity", 0.86),
        ("Hatching", 0),
    ]:
        color = isinstance(default, str)
        socket = tree.interface.new_socket(
            name=name, in_out="INPUT", socket_type="NodeSocketColor" if color else "NodeSocketFloat"
        )
        socket.default_value = rgba(default) if color else default
    tree.interface.new_socket(name="Shader", in_out="OUTPUT", socket_type="NodeSocketShader")
    g = Graph("", tree)
    i = g.node("NodeGroupInput").outputs
    uv = g.op("TexCoord", output="Window")
    dots = g.op(
        "TexVoronoi", {"Vector": uv, "Scale": i["Dot Resolution"], "Randomness": 0}, voronoi_dimensions="2D"
    )
    wave = g.op("TexWave", {"Vector": uv, "Scale": i["Dot Resolution"]})
    pattern = g.mix(dots, wave, i["Hatching"])
    threshold = g.op("MapRange", {"Value": light(g), "To Min": 1, "To Max": 0})
    rim = g.op("MapRange", {"Value": g.op("Fresnel", {"IOR": 0.92}), "To Min": 1, "To Max": 0.88})
    edge = g.math("MULTIPLY", g.math("SUBTRACT", rim, 1), i["Outline Thickness"])
    mask = g.math("GREATER_THAN", g.math("ADD", pattern, edge), threshold)
    base = g.op("ShaderToRGB", {0: g.op("BsdfPrincipled", {"Base Color": i["Base Color"]})})
    ink = g.mix(base, i["Dot Color"], 1, "LIGHTEN")
    dot = g.mix(i["Dot Color"], rgba("ffffff"), mask)
    printed = g.mix(ink, dot, i["Dot Opacity"], "MULTIPLY")
    shine = g.ramp(light(g, True), [(0, "000000"), (0.75, "ffffff")], "CONSTANT")
    result = g.mix(printed, i["Highlight"], g.math("MULTIPLY", shine, i["Highlight Opacity"]), "ADD")
    g.put(g.node("NodeGroupOutput"), 0, g.emit(result))
    return tree


def comic():
    g = Graph("Comic")
    mat = g.output(g.node("ShaderNodeGroup", node_tree=comic_group()).outputs[0])
    obj = geometry(
        "torus",
        "Comic",
        (0, 0, 0),
        mat,
        major_radius=0.72,
        minor_radius=0.39,
        major_segments=96,
        minor_segments=40,
        rotation=(1.05, 0.1, 0.4),
    )
    drive(obj, "rotation_euler", "frame/16", 1)


def waterfall():
    for j in range(2):
        g = Graph("Cascade")
        uv = g.op("TexCoord", output="UV")
        streams = []
        for expr in ("frame/20", "frame/16+5"):
            move = g.node("ShaderNodeMapping")
            g.put(move, "Vector", uv)
            g.put(move, "Scale", (11, 1.5, 1))
            drive(move.inputs["Location"], "default_value", expr, 1)
            streams.append(g.op("TexNoise", {"Vector": move.outputs[0], "Scale": 3}))
        noise = g.math("ADD", *streams)
        water = g.ramp(noise, [(0, "2854ad"), (0.92, "1ba8dd"), (1.17, "71f5ec")], "CONSTANT")
        foam = g.op("TexVoronoi", {"Vector": uv, "Scale": 15})
        stripes = g.node("ShaderNodeTexWave", bands_direction="Y")
        g.put(stripes, "Vector", uv)
        drive(stripes.inputs["Phase Offset"], "default_value", "frame/7")
        glint = g.math("ADD", light(g, True), g.math("MULTIPLY", foam, stripes.outputs[0]))
        base = g.mix(water, light(g), 0.27, "MULTIPLY")
        color = g.mix(base, rgba("efffff"), g.math("GREATER_THAN", glint, 0.6))
        alpha = g.math("GREATER_THAN", noise, 1.23 if j else 0.70)
        obj = geometry(
            "cylinder",
            "VFX_Waterfall" if not j else "Foam",
            (0, 0, 0),
            g.output(g.mask(g.emit(color), alpha), True),
            end_fill_type="NOTHING",
            radius=0.66 + 0.045 * j,
            depth=2.6,
            vertices=48,
        )
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.subdivide(number_cuts=9)
        bpy.ops.object.mode_set(mode="OBJECT")
        relief(obj, anchor("Down", "-frame"), 0.13, 0.44, kind="CLOUDS")


def path(name, coords, mat, width, start, end, ribbon=False, straight=False):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 24
    if ribbon:
        curve.extrude = width
    else:
        curve.bevel_depth = width
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(coords) - 1)
    for i, (p, co) in enumerate(zip(spline.bezier_points, coords)):
        p.co = co
        p.handle_left_type = p.handle_right_type = "VECTOR" if straight else "AUTO"
        p.radius = 0.03 if i in (0, len(coords) - 1) else 1
        p.tilt = 1.4 + 0.34 * i if ribbon else 0
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    curve.materials.append(mat)
    keys(curve, "bevel_factor_end", [(start, 0), (end, 1)])
    keys(curve, "bevel_factor_start", [(start + 3, 0), (end + 5, 1)])
    for c in channels(curve):
        for p in c.keyframe_points:
            p.interpolation = "LINEAR"
    return obj


def dissolve(g, color, value, first, last):
    mask = g.ramp(value, [(0, "000000"), (0.02, "ffffff")], "CONSTANT")
    edge = mask.node.color_ramp.elements[1]
    keys(edge, "position", [(first, 0.02), (last, 1)])
    return g.output(g.mask(g.emit(color), mask), True)


def explosion():
    g = Graph("Blast")
    diffuse = light(g)
    color = g.ramp(
        diffuse, [(0, "681438"), (0.18, "dc3342"), (0.46, "ff7830"), (0.8, "fff0a3")], "CONSTANT"
    )
    rim = g.op("Fresnel", {"IOR": 1.22})
    core = g.math("LESS_THAN", rim, 0.017)
    hot = g.mix(color, (2.7, 1.34, 0.12, 1), core, "ADD")
    mat = dissolve(g, hot, g.math("MULTIPLY", diffuse, 0.65), 11, 23)
    obj = geometry("uv_sphere", "VFX_Explosion_Anime", (0, 0, -0.3), mat, segments=96, ring_count=64)
    for v in obj.data.vertices:
        v.co *= 0.095
    obj.shape_key_add(name="Basis")
    for name, at, amount in [("Growth", 1, 9), ("Evolution", 8, 11)]:
        key = obj.shape_key_add(name=name, from_mix=False)
        for v in key.data:
            z = v.co.z / 0.095
            scale = amount * (0.3 + 0.85 / (1 + math.exp(-12 * (z + 0.23))))
            v.co = (v.co.x * scale, v.co.y * scale, v.co.z * amount + 0.42)
        keys(key, "value", [(at, 0), (at + 7, 1)])
        if name == "Growth":
            keys(key, "value", [(15, 0)])
    field = anchor("Rise", "1-exp(-frame/6)")
    drive(field, "rotation_euler", "frame/90", 1)
    relief(obj, field, -0.46, 0.5, True)
    white = flat("Flash", "fff5ca")
    ring = geometry("torus", "Implode", (0, 0, 0), white, rotation=(math.pi / 2, 0, 0), minor_radius=0.024)
    keys(ring, "scale", [(1, (1.27,) * 3), (7, (0,) * 3)])
    for i in range(11):
        a = i * math.tau / 11
        path(
            "Pull",
            [(r * math.cos(a), -0.1, r * math.sin(a)) for r in (1.35, 0.95, 0.08)],
            white,
            0.016,
            1,
            5,
            straight=True,
        )
    smoke = geometry(
        "torus", "Smoke wave", (0, 0, -0.86), flat("Dust", "ffb586"), minor_radius=0.073, major_segments=72
    )
    smoke.shape_key_add(name="Basis")
    wave = smoke.shape_key_add(name="Wave", from_mix=False)
    for v in wave.data:
        v.co *= 2.1
    keys(wave, "value", [(5, 0), (21, 1)])
    relief(smoke, field, -0.19, 0.22, True)
    drive(smoke, "rotation_euler", "frame/6", 2)


def liquid(file):
    if "FINISHED" not in bpy.ops.wm.alembic_import(filepath=file, as_background_job=False):
        raise RuntimeError("Unable to read liquid cache")
    (obj,) = [o for o in bpy.context.selected_objects if o.type == "MESH"]
    obj.name = "VFX_Liquid_Squirt"
    obj.data.materials.clear()
    g = Graph("Tidal")
    fresnel = g.op("Fresnel", {"IOR": 1.46})
    color = g.ramp(fresnel, [(0, "1276cb"), (0.17, "80faf3"), (0.4, "ffffff")], "CONSTANT")
    lit = g.mix(color, light(g, True), 0.9, "ADD")
    obj.data.materials.append(dissolve(g, lit, fresnel, 8, 12))
    counts = []
    for n in (1, 6, 12):
        bpy.context.scene.frame_set(n)
        counts.append(len(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices))
    if min(counts) <= 8 or len(set(counts)) < 2:
        raise ValueError(f"Missing liquid evolution {counts}")
    bpy.context.scene.frame_end = 12
    return counts


def smoke():
    g = Graph("Puffs")
    palette = g.ramp(light(g), [(0, "55457c"), (0.22, "a592c7"), (0.53, "ecdafa")], "CONSTANT")
    bpy.ops.object.metaball_add(type="BALL", location=(0, 0, -9))
    ball = bpy.context.object
    ball.name = "VFX_Toon_Smoke"
    ball.data.materials.append(g.output(g.emit(palette)))
    ball.data.render_resolution = 0.055
    emitter = geometry("uv_sphere", "Vent", (0, 0, -1), radius=0.18)
    emitter.show_instancer_for_render = False
    bpy.ops.object.particle_system_add()
    settings = emitter.particle_systems[0].settings
    settings.count, settings.frame_start, settings.frame_end = 52, 1, 22
    settings.lifetime, settings.lifetime_random = 22, 0.61
    settings.normal_factor, settings.factor_random = 0.46, 0.5
    settings.object_align_factor[2] = 2.5
    settings.effector_weights.gravity = 0
    settings.render_type, settings.instance_object = "OBJECT", ball
    settings.particle_size, settings.size_random = 0.25, 0.57
    for kind, force in [("WIND", 0.28), ("TURBULENCE", 0.72)]:
        bpy.ops.object.effector_add(type=kind)
        bpy.context.object.field.strength = force


def impact():
    gold = flat("Flares", "ffb728")
    white = flat("Flash", "fff8da")
    for i in range(14):
        for delay in (0, 1):
            a = math.tau * i / 14 + 0.08 * delay
            r = 0.74 + 0.25 * (i % 4)
            pts = [
                (d * r * math.cos(a), -0.02 * delay, d * r * math.sin(a) + 0.19 * math.sin(math.pi * d))
                for d in (0, 0.4, 1)
            ]
            path(
                "VFX_Impact_Sparks",
                pts,
                white if delay else gold,
                0.015 if delay else 0.036,
                1 + delay,
                9 + delay,
            )
    mesh = bpy.data.meshes.new("Ground wave")
    pts = [
        (
            (1 if i % 2 else 0.68) * math.cos(i * math.pi / 24),
            0,
            (0.56 if i % 2 else 0.27) * math.sin(i * math.pi / 24),
        )
        for i in range(25)
    ]
    mesh.from_pydata(pts, [(i, i + 1) for i in range(24)], [])
    obj = bpy.data.objects.new("Shock", mesh)
    obj.location.z = -0.88
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(gold)
    obj.modifiers.new("Skin", "SKIN")
    bpy.context.view_layer.update()
    for v in mesh.skin_vertices[0].data:
        v.radius = (0.019, 0.019)
    keys(obj, "scale", [(1, (0,) * 3), (7, (1.4,) * 3), (14, (0,) * 3)])


def slash():
    g = Graph("Prism")
    uv = g.op("TexCoord", output="UV")
    shifted = g.op("Mapping", {0: uv, "Location": (-0.5, -0.5, 0)})
    radial = g.op("TexGradient", {0: shifted}, gradient_type="QUADRATIC_SPHERE")
    length = g.op("TexGradient", {0: uv}, gradient_type="LINEAR")
    dust = g.op("TexNoise", {"Vector": uv, "Scale": 8})
    intensity = g.math("MULTIPLY", radial, g.mix(length, dust, 0.5))
    alpha = g.ramp(intensity, [(0, "000000"), (0.063, "ffffff")], "CONSTANT")
    color = g.ramp(intensity, [(0.05, "b32fee"), (0.24, "34eeff"), (0.45, "feffff")])
    mat = g.output(g.mask(g.emit(color, g.math("MULTIPLY", intensity, 8)), alpha), True)
    path(
        "VFX_Energy_Slash",
        [(-1.8, 0, -0.85), (-0.7, -0.16, 0.46), (0.35, 0, 0.72), (1.68, 0.3, 0.3)],
        mat,
        0.28,
        1,
        13,
        ribbon=True,
    )


def build(effect, *assets):
    scene_setup("151328", True)
    camera((0, -8, 1.6), width={"liquid": 5.55, "explosion": 6.1, "impact": 5.95}.get(effect, 5.1))
    area((-2, -4, 5), 630)
    builders = dict(
        fire=fire,
        comic=comic,
        waterfall=waterfall,
        explosion=explosion,
        liquid=liquid,
        smoke=smoke,
        impact=impact,
        slash=slash,
    )
    detail = builders[effect](*assets)
    graphs = [m.node_tree for m in bpy.data.materials if m.node_tree] + list(bpy.data.node_groups)
    needs_eevee = any(n.type == "SHADERTORGB" for tree in graphs for n in tree.nodes)
    if needs_eevee != (effect not in {"fire", "impact", "slash"}):
        raise ValueError("Unexpected Shader to RGB dependency")
    return {"effect": effect, "meshCounts": detail, "eeveeOnly": needs_eevee}
