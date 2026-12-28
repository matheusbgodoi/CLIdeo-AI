"""An original gardener bust: distance-field sculpt, four-part eyes, curves hair, knitwear and a 360 degree stage."""

import functools
import math
import bpy
import numpy as np
import character_hygiene as hygiene
import character_shaders as looks
import groom
import turntable
from ink import Graph, cinema, rgba, use

NAME = "Nilo"
UNIT = 0.112  # metres per sculpt unit; the skull is about one unit in radius
BASE = np.array([0.0, 0.0, 1.5])
EYE, EYE_R = np.array([0.37, -0.68, 0.06]), 0.27


# A tiny signed-distance kit. P is (..., 3) in sculpt units: +X left of the face, -Y forward, +Z up.
def ball(p, c, r):
    r = np.broadcast_to(np.asarray(r, np.float32), 3)
    q = (p - np.asarray(c, np.float32)) / r
    n = np.sqrt((q * q).sum(-1))
    return (n - 1) * r.min() if np.ptp(r) == 0 else n * (n - 1) / np.maximum(np.sqrt(((q / r) ** 2).sum(-1)), 1e-6)


def tube(p, points, radii):
    out = np.full(p.shape[:-1], 9.0, np.float32)
    for a, b, ra, rb in zip(points, points[1:], radii, radii[1:]):
        a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
        h = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        d = p - a - h[..., None] * (b - a)
        out = np.minimum(out, np.sqrt((d * d).sum(-1)) - (ra + (rb - ra) * h))
    return out


