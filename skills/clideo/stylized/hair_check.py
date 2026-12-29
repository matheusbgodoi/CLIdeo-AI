"""Does the hair grow on the head, does it cover it, and does everything stay attached? Run it before anyone looks.

blender -b FILE.blend -P hair_check.py -- HAIR OUT --head MESH [--attach A,B] [--scalp GROUP] [--frames 1,12,24] [--cut layered]

HAIR is one Curves object or several, joined by commas. MESH is the skin the hair grows on. --attach names what hangs on
the head, such as an earring: the origin of each object must be the point where it is fixed. --scalp names a vertex
group that must be covered; without it the scalp is what the roots surround, which takes in the ears when tied hair goes
round them: name the group then. A patch where the hair lies much flatter
than on the rest of the head looks shaved: it fails too, unless --cut layered says the haircut wants that. Exit code 1
when something fails.
"""

import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

LIMITS = dict(unrooted=0.02, bare=0.01, loose=0.03, drift=0.015, thin=0.65)  # shares; loose and drift of the head's height, thin of the usual depth


def tree(points):
    t = KDTree(len(points))
    for i, p in enumerate(points):
        t.insert(p, i)
    t.balance()
    return t


def strands(names, graph):
    """Roots, a cloud of points along every strand, and each strand's group."""
    roots, cloud, group = [], [], []
    for name in names:
        o = bpy.data.objects.get(name)
        if not o or o.type != "CURVES":
            raise ValueError(f"No Curves object named {name}")
        shown = o.evaluated_get(graph).evaluated_geometry()  # keep it: it owns the curves
        data = shown.curves
        p = np.empty(len(data.points) * 3)
        data.attributes["position"].data.foreach_get("vector", p)
        m = np.array(o.matrix_world)
        p = p.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        n = np.empty(len(data.curves), int)
        data.curves.foreach_get("points_length", n)
        roots.append(p[np.r_[0, np.cumsum(n)[:-1]]])
        cloud.append(p)
        g = np.zeros(len(n), int)
        if "group" in data.attributes:
            data.attributes["group"].data.foreach_get("value", g)
        group.append(g)
    return np.concatenate(roots), np.concatenate(cloud), np.concatenate(group)


def skin(head, graph):
    e = head.evaluated_get(graph)
    mesh = e.to_mesh()
    v = np.array([head.matrix_world @ p.co for p in mesh.vertices])
    found = BVHTree.FromPolygons([Vector(p) for p in v], [tuple(f.vertices) for f in mesh.polygons])
    e.to_mesh_clear()
    return v, found


def surrounded(points, roots, reach):
    """Points with roots on every side: the hairline is the edge of this region, and a hole inside it stays part of it."""
    near = tree(roots)
    normals = points - points.mean(0)  # outwards from the head: lids and ears have folds that point anywhere
    normals /= np.linalg.norm(normals, axis=1, keepdims=True) + 1e-9
    inside = np.zeros(len(points), bool)
    for i, (p, n) in enumerate(zip(points, normals)):
        hits = near.find_range(p, reach)
        if len(hits) < 8:
            continue
        a = np.cross(n, [1, 0, 0] if abs(n[0]) < 0.9 else [0, 1, 0])
        a /= np.linalg.norm(a) + 1e-9
        d = roots[[h[1] for h in hits]] - p
        turn = np.sort(np.arctan2(d @ np.cross(n, a), d @ a))
        inside[i] = np.max(np.diff(np.r_[turn, turn[0] + 2 * np.pi])) < np.radians(120)
    return inside


