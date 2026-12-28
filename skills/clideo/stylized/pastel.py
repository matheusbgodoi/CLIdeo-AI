"""A folded constellation lantern, drawn in depth with two-sided materials."""

import math
import bpy
from mathutils import Vector
from ink import Graph, area, camera, flat, geometry, keys, outline, rgba, scene_setup


def gradient(g, low, high):
    obj = g.op("TexCoord", output="Object")
    mapping = g.op("Mapping", {0: obj, "Location": (0, 0, 0.52), "Scale": (1, 1, 0.43)})
    z = g.op("SeparateXYZ", {0: mapping}, "Z")
    return g.ramp(z, [(0, low), (1, high)])


def lantern(name, height, inset, mat):
    rings = [(-1, 0.78, 0.59), (height, 0.78, 0.59)]
    if height > 0:
        rings.extend([(1.28, 0.78, 0.045), (1.44, 0.78, 0.045)])
    points = [
        (x * inset, y * inset, z * inset)
        for z, w, d in rings
        for x, y in ((-w, -d), (w, -d), (w, d), (-w, d))
    ]
    faces = [(3, 2, 1, 0), tuple(range(len(points) - 4, len(points)))]
    for row in range(len(rings) - 1):
        for i in range(4):
            j = row * 4 + i
            k = row * 4 + (i + 1) % 4
            faces.append((j, k, k + 4, j + 4))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    obj.visible_shadow = False
    return obj


def sparkle(at, size, bright, target=None, stroke=False):
    g = Graph("Glint")
    uv = g.op("TexCoord", output="UV")
    xy = g.op("VectorMath", {0: uv, 1: (0.5, 0.5, 0)}, operation="SUBTRACT")
    axes = g.node("ShaderNodeSeparateXYZ")
    g.put(axes, 0, xy)
    x, y = [g.math("ABSOLUTE", axes.outputs[i]) for i in (0, 1)]
    if stroke:
        y = g.math("MAXIMUM", 0, g.math("SUBTRACT", y, 0.33))
        d = g.math("ADD", g.math("POWER", x, 2), g.math("POWER", y, 2))
        mask = g.math("LESS_THAN", d, 0.004)
    elif bright:
        d = g.math("ADD", g.math("SQRT", x), g.math("SQRT", y))
        mask = g.math("LESS_THAN", d, 0.69)
    else:
        mask = g.math("LESS_THAN", g.math("ADD", g.math("POWER", x, 2), g.math("POWER", y, 2)), 0.19)
    mat = g.output(g.mask(g.emit("ffffff"), mask), True)
    card = geometry("plane", "Highlight", at, mat, size=size, rotation=(math.pi / 2, 0, 0))
    card.visible_shadow = False
    if target:
        subdiv = card.modifiers.new("Conform", "SUBSURF")
        subdiv.subdivision_type = "SIMPLE"
        subdiv.render_levels = 3
        shrink = card.modifiers.new("Project", "SHRINKWRAP")
        shrink.target, shrink.offset = target, 0.012
    return card