def blend(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


def carve(a, b, k):
    return -blend(-a, b, k)


def mirror(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


def skull(p):
    q = mirror(p)
    d = ball(p, (0, 0.1, 0.24), (0.94, 0.98, 0.94))
    d = blend(d, ball(p, (0, -0.2, -0.38), (0.7, 0.66, 0.64)), 0.4)
    d = blend(d, ball(q, (0.4, -0.55, -0.36), 0.3), 0.3)
    d = blend(d, ball(p, (0, -0.62, -0.84), (0.22, 0.17, 0.16)), 0.28)
    return d


def surface(field, x, z, start=-2.0):
    """The front of a field at (x, z), marching backwards along Y."""
    y = start
    for _ in range(80):
        y += float(field(np.array([x, y, z], np.float32))) * 0.8
    return y


def smile(x):
    return -0.56 + 0.55 * x * x


@functools.cache
def mouth_line():
    return [(x, surface(skull, x, smile(x)) - 0.005, smile(x)) for x in np.linspace(-0.27, 0.27, 13)]


def head(p):
    q = mirror(p)
    d = skull(p)
    d = blend(d, ball(q, (0.34, -0.74, 0.42), (0.26, 0.07, 0.07)), 0.3)  # brow
    d = blend(d, tube(p, [(0, -0.86, 0.12), (0, -1.0, -0.13)], [0.05, 0.1]), 0.2)
    d = blend(d, ball(p, (0, -1.02, -0.17), (0.125, 0.12, 0.1)), 0.1)
    d = blend(d, ball(q, (0.1, -0.94, -0.2), (0.065, 0.07, 0.055)), 0.06)
    d = carve(d, ball(q, (0.055, -1.0, -0.275), (0.03, 0.045, 0.03)), 0.03)
    ear = ball(q, (0.97, 0.08, -0.06), (0.085, 0.2, 0.27))
    ear = carve(ear, ball(q, (1.06, 0.03, -0.04), (0.07, 0.11, 0.17)), 0.06)
    d = blend(d, ear, 0.09)
    d = blend(d, tube(p, [(0, 0.14, -0.6), (0, 0.2, -1.7)], [0.4, 0.44]), 0.22)
    line = mouth_line()
    front = line[6][1]
    d = blend(d, ball(p, (0, front + 0.02, -0.505), (0.2, 0.05, 0.04)), 0.07)
    d = blend(d, ball(p, (0, front + 0.02, -0.635), (0.17, 0.065, 0.05)), 0.08)
    d = carve(d, tube(p, line, [0.012] + [0.02] * 11 + [0.012]), 0.035)
    for x in (line[0], line[-1]):
        d = carve(d, ball(p, (x[0], x[1] - 0.01, x[2]), 0.03), 0.06)
    # Lids: a thin shell around the eyeball with an almond opening
    v = q - EYE.astype(np.float32)
    far = np.sqrt((v * v).sum(-1))
    lift = np.arctan2(v[..., 2], np.maximum(-v[..., 1], 1e-4))
    turn = np.arctan2(v[..., 0], np.maximum(-v[..., 1], 1e-4))
    almond = np.clip(1 - (turn / 1.02) ** 2, 0, 1) ** 0.6
    gap = EYE_R * np.minimum(lift + 0.5 * almond, 0.46 * almond - lift)
    gap = np.where(v[..., 1] < 0, gap, -0.3)
    d = carve(d, ball(q, EYE, EYE_R * 1.03), 0.02)
    shell = np.maximum(np.maximum(far - EYE_R * 1.17, EYE_R * 1.03 - far), gap)
    return np.maximum(blend(d, shell, 0.06), EYE_R * 1.03 - far)


def sweater(p):
    q = mirror(p)
    d = tube(q, [(0, 0.2, -1.35), (0, 0.24, -2.1), (1.05, 0.28, -2.4), (1.42, 0.26, -3.3)], [0.5, 0.74, 0.52, 0.36])
    d = blend(d, ball(p, (0, 0.2, -2.85), (1.12, 0.72, 0.9)), 0.35)
    ring = np.sqrt(p[..., 0] ** 2 + (p[..., 1] - 0.17) ** 2)
    for z, r, thick in [(-1.2, 0.5, 0.115), (-1.37, 0.55, 0.13)]:
        fold = np.sqrt((ring - r) ** 2 + (p[..., 2] - z + 0.1 * (p[..., 1] - 0.17) * -1) ** 2) - thick
        d = blend(d, fold, 0.05)
    d = np.maximum(d, -(np.maximum(ring - 0.46, -1.75 - p[..., 2])))
    return np.maximum(d, -2.95 - p[..., 2])


def mesh_from(name, field, low, high, step, materials=()):
    """Distance field to a quad mesh through OpenVDB, placed in metres."""
    import openvdb

    # Test coarse blocks first and evaluate the field in full only where the surface can pass
    side = 10
    counts = [int(math.ceil((b - a) / step / side)) for a, b in zip(low, high)]
    low = np.asarray(low, np.float32)
    blocks = np.stack(np.meshgrid(*map(np.arange, counts), indexing="ij"), -1).reshape(-1, 3)
    middle = field(low + (blocks + 0.5) * side * step)
    near = np.abs(middle) < side * step * 0.87 + 0.16
    values = np.empty([n * side for n in counts], np.float32)
    values.reshape(counts[0], side, counts[1], side, counts[2], side)[:] = middle.reshape(counts)[:, None, :, None, :, None]
    offsets = np.stack(np.meshgrid(*[np.arange(side)] * 3, indexing="ij"), -1).reshape(-1, 3)
    active = blocks[near]
    for start in range(0, len(active), 400):
        cells = (active[start : start + 400, None] * side + offsets).reshape(-1, 3)
        values[tuple(cells.T)] = field((low + cells * step).astype(np.float32))
    grid = openvdb.FloatGrid(9.0)
    grid.copyFromArray(values)
    points, quads = grid.convertToQuads(isovalue=0)
    points = (points * step + low) * UNIT + BASE
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.tolist(), [], quads.tolist())
    mesh.validate()
    mesh.shade_smooth()
    # Signed volume tells whether the faces look outward
    corner = np.array([points[q[:3]] for q in quads[::7]]) - points.mean(0)
    if np.einsum("ij,ij->i", corner[:, 0], np.cross(corner[:, 1], corner[:, 2])).sum() < 0:
        mesh.flip_normals()
    for m in materials:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    relax = obj.modifiers.new("Relax", "SMOOTH")
    relax.factor, relax.iterations = 0.5, 4
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier=relax.name)
    return obj


def local(obj):
    co = np.empty(len(obj.data.vertices) * 3, np.float32)
    obj.data.vertices.foreach_get("co", co)
    return (co.reshape(-1, 3) - BASE.astype(np.float32)) / UNIT


def layer(obj, name, values):
    data = obj.data.color_attributes.new(name, "FLOAT_COLOR", "POINT").data
    full = np.ones((len(values), 4), np.float32)
    full[:, :3] = values if values.ndim == 2 else values[:, None]
    data.foreach_set("color", full.ravel())


