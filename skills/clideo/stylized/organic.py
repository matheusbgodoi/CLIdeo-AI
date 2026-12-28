"""Life without a rig: noise-driven shape keys, soft lattices, edge particles, scatter and boiling ink.

Every helper works on your own objects. `build` fries an egg with them.
"""

import math
import random
import bpy
from mathutils import Vector, noise
from curves import channels
from ink import Graph, area, camera, geometry, rgba, scene_setup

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


def cel(name, stops, gloss=None, mode="EASE"):
    """Lit colour through a palette, with an optional hard painted highlight."""
    g = Graph(name)
    light = g.op("ShaderToRGB", {0: g.op("BsdfDiffuse", {0: (0.8, 0.8, 0.8, 1)})})
    color = g.ramp(light, stops, mode)
    if gloss:
        shine = g.op("ShaderToRGB", {0: g.op("BsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": 0.18})})
        color = g.mix(color, rgba(gloss), g.ramp(shine, [(0.55, "000000"), (0.7, "ffffff")]))
    return g.output(g.emit(color))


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


def build(variant="alive"):
    if variant not in ("alive", "still"):
        raise ValueError("Expected alive or still")
    scene = scene_setup("f2b56b")
    scene.render.resolution_x, scene.render.resolution_y, scene.frame_end = 640, 640, 48
    scene.eevee.taa_render_samples = 16
    camera((0, -4.6, 4.9), (0.2, 0.02, 0.05), 4.1)
    area((-3, 2.2, 5), 260).data.size = 1.4
    frames = scene.frame_end
    table = cel("Table", [(0.0, "c9753f"), (0.35, "eaa35c"), (1, "f6bd74")])
    iron = cel("Iron", [(0.0, "1c2036"), (0.25, "2d3552"), (1, "4a5679")], "9fb4d8")
    geometry("plane", "Table", (0, 0, -0.16), table, size=40)
    pan = geometry("cylinder", "Pan", (0, 0, -0.06), iron, vertices=128, radius=1.62, depth=0.16)
    pan.modifiers.new("Soft edge", "BEVEL").width = 0.05
    rim = geometry("torus", "Rim", (0, 0, 0.08), iron, major_radius=1.6, minor_radius=0.075, major_segments=128)
    handle = geometry("cube", "Handle", (2.35, 0.55, 0.1), iron, size=1)
    handle.scale, handle.rotation_euler.z = (1.7, 0.3, 0.12), 0.23
    bevel = handle.modifiers.new("Round", "BEVEL")
    bevel.width, bevel.segments = 0.14, 6
    for o in (pan, rim, handle):
        o.data.shade_smooth()
    white = cel("Egg white", [(0.0, "b98fae"), (0.3, "e6c3c6"), (0.62, "fff3e2"), (1, "ffffff")])
    yolk = cel("Yolk", [(0.0, "c85a1c"), (0.2, "f08c1e"), (0.5, "ffb52a"), (1, "ffd35a")], "fff6d0")
    oil = cel("Oil", [(0.0, "a4622a"), (0.3, "e0a045"), (1, "ffd98a")], "fffbe4")
    egg = blob("Egg", 1.02, 0.1, 0.42, 3.2, white)
    egg.location = (-0.12, 0.02, 0.06)
    dome = geometry("uv_sphere", "Yolk", (-0.02, 0.1, 0.13), yolk, radius=0.4, segments=96, ring_count=48)
    for v in dome.data.vertices:
        v.co.z *= 0.62
    dome.data.shade_smooth()
    shapes = []
    if variant == "alive":
        shapes += breathe(egg, 0.075, "XYZ", 7, frames, 1.8, lambda co: min(1, (co.xy.length / 0.9) ** 2))
        shapes += breathe(dome, 0.035, "XYZ", 6, frames, 2.2, seed=NOISE_SEED + 5)
        edge_scatter(egg, oil, spacing=0.045, radius=0.05, spread=0.07, period=24.0)
        edge_scatter(egg, white, spacing=0.09, radius=0.034, spread=0.05, period=16.0, seed=9)
    soft_finish(scene)
    return {"variant": variant, "shapeKeys": [k.name for k in shapes], "noiseCurves": len(shapes)}
