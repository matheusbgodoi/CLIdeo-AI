"""Texture-free brushwork for EEVEE: a Manhattan Voronoi whose edges smear along one diagonal."""

import math
import random
import bpy
import organic
from mathutils import Vector, noise
from curves import channels
from ink import Graph, camera, close, group, rgba, scene_setup, use


def voronoi_group():
    """Blurry_Manhattan_Voronoi: Position and Color of a chiselled cell pattern with flat-brush edges."""
    name = "Blurry_Manhattan_Voronoi"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    g, i = group(
        name,
        [("Vector", (0.0, 0.0, 0.0)), ("Scale", 3.0), ("Warp", 0.12), ("Warp Scale", 1.6), ("Smear", 0.16), ("Smear Scale", 160.0)],
        ("Position", "Color"),
    )

    def push(vector, offset, amount):
        scaled = g.op("VectorMath", {0: offset}, operation="SCALE")
        g.put(scaled.node, "Scale", amount)
        return g.op("VectorMath", {0: vector, 1: scaled}, operation="ADD")

    # 1. Low frequency, low amplitude, three independent axes: bends the ruled lines
    bend = g.op("TexNoise", {"Vector": i["Vector"], "Scale": i["Warp Scale"], "Detail": 1}, "Color")
    bent = push(i["Vector"], g.op("VectorMath", {0: bend, 1: (0.5, 0.5, 0.5)}, operation="SUBTRACT"), i["Warp"])
    # 2. Very high frequency through the scalar output. One number moves X, Y and Z together, so the scatter runs
    #    along (1,1,1): edges across that axis go soft, edges parallel to it stay sharp
    grain = g.op("TexNoise", {"Vector": i["Vector"], "Scale": i["Smear Scale"], "Detail": 0}, 0)
    smeared = push(bent, g.math("SUBTRACT", grain, 0.5), i["Smear"])
    cells = g.node("ShaderNodeTexVoronoi", distance="MANHATTAN")
    g.put(cells, "Vector", smeared)
    g.put(cells, "Scale", i["Scale"])
    return close(g, cells.outputs["Position"], cells.outputs["Color"])


def breakup_group():
    """Fresnel_Edge_Breakup: tears the silhouette open where the surface turns away."""
    name = "Fresnel_Edge_Breakup"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    g, i = group(name, [("Shader", None), ("Amount", 0.6), ("Noise Scale", 5.0), ("IOR", 1.45)])
    rim = g.ramp(g.op("Fresnel", {"IOR": i["IOR"]}), [(0.16, "000000"), (0.5, "ffffff")])
    marks = g.op("TexNoise", {"Vector": g.op("TexCoord", output="Object"), "Scale": i["Noise Scale"], "Detail": 3, "Roughness": 0.7})
    torn = g.math("MULTIPLY", rim, g.ramp(marks, [(0.44, "000000"), (0.56, "ffffff")]))
    return close(g, g.op("MixShader", {0: g.math("MULTIPLY", torn, i["Amount"]), 1: i["Shader"], 2: g.op("BsdfTransparent")}))