def build():
    scene_setup("a6e8ff")
    cam = camera((3, -8, 2.6), (0, 0, 0.18), 5.9)
    for frame, x in [(1, 2.35), (24, 4.2)]:
        cam.location.x = x
        cam.rotation_euler = (Vector((0, 0, 0.18)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        for path in ("location", "rotation_euler"):
            cam.keyframe_insert(data_path=path, frame=frame)
    area((-3, -5, 5), 240)
    ink = flat("Mulberry", "482952")
    g = Graph("Glass interior")
    glass = g.op(
        "BsdfPrincipled",
        {
            "Transmission Weight": 1,
            "IOR": 0.999,
            "Roughness": 0,
            "Emission Color": rgba("ffcdee"),
            "Emission Strength": 0.2,
        },
    )
    shell = lantern(
        "GlassShell", 0.74, 1, g.output(g.mask(glass, g.op("NewGeometry", output="Backfacing")), False)
    )
    folds = shell.copy()
    folds.data = shell.data.copy()
    bpy.context.scene.collection.objects.link(folds)
    folds.name = "Fold lines"
    folds.data.materials.clear()
    f = Graph("Vanishing seam")
    pos = f.op(
        "Mapping", {0: f.op("TexCoord", output="Object"), "Location": (0, 0, 0.42), "Scale": (1, 1, 0.48)}
    )
    folds.data.materials.append(
        f.output(f.mask(f.emit("fff9ee"), f.op("SeparateXYZ", {0: pos}, "Z")), True)
    )
    folds.modifiers.new("Fine folds", "WIREFRAME").thickness = 0.011
    milk = Graph("Twilight")
    body = milk.mask(
        milk.emit(gradient(milk, "8782fa", "ffade1")), milk.op("NewGeometry", output="Backfacing")
    )
    liquid = lantern("Milk", -0.19, 0.95, milk.output(body, False))
    for obj, material in [(shell, ink), (liquid, flat("Blueberry", "7463c8"))]:
        bevel = obj.modifiers.new("Soft folds", "BEVEL")
        bevel.width, bevel.segments = 0.045, 4
        outline(obj, material, 0.032)
    planet = Graph("Candy bands")
    wave = planet.op("TexWave", {"Scale": 1.4, "Distortion": 2}, bands_direction="Z")
    planet_mat = planet.output(planet.emit(planet.ramp(wave, [(0.2, "ff86a9"), (0.8, "ffe2a9")])))
    sun = geometry("uv_sphere", "Planet", (-0.14, -0.06, 0.27), planet_mat, radius=0.33)
    outline(sun, ink, 0.018)
    ring = geometry(
        "torus",
        "Ring",
        sun.location,
        flat("Gold", "fff2a3"),
        major_radius=0.48,
        minor_radius=0.046,
        rotation=(0.27, -0.41, 0),
    )
    outline(ring, ink, 0.011)
    bright = flat("Star", "fff8ca")
    previous = None
    for x, y, z in [(-0.53, 0.21, 0.81), (0.09, 0.12, 0.98), (0.42, -0.23, 0.71), (0.5, 0.02, 0.4)]:
        dot = geometry("uv_sphere", "Knot", (x, y, z), bright, radius=0.034)
        if previous is not None:
            d = dot.location - previous
            rod = geometry(
                "cylinder", "Thread", (previous + dot.location) / 2, bright, radius=0.009, depth=d.length
            )
            rod.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        previous = dot.location.copy()
    for loc in [(0.46, -0.25, 0.13), (-0.47, -0.18, 0.67)]:
        star = geometry(
            "circle",
            "Nova",
            loc,
            bright,
            vertices=10,
            radius=0.115,
            fill_type="NGON",
            rotation=(math.pi / 2, 0, 0),
        )
        for v in list(star.data.vertices)[1::2]:
            v.co *= 0.48
        star.modifiers.new("Depth", "SOLIDIFY").thickness = 0.035
        star.modifiers.new("Edge", "BEVEL").width = 0.006
    bpy.ops.object.text_add(location=(0, -0.46, -0.54), rotation=(math.pi / 2, 0, 0))
    label = bpy.context.object.data
    label.body, label.align_x, label.align_y, label.size, label.extrude = (
        "L U N A",
        "CENTER",
        "CENTER",
        0.26,
        0.012,
    )
    label.materials.append(flat("Cream", "fffde9"))
    sparkle((-0.61, -0.6, 0.11), 0.44, True, shell, True)
    sparkle((-0.61, -0.61, -0.16), 0.069, False, shell)
    sparkle((0.48, -0.26, 1.09), 0.18, True, shell)
    for x, z, size in [
        (-1.45, 0.55, 0.51),
        (-1.21, 0.82, 0.22),
        (1.32, -0.13, 0.36),
        (1.54, -0.34, 0.16),
        (-1.25, -0.57, 0.21),
    ]:
        card = sparkle((x, 0, z), size, True)
        keys(card, "scale", [(1, (1,) * 3), (12, (0.59,) * 3), (24, (1,) * 3)])
    return {"ior": glass.node.inputs["IOR"].default_value, "foldWidth": folds.modifiers[0].thickness}