def main(hair, out, *flags):
    opts = dict(zip(flags[::2], flags[1::2]))
    head = bpy.data.objects.get(opts.get("--head", ""))
    if not head or head.type != "MESH":
        raise ValueError("Name the skin mesh with --head")
    scene = bpy.context.scene
    frames = [int(f) for f in opts["--frames"].split(",")] if "--frames" in opts else [int(f) for f in np.unique(np.linspace(scene.frame_start, scene.frame_end, 9).round())]
    scene.frame_set(frames[0])
    graph = bpy.context.evaluated_depsgraph_get()
    v, surface = skin(head, graph)
    roots, cloud, group = strands(hair.split(","), graph)
    rng = np.random.default_rng(0)
    sample = lambda a, k: a[rng.choice(len(a), min(len(a), k), replace=False)]
    tall = head_height(v)
    top = np.where(v[:, 2] > v[:, 2].max() - tall)[0]  # the head without neck and shoulders
    v = v[top]
    faults, report = [], dict(mode="hair-check", height=tall, frames=frames)

    grown = sample(roots[group != 2], 6000)
    far = np.array([surface.find_nearest(p)[3] for p in grown])
    report["unrooted"] = float((far > 0.03 * tall).mean())
    if report["unrooted"] > LIMITS["unrooted"]:
        faults.append(f"{report['unrooted']:.0%} of the strands do not start on the head")

    pick = rng.choice(len(v), min(len(v), 9000), replace=False)
    if "--scalp" in opts:
        g = head.vertex_groups[opts["--scalp"]].index
        scalp = np.array([any(w.group == g and w.weight > 0.5 for w in head.data.vertices[top[i]].groups) for i in pick])
    else:
        scalp = surrounded(v[pick], grown[far < 0.03 * tall], 0.30 * tall)
    points = v[pick][scalp]
    covered = tree(sample(cloud, 250000))
    gap = np.array([covered.find(p)[2] for p in points])
    bare = gap > 0.05 * tall
    report["bare"] = float(bare.mean()) if len(bare) else 1.0
    if report["bare"] > LIMITS["bare"]:
        where = points[gap.argmax()] if len(points) else v.mean(0)
        report["bareAt"] = [round(float(c), 4) for c in where]
        faults.append(f"{report['bare']:.0%} of the scalp has no hair over it, worst at {report['bareAt']}")

    report["depth"], report["thinnest"], flat = depth(points, sample(cloud[cloud[:, 2] > v[:, 2].min()], 120000), surface, v, tall)
    if flat and opts.get("--cut") != "layered":
        report["thinAt"] = flat
        faults.append(f"the hair looks shaved {flat}: it lies at {report['thinnest']:.0%} of the depth it has elsewhere")

    report["attached"] = {}
    names = [a for a in opts.get("--attach", "").split(",") if a]
    away = {a: [] for a in names}
    for f in frames if names else []:
        scene.frame_set(f)
        _, moving = skin(head, bpy.context.evaluated_depsgraph_get())
        for a in names:
            away[a].append(moving.find_nearest(bpy.data.objects[a].matrix_world.translation)[3] / tall)
    for a, d in away.items():
        report["attached"][a] = dict(distance=max(d), drift=max(d) - min(d))
        if max(d) > LIMITS["loose"] or max(d) - min(d) > LIMITS["drift"]:
            faults.append(f"{a} is not fixed to the head: up to {max(d):.1%} of its height away, drifting {max(d) - min(d):.1%}")
    report["faults"] = faults
    out = Path(out)
    out.mkdir(parents=True)
    (out / "report.json").write_text(json.dumps(report, indent=2))
    print("CLIDEO_STYLE", json.dumps(report))
    if faults:
        sys.exit("HAIR CHECK: " + "; ".join(faults))


def depth(scalp, cloud, surface, v, tall):
    """How deep the hair lies on each part of the scalp. Hair that only covers the skin passes for hair in a count, not in a picture."""
    if len(scalp) < 50:
        return 0.0, 1.0, None
    foot, high = np.empty_like(cloud), np.empty(len(cloud))
    for i, p in enumerate(cloud):
        hit = surface.find_nearest(p)
        foot[i], high[i] = hit[0], hit[3]
    under = tree(foot)
    deep = np.array([np.percentile([high[h[1]] for h in under.find_range(p, 0.07 * tall)] or [0], 90) for p in scalp]) / tall
    usual, middle = float(np.median(deep)), v.mean(0)
    side = np.degrees(np.arctan2(scalp[:, 0] - middle[0], middle[1] - scalp[:, 1]))  # 0 in front, 90 on her left
    level = (scalp[:, 2] - v[:, 2].min()) / tall
    names = [("in front", -45), ("on the left side", 45), ("at the back", 135), ("on the right side", 225)]
    parts = []
    for name, start in names:
        for turn in (start, start + 45):  # each quarter in two halves
            for where, low, up in ((", low", 0, 0.6), (", halfway up", 0.6, 0.8), (", near the top", 0.8, 1.01)):
                part = ((side - turn) % 360 < 45) & (level >= low) & (level < up)
                if part.sum() >= 20:
                    parts.append((float(np.median(deep[part])) / max(usual, 1e-9), name + where))
    least = min(parts, default=(1.0, None))
    return usual, least[0], least[1] if least[0] < LIMITS["thin"] else None


def head_height(v):
    """A skin mesh often carries the neck and shoulders too: go down from the top until the part is as tall as it is wide."""
    top = v[:, 2].max()
    for h in np.linspace(0.02, 1, 99) * np.ptp(v[:, 2]):
        part = v[v[:, 2] >= top - h]
        if len(part) > 8 and h >= 0.98 * max(np.ptp(part[:, 0]), np.ptp(part[:, 1])):
            return float(h)
    return float(np.ptp(v[:, 2]))


if __name__ == "__main__":
    main(*sys.argv[sys.argv.index("--") + 1 :])
