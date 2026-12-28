"""Life without a rig: noise-driven shape keys, soft lattices, edge particles, scatter and boiling ink.

Every helper works on your own objects. `build` fries four eggs with them.
"""

import math
import random
import bpy
from mathutils import Vector, noise
from curves import channels
from ink import Graph, camera, flat, geometry, rgba, scene_setup

NOISE_SEED = 40


def noisy(owner, path, scale=9, strength=1.0, phase=0.0, index=-1, frames=None):
    """One key plus a Noise F-Curve modifier. With `frames`, the noise fades at both ends so the take loops."""
    owner.keyframe_insert(data_path=path, frame=1, index=index)
    root = owner.id_data
    full = owner.path_from_id(path) if owner != root else path
    curve = next(c for c in channels(root) if c.data_path == full and (index < 0 or c.array_index == index))
    mod = curve.modifiers.new("NOISE")
    mod.scale, mod.strength, mod.phase = scale, strength, phase
    if frames:
        mod.use_restricted_range = True
        mod.frame_start, mod.frame_end = 1, frames
        mod.blend_in = mod.blend_out = min(scale, frames / 4)
    return curve


def breathe(obj, amount=0.03, axes="XYZ", scale=9, frames=None, detail=1.6, mask=None, seed=NOISE_SEED):
    """Subtle shape keys, one per direction, each on its own noise curve."""
    if not obj.data.shape_keys:
        obj.shape_key_add(name="Basis", from_mix=False)
    keys = []
    points = getattr(obj.data, "vertices", None) or obj.data.points
    for i, axis in enumerate(axes):
        key = obj.shape_key_add(name="Breathe " + axis, from_mix=False)
        # 5.2 creates keys fully on. Rest is zero, with room to move both ways
        key.slider_min, key.slider_max, key.value = -1, 1, 0
        push = Vector([float(axis == a) for a in "XYZ"])
        for source, target in zip(points, key.data):
            co = Vector(getattr(source, "co_deform", source.co))
            swell = noise.noise(co * detail + Vector((seed + 7 * i, 0, 0)))
            target.co = co + push * swell * 2 * amount * (mask(co) if mask else 1)
        noisy(key, "value", scale, 2.0, seed + 13.7 * i, frames=frames)
        keys.append(key)
    return keys


def soft_lattice(obj, amount=0.2, scale=16, frames=None, float_height=0.12, seed=NOISE_SEED):
    """Bend an object through a breathing lattice, both carried by one Empty."""
    bpy.context.view_layer.update()
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    low = Vector([min(c[i] for c in corners) for i in range(3)])
    high = Vector([max(c[i] for c in corners) for i in range(3)])
    data = bpy.data.lattices.new(obj.name + " cage")
    data.points_u, data.points_v, data.points_w = 3, 2, 3
    cage = bpy.data.objects.new(data.name, data)
    carrier = bpy.data.objects.new(obj.name + " drift", None)
    for o in (cage, carrier):
        obj.users_collection[0].objects.link(o)
    cage.hide_render = True
    cage.location, cage.scale = (low + high) / 2, (high - low) * 1.02
    carrier.location = (low + high) / 2
    bpy.context.view_layer.update()
    for o in (cage, obj):
        keep = o.matrix_world.copy()
        o.parent, o.matrix_world = carrier, keep
    obj.modifiers.new("Soft body", "LATTICE").object = cage
    breathe(cage, amount, "XZ", scale, frames, 2.0, seed=seed)
    carrier.keyframe_insert("location", index=2, frame=1)
    noisy(carrier, "location", scale * 1.5, float_height * 2, seed + 3, 2, frames)
    return carrier, cage