def paint_skin(obj):
    """Hand-placed colour zones, kept as attributes so the shader stays reusable."""
    p = local(obj)
    q = mirror(p)

    def spot(center, radius, soft=1.0):
        return np.clip(1 - np.linalg.norm((q - np.array(center)) / radius, axis=1), 0, 1) ** soft

    tone = np.tile(np.array(rgba("d6a080")[:3], np.float32), (len(p), 1))

    def tint(color, amount):
        nonlocal tone
        tone += np.clip(amount, 0, 1)[:, None] * (np.array(rgba(color)[:3], np.float32) - tone)

    line = np.array(mouth_line())
    away = np.linalg.norm(p[:, None] - line[None], axis=2).min(1)
    above = p[:, 2] - smile(p[:, 0])
    taper = np.clip(1 - (p[:, 0] / 0.27) ** 2, 0, 1) ** 0.5
    lips = np.clip((np.where(above > 0, 0.085, 0.125) * taper - np.abs(above)) / 0.02, 0, 1) * (p[:, 1] < -0.6) * (away < 0.2)
    tint("c4604a", 0.55 * spot((0.45, -0.75, -0.3), 0.42, 0.8))
    tint("b8513f", 0.6 * spot((0, -1.08, -0.17), 0.24, 0.7))
    tint("b34d3c", 0.55 * spot((1.02, 0.08, -0.05), 0.36, 0.7))
    tint("9c5140", 0.16 * spot(EYE + [0, -0.1, 0], 0.42, 0.6))
    rng = np.random.default_rng(5)
    for x, z in zip(rng.uniform(-0.62, 0.62, 46), rng.normal(-0.2, 0.09, 46)):
        dot = np.clip(1.6 - np.hypot(p[:, 0] - x, p[:, 2] - z) / rng.uniform(0.012, 0.02), 0, 1)
        tint("8a4a32", 0.5 * dot * (p[:, 1] < -0.45))
    tint("a8413c", 0.85 * lips)
    lash = np.abs(np.linalg.norm(q - EYE, axis=1) - EYE_R * 1.1) < 0.05
    v = q - EYE
    lift = np.arctan2(v[:, 2], np.maximum(-v[:, 1], 1e-4))
    turn = np.arctan2(v[:, 0], np.maximum(-v[:, 1], 1e-4))
    rim = 0.46 * np.clip(1 - (turn / 1.02) ** 2, 0, 1) ** 0.6
    line = np.clip(1 - np.abs(lift - rim - 0.03) / 0.09, 0, 1) * np.clip((0.95 - np.abs(turn)) / 0.25, 0, 1)
    tint("24120f", 1.3 * line * (lash & (v[:, 1] < -0.02)))
    layer(obj, "skin_tone", tone)
    layer(obj, "color_variation_mask", 1 - lips.astype(np.float32))


def lathe(name, profile, material, center, aim, uv_radius=None, around=96):
    """Turn (radius, forward) pairs around the view axis of an eye."""
    verts, faces = [], []
    for r, f in profile:
        for j in range(around):
            a = math.tau * j / around
            verts.append((r * math.cos(a), -f, r * math.sin(a)))
    for i in range(len(profile) - 1):
        for j in range(around):
            k = (j + 1) % around
            # Outward faces: a reversed cornea reads as glass turned inside out and paints black wedges by the iris
            faces.append((i * around + j, (i + 1) * around + j, (i + 1) * around + k, i * around + k))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material)
    if uv_radius:
        uv = mesh.uv_layers.new(name="Centred")
        for loop in mesh.loops:
            x, _, z = verts[loop.vertex_index]
            uv.data[loop.index].uv = (0.5 + x / uv_radius / 2, 0.5 + z / uv_radius / 2)
    from mathutils import Euler, Matrix

    where = Matrix.Translation(BASE + np.array(center) * UNIT) @ Euler(aim).to_matrix().to_4x4() @ Matrix.Scale(EYE_R * UNIT, 4)
    mesh.transform(where)
    mesh.shade_smooth()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def eyes(materials):
    """Sclera with a hole, a dished iris, a flat pupil and a separate cornea that casts no shadow."""
    made, edge = [], 0.68  # half angle of the iris
    r, f = math.sin(edge), math.cos(edge)
    arc = [(math.sin(a), math.cos(a)) for a in np.linspace(edge, math.pi, 40)]
    dish = [(r * t, f - 0.13 * (1 - t * t) ** 0.8) for t in np.linspace(1, 0.0, 14)]
    pupil = [(0.45 * r * t, f - 0.095) for t in (1, 0.5, 0)]
    bulge = [(1.02 * math.sin(a), 1.02 * math.cos(a) + 0.07 * math.cos(min(a / 1.5, 1) * math.pi / 2) ** 2) for a in np.linspace(0, math.pi, 72)]
    for side, label in ((1, "L"), (-1, "R")):
        center, aim = EYE * [side, 1, 1], (0.0, 0.0, side * 0.045)
        for part, profile, uv in [("Sclera", arc, None), ("Iris", dish, r), ("Pupil", pupil, None), ("Cornea", bulge, None)]:
            o = lathe(f"GEO_{NAME}_{part}_{label}", profile, materials[part], center, aim, uv)
            o.visible_shadow = part != "Cornea"
            made.append(o)
    return made