def paint(name, palette, scale=2.2, relief=0.55, second=0.3, breakup=0.8, smear=0.16, ground=False, fade=None, span=(0.06, 0.7)):
    """Light falls on Voronoi-tilted normals, a second pattern shifts it, a palette ramp turns it into colour.

    `ground=True` reads flat world coordinates: a plane and everything scattered on it share one painted picture.
    `fade=(axis, low, high, amount)` leans the tone along a world axis, the way a gouache wash runs from cool to warm.
    `span` is the light range the palette covers.
    """
    g = Graph(name)
    if ground:
        flat = g.op("VectorMath", {0: g.op("NewGeometry", output="Position"), 1: (1, 1, 0)}, operation="MULTIPLY")
        place, normal = flat, g.op("CombineXYZ", {2: 1.0})
    else:
        coord = g.node("ShaderNodeTexCoord")
        place, normal = coord.outputs["Object"], g.op("NewGeometry", output="Normal")
    tree = voronoi_group()
    first = use(g, tree, {"Vector": place, "Scale": scale, "Smear": smear})
    # The cell centre minus the shaded point: a direction that is constant enough to read as one stroke
    lean = g.op("VectorMath", {0: first.outputs["Position"], 1: place}, operation="SUBTRACT")
    lean = g.op("VectorMath", {0: lean}, operation="SCALE")
    g.put(lean.node, "Scale", relief * scale)
    tilted = g.op("VectorMath", {0: g.op("VectorMath", {0: normal, 1: lean}, operation="ADD")}, operation="NORMALIZE")
    lit = g.op("ShaderToRGB", {0: g.op("BsdfDiffuse", {0: (0.8, 0.8, 0.8, 1), "Normal": tilted})})
    other = use(g, tree, {"Vector": place, "Scale": scale * 2.3, "Smear": smear * 0.6})
    tone = g.mix(lit, g.op("RGBToBW", {0: other.outputs["Color"]}), second)
    if fade:
        axis, low, high, amount = fade
        along = g.op("SeparateXYZ", {0: g.op("NewGeometry", output="Position")}, "XYZ".index(axis))
        tone = g.mix(tone, g.op("MapRange", {"Value": along, "From Min": low, "From Max": high}), amount)
    last = len(palette) - 1
    color = g.ramp(tone, [(span[0] + (span[1] - span[0]) * n / last, c) for n, c in enumerate(palette)])
    shader = g.emit(color)
    if breakup:
        shader = use(g, breakup_group(), {"Shader": shader, "Amount": breakup}).outputs[0]
    return g.output(shader)


def into(collection, *objects):
    for o in objects:
        for owner in list(o.users_collection):
            owner.objects.unlink(o)
        collection.objects.link(o)


def chamfer(obj, width=0.05, segments=3):
    """A light bevel: flat faces give Fresnel nothing to turn on."""
    obj.data.shade_smooth()
    m = obj.modifiers.new("Painted chamfer", "BEVEL")
    m.width, m.segments, m.limit_method, m.harden_normals = width, segments, "ANGLE", True