def edge_scatter_group():
    """Geometry Nodes preset: icospheres that swell and pop along boundary or sharp edges."""
    name = "Edge_Scatter"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    tree = bpy.data.node_groups.new(name, "GeometryNodeTree")
    tree.is_modifier = True
    face = tree.interface
    face.new_socket(name="Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    for label, kind, value in [
        ("Spacing", "Float", 0.05), ("Radius", "Float", 0.022), ("Spread", "Float", 0.035), ("Sharp Angle", "Float", 0.7),
        ("Period", "Float", 24.0), ("Seed", "Int", 0), ("Material", "Material", None),
    ]:
        socket = face.new_socket(name=label, in_out="INPUT", socket_type="NodeSocket" + kind)
        if value is not None:
            socket.default_value = value
    face.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    nodes, links = tree.nodes, tree.links

    def add(kind, args=None, **options):
        n = nodes.new(kind)
        for k, v in options.items():
            setattr(n, k, v)
        for k, v in (args or {}).items():
            links.new(v, n.inputs[k]) if isinstance(v, bpy.types.NodeSocket) else setattr(n.inputs[k], "default_value", v)
        return n

    def calc(op, a, b=0.0):
        return add("ShaderNodeMath", {0: a, 1: b}, operation=op).outputs[0]

    def rand(low, high, seed, kind="FLOAT"):
        return add("FunctionNodeRandomValue", {"Min": low, "Max": high, "Seed": seed}, data_type=kind).outputs[0]

    i = add("NodeGroupInput").outputs
    border = add("FunctionNodeCompare", {"A": calc("ADD", add("GeometryNodeInputMeshEdgeNeighbors").outputs[0]), "B": 1.0, "Epsilon": 0.1}, operation="EQUAL").outputs[0]
    sharp = add("FunctionNodeCompare", {"A": add("GeometryNodeInputMeshEdgeAngle").outputs[0], "B": i["Sharp Angle"]}, operation="GREATER_THAN").outputs[0]
    either = add("FunctionNodeBooleanMath", {0: border, 1: sharp}, operation="OR").outputs[0]
    rim = add("GeometryNodeMeshToCurve", {"Mesh": i["Geometry"], "Selection": either}).outputs[0]
    points = add("GeometryNodeCurveToPoints", {"Curve": rim, "Length": i["Spacing"]}, mode="LENGTH").outputs[0]
    far = add("ShaderNodeVectorMath", {0: rand((-1, -1, 0), (1, 1, 0.35), i["Seed"], "FLOAT_VECTOR")}, operation="SCALE")
    links.new(i["Spread"], far.inputs["Scale"])
    placed = add("GeometryNodeSetPosition", {"Geometry": points, "Offset": far.outputs[0]}).outputs[0]
    # Age runs 0..1 and wraps, so any take whose length is a multiple of Period loops
    clock = calc("DIVIDE", add("GeometryNodeInputSceneTime").outputs["Frame"], i["Period"])
    age = calc("FRACT", calc("ADD", clock, rand(0.0, 1.0, calc("ADD", i["Seed"], 1))))
    swell = calc("MULTIPLY", calc("POWER", age, 0.5), calc("LESS_THAN", age, 0.82))
    size = calc("MULTIPLY", calc("MULTIPLY", swell, i["Radius"]), rand(0.35, 1.0, calc("ADD", i["Seed"], 2)))
    ball = add("GeometryNodeMeshIcoSphere", {"Radius": 1.0, "Subdivisions": 3}).outputs[0]
    smooth = add("GeometryNodeSetShadeSmooth", {0: ball}).outputs[0]
    looked = add("GeometryNodeSetMaterial", {"Geometry": smooth, "Material": i["Material"]}).outputs[0]
    dots = add("GeometryNodeInstanceOnPoints", {"Points": placed, "Instance": looked, "Scale": size}).outputs[0]
    joined = add("GeometryNodeJoinGeometry")
    links.new(dots, joined.inputs[0])
    links.new(i["Geometry"], joined.inputs[0])
    links.new(joined.outputs[0], add("NodeGroupOutput").inputs[0])
    return tree


def edge_scatter(obj, material, **settings):
    mod = obj.modifiers.new("Edge scatter", "NODES")
    mod.node_group = edge_scatter_group()
    settings = {"Material": material, **{k.replace("_", " ").title(): v for k, v in settings.items()}}
    for item in mod.node_group.interface.items_tree:
        if item.in_out == "INPUT" and item.name in settings:
            getattr(mod.properties.inputs, item.identifier).value = settings.pop(item.name)
    if settings:
        raise ValueError("Unknown edge scatter setting: " + ", ".join(settings))
    return mod


