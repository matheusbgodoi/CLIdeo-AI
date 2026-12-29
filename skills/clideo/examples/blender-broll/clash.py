"""Which parts pass through each other? Triangle overlap (BVH) between every pair of parts, on any frames of a scene.

  blender -b scene.blend --python clash.py -- 430            one frame
  blender -b scene.blend --python clash.py -- 300-428:4,480  ranges with a step

A part is every object under (or equal to) an ancestor with the custom property `part` (a name). Two optional scene
properties, JSON lists: `clash_seats`, pairs of object-name prefixes that are meant to touch (a plug and its socket),
and `clash_skip`, prefixes to leave out (surface-mounted dust, effects). Exit code 1 when an undeclared overlap is found.
Overlap means triangles crossing: a part wholly inside another one is not reported.
"""
import bpy, sys, json
import numpy as np
from mathutils.bvhtree import BVHTree

frames = []
for p in sys.argv[sys.argv.index('--') + 1].split(','):
    rng, _, step = p.partition(':'); a, _, b = rng.partition('-'); frames += range(int(a), int(b or a) + 1, int(step or 1))
sc = bpy.context.scene
seats = json.loads(sc.get('clash_seats', '[]')); skip = tuple(json.loads(sc.get('clash_skip', '[]')))
def part(o):
    while o:
        if 'part' in o: return o['part']
        o = o.parent
def seated(a, b): return any((a.startswith(x) and b.startswith(y)) or (b.startswith(x) and a.startswith(y)) for x, y in seats)
objs = [(o, part(o)) for o in sc.objects if o.type in {'MESH', 'CURVE'} and not (skip and o.name.startswith(skip))]
objs = [(o, p) for o, p in objs if p]; found = {}
for f in frames:
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); groups = {}
    for o, p in objs:
        if o.hide_render: continue
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        if me is None or not me.polygons: continue
        me.calc_loop_triangles(); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); M = np.array(ev.matrix_world)
        t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
        groups.setdefault(p, []).append((o.name.split('.')[0], co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3], t.reshape(-1, 3))); ev.to_mesh_clear()
    trees = {}
    for p, items in groups.items():
        V, F, own, n = [], [], [], 0
        for i, (_, co, t) in enumerate(items): V.append(co); F.append(t + n); own += [i] * len(t); n += len(co)
        V = np.concatenate(V); trees[p] = (V.min(0), V.max(0), BVHTree.FromPolygons(V.tolist(), np.concatenate(F).tolist()), own, [i[0] for i in items])
    names = sorted(trees)
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            A, B = trees[a], trees[b]
            if (A[0] > B[1]).any() or (B[0] > A[1]).any(): continue
            for x, y in A[2].overlap(B[2]):
                pair = (A[4][A[3][x]], B[4][B[3][y]])
                if not seated(*pair): found.setdefault((a, b, *pair), set()).add(f)
for (a, b, x, y), fs in sorted(found.items(), key=lambda k: -len(k[1])): print(f'CLASH {a} / {b}: {x} through {y}, frames {min(fs)}-{max(fs)} ({len(fs)} checked)')
print(f'CLASH {len(found)} undeclared overlaps in {len(frames)} frames, {len(objs)} objects')
sys.exit(1 if found else 0)