def scalp_mesh():
    """A hidden cap that only carries hair: UV mapped, slightly inside the head."""
    verts, faces, around, rings = [], [], 64, 26
    center, radii = np.array([0, 0.1, 0.24]), np.array([0.93, 0.97, 0.93])
    for i in range(rings + 1):
        for j in range(around):
            a = math.tau * j / around
            # Hairline: high on the forehead, over the ear, down to the nape
            front = max(0.0, -math.sin(a))
            edge = 1.98 - 0.98 * front**0.8 + 0.28 * max(0.0, math.sin(a)) - 0.12 * math.exp(-((math.cos(a) ** 2 - 1) ** 2) / 0.02)
            t = 0.02 + (edge - 0.02) * i / rings
            verts.append(((center + radii * [math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)]) * UNIT + BASE).tolist())
    for i in range(rings):
        for j in range(around):
            k = (j + 1) % around
            faces.append((i * around + j, (i + 1) * around + j, (i + 1) * around + k, i * around + k))
    mesh = bpy.data.meshes.new(f"GEO_{NAME}_Scalp")
    mesh.from_pydata(verts, [], faces)
    uv = mesh.uv_layers.new(name="Scalp")
    for loop in mesh.loops:
        i, j = divmod(loop.vertex_index, around)
        a, r = math.tau * j / around, 0.02 + 0.47 * i / rings
        uv.data[loop.index].uv = (0.5 + r * math.cos(a), 0.5 + r * math.sin(a))
    obj = bpy.data.objects.new(f"GEO_{NAME}_Scalp", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.hide_render = True
    return obj


def hair(scalp, material, master, count=420):
    rng = np.random.default_rng(3)
    faces = scalp.data.polygons
    areas = np.array([f.area for f in faces])
    picks = rng.choice(len(faces), count, p=areas / areas.sum())
    roots, normals = [], []
    for index in picks:
        c = [np.array(scalp.data.vertices[v].co) for v in faces[index].vertices]
        a, b = rng.random(2)
        roots.append((c[0] * (1 - a) + c[1] * a) * (1 - b) + (c[3] * (1 - a) + c[2] * a) * b)
        normals.append(np.array(faces[index].normal))
    roots, normals = np.array(roots, np.float32), np.array(normals, np.float32)
    middle = BASE + np.array([0, 0.1, 0.24]) * UNIT
    crown = BASE + np.array([0.12, 0.5, 1.15]) * UNIT

    def direction(p, t):
        out = p - middle
        out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-6)
        away = p - crown  # everything leaves a crown swirl, sweeps to one side, then follows gravity and the skull
        away -= (away * out).sum(1, keepdims=True) * out
        away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-6)
        swirl = np.cross(out, away)
        front = np.clip(-(p[:, 1:2] - middle[1]) / (0.9 * UNIT), 0, 1)
        d = away + 0.35 * swirl + front * np.array([0.75, 0.1, 0.55 * (1 - 1.6 * t)]) + np.array([0, 0, -0.35 * t])
        return d + out * (0.12 - 0.25 * t)

    height_ = (roots[:, 2] - middle[2]) / UNIT
    length = UNIT * np.clip(0.62 + 0.42 * height_, 0.3, 1.1)
    guides = groom.flow(roots, normals, direction, length, 11, 0.9, 0.22, 9)
    return groom.grow(f"CURV_{NAME}_Hair", scalp, guides, material, master, density=150000.0, clump=0.62, second_clump=0.5, radius=0.00026, flyaway_noise=0.005, flyaways=0.12)


def brows(material):
    """Two tapered strokes that follow the forehead."""
    made = []
    for side, label in ((1, "L"), (-1, "R")):
        xs = np.linspace(0.14, 0.66, 9)
        points = [(side * x, surface(head, x, 0.5 + 0.09 * math.sin((x - 0.02) * 4.4)) - 0.015, 0.5 + 0.09 * math.sin((x - 0.02) * 4.4)) for x in xs]
        radii = [0.035, 0.052, 0.056, 0.055, 0.05, 0.043, 0.034, 0.024, 0.012]
        low, high = np.min(points, 0) - 0.1, np.max(points, 0) + 0.1
        made.append(mesh_from(f"GEO_{NAME}_Brow_{label}", lambda p, a=points, r=radii: tube(p, a, r), low, high, 0.012, (material,)))
    return made