def scatter(ground, blades, count, material=None, seed=4, clear=None, scale=(0.7, 1.3)):
    """Linked copies on a mesh. Animate the blades BEFORE this call: every copy then moves on its own source."""
    if any(not b.data.shape_keys and not b.animation_data and not b.modifiers for b in blades):
        raise ValueError("Animate each blade before scattering it")
    rng = random.Random(seed)
    ground.data.calc_loop_triangles()
    faces = [t for t in ground.data.loop_triangles if (ground.matrix_world.to_3x3() @ t.normal).z > 0.75]
    weights = [t.area for t in faces]
    placed = []
    for _ in range(count * 6):
        if len(placed) == count:
            break
        tri = rng.choices(faces, weights)[0]
        a, b = rng.random(), rng.random()
        if a + b > 1:
            a, b = 1 - a, 1 - b
        p, q, r = (ground.data.vertices[i].co for i in tri.vertices)
        spot = ground.matrix_world @ (p + a * (q - p) + b * (r - p))
        if clear and clear(spot):
            continue
        source = rng.choice(blades)
        copy = bpy.data.objects.new(source.name, source.data)
        source.users_collection[0].objects.link(copy)
        copy.location, copy.rotation_euler.z = spot, rng.uniform(-0.6, 0.6)
        copy.scale = [rng.uniform(*scale)] * 3
        placed.append(copy)
    if material:
        for blade in blades:
            blade.data.materials.clear()
            blade.data.materials.append(material)
    for blade in blades:
        blade.hide_render = True
    return placed


def boil(collection, color="2b2340", radius=0.012, strength=0.12, hold=3, tint=None, crease=True):
    """Collection Line Art, then Noise (redrawn every `hold` frames), Thickness and Tint. All stay editable."""
    data = bpy.data.grease_pencils.new(collection.name + " ink")
    obj = bpy.data.objects.new(data.name, data)
    bpy.context.scene.collection.objects.link(obj)
    layer = data.layers.new("Lines")
    layer.use_lights = False
    material = bpy.data.materials.new(collection.name + " line")
    bpy.data.materials.create_gpencil_data(material)
    material.grease_pencil.color = rgba(color)
    data.materials.append(material)
    layer.frames.new(1)
    line = obj.modifiers.new("Collection lines", "LINEART")
    line.source_type, line.source_collection = "COLLECTION", collection
    line.target_layer, line.target_material, line.radius = layer.name, material, radius
    line.use_contour, line.use_crease, line.use_intersection, line.use_material = True, crease, False, False
    line.crease_threshold = 1.0
    shake = obj.modifiers.new("Boil", "GREASE_PENCIL_NOISE")
    shake.factor, shake.factor_strength, shake.factor_thickness = strength, 0.1, 0.35
    shake.noise_scale, shake.use_random, shake.random_mode, shake.step = 0.12, True, "STEP", hold
    weight = obj.modifiers.new("Line weight", "GREASE_PENCIL_THICKNESS")
    weight.use_uniform_thickness, weight.thickness_factor = False, 1.15
    hue = obj.modifiers.new("Ink tint", "GREASE_PENCIL_TINT")
    hue.color, hue.factor = rgba(tint or color)[:3], 0.6 if tint else 0.0
    return obj


def soft_finish(scene, glow=0.22, soften=0.35, sharpen=0.12):
    """Compositor polish in order: Glare, Soften, Sharpen."""
    tree = bpy.data.node_groups.new("Soft_Illustration_Comp", "CompositorNodeTree")
    scene.compositing_node_group = tree
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    g = Graph("", tree)
    image = g.node("CompositorNodeRLayers", scene=scene).outputs["Image"]
    for kind, options in [
        ("Glare", {"Type": "Bloom", "Threshold": 0.8, "Strength": glow, "Size": 0.4}),
        ("Filter", {"Type": "Soften", "Factor": soften}),
        ("Filter", {"Type": "Box Sharpen", "Factor": sharpen}),
    ]:
        n = g.node("CompositorNode" + kind)
        g.put(n, "Image", image)
        for key, value in options.items():
            g.put(n, key, value)
        image = n.outputs[0]
    g.put(g.node("NodeGroupOutput"), 0, image)
    return tree