def shape(name, verts, faces, material, collection=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def hill(x, y):
    """Height of the ground, shared by the mesh and everything that stands on it."""
    return 0.55 * math.exp(-((x + 0.2) ** 2) / 9 - ((y - 1.4) ** 2) / 5) - 0.02 * max(0, -y - 1) ** 2


def meadow(material, size=7.5, cells=60):
    verts, faces = [], []
    for j in range(cells + 1):
        for i in range(cells + 1):
            x, y = size * (2 * i / cells - 1), size * (2 * j / cells - 1)
            verts.append((x, y, hill(x, y) + 0.05 * noise.noise((x * 0.8, y * 0.8, 3))))
            if i < cells and j < cells:
                n = j * (cells + 1) + i
                faces.append((n, n + 1, n + cells + 2, n + cells + 1))
    return shape("Meadow", verts, faces, material)


def palm(x, y, tall, lean, bark, leaf, seed, frames):
    """A curved faceted trunk and a crown of folded fronds. The crown sways on noise curves."""
    rng = random.Random(seed)
    base = Vector((x, y, hill(x, y) - 0.05))
    line = [base + Vector((lean * (t / 8) ** 1.8, 0.1 * math.sin(seed + t * 0.5), tall * t / 8)) for t in range(9)]
    verts, faces = [], []
    for n, spot in enumerate(line):
        r = (0.17 - 0.09 * n / 8) * tall / 2.3 * (1.35 if n == 0 else 1) * (1.07 if n % 2 else 0.97)
        verts += [spot + Vector((r * math.cos(math.tau * j / 8), r * math.sin(math.tau * j / 8), 0)) for j in range(8)]
        if n:
            faces += [((n - 1) * 8 + j, (n - 1) * 8 + (j + 1) % 8, n * 8 + (j + 1) % 8, n * 8 + j) for j in range(8)]
    trunk = shape("Trunk", verts, faces, bark)
    verts, faces = [], []
    for ring, (count, rise, length) in enumerate([(8, 0.18, 1.2), (6, 0.62, 0.92)]):
        for k in range(count):
            turn = math.tau * (k + 0.5 * ring) / count + rng.uniform(-0.2, 0.2)
            reach = length * rng.uniform(0.85, 1.1) * tall / 2.3
            way, side = Vector((math.cos(turn), math.sin(turn), 0)), Vector((-math.sin(turn), math.cos(turn), 0))
            first = len(verts)
            for n in range(8):
                t = n / 7
                spine = way * reach * t + Vector((0, 0, reach * (rise * 1.5 * t - (0.62 + rise * 0.9) * t * t)))
                wide = 0.2 * reach * math.sin(math.pi * min(1, 0.1 + 0.9 * t)) ** 0.75 * (1.12 if n % 2 else 0.86)
                fold = Vector((0, 0, -wide * 0.55))
                verts += [spine - side * wide + fold, spine, spine + side * wide + fold]
                if n:
                    a = first + 3 * n
                    faces += [(a - 3, a - 2, a + 1, a), (a - 2, a - 1, a + 2, a + 1)]
    crown = shape("Crown", verts, faces, leaf)
    crown.location = line[-1]
    organic.breathe(crown, 0.11, "XYZ", 13, frames, 1.0, lambda co: min(1.4, co.length), seed=seed * 3.1)
    return trunk, crown


def pebble_folk(name, body, head, collection, seed, frames, height=0.3):
    """A small bean of a figure with a round head. It already leans and bobs, so it can be scattered."""
    around, half = 12, [(0.0, 0.0), (0.2, 0.0), (0.27, 0.12), (0.25, 0.34), (0.17, 0.55), (0.1, 0.62)]
    ball = [(0.001 if n in (0, 8) else 0.165 * math.sin(math.pi * n / 8), 0.79 - 0.18 * math.cos(math.pi * n / 8)) for n in range(9)]
    verts, faces = [], []
    for profile in (half, ball):
        base = len(verts)
        verts += [(r * height * math.cos(math.tau * k / around), r * height * math.sin(math.tau * k / around), z * height) for r, z in profile for k in range(around)]
        faces += [(base + n * around + k, base + n * around + (k + 1) % around, base + (n + 1) * around + (k + 1) % around, base + (n + 1) * around + k) for n in range(len(profile) - 1) for k in range(around)]
    obj = shape(name, verts, faces, body, collection)
    obj.data.materials.append(head)
    for p in obj.data.polygons[(len(half) - 1) * around :]:
        p.material_index = 1
    obj.shape_key_add(name="Basis", from_mix=False)
    for n, (label, move) in enumerate([("Lean", lambda co: Vector((0.5 * co.z, 0, 0))), ("Hop", lambda co: Vector((0, 0, 0.22 * co.z)))]):
        key = obj.shape_key_add(name=label, from_mix=False)
        key.slider_min, key.slider_max, key.value = -1, 1, 0
        for v, target in zip(obj.data.vertices, key.data):
            target.co = v.co + move(v.co)
        organic.noisy(key, "value", 8 + 2 * n, 1.8, seed * 9.1 + 31 * n, frames=frames)
    return obj


def build(variant="paint"):
    if variant not in ("paint", "plain"):
        raise ValueError("Expected paint or plain")
    scene = scene_setup("eef2b4")
    scene.render.resolution_x, scene.render.resolution_y, scene.frame_end = 640, 640, 48
    scene.eevee.taa_render_samples = 32
    frames = scene.frame_end
    cam = camera((0.9, -8.6, 3.5), (0.05, 0.6, 1.05), None)
    cam.data.lens = 47
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    scene.collection.objects.link(sun)
    sun.data.energy, sun.data.angle, sun.rotation_euler = 2.9, 0.1, (-0.5, -0.72, 0.0)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.2
    folk = bpy.data.collections.new("Folk")
    scene.collection.children.link(folk)

    def look(name, palette, **options):
        if variant == "plain":
            g = Graph(name)
            return g.output(g.op("BsdfPrincipled", {"Base Color": rgba(palette[len(palette) // 2]), "Roughness": 0.8}))
        return paint(name, palette, **options)

    grass = look("Grass", ["1c5f8c", "2b8a92", "5fb173", "bcd95f", "eef08c"], scale=0.75, breakup=0, ground=True, second=0.26, smear=0.34, fade=("Y", 3.6, -4.2, 0.42), span=(0.1, 0.78))
    bark = look("Trunk", ["47206f", "7a2f86", "b8508c", "f08a8a"], scale=2.0, relief=0.7, second=0.3, smear=0.22, breakup=0.3, span=(0.04, 0.52))
    leaf = look("Frond", ["16507f", "1f8a86", "4fae5e", "b9d64a", "f4ef7c"], scale=1.5, relief=0.75, second=0.36, smear=0.26, breakup=0.5, fade=("Z", 1.4, 3.8, 0.16), span=(0.06, 0.74))
    sky = look("Paper sky", ["b8da6e", "d8e88a", "f3f1b8", "fff8ea", "fffdf8"], scale=0.42, relief=0.3, second=0.3, smear=0.5, breakup=0, fade=("Z", 7.5, 0.3, 0.75), span=(0.1, 0.72))
    cloths = [look(f"Cloth {n}", c, scale=1.6, relief=0.2, second=0.32, smear=0.25, breakup=0.0, span=(0.05, 0.7)) for n, c in enumerate([["a03a9c", "ee5f9e", "ff9fb4"], ["c9543a", "ff8f3f", "ffd06a"], ["2a6fd0", "3fb9ea", "a4eef2"]])]
    skins = [look(f"Folk {n}", c, scale=5, relief=0.3, second=0.2, smear=0.06, breakup=0.25, span=(0.03, 0.55)) for n, c in enumerate([["1d3fae", "2f7de0", "7cc6f5"], ["c23f35", "ff7a35", "ffc07a"], ["1f8f8c", "63cf9b", "d5f5b0"], ["d0862c", "ffcf52", "fff2b0"]])]

    ground = meadow(grass)
    # The backdrop is a curved sheet of paper that the light washes over
    wall, faces = [], []
    for i in range(25):
        a = math.radians(200 - 220 * i / 24)
        wall += [(8.2 * math.cos(a), 1.0 + 6.4 * math.sin(a), z) for z in (-1.5, 1.5, 4.5, 8.0)]
        if i:
            faces += [(4 * i - 4 + k, 4 * i + k, 4 * i + 1 + k, 4 * i - 3 + k) for k in range(3)]
    shape("Paper sky", wall, faces, sky)
    trees = [(-1.55, 0.55, 2.75, -0.45), (-0.75, 1.5, 3.2, 0.12), (0.2, 0.95, 2.5, 0.4), (2.05, 0.9, 2.95, 0.42), (2.75, 2.3, 2.3, -0.12), (-3.3, 2.9, 2.2, -0.3), (1.15, 4.2, 2.0, 0.15)]
    for n, (x, y, tall, lean) in enumerate(trees):
        palm(x, y, tall, lean, bark, leaf, n + 2, frames)
    spots = [(-1.7, -1.15, 0.95, 0.62, 0.3, 0), (1.55, -0.55, 0.9, 0.6, -0.35, 1), (0.05, -2.45, 1.0, 0.62, -0.12, 2)]
    for n, (x, y, w, d, turn, c) in enumerate(spots):
        verts, faces = [], []
        for j in range(9):
            for i in range(9):
                u, v = w * (i / 8 - 0.5) * 1.35, d * (j / 8 - 0.5) * 1.35
                px, py = x + u * math.cos(turn) - v * math.sin(turn), y + u * math.sin(turn) + v * math.cos(turn)
                verts.append((px, py, hill(px, py) + 0.05 + 0.015 * noise.noise((px * 3, py * 3, n))))
                if i < 8 and j < 8:
                    faces.append((j * 9 + i, j * 9 + i + 1, j * 9 + i + 10, j * 9 + i + 9))
        shape(f"Cloth {n}", verts, faces, cloths[c])
    people = [pebble_folk(f"Folk {n}", skins[n % 4], skins[(n * 3 + 1) % 4], folk, n, frames, 0.32 + 0.04 * (n % 3)) for n in range(8)]
    bpy.context.view_layer.update()
    trunks = [(x, y) for x, y, *_ in trees]
    clear = lambda p: abs(p.x) > 3.4 or not -3.1 < p.y < 2.6 or min(math.hypot(p.x - a, p.y - b) for a, b in trunks) < 0.34  # noqa: E731
    crowd = organic.scatter(ground, people, 58, seed=11, clear=clear, scale=(0.7, 1.15))
    organic.soft_finish(scene, 0.42, 0.45, 0.1)
    noisy = sum(any(m.type == "NOISE" for m in c.modifiers) for k in bpy.data.shape_keys for c in channels(k))
    return {"variant": variant, "palms": len(trees), "folk": len(crowd), "noiseCurves": noisy}