def knit(name, color, dark):
    """Fabric with a sculpted rib plus a fine weave, joined by the combined-normals group."""
    g = Graph(name)
    at = g.op("TexCoord", output="Object")
    x, y, z = [g.op("SeparateXYZ", {0: at}, n) for n in range(3)]
    angle = g.math("ARCTAN2", y, x)
    rib = g.math("SINE", g.math("MULTIPLY", angle, 64))
    row = g.math("SINE", g.math("ADD", g.math("MULTIPLY", z, 1500), g.math("MULTIPLY", g.math("ABSOLUTE", rib), 2.2)))
    big = g.op("Bump", {"Strength": 0.6, "Distance": 0.0016, "Height": rib})
    fine = g.op("Bump", {"Strength": 0.55, "Distance": 0.0007, "Height": row})
    joined = use(g, looks.combine_normals_group(), {"Sculpt Normal": big, "Detail Normal": fine}).outputs[0]
    tone = g.mix(rgba(color), rgba(dark), g.op("MapRange", {"Value": rib, "From Min": 0.2, "From Max": -1.0}))
    return g.output(g.op("BsdfPrincipled", {"Base Color": tone, "Roughness": 0.85, "Normal": joined, "Sheen Weight": 0.5, "Sheen Roughness": 0.4}))


def build(variant="final"):
    if variant not in ("final", "clay"):
        raise ValueError("Expected final or clay")
    scene, device = cinema(samples=48, frames=50)
    sets = hygiene.collections(NAME)
    body = mesh_from(f"GEO_{NAME}_Head", head, (-1.25, -1.3, -1.75), (1.25, 1.25, 1.3), 0.018)
    paint_skin(body)
    looks.bake_cavity(body)
    body.data.materials.append(looks.skin(f"{NAME}_Skin"))
    top = mesh_from(f"GEO_{NAME}_Sweater", sweater, (-2.0, -0.9, -3.0), (2.0, 1.25, -0.95), 0.024, (knit(f"{NAME}_Knit", "d8963a", "8a4f1d"),))
    # Hide skin under the collar instead of fighting it: a group, then Mask with the group inverted
    under = body.vertex_groups.new(name="under_clothes")
    under.add([int(v) for v in np.flatnonzero(local(body)[:, 2] < -1.45)], 1.0, "REPLACE")
    mask = body.modifiers.new("Hide under clothes", "MASK")
    mask.vertex_group, mask.invert_vertex_group = under.name, True
    globes = eyes(looks.eye(f"{NAME}_Eye", iris_color="3f8a72", inner_color="d6b45a"))
    strands = looks.hair(f"{NAME}_Hair", "5a2f1c")
    dark = Graph(f"{NAME}_Brow")
    brow = brows(dark.output(dark.op("BsdfPrincipled", {"Base Color": rgba("3b1d12"), "Roughness": 0.6})))
    scalp = scalp_mesh()
    control = bpy.data.objects.new(f"CTL_{NAME}_Hair", None)
    scene.collection.objects.link(control)
    curls = hair(scalp, strands, control)
    hygiene.place(sets["Model"], body, *globes, *brow)
    hygiene.place(sets["Clothes"], top)
    hygiene.place(sets["Hair_Scalp"], scalp, curls)
    hygiene.place(sets["Rig"], control)
    center = (BASE + np.array([0, 0.05, -0.55]) * UNIT).tolist()
    stage = turntable.studio(center, 0.4, 48, "3f5b66", floor=BASE[2] - 3.1 * UNIT)
    hygiene.place(sets["Lights"], *stage["lights"], *stage["cameras"], stage["pivot"])
    hygiene.place(sets["Backdrop"], stage["backdrop"])
    if variant == "clay":
        g = Graph("Clay")
        clay = g.output(g.op("BsdfPrincipled", {"Base Color": rgba("b9b2ac"), "Roughness": 0.6}))
        for o in [body, top, *globes, *brow]:
            o.data.materials.clear()
            o.data.materials.append(clay)
            o.hide_render = "Cornea" in o.name
        curls.hide_render = True
    bpy.context.view_layer.update()
    drawn = curls.evaluated_get(bpy.context.evaluated_depsgraph_get()).evaluated_geometry()  # keep a reference: it owns the curves
    strands_drawn = len(drawn.curves.curves) if drawn.curves else 0
    if not strands_drawn:
        raise RuntimeError("The groom produced no strands")
    problems = hygiene.audit(NAME)
    if problems:
        raise RuntimeError("; ".join(problems))
    return {
        "device": device, "variant": variant, "skinVertices": len(body.data.vertices), "strands": strands_drawn,
        "rimSkipsBackdrop": stage["lights"][2].light_linking.receiver_collection.collection_objects[0].light_linking.link_state,
        "cameras": [m.camera.name for m in scene.timeline_markers], "hygiene": problems,
    }