def cel(name, stops, gloss=None, mode="CONSTANT"):
    """Lit colour through a palette, with an optional hard painted highlight."""
    g = Graph(name)
    light = g.op("ShaderToRGB", {0: g.op("BsdfDiffuse", {0: (0.8, 0.8, 0.8, 1)})})
    color = g.ramp(light, stops, mode)
    if gloss:
        shine = g.op("ShaderToRGB", {0: g.op("BsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": 0.18})})
        color = g.mix(color, rgba(gloss), g.ramp(shine, [(0.55, "000000"), (0.7, "ffffff")]))
    return g.output(g.emit(color))


def decal(target, lines, material, along=(0, 0, -1), up=(0, 1, 0), lift=0.006):
    """Draw pen strokes on a mesh. Each line is (points, width, taper) in a flat frame facing `along`.

    The ribbons live in the target's own coordinates: give both objects the same `breathe` call and they move as one.
    """
    along = Vector(along).normalized()
    right = along.cross(Vector(up)).normalized()
    up = right.cross(along)
    verts, faces = [], []
    for points, width, taper in lines:
        hits = []
        for u, v in points:
            ok, spot, normal, _ = target.ray_cast(right * u + up * v - along * 5, along)
            if ok:
                hits.append((spot + normal * lift, normal))
        if len(hits) < 2:
            continue
        base = len(verts)
        for i, (spot, normal) in enumerate(hits):
            way = hits[min(i + 1, len(hits) - 1)][0] - hits[max(i - 1, 0)][0]
            t = i / (len(hits) - 1)
            side = way.cross(normal).normalized() * width / 2 * ((1 - taper) + taper * math.sin(math.pi * min(0.97, max(0.03, t))))
            verts += [spot - side, spot + side]
            if i:
                a = base + 2 * i
                faces.append((a - 2, a - 1, a + 1, a))
    mesh = bpy.data.meshes.new(target.name + " drawing")
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.matrix_world = target.matrix_world
    return obj


def arc(x, y, rx, ry, start, end, wander=0.0, seed=0, steps=22):
    """Points of a hand-drawn arc, in degrees."""
    out = []
    for i in range(steps):
        a = math.radians(start + (end - start) * i / (steps - 1))
        k = 1 + wander * noise.noise((i * 0.21, seed, 0.5))
        out.append((x + rx * k * math.cos(a), y + ry * k * math.sin(a)))
    return out


def fire_ring(radius=2.26, height=1.25, flare=0.62, frames=48, hold=2, palette=("f4452a", "ff8a3c", "ffd98a")):
    """A band of drawn flames around a round prop. It loops over `frames` and is redrawn every `hold` frames."""
    around, rings = 180, 16
    verts, faces, heights = [], [], []
    for i in range(rings + 1):
        v = i / rings
        for j in range(around):
            a = math.tau * j / around
            r = radius + flare * v
            verts.append((r * math.cos(a), r * math.sin(a), height * v))
            heights.append(v)
    for i in range(rings):
        for j in range(around):
            k = (j + 1) % around
            faces.append((i * around + j, i * around + k, (i + 1) * around + k, (i + 1) * around + j))
    mesh = bpy.data.meshes.new("Fire ring")
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    level = mesh.attributes.new("height", "FLOAT", "POINT")
    level.data.foreach_set("value", heights)
    obj = bpy.data.objects.new("Fire ring", mesh)
    bpy.context.scene.collection.objects.link(obj)
    g = Graph("Drawn fire")
    v = g.node("ShaderNodeAttribute", attribute_name="height").outputs["Fac"]
    spot = g.op("SeparateXYZ", {0: g.op("NewGeometry", output="Position")})
    clock = f"(floor((frame-1)/{hold})*{hold}%{frames})/{frames}"

    def tongues(scale, stretch, travel, detail):
        """Noise that climbs. Two copies one take apart cross-fade, so the last frame meets the first."""
        layers = []
        for late in (0, 1):
            climb = g.op("Value")
            climb.driver_add("default_value").driver.expression = f"({clock}-{late})*{travel}"
            place = g.op("CombineXYZ", {0: spot.node.outputs[0], 1: spot.node.outputs[1], 2: g.math("SUBTRACT", g.math("MULTIPLY", v, stretch), climb)})
            layers.append(g.op("TexNoise", {"Vector": place, "Scale": scale, "Detail": detail, "Roughness": 0.55}, 0))
        fade = g.op("Value")
        fade.driver_add("default_value").driver.expression = clock
        return g.op("Mix", {0: fade, 2: layers[0], 3: layers[1]}, 0)

    big, small = tongues(1.5, 0.55, 2.2, 1), tongues(4.6, 0.42, 1.5, 2)
    shape = g.math("ADD", g.math("MULTIPLY", g.math("SUBTRACT", big, 0.5), 2.6), g.math("MULTIPLY", g.math("SUBTRACT", small, 0.5), 1.5))
    heat = g.math("ADD", g.math("SUBTRACT", 1.02, g.math("MULTIPLY", v, 1.75)), shape)
    color = g.ramp(heat, [(0.0, palette[0]), (0.42, palette[1]), (0.8, palette[2])], "CONSTANT")
    mesh.materials.append(g.output(g.mask(g.emit(color, 1.12), g.math("GREATER_THAN", heat, 0.06))))
    return obj


def blob(name, radius, height, wobble, seed, material, around=160, rings=24):
    """A puddle with a wandering outline and an open rim, so the rim is a boundary edge."""
    verts, faces = [(0, 0, height)], []
    for i in range(1, rings + 1):
        t = i / rings
        for j in range(around):
            a = math.tau * j / around
            edge = 1 + wobble * noise.noise((1.5 * math.cos(a) + seed, 1.5 * math.sin(a), 0)) * 2
            r = radius * t * (1 + (edge - 1) * t * t)
            z = height * (1 - t**2.6) + 0.035 * math.sin(math.pi * min(1, max(0, (t - 0.72) / 0.28)))
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(around):
        k = (j + 1) % around
        faces.append((0, 1 + j, 1 + k))
        for i in range(rings - 1):
            faces.append((1 + i * around + j, 1 + (i + 1) * around + j, 1 + (i + 1) * around + k, 1 + i * around + k))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(material)
    return obj


def lathe(name, profile, material, around=144):
    """Turn (radius, height) pairs around Z."""
    verts = [(r * math.cos(math.tau * j / around), r * math.sin(math.tau * j / around), z) for r, z in profile for j in range(around)]
    faces = [
        (n * around + j, (n + 1) * around + j, (n + 1) * around + (j + 1) % around, n * around + (j + 1) % around)
        for n in range(len(profile) - 1)
        for j in range(around)
    ]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def ring_bubble():
    """An air bubble as a pen would draw it: a pale ring, a dot of light, nothing in the middle."""
    g = Graph("Bubble")
    edge = g.op("LayerWeight", {"Blend": 0.5}, "Facing")
    return g.output(g.mask(g.emit("fff3d6", 1.0), g.math("GREATER_THAN", edge, 0.62)))


# Eyes, brows and mouth of each egg, in yolk radii. (points, width)
FACES = {
    "smug": [([(-0.42, 0.10), (-0.30, 0.16), (-0.17, 0.09)], 0.07), ([(0.12, 0.09), (0.25, 0.16), (0.38, 0.10)], 0.07),
             ([(-0.46, 0.36), (-0.30, 0.44), (-0.16, 0.40)], 0.06), ([(-0.16, -0.20), (0.02, -0.29), (0.22, -0.22), (0.33, -0.10)], 0.07)],
    "worried": [([(-0.30, 0.12), (-0.28, 0.05)], 0.13), ([(0.26, 0.12), (0.28, 0.05)], 0.13), ([(-0.46, 0.27), (-0.32, 0.38), (-0.2, 0.42)], 0.06),
                ([(0.18, 0.42), (0.32, 0.38), (0.46, 0.27)], 0.06), ([(-0.2, -0.28), (-0.1, -0.2), (0.0, -0.28), (0.1, -0.2), (0.2, -0.28)], 0.06)],
    "happy": [([(-0.30, 0.14), (-0.29, 0.05)], 0.13), ([(0.24, 0.14), (0.25, 0.05)], 0.13),
              ([(-0.24, -0.12), (-0.13, -0.26), (0.0, -0.31), (0.13, -0.26), (0.23, -0.12)], 0.08)],
    "calm": [([(-0.28, 0.13), (-0.27, 0.05)], 0.12), ([(0.24, 0.13), (0.25, 0.05)], 0.12), ([(-0.12, -0.2), (0.02, -0.22), (0.15, -0.19)], 0.08)],
}


def smooth(points, steps=6):
    """A Catmull-Rom curve through a few points."""
    pts = [points[0], *points, points[-1]]
    out = []
    for a, b, c, d in zip(pts, pts[1:], pts[2:], pts[3:]):
        for i in range(steps):
            t = i / steps
            out.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t**3) for p, q, r, s in zip(a, b, c, d)))
    return [*out, points[-1]]


def build(variant="alive"):
    if variant not in ("alive", "still"):
        raise ValueError("Expected alive or still")
    scene = scene_setup("3b363b")
    scene.render.resolution_x, scene.render.resolution_y, scene.frame_end = 640, 640, 48
    scene.eevee.taa_render_samples = 24
    frames = scene.frame_end
    eye, aim = Vector((0, -5.2, 7.6)), Vector((-0.1, 0.3, 0))
    camera(eye, aim, 6.15)
    view = aim - eye
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    scene.collection.objects.link(sun)
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3.2, 0.0, (0.28, -0.88, 0.0)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    inked = bpy.data.collections.new("Inked")
    scene.collection.children.link(inked)

    iron = cel("Iron", [(0.0, "2a2224"), (0.42, "4d4340"), (0.86, "5f534c")])
    white = cel("Egg white", [(0.0, "9a7f8c"), (0.36, "fff0c9")])
    yolk = cel("Yolk", [(0.0, "c96a16"), (0.3, "fdb022")])
    pen, sketch, shine = flat("Pen", "2a1a1c"), flat("Sketch line", "a98577"), flat("Shine", "fffdf2")
    herb, metal = flat("Parsley", "66752f"), flat("Metal shine", "85776d")

    pan = lathe("Pan", [(0.001, 0), (1.98, 0), (2.08, 0.05), (2.24, 0.36), (2.32, 0.37), (2.32, 0.30), (2.14, -0.08), (0.001, -0.08)], iron)
    handle = geometry("cube", "Handle", (-3.35, -0.98, 0.28), iron, size=1)
    handle.scale, handle.rotation_euler.z = (2.3, 0.44, 0.14), 0.28
    round_off = handle.modifiers.new("Round", "BEVEL")
    round_off.width, round_off.segments = 0.09, 5
    reflections = [
        (smooth([(0.15, 1.78), (0.8, 1.62), (1.3, 1.3), (1.62, 0.9)]), 0.16, 0.95),
        (smooth([(1.72, 0.42), (1.84, 0.0), (1.8, -0.45)]), 0.09, 0.95),
        (smooth([(-1.5, -1.05), (-1.15, -1.42), (-0.7, -1.7)]), 0.07, 0.95),
        (smooth([(0.1, 0.55), (0.02, 0.0), (0.08, -0.5)]), 0.05, 0.95),
    ]
    decal(pan, reflections, metal, lift=0.01)

    shapes, moving = [], variant == "alive"
    solid = [pan, handle]
    bubble = ring_bubble()
    rng = random.Random(12)
    eggs = [("smug", -0.9, 0.62, 3.2, 0.10), ("worried", 0.82, 0.86, 8.6, -0.05), ("happy", -0.74, -0.92, 14.4, 0.06), ("calm", 0.92, -0.74, 21.7, -0.10)]
    for n, (mood, x, y, seed, tilt) in enumerate(eggs):
        egg = blob(f"Egg {mood}", 0.8, 0.085, 0.17, seed, white)
        egg.location = (x, y, 0.035)
        size = 0.36
        ball = geometry("uv_sphere", f"Yolk {mood}", (x + 0.05 * math.sin(seed), y + 0.06, 0.1), yolk, radius=size, segments=72, ring_count=40)
        for v in ball.data.vertices:
            v.co.z *= 0.74
        ball.data.shade_smooth()
        bpy.context.view_layer.update()
        off = Vector(ball.location) - Vector(egg.location)
        # Broken contour strokes around the yolk, as if the pen looked for the shape
        lines = []
        for k in range(9):
            r = 0.47 + 0.052 * (k % 6) + rng.uniform(-0.01, 0.01)
            start = rng.uniform(0, 360)
            lines.append((arc(off.x, off.y, r, r * 0.96, start, start + rng.uniform(30, 100), 0.05, seed + k), rng.uniform(0.014, 0.026), 0.9))
        for _ in range(7):
            a, r = rng.uniform(0, math.tau), rng.uniform(0.5, 0.74)
            px, py = r * math.cos(a), r * math.sin(a)
            lines.append(([(px, py), (px + 0.018, py + 0.008)], 0.02, 0.2))
        drawing = decal(egg, lines, sketch)
        greens = []
        for _ in range(7):
            a, r = rng.uniform(0, math.tau), rng.uniform(0.44, 0.7)
            px, py, turn = r * math.cos(a), r * math.sin(a), rng.uniform(0, math.tau)
            greens.append(([(px, py), (px + 0.03 * math.cos(turn), py + 0.03 * math.sin(turn)), (px + 0.055 * math.cos(turn + 0.5), py + 0.055 * math.sin(turn + 0.5))], 0.034, 0.6))
        leaves = decal(egg, greens, herb, lift=0.009)
        spin = lambda p: (size * (p[0] * math.cos(tilt) - p[1] * math.sin(tilt)), size * (p[0] * math.sin(tilt) + p[1] * math.cos(tilt)))  # noqa: E731
        face = decal(ball, [([spin(p) for p in smooth(points)], size * width, 0.35) for points, width in FACES[mood]], pen, view)
        glint = decal(ball, [([spin(p) for p in smooth([(-0.56, 0.36), (-0.5, 0.5), (-0.38, 0.6)])], size * 0.2, 0.75), ([spin((-0.62, 0.16)), spin((-0.62, 0.2))], size * 0.1, 0.2)], shine, view)
        if moving:
            swell = lambda co: min(1, (co.xy.length / 0.8) ** 2)  # noqa: E731
            for part in (egg, drawing, leaves):
                shapes += breathe(part, 0.05, "XYZ", 7, frames, 1.8, swell, seed)[: 3 if part is egg else 0]
            for part in (ball, face, glint):
                shapes += breathe(part, 0.03, "XYZ", 6, frames, 2.2, seed=seed + 5)[: 3 if part is ball else 0]
            # The bubbles sit on a twin that shares the mesh and its keys, so Line Art never inks them
            twin = bpy.data.objects.new(egg.name + " bubbles", egg.data)
            scene.collection.objects.link(twin)
            twin.location = egg.location + Vector((0, 0, -0.004))
            edge_scatter(twin, bubble, spacing=0.1, radius=0.055, spread=0.09, period=24.0, seed=n)
        solid += [egg, ball]
    for o in solid:
        for owner in list(o.users_collection):
            owner.objects.unlink(o)
        inked.objects.link(o)
    ring = fire_ring(frames=frames)
    ring.location.z = -0.14
    boil(inked, "2a1a1c", 0.017, 0.22 if moving else 0.0, 3)
    soft_finish(scene, 0.3, 0.2, 0.2)
    return {"variant": variant, "eggs": len(eggs), "shapeKeys": [k.name for k in shapes], "noiseCurves": len(shapes)}
