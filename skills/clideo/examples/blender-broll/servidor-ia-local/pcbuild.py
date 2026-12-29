"""
"Meu servidor de IA local", second edition: a real gaming PC, part by part, for a transparent b-roll.

Story (30 fps, 22 s, the beats of the first edition plus the power-on): the RTX 3090 arrives -> exploded view -> focus on the
GPU die and the GDDR6X -> closes, fans spin, LEDs on -> the build assembles on the beats (motherboard, CPU, SSD,
RAM, PSU and every cable to its own header, liquid cooler, graphics card, case fans, aquarium case) -> the button is
pressed, energy runs along the cables and the copper tracks, the LEDs fill, the fans move air -> a 360 degree turn.

Parts, measured on photos and manuals and modelled here (no downloaded model, no photo used as a texture; the marks
are vector contours):
ZOTAC RTX 3090 Trinity, Ryzen 7 7800X3D, TUF Gaming A620M-Plus WiFi, 2x16 GB FURY Beast RGB DDR5, NVMe M.2 2280,
EVGA SuperNOVA 1000 G6, DeepCool LE360, six PCYES Sangue Frio 120 mm ARGB fans, dual-chamber aquarium case. Product names belong to their owners.

  blender -b --factory-startup --python pcbuild.py -- HDRI.exr OUT.blend [--preview]

Units: metres. World: Z up. Case axes: X back(-) -> front(+), Y side glass(-) -> motherboard tray(+).
"""
import bpy, bmesh, math, random, sys, os
import numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:]
HDRI, OUT = argv[0], argv[1]
PREVIEW = '--preview' in argv
FPS, N = 30, 660
rnd = random.Random(7)
MM = 0.001
RAD90 = math.radians(90)

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
sc = bpy.context.scene
sc.render.fps = FPS; sc.frame_start, sc.frame_end = 1, N

# ================================================================== materials
def mat(name, base=(0.5, 0.5, 0.5), metal=0.0, rough=0.5, coat=0.0, coat_rough=0.08, aniso=0.0, trans=0.0, ior=1.45,
        emit=None, emit_str=0.0, spec=0.5, grain=None, vary=0.0, spun=False):
    """Principled material. grain = (kind, cells per metre, bump height in metres): 'cast', 'brushed' or 'mould'.
    vary = how much a large soft noise moves the roughness, so no surface reflects like a perfect CG plane."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    for k, v in (('Base Color', (*base, 1)), ('Metallic', metal), ('Roughness', rough), ('Coat Weight', coat),
                 ('Coat Roughness', coat_rough), ('Anisotropic', aniso), ('Transmission Weight', trans), ('IOR', ior),
                 ('Specular IOR Level', spec)):
        b.inputs[k].default_value = v
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = emit_str
    tc = nt.nodes.new('ShaderNodeTexCoord') if (grain or vary) else None
    if vary:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 55; n.inputs['Detail'].default_value = 8
        n.inputs['Roughness'].default_value = 0.65
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = 0.3; r.inputs['From Max'].default_value = 0.7
        r.inputs['To Min'].default_value = max(0.02, rough - vary); r.inputs['To Max'].default_value = min(1, rough + vary)
        nt.links.new(n.outputs['Fac'], r.inputs['Value']); nt.links.new(r.outputs['Result'], b.inputs['Roughness'])
    if grain:
        kind, freq, height = grain
        mp = nt.nodes.new('ShaderNodeMapping'); nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        mp.inputs['Scale'].default_value = (freq * 0.015, freq, freq) if kind == 'brushed' else (freq,) * 3
        if kind == 'mould':
            t = nt.nodes.new('ShaderNodeTexVoronoi'); t.feature = 'SMOOTH_F1'; t.inputs['Smoothness'].default_value = 0.6
            out = t.outputs['Distance']
        else:
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Detail'].default_value = 4; out = t.outputs['Fac']
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.6; bu.inputs['Distance'].default_value = height
        nt.links.new(out, bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    if spun:
        tg = nt.nodes.new('ShaderNodeTangent'); tg.direction_type = 'RADIAL'; tg.axis = 'Z'
        nt.links.new(tg.outputs['Tangent'], b.inputs['Tangent'])
    return m

def nmath(nt, op, *args):
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op
    for i, v in enumerate(args):
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]
def value(nt, name, v=0.0):
    n = nt.nodes.new('ShaderNodeValue'); n.name = n.label = name; n.outputs[0].default_value = v; return n.outputs[0]

M_BLACK = mat('black_plastic', (0.016, 0.016, 0.017), rough=0.46, grain=('mould', 2600, 3e-5), vary=0.06)
M_CONN = mat('connector_nylon', (0.012, 0.012, 0.013), rough=0.38, vary=0.05)
M_CREAM = mat('connector_cream', (0.72, 0.64, 0.46), rough=0.4)
M_WHITE = mat('connector_white', (0.78, 0.78, 0.76), rough=0.4)
M_SHROUD = mat('shroud_graphite', (0.062, 0.062, 0.067), metal=0.85, rough=0.38, grain=('cast', 5200, 1.6e-5), vary=0.05)
M_SHROUD2 = mat('shroud_black', (0.011, 0.011, 0.012), rough=0.4, grain=('cast', 5200, 1.6e-5), vary=0.05)
M_BACKPLATE = mat('powder_black', (0.014, 0.014, 0.015), metal=0.2, rough=0.44, grain=('cast', 4200, 2.4e-5), vary=0.05)
M_GUN = mat('gunmetal', (0.12, 0.122, 0.13), metal=1, rough=0.32, aniso=0.5, grain=('brushed', 5000, 6e-6), vary=0.05)
M_ALU = mat('alu_fin', (0.80, 0.80, 0.80), metal=1, rough=0.25, vary=0.06)
M_ALU_CAN = mat('alu_can', (0.86, 0.86, 0.87), metal=1, rough=0.26, vary=0.04)
M_ANOD = mat('anodised_black', (0.028, 0.028, 0.031), metal=0.9, rough=0.36, aniso=0.3, grain=('brushed', 5200, 5e-6), vary=0.05)
M_NICKEL = mat('nickel', (0.70, 0.67, 0.62), metal=1, rough=0.2, vary=0.06)
M_FRAME = mat('stiffener', (0.74, 0.72, 0.66), metal=1, rough=0.36, grain=('cast', 9000, 6e-6), vary=0.05)
M_IHS = mat('ihs', (0.76, 0.75, 0.73), metal=1, rough=0.24, aniso=0.35, grain=('brushed', 6000, 4e-6), vary=0.05)
M_COPPER = mat('copper', (0.92, 0.49, 0.33), metal=1, rough=0.24, vary=0.05)
M_GOLD = mat('gold', (1.0, 0.72, 0.29), metal=1, rough=0.2, vary=0.05)
M_STEEL = mat('steel', (0.58, 0.58, 0.59), metal=1, rough=0.27, grain=('brushed', 4000, 5e-6), vary=0.07)
M_TIN = mat('tin', (0.72, 0.72, 0.71), metal=1, rough=0.3)
M_EPOXY = mat('chip_epoxy', (0.017, 0.0175, 0.019), rough=0.5, grain=('cast', 9000, 8e-6), vary=0.07)
M_FERRITE = mat('ferrite', (0.013, 0.013, 0.014), rough=0.42, grain=('mould', 3600, 6e-5), vary=0.08)
M_GREYCHOKE = mat('choke_grey', (0.30, 0.29, 0.28), metal=0.6, rough=0.45, grain=('cast', 7000, 1.5e-5))
M_MLCC = mat('mlcc', (0.30, 0.235, 0.17), rough=0.4)
M_RES = mat('resistor', (0.015, 0.015, 0.016), rough=0.3)
M_SILK = mat('silkscreen', (0.72, 0.72, 0.70), rough=0.55)
M_LASER = mat('laser_mark', (0.16, 0.16, 0.165), rough=0.6)
M_INK_GREY = mat('ink_grey', (0.34, 0.35, 0.36), metal=0.4, rough=0.42)
M_INK_WHITE = mat('ink_white', (0.80, 0.81, 0.82), rough=0.4)
M_ORANGE = mat('tuf_orange', (0.95, 0.33, 0.02), rough=0.42)
M_RED = mat('cap_red', (0.62, 0.012, 0.02), rough=0.35)
M_BLUE = mat('cap_blue', (0.02, 0.26, 0.62), rough=0.35)
M_PAD = mat('thermal_pad', (0.20, 0.205, 0.22), rough=0.85, grain=('cast', 1500, 5e-5))
M_RUBBER = mat('rubber', (0.012, 0.012, 0.012), rough=0.7, grain=('cast', 3500, 2e-5))
M_LABEL = mat('paper_label', (0.80, 0.80, 0.79), rough=0.5)
M_GLASS = mat('tempered_glass', (0.78, 0.80, 0.80), rough=0.0, trans=1.0, ior=1.52)      # lightly smoked
M_GLASSEDGE = mat('glass_edge', (0.03, 0.085, 0.075), rough=0.12, coat=1.0, coat_rough=0.05); M_FRIT = mat('ceramic_frit', (0.006, 0.006, 0.0065), rough=0.30)
def clear_shadows(m):
    """without caustics a refracting pane blocks every lamp: for shadow and diffuse rays the glass is simply not there."""
    nt = m.node_tree; out = nt.nodes['Material Output']; b = nt.nodes['Principled BSDF']; lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (0.80, 0.82, 0.82, 1)
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(nmath(nt, 'MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray']), mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
M_SMOKE = mat('dark_glass', (0.02, 0.02, 0.022), rough=0.05, coat=1.0, coat_rough=0.02)
clear_shadows(M_GLASS)
M_BLADE = mat('gpu_blade', (0.010, 0.010, 0.011), rough=0.24, grain=('cast', 2600, 1.4e-5), vary=0.05)
M_BLADE2 = mat('fan_blade', (0.013, 0.013, 0.014), rough=0.36, grain=('cast', 2600, 1.6e-5), vary=0.05)
M_SPUN = mat('spun_black', (0.05, 0.05, 0.055), metal=1, rough=0.26, aniso=0.85, spun=True)
M_SPUNRIM = mat('spun_rim', (0.45, 0.45, 0.47), metal=1, rough=0.18)

def die_material():
    """bare silicon: a dark blue mirror with the fine polishing scratches that show only in a moving highlight."""
    m = mat('silicon_die', (0.035, 0.06, 0.17), metal=0.92, rough=0.09)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord')
    prev = None
    for k, ang in enumerate((38, 41, -52)):
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.radians(ang))
        mp.inputs['Scale'].default_value = (60, 9000, 1)
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Detail'].default_value = 2
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = (0.35, 0.3, 0.15)[k]; bu.inputs['Distance'].default_value = 4e-6
        nt.links.new(n.outputs['Fac'], bu.inputs['Height'])
        if prev: nt.links.new(prev.outputs['Normal'], bu.inputs['Normal'])
        prev = bu
    nt.links.new(prev.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Thin Film Thickness'].default_value = 420; b.inputs['Thin Film IOR'].default_value = 1.6
    return m
M_DIE = die_material()

def braid_material(name='braid', base=(0.012, 0.012, 0.013), along=900, around=26, height=2.2e-4):
    """woven sleeve on a curve: two crossed waves in the curve's own UV (u along, v around)."""
    m = mat(name, base, rough=0.55); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['UV'], sx.inputs[0])
    def math_node(op, a, c):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    u = math_node('MULTIPLY', sx.outputs[0], along * math.pi); v = math_node('MULTIPLY', sx.outputs[1], around * math.pi)
    s1 = math_node('ABSOLUTE', math_node('SINE', math_node('ADD', u, v), None), None)
    s2 = math_node('ABSOLUTE', math_node('SINE', math_node('SUBTRACT', u, v), None), None)
    h = math_node('MAXIMUM', s1, s2)
    bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.9; bu.inputs['Distance'].default_value = height
    nt.links.new(h, bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = 0.8; r.inputs['To Max'].default_value = 0.42
    nt.links.new(h, r.inputs['Value']); nt.links.new(r.outputs['Result'], b.inputs['Roughness'])
    return m

# ================================================================== geometry helpers
def link(o, parent=None):
    sc.collection.objects.link(o)
    if parent: o.parent = parent
    return o

def empty(name, loc=(0, 0, 0), parent=None, rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); e.location = loc; e.rotation_euler = rot; e.empty_display_size = 0.02
    return link(e, parent)

def finish(name, bm, mats, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, seg=2, smooth=True, angle=35):
    """bmesh -> object with auto-smooth normals and an optional real bevel (every edge must catch light)."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return finish_me(name, me, mats, parent, loc, rot, bevel, seg, smooth, angle)

def finish_me(name, me, mats, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, seg=2, smooth=True, angle=35):
    o = bpy.data.objects.new(name, me)
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]): me.materials.append(m)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(angle))
    if bevel:
        bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = bevel; bv.segments = seg; bv.limit_method = 'ANGLE'
        bv.angle_limit = math.radians(28); bv.harden_normals = True
    o.location = loc; o.rotation_euler = rot
    return link(o, parent)

def add_box(bm, c, s, mi=0, rz=0.0, taper=0.0):
    """box at c with size s; taper shrinks the +Z face (moulded parts are never perfect boxes)."""
    vs = []
    ca, sa = math.cos(rz), math.sin(rz)
    for z in (-0.5, 0.5):
        k = 1 - taper * (z + 0.5)
        for x, y in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
            px, py = x * s[0] * k, y * s[1] * k
            vs.append(bm.verts.new((c[0] + px * ca - py * sa, c[1] + px * sa + py * ca, c[2] + z * s[2])))
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([vs[i] for i in f]).material_index = mi

def add_lathe(bm, prof, seg=48, mi=0, c=(0, 0, 0), caps=True, arc=None):
    """revolve [(r, z), ...] about Z; mi can be a list with one material per band."""
    rings = []
    for r, z in prof:
        rings.append([bm.verts.new((c[0] + r * math.cos(2 * math.pi * i / seg), c[1] + r * math.sin(2 * math.pi * i / seg), c[2] + z))
                      for i in range(seg)])
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            f = bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
            f.material_index = mi[k] if isinstance(mi, (list, tuple)) else mi
    if caps:
        for ring, m_i in ((rings[0], 0), (rings[-1], -1)):
            f = bm.faces.new(ring); f.material_index = mi[m_i] if isinstance(mi, (list, tuple)) else mi

def add_prism(bm, pts, z0, z1, mi=0, inset=0.0):
    """extrude a convex or concave polygon in XY from z0 to z1; inset scales the top about its centre."""
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    a = [bm.verts.new((x, y, z0)) for x, y in pts]
    b = [bm.verts.new((cx + (x - cx) * (1 - inset), cy + (y - cy) * (1 - inset), z1)) for x, y in pts]
    n = len(pts)
    bm.faces.new(a[::-1]).material_index = mi; bm.faces.new(b).material_index = mi
    for i in range(n):
        j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i])).material_index = mi

def box(name, size, loc, material, parent=None, bevel=0.0005, rot=(0, 0, 0), seg=2, taper=0.0):
    bm = bmesh.new(); add_box(bm, (0, 0, 0), size, taper=taper)
    return finish(name, bm, material, parent, loc, rot, bevel, seg)

def boxes(name, items, material, parent=None, bevel=0.0003, loc=(0, 0, 0), rot=(0, 0, 0), seg=2):
    """many boxes in one mesh: (cx, cy, cz, sx, sy, sz[, rz])."""
    bm = bmesh.new()
    for it in items: add_box(bm, it[:3], it[3:6], rz=it[6] if len(it) > 6 else 0.0)
    return finish(name, bm, material, parent, loc, rot, bevel, seg)

def lathe(name, prof, mats, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg=64, mi=0, caps=True, bevel=0.0):
    bm = bmesh.new(); add_lathe(bm, prof, seg, mi, caps=caps)
    return finish(name, bm, mats, parent, loc, rot, bevel)

def ring_prof(r_out, r_in, z0, z1, ch=0.0004):
    return [(r_out - ch, z0), (r_out, z0 + ch), (r_out, z1 - ch), (r_out - ch, z1), (r_in + ch, z1), (r_in, z1 - ch), (r_in, z0 + ch),
            (r_in + ch, z0), (r_out - ch, z0)]

def ring(name, r_out, r_in, z0, z1, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), seg=96, ch=0.0004):
    return lathe(name, ring_prof(r_out, r_in, z0, z1, ch), material, parent, loc, rot, seg, caps=False)

def circle_pts(cx, cy, r, n=48, a0=0.0):
    return [(cx + r * math.cos(a0 + 2 * math.pi * i / n), cy + r * math.sin(a0 + 2 * math.pi * i / n)) for i in range(n)]

def rrect(cx, cy, w, h, r, n=6):
    pts = []
    for qx, qy, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            pts.append((cx + qx * (w / 2 - r) + r * math.cos(t), cy + qy * (h / 2 - r) + r * math.sin(t)))
    return pts

def thick_line(pts, w):
    """polyline -> closed outline of width w (mitred), for slots and stripes."""
    L, R = [], []
    for i, p in enumerate(pts):
        a = Vector(pts[max(0, i - 1)]); b = Vector(pts[min(len(pts) - 1, i + 1)]); p = Vector(p)
        d0 = (p - a).normalized() if i > 0 else (b - p).normalized()
        d1 = (b - p).normalized() if i < len(pts) - 1 else d0
        n0 = Vector((-d0.y, d0.x)); n1 = Vector((-d1.y, d1.x)); m = (n0 + n1).normalized(); k = w / 2 / max(0.4, m.dot(n0))
        L.append(tuple(p + m * k)); R.append(tuple(p - m * k))
    return L + R[::-1]

def plate(name, outline, holes, thick, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0003):
    """a sheet with any number of cut-outs and a real bevelled edge (a filled 2D curve, turned into a mesh)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = max(1e-6, thick / 2 - bevel); cu.bevel_depth = bevel; cu.bevel_resolution = 1; cu.offset = -bevel
    for pts in [outline] + list(holes):
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for p, c in zip(sp.points, pts): p.co = (c[0], c[1], 0, 1)
    tmp = bpy.data.objects.new(name + '_c', cu); sc.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu); me.materials.clear()
    return finish_me(name, me, material, parent, loc, rot, 0, smooth=True, angle=30)

FONT = bpy.data.fonts.load(os.path.join(bpy.utils.system_resource('DATAFILES', path='fonts'), 'Inter.woff2'))
MONO = bpy.data.fonts.load(os.path.join(bpy.utils.system_resource('DATAFILES', path='fonts'), 'DejaVuSansMono.woff2'))
def text(name, s, size, loc, material, parent=None, rot=(0, 0, 0), bold=0.0, shear=0.0, sx=1.0, align='CENTER', depth=2e-5, font=None, spacing=1.0, line=1.0):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.font = font or FONT; cu.offset = bold * size
    cu.shear = shear; cu.align_x = align; cu.align_y = 'CENTER'; cu.extrude = depth; cu.space_character = spacing; cu.space_line = line
    cu.resolution_u = 4; cu.materials.append(material)
    o = bpy.data.objects.new(name, cu); o.location = loc; o.rotation_euler = rot; o.scale = (sx, 1, 1)
    return link(o, parent)

def wire(name, pts, r, material, parent=None, res=3, handles='AUTO', order=12):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res; cu.resolution_u = order
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for p, c in zip(sp.bezier_points, pts):
        p.co = c; p.handle_left_type = p.handle_right_type = handles
    cu.materials.append(material)
    return link(bpy.data.objects.new(name, cu), parent)

def template(build, mats, bevel=0.0, seg=1):
    """build one small component once, with its bevel applied -> (verts, faces, material index, smooth, mats)."""
    bm = bmesh.new(); build(bm); o = finish('tmpl', bm, mats, None, bevel=bevel, seg=seg)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
    faces = [tuple(p.vertices) for p in me.polygons]; mi = [p.material_index for p in me.polygons]
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return co.reshape(-1, 3), faces, mi, mats

def scatter(name, tmpl, places, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), angle=40):
    """one mesh with a copy of the template at every (x, y, z, rot_z[, scale])."""
    if not places: return None
    co, faces, mi, mats = tmpl; nv = len(co); V, F, M = [], [], []
    for k, p in enumerate(places):
        a = p[3] if len(p) > 3 else 0.0; s = p[4] if len(p) > 4 else 1.0; ca, sa = math.cos(a), math.sin(a)
        v = co * s; V.append(np.stack([v[:, 0] * ca - v[:, 1] * sa + p[0], v[:, 0] * sa + v[:, 1] * ca + p[1], v[:, 2] + p[2]], 1))
        F.extend([tuple(i + k * nv for i in f) for f in faces]); M.extend(mi)
    me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(V).tolist(), [], F); me.polygons.foreach_set('material_index', M)
    return finish_me(name, me, mats, parent, loc, rot, angle=angle)

def boolean_cut(o, cutters):
    for i, c in enumerate(cutters):
        m = o.modifiers.new(f'cut{i}', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); old = o.data; mats = list(old.materials); o.data = me; bpy.data.meshes.remove(old)
    me.materials.clear(); [me.materials.append(m) for m in mats]
    me.polygons.foreach_set('material_index', [0] * len(me.polygons))
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(30))
    for c in cutters: bpy.data.objects.remove(c)
    return o

# ================================================================== printed circuit boards
GLYPHS = {k: bytes.fromhex(v) for k, v in zip('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_-.+/', (
    '3E5149453E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503 3649494936 064949291E 7E1111117E '
    '7F49494936 3E41414122 7F4141221C 7F49494941 7F09090901 3E4149497A 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 '
    '7F020C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 4649494931 01017F0101 3F4040403F 1F2040201F 3F4038403F '
    '6314081463 0708700807 6151494543 4040404040 0808080808 0060600000 08083E0808 2010080402').split())}

class Board:
    """Draws a circuit board in metres into three masks: R copper under the solder mask, G silkscreen, B bare metal."""
    def __init__(self, x0, y0, w, h, px):
        self.x0, self.y0, self.w, self.h = x0, y0, w, h; self.W = px; self.s = px / w; self.H = int(round(h * self.s))
        self.a = np.zeros((3, self.H, self.W), np.float32)
    def _blend(self, l, x0, y0, d):
        H, W = d.shape; X0, Y0 = max(0, x0), max(0, y0); X1, Y1 = min(self.W, x0 + W), min(self.H, y0 + H)
        if X1 <= X0 or Y1 <= Y0: return
        t = self.a[l, Y0:Y1, X0:X1]; np.maximum(t, d[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0], out=t)
    def line(self, l, pts, w, v=1.0):
        hw = w * self.s / 2
        for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
            ax, bx = (ax - self.x0) * self.s, (bx - self.x0) * self.s; ay, by = (ay - self.y0) * self.s, (by - self.y0) * self.s
            x0, x1 = int(min(ax, bx) - hw - 2), int(max(ax, bx) + hw + 3); y0, y1 = int(min(ay, by) - hw - 2), int(max(ay, by) + hw + 3)
            Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32); X += 0.5; Y += 0.5
            dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy + 1e-9; t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1)
            self._blend(l, x0, y0, np.clip(hw + 0.5 - np.hypot(X - ax - t * dx, Y - ay - t * dy), 0, 1) * v)
    def disc(self, l, x, y, r, v=1.0, r_in=0.0):
        X0, Y0, R = (x - self.x0) * self.s, (y - self.y0) * self.s, r * self.s; x0, y0 = int(X0 - R - 2), int(Y0 - R - 2); n = int(2 * R + 5)
        Y, X = np.mgrid[y0:y0 + n, x0:x0 + n].astype(np.float32); D = np.hypot(X + 0.5 - X0, Y + 0.5 - Y0)
        d = np.clip(R + 0.5 - D, 0, 1)
        if r_in: d *= np.clip(D - r_in * self.s + 0.5, 0, 1)
        self._blend(l, x0, y0, d * v)
    def rect(self, l, x, y, w, h, line=None, v=1.0):
        if line: self.line(l, [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2), (x - w / 2, y - h / 2)], line, v)
        else:
            x0, y0 = int(round((x - w / 2 - self.x0) * self.s)), int(round((y - h / 2 - self.y0) * self.s))
            self._blend(l, x0, y0, np.full((max(1, int(round(h * self.s))), max(1, int(round(w * self.s)))), v, np.float32))
    def text(self, x, y, s, size, l=1, vert=False, v=0.95):
        k = max(1, int(round(size * self.s / 7))); cols = []
        for ch in s.upper():
            g = GLYPHS.get(ch, bytes(5)); cols += [[(b >> r) & 1 for r in range(7)] for b in g] + [[0] * 7]
        im = np.array(cols, np.float32).T[::-1]                      # row 0 = bottom (image rows go up)
        im = np.kron(im, np.ones((k, k), np.float32)) * v
        if vert: im = np.rot90(im, 1)
        self._blend(l, int((x - self.x0) * self.s - im.shape[1] / 2), int((y - self.y0) * self.s - im.shape[0] / 2), im)
    def poly(self, l, rings, v=1.0, ss=3):
        """fill closed rings (metres, even-odd, so inner rings are holes), three samples per pixel each way."""
        k = self.s * ss; R = [np.column_stack([(np.asarray(r)[:, 0] - self.x0) * k, (np.asarray(r)[:, 1] - self.y0) * k]) for r in rings]
        A = np.concatenate(R); C = np.concatenate([np.roll(r, -1, 0) for r in R]); x0, y0 = int(A[:, 0].min() // ss) - 1, int(A[:, 1].min() // ss) - 1; w = int(A[:, 0].max() // ss) + 2 - x0; h = int(A[:, 1].max() // ss) + 2 - y0
        im = np.zeros((h * ss, w * ss + 1), np.float32); lo, hi = np.minimum(A[:, 1], C[:, 1]), np.maximum(A[:, 1], C[:, 1])
        for j in range(h * ss):
            y = y0 * ss + j + 0.5; q = (lo <= y) & (hi > y)
            if q.any():
                xs = np.sort(A[q, 0] + (y - A[q, 1]) * (C[q, 0] - A[q, 0]) / (C[q, 1] - A[q, 1])) - x0 * ss
                for a, b in zip(xs[::2], xs[1::2]): im[j, int(round(a)):max(int(round(a)) + 1, int(round(b)))] = 1
        self._blend(l, x0, y0, im[:, :-1].reshape(h, ss, w, ss).mean((1, 3)) * v)
    def bundle(self, x, y, d, n, gap, w, legs, v=1.0):
        """n parallel tracks that turn together in 45 degree steps, ending in vias, as an autorouter lays them."""
        for i in range(n):
            off = (i - (n - 1) / 2) * gap; ang = d; carry = 0.0; pts = [Vector((x - math.sin(ang) * off, y + math.cos(ang) * off))]
            for length, turn in legs:
                e = -off * math.tan(turn / 2)                       # mitre: keeps the gap constant through a bend
                pts.append(pts[-1] + Vector((math.cos(ang), math.sin(ang))) * max(1e-4, length + e + carry)); ang += turn; carry = e
            self.line(0, [tuple(p) for p in pts], w, v)
            if i % 2 == 0: self.via(pts[-1].x, pts[-1].y)
    def via(self, x, y, r=0.00022):
        self.disc(0, x, y, r * 1.5); self.disc(2, x, y, r, 0.55, r * 0.45)
    def route(self, n, seed=1, area=None):
        """fill the board with bundles, single tracks, vias and copper pours."""
        R = random.Random(seed); x0, y0, w, h = area or (self.x0, self.y0, self.w, self.h); q = math.pi / 4
        for _ in range(n):
            legs = [(R.uniform(0.004, 0.02), R.choice((-q, q)))]
            for _ in range(R.randint(1, 3)): legs.append((R.uniform(0.003, 0.018), R.choice((-q, q))))
            legs.append((R.uniform(0.003, 0.02), 0))
            k = R.choice((1, 2, 2, 4, 6, 8, 12)); wd = R.choice((0.00013, 0.00016, 0.0002, 0.0003))
            self.bundle(R.uniform(x0, x0 + w), R.uniform(y0, y0 + h), R.randrange(8) * q, k, wd * R.uniform(2.2, 2.8), wd, legs, R.uniform(0.55, 1))
        for _ in range(n * 3): self.via(R.uniform(x0, x0 + w), R.uniform(y0, y0 + h))
    def image(self, name):
        im = bpy.data.images.new(name, self.W, self.H, alpha=False, float_buffer=False); im.colorspace_settings.name = 'Non-Color'
        px = np.ones((self.H, self.W, 4), np.float32); px[..., :3] = np.moveaxis(self.a, 0, 2)
        im.pixels.foreach_set(px.ravel()); im.update(); im.pack()
        return im

def board_material(name, board, mask=(0.0045, 0.0045, 0.005), track=(0.013, 0.013, 0.0145), metal=(0.95, 0.55, 0.34), edge=(0.52, 0.47, 0.24), rough=0.34,
                   silk=(0.68, 0.68, 0.66), energy=None):
    """solder mask over copper: tracks lift the surface a few microns, silkscreen is matt ink, pads are bare metal, the
    cut edge shows the glass fibre."""
    m = mat(name, mask, rough=rough); nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Location'].default_value = (-board.x0 / board.w, -board.y0 / board.h, 0); mp.inputs['Scale'].default_value = (1 / board.w, 1 / board.h, 1)
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = board.image(name); im.interpolation = 'Cubic'; im.extension = 'EXTEND'
    L(tc.outputs['Object'], mp.inputs['Vector']); L(mp.outputs['Vector'], im.inputs['Vector'])
    s = nt.nodes.new('ShaderNodeSeparateColor'); L(im.outputs['Color'], s.inputs[0])
    def mix(fac, a, c):
        n = nt.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; L(fac, n.inputs['Factor'])
        for key, v in (('A', a), ('B', c)):
            i = [q for q in n.inputs if q.name == key and q.type == 'RGBA'][0]
            if isinstance(v, tuple): i.default_value = (*v, 1)
            else: L(v, i)
        return [q for q in n.outputs if q.type == 'RGBA'][0]
    sn = nt.nodes.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Normal'], sn.inputs[0])
    ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; L(sn.outputs[2], ab.inputs[0])
    side = nt.nodes.new('ShaderNodeMath'); side.operation = 'LESS_THAN'; L(ab.outputs[0], side.inputs[0]); side.inputs[1].default_value = 0.5
    face = nt.nodes.new('ShaderNodeMath'); face.operation = 'SUBTRACT'; face.inputs[0].default_value = 1; L(side.outputs[0], face.inputs[1])
    me = nt.nodes.new('ShaderNodeMath'); me.operation = 'MULTIPLY'; L(s.outputs[2], me.inputs[0]); L(face.outputs[0], me.inputs[1])
    col = mix(s.outputs[0], mask, track); col = mix(s.outputs[1], col, silk); col = mix(me.outputs[0], col, metal); col = mix(side.outputs[0], col, edge)
    L(col, b.inputs['Base Color']); L(me.outputs[0], b.inputs['Metallic'])
    bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.8; bu.inputs['Distance'].default_value = 4.5e-5
    hs = nt.nodes.new('ShaderNodeMath'); hs.operation = 'MULTIPLY_ADD'; L(s.outputs[1], hs.inputs[0]); hs.inputs[1].default_value = 0.5; L(s.outputs[0], hs.inputs[2])
    L(hs.outputs[0], bu.inputs['Height']); L(bu.outputs['Normal'], b.inputs['Normal'])
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 70; n.inputs['Detail'].default_value = 6; L(tc.outputs['Object'], n.inputs['Vector'])
    r = nt.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = rough - 0.08; r.inputs['To Max'].default_value = rough + 0.1; L(n.outputs['Fac'], r.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; L(s.outputs[1], mx.inputs[0]); mx.inputs[1].default_value = 0.25; L(r.outputs['Result'], mx.inputs[2])
    L(mx.outputs[0], b.inputs['Roughness'])
    if energy:                                                       # current running out along the copper from one point of the board
        ds = nt.nodes.new('ShaderNodeVectorMath'); ds.operation = 'DISTANCE'; L(tc.outputs['Object'], ds.inputs[0]); ds.inputs[1].default_value = (*energy, 0); d = ds.outputs['Value']
        x = nmath(nt, 'MULTIPLY', nmath(nt, 'SUBTRACT', d, value(nt, 'front', -1.0)), 1 / 0.016); ring_ = nmath(nt, 'EXPONENT', nmath(nt, 'MULTIPLY', nmath(nt, 'MULTIPLY', x, x), -1.0))
        behind = nmath(nt, 'MULTIPLY', nmath(nt, 'LESS_THAN', x, 0.0), value(nt, 'after', 0.0)); tot = nmath(nt, 'MULTIPLY', nmath(nt, 'ADD', nmath(nt, 'MULTIPLY', ring_, value(nt, 'level', 0.0)), behind), nmath(nt, 'MULTIPLY', nmath(nt, 'MINIMUM', 1.0, nmath(nt, 'MAXIMUM', 0.0, nmath(nt, 'MULTIPLY', nmath(nt, 'SUBTRACT', s.outputs[0], 0.80), 8.0))), face.outputs[0]))   # only one track in six carries the light
        cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (0.05, 0.55, 1.0, 1); cr.color_ramp.elements[1].color = (0.42, 0.05, 1.0, 1); L(nmath(nt, 'MULTIPLY', d, 4.0), cr.inputs[0])
        L(cr.outputs[0], b.inputs['Emission Color']); L(tot, b.inputs['Emission Strength'])
    return m

# ------------------------------------------------------------------ component library (built once, scattered everywhere)
def _chip2(l, w, h, t, mi_body=0):
    def f(bm):
        add_box(bm, (0, 0, h / 2), (l - 2 * t, w * 0.98, h), 0)
        for s in (-1, 1): add_box(bm, (s * (l - t) / 2, 0, h / 2), (t, w, h * 1.04), 1)
    return f
T_0402 = template(_chip2(0.0010, 0.0005, 0.0005, 0.00025), [M_MLCC, M_TIN], 4e-5)
T_0603 = template(_chip2(0.0016, 0.0008, 0.0007, 0.00035), [M_MLCC, M_TIN], 6e-5)
T_0805 = template(_chip2(0.0020, 0.00125, 0.0009, 0.0004), [M_MLCC, M_TIN], 8e-5)
T_R0402 = template(_chip2(0.0010, 0.0005, 0.00035, 0.0002), [M_RES, M_TIN], 3e-5)
T_R0603 = template(_chip2(0.0016, 0.0008, 0.00045, 0.0003), [M_RES, M_TIN], 4e-5)
T_SHUNT = template(_chip2(0.0070, 0.0034, 0.0009, 0.0012), [M_RES, M_TIN], 1.5e-4)
T_TANT = template(_chip2(0.0090, 0.0036, 0.0019, 0.0006), [M_EPOXY, M_TIN], 2e-4)
def _qfn(l, w, h, pins):
    def f(bm):
        add_box(bm, (0, 0, h / 2 + 5e-5), (l, w, h), 0)
        for k in range(pins):
            y = (k - (pins - 1) / 2) * (w * 0.86 / max(1, pins - 1))
            for s in (-1, 1): add_box(bm, (s * l / 2, y, 1.2e-4), (0.0004, w * 0.86 / pins * 0.55, 2.4e-4), 1)
        for k in range(pins):
            x = (k - (pins - 1) / 2) * (l * 0.86 / max(1, pins - 1))
            for s in (-1, 1): add_box(bm, (x, s * w / 2, 1.2e-4), (l * 0.86 / pins * 0.55, 0.0004, 2.4e-4), 1)
    return f
T_MOS = template(_qfn(0.0052, 0.0058, 0.0009, 8), [M_EPOXY, M_TIN], 6e-5)
T_IC5 = template(_qfn(0.0050, 0.0050, 0.0009, 9), [M_EPOXY, M_TIN], 6e-5)
def _soic(bm):
    add_box(bm, (0, 0, 0.0009), (0.0049, 0.0039, 0.0014), 0, taper=0.06)
    for k in range(4):
        for s in (-1, 1):
            add_box(bm, (-0.0019 + k * 0.00127, s * 0.0023, 0.0007), (0.0004, 0.0008, 0.0002), 1); add_box(bm, (-0.0019 + k * 0.00127, s * 0.0028, 0.0003), (0.0004, 0.0004, 0.0008), 1)
T_SOIC = template(_soic, [M_EPOXY, M_TIN], 8e-5)
def _choke(l, w, h):
    def f(bm): add_box(bm, (0, 0, h / 2), (l, w, h), 0, taper=0.05)
    return f
T_CHOKE = template(_choke(0.0105, 0.0080, 0.0040), [M_FERRITE], 0.0010, 4)
T_CHOKE_G = template(_choke(0.0072, 0.0072, 0.0035), [M_GREYCHOKE], 0.0004, 3)
T_CHOKE_S = template(_choke(0.0080, 0.0080, 0.0040), [M_FERRITE], 0.0007, 3)

def _can(d, h, ink):
    """aluminium polymer capacitor: base with cut corners, can with rolled shoulder, printed half moon on top."""
    r = d / 2
    def f(bm):
        q = r * 1.06; c = q * 0.45
        add_prism(bm, [(-q, -q), (q, -q), (q, q - c), (q - c, q), (-q + c, q), (-q, q - c)], 0, 0.0011, 0)
        add_lathe(bm, [(r * 0.93, 0.0009), (r, 0.0014), (r, 0.0020), (r * 0.955, 0.0023), (r, 0.0026), (r, h - 0.0007), (r * 0.965, h - 0.00025), (r * 0.90, h)], 40, 1)
        a = [math.radians(200 + 140 * i / 18) for i in range(19)]
        vs = [bm.verts.new((r * 0.9 * math.cos(t), r * 0.9 * math.sin(t), h + 1.5e-5)) for t in a]; bm.faces.new(vs).material_index = 2
        for s in (-1, 1): add_box(bm, (s * q * 1.05, 0, 0.0001), (0.0012, 0.0009, 0.0002), 3)
    return template(f, [M_BLACK, M_ALU_CAN, ink, M_TIN])
T_CAN_RED = _can(0.0064, 0.0058, M_RED); T_CAN_BLK = _can(0.0063, 0.0062, M_RES); T_CAN_BLUE = _can(0.0063, 0.0062, M_BLUE)
T_CAN_GOLD = None

def _screw(r, h):
    """pan-head screw with a cross recess: the cross is a real hole, not a texture."""
    bm = bmesh.new(); add_lathe(bm, [(r, 0), (r, h * 0.45), (r * 0.93, h * 0.75), (r * 0.7, h * 0.95), (r * 0.3, h)], 32, 0)
    o = finish('scr', bm, [M_STEEL]); b2 = bmesh.new()
    add_box(b2, (0, 0, h), (r * 1.15, r * 0.26, h * 1.1), 0); c = finish('c1', b2, [M_STEEL]); b3 = bmesh.new()
    add_box(b3, (0, 0, h), (r * 0.26, r * 1.15, h * 1.1), 0); c2 = finish('c2', b3, [M_STEEL])
    boolean_cut(o, [c, c2]); me = o.data; co = np.array([v.co[:] for v in me.vertices], np.float32)
    t = (co, [tuple(p.vertices) for p in me.polygons], [0] * len(me.polygons), [M_STEEL]); bpy.data.objects.remove(o)
    return t
T_SCREW = _screw(0.0030, 0.0018); T_SCREW_S = _screw(0.0020, 0.0012)
T_SCREW_BLK = (*T_SCREW[:3], [M_ANOD]); T_SCREW_BLK_S = (*T_SCREW_S[:3], [M_ANOD])

def pin_header(cols, rows=1, pitch=0.00254, h=0.0025):
    def f(bm):
        for i in range(cols):
            for j in range(rows):
                x, y = (i - (cols - 1) / 2) * pitch, (j - (rows - 1) / 2) * pitch
                add_box(bm, (x, y, h / 2), (pitch * 0.96, pitch * 0.96, h), 0); add_box(bm, (x, y, h + 0.003), (0.00064, 0.00064, 0.006), 1)
    return f

def power_socket(name, cols, rows, loc, parent, rot=(0, 0, 0), pitch=0.0042, depth=0.0115, clip=1, material=None, plug=False):
    """Mini-Fit style 4.2 mm connector: a housing with one open cell per contact, brass inside, the latch on the side."""
    w, h = cols * pitch + 0.0012, rows * pitch + 0.0012
    cells = [rrect((i - (cols - 1) / 2) * pitch, (j - (rows - 1) / 2) * pitch, 0.0034, 0.0034, 0.0005 if (i + j) % 2 else 0.0012, 3) for i in range(cols) for j in range(rows)]
    root = empty(name, loc, parent, rot); m = material or M_CONN
    if not plug:
        plate(name + '_body', rrect(0, 0, w, h, 0.0004, 3), cells, depth, m, root, (0, 0, depth / 2), bevel=0.00015)
        boxes(name + '_floor', [(0, 0, 0.0008, w * 0.98, h * 0.98, 0.0016)], m, root, 0.0002)
        boxes(name + '_pins', [((i - (cols - 1) / 2) * pitch, (j - (rows - 1) / 2) * pitch, 0.0028, 0.0011, 0.0011, 0.0030) for i in range(cols) for j in range(rows)], M_TIN, root, 0.0001)
        boxes(name + '_catch', [(0, clip * (h / 2 + 0.0006), depth * 0.62, 0.0036, 0.0014, 0.0022)], m, root, 0.0003)
    else:
        boxes(name + '_plug', [((i - (cols - 1) / 2) * pitch, (j - (rows - 1) / 2) * pitch, depth / 2, 0.0031, 0.0031, depth) for i in range(cols) for j in range(rows)] +
              [(0, 0, depth * 0.275, w * 0.99, h * 0.99, depth * 0.55)], m, root, 0.00035)
        boxes(name + '_latch', [(0, clip * (h / 2 + 0.0023), depth * 0.45, 0.0046, 0.0011, depth * 0.88), (0, clip * (h / 2 + 0.0009), depth * 0.20, 0.0040, 0.0022, 0.0030)], m, root, 0.0003)
    return root

SPIN = []            # rotors: (empty, turns direction)

# ================================================================== addressable light
def argb(name, freq=1.0, offset=0.0, axis='angle', scale=1.0, comet=1.0, shift=0.0, boot=False):
    """frosted diffuser over addressable LEDs. Three animated values drive it: 'fill' lights the strip from its first LED to
    its last, 'phase' moves the colour along it, 'run' sends a brighter comet round it. 'level' is the overall power."""
    m = mat(name, (0.50, 0.50, 0.52), rough=0.42, emit=(1, 1, 1), emit_str=0.0, coat=0.3, coat_rough=0.25); nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sp.inputs[0])
    if axis == 'angle': c01 = nmath(nt, 'ADD', nmath(nt, 'DIVIDE', nmath(nt, 'ARCTAN2', sp.outputs[1], sp.outputs[0]), 2 * math.pi), 0.5)
    else: c01 = nmath(nt, 'ADD', nmath(nt, 'MULTIPLY', sp.outputs['XYZ'.index(axis)], scale), 0.5 + shift)
    hue = nmath(nt, 'FRACT', nmath(nt, 'ADD', nmath(nt, 'MULTIPLY', c01, freq), value(nt, 'phase', offset)))
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.interpolation = 'B_SPLINE'; e = cr.color_ramp.elements
    stops = [(0.0, (0.0, 0.50, 1.0)), (0.22, (0.01, 0.10, 1.0)), (0.42, (0.26, 0.01, 1.0)), (0.60, (1.0, 0.005, 0.32)), (0.74, (1.0, 0.06, 0.03)), (0.86, (0.45, 0.02, 1.0)), (1.0, (0.0, 0.50, 1.0))]
    e[0].position, e[0].color = 0.0, (*stops[0][1], 1); e[1].position, e[1].color = 1.0, (*stops[-1][1], 1)
    for p_, c_ in stops[1:-1]: q = e.new(p_); q.color = (*c_, 1)
    L(hue, cr.inputs[0]); L(cr.outputs[0], b.inputs['Emission Color'])
    if boot:                                                             # ZOTAC cards run a short yellow sequence before the RGB effect starts
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L(value(nt, 'boot', 0.0), mx.inputs['Factor']); ia, ib = [i for i in mx.inputs if i.type == 'RGBA']; L(cr.outputs[0], ia); ib.default_value = (1.0, 0.50, 0.01, 1); L([o for o in mx.outputs if o.type == 'RGBA'][0], b.inputs['Emission Color'])
    lit = nmath(nt, 'MINIMUM', 1.0, nmath(nt, 'MAXIMUM', 0.0, nmath(nt, 'MULTIPLY', nmath(nt, 'SUBTRACT', value(nt, 'fill'), c01), 14.0)))
    d = nmath(nt, 'FRACT', nmath(nt, 'SUBTRACT', value(nt, 'run'), c01)); tail = nmath(nt, 'POWER', nmath(nt, 'SUBTRACT', 1.0, d), 7.0)
    st = nmath(nt, 'MULTIPLY', nmath(nt, 'MULTIPLY', lit, value(nt, 'level')), nmath(nt, 'MULTIPLY_ADD', tail, 2.2 * comet, 0.62)); L(st, b.inputs['Emission Strength'])
    m['offset'] = offset; return m
ARGB = []
ZONES = {}                               # name -> (material, frame its light reaches it, axis length)


# ================================================================== marks printed on the parts
# Contours (unit height 1000, y up) of the logos as they appear on the real products, packed as zlib + base85 JSON.
# They are trademarks of their owners and are here only to identify the parts of this build.
import json, zlib, base64
LOGOS = json.loads(zlib.decompress(base64.b85decode("""
c-m#X>CP-MawYaI`dtMichavS2!pn|M-
XhQg>Fe>&0yZ$JWE7Y%fBvfep#8xEf~v*6aVY){^dXZ`H%nnhrjzj{{HX({##D{)TjQ#$IYW=>9<+Xoa0k>*WW*N;aa_a9Jn;wr#3W7tDkZnwD$Ovj%&5vYtQ8U?X&gAelPL<_W5=^YdxPYU)072uf
>b%ZSk?+e*aqfL35qk9Bh_~_SBbd+&y}9;I>P&OKohn^C?AF>;1ZCu=$h^zxcb#XDoN{ThS`z`D}jOy}jVd?Lp~yVfmD~`H}a^*6;W2yB_eI9L#aY=IQ@%+xnRCJn>y^>I>$)P5$uoxLEJCfmYj}*6
^mYKCNIF%fS5LDfb<pIyDvRP65ZS-
cMWjYg_0#TK(R)`LKCD9S>{e4zuRu4lQT%jxWX=7thAH;s+hGq2a-xaMHf_d%x9VS~uD&hrQMu_HXkDw~jWaZ1Xa2Z*20->;8@lZr(eqmdG8q@9h;nvElDe<7Y3-EN*S*e%ir&cdQ-
uy`TG$13#aI%V_YKTt{p^4IRUe#y}qr9y%U$jRVyVUd7R?YvQSm-%@Uq-_r0Z4%c_%qIbkyS+_mab6#)R)`YJyf17CKlDIv3eg?2=S-
s<3@hW}m{UUt#;yn%DRXCsbjo2dkZNH1>P7<2~1IAzWg$2acULWnCKJNn84!e7)XpY*rP3@lcJa;iIEy#Hn`c47y%8F98Tkl@>POJCBN;&%W>D_-Pd};fC?;8K~p?6_JvDMJA9dG?EJrpaVco;fnuk
u+Hd$e>9;=Fr!@^xe0O{m+)9R&|;$JN6Z_Pgw=UxRKmHSgN5+WdHVUFt^PSLTiXDihzGTL*UOig{^W({cqt^GvjPf2N^6`P|XVr>g%G!>&=CckOBWeX&CH-
o*v4O?OxH=DQ|Vp(W$k7>Hftxp)2ObsL*h@9PyCuz1a&-
8Hy(MclbK?}m+K`)=MkMr_Xe2t40wZ(^;g6aB%i(KPms4_^KTu1|d%ep?=WGZtmjBy9}PKip~jyFdItf8<egr>|Q|mUh3e*3Bd13fiA0Rsbd7x&7=sIoN(T*6Q=qn<i3s=|5%9_4A(x{qPymAvNMZ4
a+TV!%2|;=|@l2d!E~~_zT)tVmheC-?YoKwL(h>*SkbdwkvO0(TtbjxO<z?pW6dBM;~#hVOZj`cJzH`$9vDGj>4-L;sJ@=YYjo!DFY_Pt8r8pex^mT_Qu-
5y}MF6;)XqVTw>wwjfJ4o3PQCUo+h|g0_AX%a}}HpfvDEj8pkCb^0<vBDSj#~;yiZ?@57heCBtvWn=8L;U(uokyY4n?ZSljm_vyNG-
1yr$o=@jIjC<6o+v6Tj8ViVt7{G?3l`^Prw0LK|TbKv+xVxebJ_ldZCy$)&BY57=*LIi?r4-!ruH?dlV?t!|7wax`9nh<^5BJ!*TeU?)O31>Z<i_NzNJLDkJ3RU+7|PaBhxN-vG%IDnbXV_IWe>P(2
d`Gl6;FxIX=4{V7JXgR6}U5QQ_FnbH4_JYUzjngQd}VT5AM4=_Rbi^PT{80l2+TBx?>r+z2=Fn%%8GNY4F#7|0~5oh4Lan!)82WzRjy(_Cv|guGZN(-
UWwa=crtz^v=4z=}NMD^6+)sL|s>J7kcHr^=gLwQS&ZgNyJiiyQ_-I*H!!Op&;!LdM{T2oBAB=fwzSZ=eS%o^`1t}>sPwt-WWM{ZBwn~NxN4Ioof${2sa!jhKprW409u|PASY~dXMt2R$`;<r&`@Qc
O;vQD?(Gtb%Jl8tdZJUsX}m^sQeUm?XHVBb<xz8{@$KZAO5aX%uCB=#ZMmTEB6Mjw|i>gITTb^>5#a*Gpp8Jj5<s1OFz>pWcyeNxI0wGVZF=#SX~&OV=Lf}N3rH!A4pNl?5oD=AiBCc4r(<g?pCvoP
&uxAzn>>zeGP+V(eyo7w^H;E_L&aUMkA$JU!W!;xy-
|O_;AG#E@>`{3S7<WwMdIOm@}P(_k0f7d1Y*g34~5p|Mox8*YQBppV{`F($O4ko?Azj3TB}DD<B@akNazlUF}dWfJ)h8FmWC<jv(~nUS;O+XppuAwO8t4hg#vDQ{DG>LEP}|J6h;6=MWukT39$&hC~
sx5DGwi2%n;NbMxWG&gG72g!+mm%#}{@MXkB>_mu}5w-I&Y&QD$?WzWXa?EI3AdFb5KJfS-KbT(fhSq6QxcgZp=k1hl8;ahm1-
6aIIW=S4Ey0)%1Hfbxmhi1*P_~7ijUA00WEbbz{YPW>j6|a^XR|q{HiMgx7d@RrIJM|^Bk|>f(rPz=_gepBO1!3~3iLaKK)v;}90^GOGP%E!&c%)xbtvX?%RO&&6r$&Wy;49^|7TQpcRWi(a)pHhQm
D(8E%Jt;F_b1z$ll$HtQ&sOt7ZX$=fIUNZ3*b5zex-fTsj*$fm#c#(1#FG4M0#zUFIt*+kgzx@R_>RSP=)W8P(|i9^wQ%vyzLY6^PZsC#amW$<@l&ATT{P%?zb&jt%uu6Z$-
}^eazKL*tkMXV|4A|Pgf7t_(<qtA<GQK>ZT8(V(lDjw{gZmB)=`|<L|Kp<#N1c8}uc~J9WlF;*Pri!{6L5^dC-1f5jPb$X=QF_>hGJzsi%1V5}b<v$uWcvD-
_7wb8r%N!R@9b{#<0^pMp!V8>1wZg;_z?b}DJ+TlIHKJJ$P>q^Tm>+Xuf`)%&-x})BG0PMRDBrRYpy$U<J<x#uc=CEDm<Bxy()4%@Xpa1-
SQvrECkEB+S_S1MizwK({z5Y#8ANu6KVHsZ)_ot~5|9K*tdJIL#PcxqMHt-XC?w|hSpTdi`+dD=F>+0Ak(J_5RvwgR`whv|=mbi`t$osBC?XJ2zmyhnp%93=(PQE(PV-Lk0Yg>kQg%_*KXfOK((T1`
f_hb2~@3i}m+YL)p@48|#&a`XnU6p@Xp_pkW-~GQs`?!1JK7Y3S{whoOE}^@I>_vR;bhL0$-
EVHzG|pWU?$<p6%QY6fKJNHLdtti{t(A3EgywS?hD7r^9`}H<kzZhrRa?||kJv2={Qz#lX)CjbQ>DNMQI?%Z3+K7kZoBI;wk;*a<9404g3<1|;#v)-EF}1ym+f!3x>4()Bi#9ob9ur*^fzDm-rYwS6
J8rv6CAN-
?&m&SOIWV6$MPOmnrelOE3b4fjVL|=9y+Zpc$BoVD%RU$Yu%#{nV>awx42gnJ*XTPcmuSWu7L4cy2q<m5;Ov>qk^5qRaEBk8iER`6?7Me$FssA%hkj2<J!UZY30CmrghUX^ISEf7O$Cc<)prO-
u`Nh%!w63-2&^3;|R&4m9nqWt#z_@_bNGX3UQ5`yTa`_fBN<UDG$Hj>c#Q$pa-IaauJ*19>L3N<BHP}4w9=OdSw(ki{;-fa655bTutTivN-
T6NX@#(n3lxe)eB;mSPt~2$RPlKhnE7(!jDuhtdZMHM`oYieOO%D+>qH)a3>8AIRg(Y@$O^e!IBBT{E3HL<@{dvw$d@9WeN47Pa6|Bmh#BC_j{Wch&yZc1)m_%aYylvf&KMY&H6~~M7xALe!|o3V`E
Z_Sa!h8&@I1H8uro=0u4k*(V%9cqj7XTXUL5BGz}O$6>{k9W3R*)16OT%#9)<o2(KNMV*;CX+3Mcdh|6)8+g*PCJq(Tyy#jwt*NWJs`}n&GR_gM%4Q*FiDkQu8Lxt8v@7k#JoY6d!wcfQhA;rErb}4
Z@9#`>Qq0JR~7Hp<tZ+&g2_r>21c?LL6ynipaSelf)62o^7qZ7AZ#i_-sDg<CCj`VTbC)n1A&%DMJUOP%Ef1w~k>GUuhdV~0t2f7XKE(dE~{oasjcYL}0E21s7@$P>5*p-Kq&W9?V-
F&v)SNiYxkXrJD{MsMepn*?chq*pOdzsl@7^CSE2_|W`wuANA!X-0p3!r_a$;`v7`&_%5)oK+yW)4K*J@+*f^7k-h$8fsw&*KU;ZcVIgK89Yf!bbhX1@%j-
Uk*kX)0@$kJJVd56JBjC*9WdhH=$F@hB!1EB%o;iQt)kBhwRM4s%c$bF`Ay+Qu&&{#iIHv-
#p~^SJI9PPg1=dj2DlwMh_;9VOsF=l~tNL^7Jquro)9kZAoW_kd{|{_}~h?os<DIkkldChH}T@K(pt(U|w|u6`IQ7ufmt{bMOS6GnM89B{hv0iOdcoy0i0rb7yGuN5~-#iB9XutspbFr`H@J-
qzHnG0Q!7I_)Rhz6g5xyn#L0YLD~eezH#-
%$;^_8SLPWwt|)jFE))za}bhNvi)aQ#!Vl28w<~3?S7Dkax(<1aN(wZNdaVT4QbSOB}0#vfw{1!<td>d@Rjpe*X2jk{WeJXoGMG1&#!amdu_1ubEGF+<?%J-
&(HnzANV<Elzjf7!K?Qkd2HY7{!ZTS@0X`s{W?GW<$Ey>mOosij?hsCIv9Or3I1Z0pMqX1@hcm+I*tZq-5$jFOT@M5D?U%^{a%w_8m!-Dt)AAn<Dj)rfIkk=;WnS_^_e>s>isGT-
)%P^rM2}{`a#36<D8_G*G4Q^sHy1!xc|X^@##v%Hk?-XY$>sF@3>MTRO{MWyLMc*bb3RRrrFhg{?kGaFK^tN;YyF_ecFy-
$5#ib<OX#5kyCPKcIRZt@nZAlng=6XDY6^BVK@xB^yf)S;~S<1OptHbAdBux8z+lW&R7UoGv73A7%KOF4ujdFreS0uDT~QsQl`{5Y$^H#B`RTjF@)g1FnHa)C{_=7h=631oP@3VKmYu1fA~ilt9?IV
cJzBjxH)0mJzjzJw`t{zf+<@1bAv*CTi6oV9};(szQC2|jh%WAOafUGE9CHQ8O&U8r0Ui}U;*0NYYU+PFN`zui)$|w9UjM@|J0}V)EO(KNBjq~Z#%BS%a67c>N-
d6!K>(F$xW{%K02e5_>1QlVUGy>G8_Vf-%4V8p)j4Z^7udajV(h4fUFkddZ~H8-;L*#xPw0ElW(>i&rh;l&Tmz$L7lLZo4vC?puoo!*RM3p-
$JvEXX1p6cRh*1k&E7+_VgMb{P2)?FGv6Av5k&D+>#y=p1?6!rT+|Lp(fw~<~bZgFK9-nfb3G(JuoSIOc&Sp%KaTKFetg*C>g{an_X99!KBptCTx=$`+TN3KVdMsQ-}-
JaEG<TI^5k~<tB!H2#?OIDwdX)zpLck0jl6*QYJ0-IX*%mLJM3;1plQ_*jPXjQQ+Ym1b2B6Xt~8g<X>zyHfi)8w3;ftw?cTcstyA$k@390QE-
3762O)lPX=$ooFaxts|wn@b;IwbLs(AH&1jmuF`JuBB5*<VvfP#~p-
wHFY0E*89Nxt!vhH1;31}LgADCaBwoM$!)MvDqWJJzA_Xl34X>)MoN<klE1;N>#&eid*I1E>qDfNM*mr%N|?&(%M`$<*wj6CWr#AFL@D!fv9h@24M?kYw^=157x^Q|w@<SWtiGupKwrhYX)#s^;Es$
j#_X{sS>cPHMfG7`^*qh{!vAx-2zN4%YVuZUpV=so9cLP}4)b|Av5_hMt}Z408?xU(mGH+O*}!po6h_+A~JbU#-q`*({`{U`((2?aQ=@*;;7Y<$Ht21lmF#qac;42m8-
phcWeTSfucE9gcljFZSZU7tLht=K-)Y4rV6<24710kifhu-)^71*=G3Ir3Y`H8xYZsvX*c!wCF(^qDIM)`6fCw+ZY7jcveL6b-x@@UTPwo{#0XDZo)hi2ApwRfzo(&679qZN7I8yV~vz%d=EBCTz-
)2ruoD8>#|>AdCu|(m?Msnq&EViT#cX9+=}NZ@Yaeur2X~g@?^}7@B$sJ)7z^yaZfi70`{&sk~ZRc+l?oUA#r_K~dt>bM|;Lt~SM$aIc^=e1d|be6BoXe47!s_=YM^$i9>2t61GtK_bYos@_4bklt1
|Af}4KK@D+7aaFNP-YZGTC-
k1rb>Hwd^f*VNdfe!2)~bO2{b;x!;Bi)Tsd*$ez9PrRU%{)~@)f3hFMh%_Do5)|Ci%Ks(+(WY#=Ah|Xyyu%$x$Jc<o8pTiv7><`kfpfj|7a<=H?UMyYCisFDSL$H@N$^A}@dW&;R+Se{txgEzcrAuF
a6G7SRSG1!YT}Y~9t+6+N#8`F`;sh6auR6wVfZ9mOz|ySwjK>KFKHHA>po@GZL59xpR|3B3UR_lsA`!)L%0Zsng=+zU6Vg<^T!Cpb0qmXb<JX_#aAE-(rfNM4AA7(WRejG}ycI~MQ2At)an*0wx#-
B?K=bBxCY*rp4zQVc(Z15ijA;F*njzN0G07yx`c%n?kXhC{z5r<pDvTBA+AGX9xCT{_|0Q^H&qU}N-v7kGct{?oE;BP6x_HGCKx-
)_=<r13#)(?)2e7D5f9%AgKNw{2@`Ji4JA9sn&IP_pz2@fUH7gkeWygq&b-
{@<qktbtr+yj^05m~Vx{sr)vf3Se6p$e^Fe9HJY@xJ)#cumpkFDDnhoY2d{=7}b>jn3#^1Pp~(bK7%KFA#eyx>aM7eaEWTR@GtPiU4RE2gE}gCuiQTG6ZR8u#<Kb8$5{x`3tjc$nY~yiTpI;OLp#Q-
1=zbFTI(m!)o>#IWL2}s!M+o)qR-JXJa3QpdsV26o@2&2*5}N3eAheb`<)hET~g;b^V^&5t3y*)SIy4rUaqL6AvvjB?04n~lyF3?=Doy-YH!jjs13_S>n6XU=Vq8sE_+=q>%Uxm_mJc=udeqAk{HBl
XnCHKo!95g?6FiHO>E1)9qp_V^QMp7C0}8zMURJ7+Ba_Yc$==uWlS8CA`<kq?DJj~V5P^r0bLkBYa^GOT)WTP?D4%`Fjxd$;IwaQi9KW-68A-
Y_l3l=K+Ezp<EpVnY|gwYJQc4>tklFD3xcD2xgm8`04S~B@iuGVo#`2m<_Lcrvm_i_ff($R=9nP)1$PF?*mJd3D6$+F-p3Z@+er+VTIy2^1e^LlR`ztHr#+f2<5{vB)x8-
X=Vs4N3jx+o0F4SUb=KH-xI5(r6?&>Ba;_4+#>27lZPd*Ov(@?{EK>`+JqfLA+)-O`be<E_nLJ;ezJz-UFvFyn#^pnuUM3}j1kw+QTatIF)1B!o9|HJ!b(Totk-Lb3PEBslPGlIhEr#m~C$!T<u4<M
r40V+nc!%qfXCz<<a_SErdplEbn3p5BD6e6-
*g#~Te}j7Hn`Yc2Xf`wf9tJ=c7p{qpEHi)eH24}{FCZqmB=;c@3xXhD1vgs=rXS;KYg6zDNCb`Ic3K?pVH$cMzoa(;r7R5z5HOwPY;kSCV<uo=qb9D&ynmJUa))11xdFkVWihI8$ndb~U;#F!*KPI0
YA(Dz(tUyavG5Nx1~y`ZS&KvY0Qp3;I$%TaX4z?h+iGMUgzw>+0g4IW)a{0@AR=hw*UG3pq_;i(L{(eqZK2J>3;H%!;8CCuN}>QEV0+*TrB8AZNn?RcLL|cOCTM^<f0<~cZA2ukMi!^xt8O<NEniOM
a%xa$onJaZJu+}k2o=SqTt5SN5)Ih6QbwPE^{Foy_haNn<5E?o#$Drb&I}qU(faC%+#t@I;SPG-?r&Zf;l;u+cgDA-GrI^cmNh`^r<_B5)Bs}M_Q;@*+VZ@1#i(}X?%0K|>+)mix_sIUTNw4#xohRM
>Qn)Y`942cemsEXD{RF1ZqHnvdG`@{rZMO0+XFo|LOg$Y(ubRM|Fo&)*<~rnh25+@TpdbMbR6j<BH_CeUg{>V;u+y{Y!R3$@m!uL){pRBDFE4`TT`ZNq7G)9OpIJGGDueq=Typ@GCD%lVN3CBMz$#`
N3^Jr8?^d5g)$z;Q(*`8x_Od&UZoq<xmQqDys~FJ>MK{1wtan@JD;Ftk3>+<Ek9bWcdC>2sIH77(SoUw<!W>2t9WwY@t?>k`toEB7c=b&`#WiFD8Y|fMzdFcaVgHg85umFoWVfb_w%+Hqt?5W;ov~$
dOhIv&B<_kTPnRtv5m)-
mZ+0cf6_FaAt0=<MN@y<m<tI|#aeYW&=s)ZKGR8i^COuGXv=h#<`aoucM?C51`0f!e*_U_C?#E~PCt0;KgCYBMU4n$#u#X~%h3aO1D6`yN4yga9)aVed(OaJ_yzptfKOH&aNfQFqXb5-
3#FW~M?domheE(vj8B7iqD#G^V??32xdLH;xNQnBX0SLytLx>Rz3Q+ulVcpoW~4O^nEBqrj42B<ra{HYQ{OQ9aXJk>V$><+YGkIs^Cl+96U+<)H&3M56$V8V*q?8f!+MqZ(?aoA{6pF!HjTZD5W#l3
mj2#AC%kf|XnqfSRcuxIBb}Q>Q&8$Gz&g!1v6D?&ymBrmWpt*YY_L{ZdQ^RzUC%Wg5!6csZKq)*htIR)#j^C|<fB3?X#MkZ6`#{zTd}>Co?P)tPIOcbPToBtLDnd|JKFn+*2w%*C(<%;P}<J?MB3&|
sQ2paZ`;~Lv(IP_$_3pqxX;}t<V3g3839Vi0|XDeYK|oG)mWuAwEEd@txO%g0xa|oWMj7xuay$c??qFA$-
8@%^zY>VFYOk`$p|&k8Y|f`0+u9^U|t09^rNHi{?TBc7B9qOAm#AFpTUan0MMvss~P9UND4(Gda1vn<?s0!M$XfWALGx41;q_r(aUV=#O)<pk4IjrP_&vOBWQ4}gq$&^pQ+{2lv+|jSh{aRB4Pk4qg
YloV=2MN@<m!6{yU-llI)RF7v0e<Xzk%|bfaiO|Kam@|JOhN%Rl|~-
~KFj^ZtSPe<CUhFL&VISKwtUK!1YNq6<dCA{nULR}4S7&mJJL&xu1T^4aNYmN3NNY0=^&GV&fbIHU=zdLBi0awE@edo?4ZYq&l#HO_y@SL0C`si7;gi=M=9(VP~zrqXdMZw#Za3asoF>3EdTvPqe_&
hbF90i_5qI|}0QB$a)Qj+|ltuv8R$oum=3*$yur$kr3%o?zQbo2%PX)g2yG`V0>Xz~7vWdRxwWik|=-
Fdye@%JqOjmAVM{znn@~nexNcb0Um!n$KIPB{FznA;}2Fa46TDD{dMx_YogPL2jpnIZ`d;7(_yXeV)J?6i-04Q?)qD898c(<IjYn6Zq$7=f`t%Rhu1RThG0E?T!e-
7B9z#>H#_**olwf30JCA=b<1Kz?vD7vLllOQKu3a^3GEsp@R$oxKd1KgB4+J2Vm%GSQAg6b??QIrs=Cj1(yX)!5u#@X0yPOmtBcn71^8()}|9ji}TdE0~H>i5^0UP?g-
RTb!~y3TUNxrlv?fOjWMKSMhFpJnuz@{>opX-5&2aWX)FdR;}upc?^10+`Vmoa8r9uO=991$ij+tmxlNN9G-g{-
Z;Y658JTf{Nb9hH5!f`iOr(7=1UfPRrlZwBdAK#4;(&N%wF)2$zrOnbExTb6QGC3Xoz0DmfT9fu?4Cvd>CsYFkdP!u2n3r{&PM&WSXjtDg8YzNd>KEWbYsAj06)A33rAFJ3K8*xT3c)>%2+--
GG5?)kjo!HAO$wyvXG)PLS2R*HeYuCuDB=D@Dw-wL>%)|1JNwk^ZaZ-vkWKEh(@7mt0DVlB(QWxLN+#cXaqL28$HjSY?@LEdC@1Kc<Hh~kJqSIF;!Cn687kFE~jaqsDzd$ovx)Mf?B>r`Wj2O|5u=3
sJW6<Oppub)>pbLk*zB<?&_ZH%&wR3McGSXJkpGP#BlLKRGXTb-^^8(dT-Zm4^K1maP1;^jL63E{onunFaPOCF#y#TLj=7WWXojA8h$pe5M!DUeDyx*nbQb(jU60J>5%^ium~qWZX~;?2T0k3Lq@uB
$$YQHv=AHnJG^xW<ahbRK%HUNAFyYB2}1VpCF*h5vGTSptWuL<A$@A6wk*@<JCQCVVLfq%`f<QBNr#!#VSIIbV${EYa@eCphL2}wv)DoLgxFh5Zjy}&p(Q&GC}EGrERnW$*W(kfW*VGdjf@))0EMho
YFf;86pT0du?P7GFjFb0-
|SX+X!T~~!5#bHvXwoC57c>(L>>qQ4{!rV5BW_+sbogqfIz{~iMGPKJ7Su!(+&1nkrj*6AqMqWX#=T)oLn+<0o~*w$bpt;`S|HL0`<&_?^4h^2M%Ns>H)NbV%D>(`bhsAk#jO4Q|4|~9{-
KYT2Ap;7D!T$R`(0qiu(}nFEM`8`2qvfbm}`OZmL79m=qlXxItc}t9eAmanZ_FWEOqV6V`Kb_~6Oj?^UN6mT*23>e#}Z?%;}YSZ<HE*(28vG-
aY~yN^q>+QR9kzO5EYJ=1#PE9k-34I>tF8Guj8kVBvZp$g+t;pDcIA)w+!a`H|o18pu;2q6jG#y++1dwR(<;-{scxodB~Q31#i!`Giy-hEqem?fFud1YN8(#d{5C_Mq;E$bCpvBJIw0!QBfSfF3UtM
8itCyu9&^1c-bpT^8H2}N7=tdTDo@6-FqG<S$Cec^$C$`?KS^uQ0-
beti^m@h^CYP=K*mz+k2R5ee)JVR!mjIRI+`SYfqZeU8{O~??<g8~974hkqNav*GEW9p}yazL)xk#n|lHGRRO^uBcWH#;6?PLi>7rzBus+N%e^slTs3xk_4|8M1JkKJhLoWGl8~nOaiYtn?SQ(CQtx
ffL9^DHKK@9}Ha?!TWY8dz2?1e?8+}Fk@bqphF{KPH>{k4!eR`mycr}k#O3AQwZMm=xzu^zx;WHct*m&EnssW>N&MWsO(B$d#rB)cO{<-
(26IVVV1HbMiqxl584gC45y!UHvsZv`UO6)Avd3q&K?4tsomA-&{~F-yFk}|7vT;=2XJ1;<(e6+$}}lgOR?BeEomt%8W+cimc3Gf?CN-ja@T_(GE^NgR3hN8f`POc;U$9rd6YV*J4c667I-
%JE@YqTU5NMjc!6N65$ODGpBvaL2Jhmibif}+(Xfzxtae?gA1X|l_>iBb&fiHn?xVOdz^Ru20=N<utkq4ha9&+uw%~BG5Bb%Ih`aY$z&!l`2fwG+{1u3mQo;wo+HV_%yD|Ep01TQ=CP&ZU?<lW8U+r
z9M@}6;s4fn@FW|&}!2#!kg&beyyyp`~&3;l9TjUZkeQGK~Q0BT-O8P^re*uCl!W`oBZC?ZP=?u30#Nz)hdaY`>fI|VJSd`b5s?d&HZNHCK*L$xvFfpHwJ{-ckxP^(C*CsxM+R-
pSjHXex=w34wAaLe$`WRfmMd9@PH6oY&+U+4LMZ92y8AiouGze+?X!iTF5d<DrgLpzmoa@CfBYDi|NE-Co#o&50W<oTCFXN}k<d6y!g9*VW(qHcg8VlPEeTWdzKEuE-
G%}{Q)AIk$bTr#itbPZ$NEJ}+Ej(l$2eX7&juYb2I*9;>uw;W<QlA4sI08FnjyW9NrG_QA>=64RnIW5jB>jR+#qJ!gJb8bSgxBra$K+VIMOJ~bwzzpsM+%IDm{<qY39G+2HiL8~wEHi>*5G<DuL5S+
elNnJow&GQu$at*#+eUgDy~6JvU;)vAax*eBPU(K`G)o6xjKoIw<`(DULvy0hOSiSBxPTi7m;tkapc6#3DeSkyU9RiOCF+TI1Bz#!%XD&1q;K(96v#-
@}p%?<1lf_Pv6F>`DWf@?G*$iaMb$Ez%@J4$iD>D39<b@zpx7sfth?Ngl}Y);_#0*V}-^&Fui*Jp-IflEdadRd^5UClsDiO4$4u??Tj?McT|}r<~IQM5vfySC0X<xqe&IQ;T{Os2>ru_<kf@lQ+yG_
U2W!w*}qr-e2UQq%qhR9ulI}kJI~yW5o_a!#UV1_B!4_gfHgTqmZzV;2=S5ZKZHfR?Rn?6KjnQJ**x-
XclAVG9yVZ&RRVG4BwpZZA~lvaqwgXAwckck8o#ZLbbb`zgnHQU<oV1u!~C~CJfNCKjxKxw_Ol{{5OW2;V5}a-UgB+(p+Vv^-nSv)HSIUh7KHd6%!-
|vGgt!w!S>HRb?2%|+N|?ZalsoGUsQi~Qe7#WO5OEmJ(Fb6keWdb)+a}}m_HD<w($@JJin2ZNZm4?3dPSOUw?K|{n<%$I_8^^lv+&Bg#HBW;Z-
Rez4+49j)ZEe#gVT`y04yAXSN}3{kB5hnVz$gt8;@OGJ>eUR+Sd{u=nuH)beRwKJ6YKpQH!PH;h+e5-
k^B@w1Z{7_z68&uQvEzDW8MJo7RF$w_;TqdI~3tX3L<{L(xlZ`qKe9ewXRq#C|lGP*f6i|>PpqEw0zhNi+{5$4kQieQ-mkIY@=n@{Kjz`|*LjkJD7jnzI%>@2`FWn?xhpt4+Q^!bEY&3r$Z4oKFbk?
<a+W5jv}<%QpuGce|p>#6t9PszzGTr6TVG8I7QL=VK+AuR^NcpSy~gj@#MkF}qtywBdD@b>k#A{h!~xf-
$Af<=Z(y`DW{FU;I66W%b(yV1f|JecHlIF8Hn@_M;QQl+<GFN>OLhis(=p|_kkS0<@&`Q#r(9_OpyH}icXd^m%v<d{j=jLSJDAi&aWAdy(_Q^pnn0NCjsu?Ye%YE~FWafrbGsu2TGj8+>JVV)F=Oi$
C~T7LG9Gh#uOg?_#w)$`1^6>I+N7;lhJ=xfi36?)+2upNCE8xk4HV?@(wks1inYUg+$qt<rf!{k%L(1#y?n;~^>v*y&E5)Qia#70AEvKAt9f5nfDBVQO^IC#3r(B}K9#N5hm^Q%@khfftj9Y-
E}OyCRHGy-
2BuqvDv=7oCD%00cGFbf$_m<o=>ckJBL3*#vwaU=p#<HF9V_VmEZB!1uxay!lj^6t!v41Q!Ka=?$)O)*2RDr5P9b5?&bOI5_JpiyWhP&Pd>OkHZoo7wUj43dM12JMOcA!;x=Vv)=yEOJ3n5@$k?s>b
g}(<m9-U=j(0+_x#i5qg^2o(~mZ5Q~$%G0n9pm>g*)=jvx7W4D_z4hn(jj;a^!CYAk)YdoknRP9GhM#aDqA_|?PNnc}F<SpYC=k@-
cdNO12NkaKWPhaM}+wR~Z2xT4)MY|TSZK+r6yGZSYo2Ucfpv+1bHS8mUpx7J7jFZ!zO_?3z4V`Qd8|YyhSQuAQDLjT0H7y_Ip}~Z6Ce|?$T;6k8+D!XyhO<Sot1N8+@DK|NrwkYxr}NaHVVI_~*pzK
qivh=`Y+7=6Io<G>=L)u@5P4Yg>K$FM{7|}GOYnSmlM+|EgD?*cIU~+EMg&t%;=zX~e`QmWLFW0vdOPm#SHMkaMbXRVi>RVetdU^-CD`RjXgZ>>+`E8haCKG#+p%Cd7BE|nNL0Ejh-
ia6rhR&1fZ;@lKt3(KCvJ!x^xX)DKj8@1ayig{>?g0rWMBr1i)lcCu!)UC*{B23gWHp~kTf`O83g2OzaBC0u-mo1Pbgd8O*j9E7u&!gp`%_0A(+jiNX0PN#KKhLOy=TYotI}g1H@BBW@^W{h8Gf-fT
S!*CSxJ#RS*T5tIZ@|wn&)EMKdF<mN`E=^d>}Tym63-qBODYjRX9kH%@i*vMgpPYvbhVP_v(KFd3Slq;>fsL1W>>Q2>uht{zD*U|x2fA6`8pD0p~;VW;dA)RA+X)-
%a3vl*5xeV2%QaB8~{g!0{U+@n2nzw~!Ln6GV5f971b<V~%S8vbn&JcPfxItqVYzE^;(XC_ZLM`F6}Ny=ms_8n%~DY~V+SY0LeQ$(q2KxRTw{f<-rrfHDt$t;%HBF^|lkqA&$P)8N2kxn%-
*4IoDE6!RPQLTaZ($5Tn1OX#9gInE%anah=-FR(nYiD{rR!A{l^&K10UKeDYwcv(y>Y{hL*lipEWn66sNr#E?*whWEmgCwB@OmqhQziklD>x=CxT$Y6pPnU-QI$u5OTB~=Rjp59QsrF*_j%B@V-
l>;vFHa?LvRvt8&JIoPXYWUPT-+GrGy)G0<>>y5+7)r6Ih}e-T`*f)wMXUrX7No7TyGC&Ed&oVVClg@)Jv(7+)hLqJ{~hD9ecF@RiS<{tJrTC)~Axdxr>-1HG61o-
@tp9CvzlqpE2&`++ctl7FfN)8y4$KWn6a!W7)4Qe#_hn8Nlsfc-(kMr2csaai<`XmerNIx>uuk?qa(#J6+zX_U!oqf-
S|nInO4*qQSO^;7a{03E;c^$0JPwc9^#lCNE~gXFd?U47s3Ix%`Wee7daH_J|!jO%|Dz@=&p)~t6{7}W^}%i7756&zkP;t&ZXWoPxjSa!a^4Y2SO?g<!CQlUYCqSO%RZF=8gzNE_OEIT>ab4o<e_|}
ZS&tSw?#!m4(wglv=5}aY{g+;7HB!L<SD{`qNLka5?c?oa~V&N!IC%aP%OyPz2fzwqAog6_bs|LWVB`%pF0Fm^^Xqb54ZSHJhwLL51Y$pDMb|KiV3U7qN7mP)jf0o4n3qVc50th#{w-
Oz}HK3Z@VmsaFQ9cl^b|l_Xcmet3vM?07F_-v5buu-eJT0t3ISOh28PJ0Wo(JwBkvgs3pUGq0yErAEpNvByuPsiVx9AVNvq`ANAaFBhaZp=j0YsVr+KD9x<XP#$1KG7x1&R2MfFk{w-
{3|=dcZHO*bbj(aZL+shWYveQRF3(|9XBw0pK+}m7o@RJ(yDHJ*6{KF1SKMl0&-
*>5aIB^Skb@2x=&isRy4N4ro_>VFWqf#u!^m7RM5b3;oT`vzDX#=RfVObvej4*+z<$2&(~n7$sqV?Fr8<ca9e(+aY|g(CoP+(`1=ZK8=OJ9BeJDGFOu?{`W5@>rBPxo915R>nqDU#J6y_`&*Fe6eEF
5PArOuqqHm<$vyLJ&l_XPv_Ci)f=Ij!QJA%a`sC|T`7>S*wIp5-
BK3GZsu0YUllW~}Ne<gOYvWB(rkvmZcu9aPAtFu6>~(+u^x`EP!6Z8~oCWmm{+0(DC8}qfcUmU7IA@}|;Hmc9jn8_E0<9!OkI4nWWl0d%eBbm&ILV9{Zvxh&ytu9QiFrAnz-g6Fq-PQ{lL*!*TL7eL
4D^GP{CGVjW^lZ}n;*m$?<-sN`3R70=7Bzb(ZTxAgr1r63Eon7>`>z~I;iJ6!1p*tqOy|xy?$c9gK{_qetiP{Q^NjixkygU`GT_HX#`uI#}gWchm)UBYvQ$hU?4}M7@-
|$RBSnAB_74Rjjf!RmaUK*Of(2yvO5Aw@VL8gZa1i0A%brJPInyvpxd47!lO;C7`Vo9Q(EU8iJdP{u|-
tLR4JUTqlZa6+YWmz0yy#YSlAi*aB#xw1+)s2P;CK$BhdQynB(a?g37=hpumNZAi>sqK7WMEknE&-et(5XC0nj=sZX?+i`N38ULs%T+w8s93S-
(9H#}@czvRRQMJdmCNmC&$qO6{1F;%m97QZ6bqC8k;y(o^6bng%*`LR=j>I924LQqZnq5)-!8V&rnYJ;2-#{0vM-(jBU>xosgTa`j3D)YS^07Ru3%fd&aU=SZI1ImWD-
C?E1rY<GFS@Lz6QKkA`V9u>yur8*3<wb8fp_e^O#1St`NbCZ@a@kq+DjdVR<ZD()YvN74xeB<7T}~q#Rc7YXU1_#F!y={Bte~bMa;C9D1!cXl*3e7~6jHwt88l+^wAGl3RdiRG<DrE`bMD}Ue3qRrN
K$Z##9DX0fGb;EJagv9<Tj;o5ZmbXCtN-3wsZjzp}L9)$<Fk+70Fn%C*9+gf!)%coXX~D*GpI{Pbn4;ZNO-+sA0(9h7D2HT=a`T&+Oj7K^-
s3JzEfm48`L}pHQeK>r5Z29M)@DhRd~K$eym`NhIpU8@Xom#?$hR2qMeD+jbZ;w*%uP>3_`dt&P!xY#Up_3~z_E0u;3oTY8Tz7efN&*d(c>N_L^OmJ6)6^<K^4MqJY0&nGBw#Uz%Knh3mi0sbkU!24
VQHeTqD&s-
W2i2*sOfWRLb$3N}Cxf4r~x*+Ze91r4cVdr91wZt0t)FFa%dB>rNlTx2Y5jARHp0l}q=IJPnld`rnt>6L<g98FDd>Je)E2|fgh_7$~RMgFv2+3vZ5DRV??|A~h3P_xl`o*I`E`jrU>LxsuF6tVAF@D
Jmfs4SV4)QgkMBke6Hq;?g_kcrGE$pe$adl!Ar7&d<c~PRB8OLOJ{#qj?4B@0*P<{X^?lnQ9#gBn1oUG1d{EZX|ptuy{7}0Ro6!uu@N7J@~imRTeDTgc_Ati}#{q!#@1%}==f7+}d7)oyxEhnAY6Xt
w3eeZ9}p_{Df*}`4^Wy!SQgCMV?Gvi5&Rf0=n<f@_G?}5c4GmeMwX5;ivq?Ca6EDD>&6tI%&>+D)I!3=t0ad$h#3X-
70R$WX*w|OAqti+hvtft*nk`H`G;q=>{X?a2`hzetOov&O)<T8(XUBpiR&3}SSgNIP$^D*ac=ljBxMnTmlkwnfkz;anTzad~T+;<U|TjQsF(qEwKk3G>tnZMk6#|6!o-
vTF#w0Ue|4cG4T$8Szn>3Bzbz4%)ZFhz0bX!83Yl16y!>_kWT`5LKU5_&{m7(`s&D#i?4#{0znU5rLP?>p`<!jZa?VqzujMEAg<{Icx!Nt%9P+PPvQplW&py>68Eb)#hWR)5zRoB=DbrhZ|6Th*P1p
FrLbij|1wedl?-#OujJ`@4SJJ(L>pzPn+xt{^Pj)yMP_DC!hn^DwbX?-
0Yp69PHjp>oxF$DHr<O?o@*SiS?b96pKZgS&k9pt#ce;7*_E#C^weme++f>)TiQ5wcGw_#EJ^*JDur&94L7MGM9&6NHtxZ^(GihjXCf(84L2@!9pRqQTwoSgjmgf?l7PN(AJbkiOnliN7wFVN#^mG-
JK~6oa|y%M(X(DRCsH$$N57z@oJkd-sp8-R0$y$FLss$O*V4p-J2SPM?CqPX$Z0!qr#2Qt?>LTX@~U<{^w_?_5B-
v3daCM=+@S_<`@zOsMN)E`q49RdDbQ)7Lf;Z4?Y@pt<Eaa}ANVIr89PAWn)Z3K(wZO8PxrGh4t<;jdAI5<x~YV*H*sm8FJSa9(_Uo-_(4pF|W$CH#oNXE0h+-
nz?fB)mSfEd)J&rF+0TDbQ>AmF`)aas2#eoVSDn)VTiY4ClqPzEI~tkB;sYqZJ(frjlOA`d^wZ;S^RhN!F~+M<Z$?6#B4C2mt)AA$e8*5usu>NBA~7!w6gwg9Wz4gjVD%7!)eSI6nbkh7|SSmW<-
{<b1N4M4qQifhc*M+)nnX(j(xkr*c**WGsacH8kF4&v1{(Ow~J1#FV4riB+hWoQg@J`zla2Ll+z?!cweXrk;=_N~P4QL&iuI`nm{CmErN@s*L;qRtS3kGlD59{_?y4;cozENv9V%L*=La7`=pXIehu
=A~n8Ri}Y{)W3;($Yi}XCZv?mKP7bdreiBG`j6m2UP%Q1Ahxf(2FP+K!at28gI!RW#s<D@z1lBb;+YnFnWiW$Zwdt0xA@^I;GM%K7W~opaEDP=?*|3BhBti7h)ugqObtyn!K^FB_%mE}M6ONCZWz$u
Dt0^EEobbt5#CJ3U`6M+*b~`u7Q?k6bGM6cYT$vHd=x~Pk<8dyeBAPDmcvuTY&!*097Xx*9vnz1VNK!WG?;?B0-WV(39`-
S?9+KXP6VoqZ_{ixkOdShybka3tJ01O{l7UjGPb?}~WGgVl?aL#!K_TWzU(0y7hf#5hm80uoC!7kcMy9|;Wj1o+&i5(e1Lm{cA&8pgfFfRFZuOntv1WeVOeLYz>5hq3kEPj8(BdjmC3K1ax6c#n8po
cCCNg?Wd@NL#se*?=dNmp5?onn@M$agIx@m`eDpGu_phl0m#HP}iL7fprI7O)38^tCK^<VMq_8+-ZXASqqmt$MZ;K{SZM1724S-{o=$dJw3<>Syi=8jDckgxWF#p-
BTM{m?T5lOcuf}%k>5|0VIVKTj^U1T#?4+Y}saZOuFVKz+yD{T27q=+_dmei3=x6D{ZDx1O;O5v<P`qU9PtwVWQCP#?2<K#I)Rd7;P6<w{;A{>f4$#0K{7is>SRYbDuXC$g1NX&|kHV09(m&?xVlW+
PDSba2Ot}3hf{K#)px>}g8{UgldKV+PpZ^D>6tX!y2`^$V1fE52};iww#Qqs96`2KpL5+5-AUjajOM5>fU=aSZl<pbwV9=a(?I&tuv@D%DQSN+^B#3LW)^RntcqO^bAg3Zt$CU?q_T&1;0b}J<N(-
xSR4g`AxS(3~wK96YSoq%j+`4gV#s4pP0M9Z?89I!>m8>L_i{v#e(s~6>M57!fTQh;|FM?NViA0_+b>TpFJ#Z|eB21zpAtWl0mr3iISwmi)j1($qbq!namSIJXYS4Hb2c{l8D%gP#*b4~<c9jX(4Hx
LE0d1CdkD6`guo=lT%)hw;Jh%&KZLYCwjH`FI{oY-
?i1i0;6MD1INDhU9u{OH+D6&rgddj0(8#CyKPDQC^dp_y&Jno|^`*Jk^h|J3q2Z?f7NL);Pk=B%Ee;4aBus)A97glk=k1N20OLeP_{%%fJF*phT2O69fE!nr#q0wbnHjkc~o8F!Z>Jg5j19xpRX^Oi
_{u{WLDRxb2a^QC~9`q`@|Pw!H7J{73x`dD_4<tdc;REkR2y3RqC$<^n22r7Alr_~ldUmJs6D)nuP!;Gp;b<zgESg2HbGE`iL&I_e{Pmv<;{7m_S$wb-
3Wtp;!{vAoU)m=+7uyjw5s|q*w{%8K63_A6ws831-
$AVZDU&ov3=*^11jHq1e;(I{`z!KdpQ{S}k_K(GBLMQ*nctzb7Ny3b;hR2fvd`3F($>Ms2p0M^rxQs<x%xEMt#q#oGd9z1VVyvOOm0cbj*se5F_&$du$w20U#FAi&A(GnHQATR=fs9t^jpJpMWe6F7
bg_3YDMyxQ_nj8;BugiTnf|t|Tm+YC*r|&*GlDDziATyrB`8l4X3HeuFU6wDt+7w87*3DY5oeLBO9{A?h(Po6B{hkAm&&g2aV6(YP0^F{-
k$5$ukI<K7B}<w8?7Oe(zyd|JL^B;CFgCSPrQV`U)QvAc!Ot1EO33R?f5HPYSh(Wyfw?1=mT108JJ(VsJf1`dPt`3S|>C6N~$12cx;%Is4}br(fl5&-
EkZgCaqh4?{OG&WO3cQ$y$_{WMDF??y%Za6h@jZP5%>7h~)V-vOtRKbw-jXJ;$z(;G)P;>0R|jJaFw1iL}->5ecq@a^CtUYWKw0$8IBN({$A;GgF+{(UY256=UuK1-
sq<`KLep_1{Qu$5I}maHR`G4EtSZciK7pohVLMa@4bGvZ!U7j6l<@@vJcYX3grys+v+<!hp2<a?z4I+pHc`jveXfWatYxArC>H*ORqqf+B$%zXloTh~iAHjq2Q(!ec3D=ygV|w-
ResO=SSD%ojEnl9A+NttMPJz-
7$6j}p4fPi}ACc3{GhZnz@|i}p#@3A=@ne&egi5>wP;kQ3O=9fda#;IX#DVzk<Kqet?Ql4`2s9L>euls%pN{P<z{L32l4ZNRAmu|8hdD>CxKENBEklsv#fy_(?yXJXeb`S2b2<l&!(4(Qm@)z%DXN0
ie6VC)@-nYu}Uzno?h6_TK&CFVMylmJQ@H!dw9IJ9d|SZb$N(xcF6x%4=)*NaPJ4u}`DejlUN=35GZrjsiq(5`C{EogCuj3E9yJDG`==eH(ZUA@~b=#-
Ba0?7{6akii+A3Kx7YCw`WUi5j%{++6QF7x?`Qt&E8T6UgLbwwJU%MnR;YEiAKr2p$@7)WmsM=~+;u6jy^+s2F{G-m6=adBL-
t{CPow~)?q;;_uRiNjUJzHxMq=@ef1GEWIk@J%vn=N_%dy_6BTNi0Ec9@uc3{CZEO{Ia&B#p7eP7s8250>ym4y`s9UPZZL>`6|*KbtW9<d8!H4Pn{0P4z{fbez+E#<uwQl!J^<%h6db%A~z`Gm|16T
p{w(n;*2S^u49Yjmg2-
^kSa9a@R;S8PtfP0Yc3;%(30llL~I5zM2!X#E=!OVeI34s=`Hnq)5GJSevciZkhDuq()SVUz3o*D3H9#tT~!`w9vo8Dh*E}(mrsg5B#Xq#gV&64m44eEoX~w|#h3Qb|LuxG534V1|K;Sdh5w9DM6jZ
JtXbHt4pTuj>`|eERYjxJ5z30XTy@=LC1?A3xvB1Ozl4ea>PLke1l6O|HPZfiy4Rmzt1D0p1Cz`=zF>o{(^XrcMI=6l&#|OJ7Ow>}avq~a!`U>_HDu`3g<F;>Dtji33cuK|z&k1|`SvTc!}_S=n~Tc
QDJ^xYww_0Kt<uF^Tcc&sVwHM4st7Sk%v5C|OEa-koip4PDgzfoCD+9g58ixUO1zfj%%JmheGOz|x&Q}2jIvD5yCctuQ?ovAq1p!o2ztdsQ6L^FQk;pvgCu^g`qn+~cMo^p+W<w@aebRT=;j~fwNex
0&s^FSw4BN)zZOr+X3q}cJPayVkVojmz$sIW>?KvP2CdQExS!x>9M1g(C%UV5Ywo0qRpQCbnhsLX62)A=YG6<dC>Cm7FR>1}9>my+=gcTBP@j|RZMBRUYDb0J$!Z6C;tYWb|54EK;&6|B2Qn*vG4Uq
8DoS@@FGjcszeEaD<>f~FPmw^EcMiWI!wT|c+O?YH`%KRgfgBL~OYI?hy(BC!qb-Vi%E`docJb?fW=YJHcRe)oAQRoM#v$ZJa1&S2&bjbTO*bXn8}n7DS<=x(zA6*7s>f4>Kt}v$W&xwBT&=hbyVe>
xMXV((%CUcU)SOtMBvoW;IxVl#obxo%lr;*X(wHs5#~JAt{15B8)Tqw%7L=+CbAj;+2FSnu<A46?uThD4W*ONp0igLG2AA6kW&3$e(7sZ|`7&25R6G#$MU<XYr9Cybh^CUyDY=c3C7ae#GUq}-
JBt8kc;uM(c=~3JmI+&D=)`+bThzTX#`kdOBF|ukgYGM@a<!52tohm{rTr+RtXdiVdsf$|K@dgXT%;fp))uKku%*Lg&)Xu`O7>Is`0KnRWL12F)fc$z7dIL~3c#RC&<T@{#GpJ-
S&fqECp88a8clyPA|1a4mcR6$=yZF6iPlAI1==Vl%>FNvt6WGyzDfPW_M2EA-
>R3_SeUT~1xDME>_2?*#3yXhJFa+wv$gSHXOt7gYm<c~S)P{`V@E*<hj<W#H%kMmPe<i&a2Smil`hP&!AcZ?#Ojd%2Uv}r#Go%Sgkw_GeZqjUSp*~Pi7av#Cd7}vwi}@x?YD+tB<__gp-
s}rjQGiqJLBUW%~km>jJ=&Y0g~z|O1~|lxnD*JMqp#?jYL+1=l;B;%OJWNL7(?&VJX%q5eYtX2`iE)^vLr!W_E|+dYqJrd=GxtGzBgyBslaAxXf|g6xYjooL>OtQmAk$NCqhJKh50tCF>v}Um|_GbW
D5Q%R_pikLgEcyM{;Y-Jd+NTwIrdpRC!fAdC<zbw&X#6)Rxgz6z}en*^{4+9Wv8ToYr4<xgfVt~~fB)DW<B1qq78hdeYYiAINxKIpgvq$)<SRBsKprJ1#;oGZXbKTQ?JXGQJhE@x|VGEkJLeIcSm-H
Yn0eLREJz-+*twK>V)H>-`_h(|nDnZU-b7CB|ba)4s=VnSj*`eU+Jom(&}mguCq1)o}+#6!fafN`W^5HyZ6sAvLlO|rI!K@(Fpl0S@@QHW!bF9UmyyaN<GK?pSc!TgYgED>%$u+}@Yd<U942a-
pnbD_%;khEJujv{x2jtGA%$68;gI(ve_j|hwt6f6e9Lz7-Lni-m>C^|ZQ#d!6E<8pUbo;I;h+G*vXN8Xt&bchaTfUK+|&vtW-YleoGvuSw5$x>!@MLTc#=`O#t8RV3+mktSG+A2LR&aI{<(;{!^YqA
LB)(ROx8UUxi>`W@z!L3!GVwtD{o;z*hg5m~#8(HXFBLHWb`Uq!<tM!7Jss>YwG)SmE5np~Re<~R!^`2vMoVmXGML+2(A%Lp*;q#Rh3L5VClCO=OPO&6^H|s}tqlg%Hb9s}0`Hz48<3Io5zx|It|K*
R=!b;_6=~pV4?KCtNM3q<Jp@()ibFh77F`W(mrtP#JS1*3(-m)`e*}p}%yi7w*ayaP002kBRqV~E#SEfwk5fl|{zAE2%Tq`xb{-``26=1&v+Vwys&j?cKy3d-f@-e=DMriZf8T)db-
!*><_r9QDcnl4XAVZ_8ApwCapJwk#Z!cfp6X!ut(vzgzr^k#MDew&iLk)P2texF)v6nWHKVKDs^s%}3Pwn0P7QmsmPIE@@jD&AoB49Ke6hrX=9>T$sje2!oCn6cojYHMS+X$rv%sw^?Uw+sYb<-
YO(JKmB;|Nl#k0@1w%F7xKayrs6i}1PFs8*I80B4fflW?|)gs4_K$&g{NMYogykF5y5c=yxyzhq7bY?9?bDN4K3IIChGat2gYF_w>mI<%~E#U8tS97HB`Q)6W5-
b#>`2utguI=*&Btf<pl%t+p%ph(=K%p=!SCHzN#X8}ZAT!lbZ%bzu3b_L=y8@;!`L<-
OB<=EzlI>%SGjrdLlu5I_K!nH6i<Q*`cJJ~vbW^h=3!nr9QAju?Mhjh%BB7NJd%CXSWs1K{|*zFRVsFEOoFS`mU1JYB<51|688M(6RbmhkFQ9gpCLm5O8my=N=aOZxb6b91;V-p-
k`E2kodoXm=g9;GdgI5s5W09)o;*!dSvzG-NFfLmQ(pVd5wJ|9>^z9NsmMh0wZYBj>T)KhSt;avu2|&PKn6}*V=dq_NxuNV8tzdf%e`zJ`(DrV1tR>tnJ(dCfk~_wKF;k5GvRZm*EVXXC1)Fc>u3h1
}DM8g=2ZJB}#CGyJBWLMgs_8sEKWye?Ad6Tu+-
Jcq0S=R>ugB_$FAqpcGwMG*fjq<=WW^JXVwOKS?@AzkC{%jrs1a(yF_Q&V>L*z~z!c+8LDpAT46wp_B#fPsq{rh&{xi=aqE|RL)=q=C+lT_Oa0C@`3X~tViZJbp%(HMf5v^K!mW6QcB~oRptFf^7r9
B#XG?5qH;kuGU&}5NsnHd@bMGmwc>`mTR3S;kAw6L0Sx9anv-iwURP>w?IlOw~?gR-JHs)z~$oVTNV0jn8}RPVa2D%9i>l=xvZ+kmIG^E=>@WtiPH^jaRFm3ou6HIx<?b_C_c$a0SkFR)yR+zJ5h`D
c)&UIK`JxUeITfMyBDRc|Zi63h2O5gd=8?lqjuRNsTC3qmyl9k0GAz$ZdqtzEJ164tNNkCrBFqsIybN@d7k07;{aBtSYebfm{OVevHMX(ugmbJ<b@xq1*5*I>1VlTCCP!EH`f6`gfieH$I*7;s6*$l
c@ZsdoD}REkyJ5n*kwQ0oe4jbleJa+1-Noz&`UMHxp#QJVV*;WD$#0Q824#xVY8CnsEWmM1*s^{rUBAPcr|M998}hr4G4iA2)X_aIhb@B4)J-PJ><*67Y3=TaoKj`jjPwL>Qy-
%YJ}#(Hc&f6+K?|EI*Mj{o#ec#t~_kPROo+Z=h&e6LV-Kj7pr#ao5{&p9C+50_#uhkPk+v;MW+KDSR}{+zy6fn}8VKc)RBt~4`~JV&q=O+Bl$xUcl5`T>iS#A?Dvrn3V`4$nG$1j>daWp~>FF7P_qJ
qh>W$@Tt*%fP!HEYdZ+TgAjI$X=W-U8$mLfjE#O^{k{1N|<M%Cn2h+^$b;*2r7NL?IpvS@9ISf+(5UqR<m#iYa~UA8hMlJPtl8$0G0r!uwX_I4Zy@*Ba25Q*&zze1qa-DNunCvg5g!3JG8K`GA7>Y0
qvc~THmv{c22j-$qVDtrMb~ZplA(gk+tS(6HIoe1|DG-
P@B4p?6e_PMKG!Y&G6qhE8J0zqy8{^lL&jPtj?pj`kGP3MLA3}7%vUsSH_7?7=^X%6<}<1^fwGHNE<U5eDqKq6_mtyI{8GzmLV(%O>g<OYoV#yR4|qsx~T|j^BD3ds3X;4f<xsVeBCLE7tAcIqwz)@
PuCEMlhX~7K`re68PxsS<p2}O@j$P%oKwX)zT`fwzT#9DB2&!kPpGg84wML9^Z=(T`)*{yK*=mhLTUUA)tlAT;4;A1scbe&G;uV6E)$Oz3?8qdu`JsVU{<t%oJbs6tW}K^(?e+X*O6cv9!K*1NEbIJ
ekDv>2{Hxr>*3B-vZt@J2j;F`*@Z$@Kp9a8*SkXZ0X?P*AGP+@K&qAp6-5Q*+po{cyzKfgZPrZ5<;-
`RJPbwZw>WEsd_<{4b2Wf&({vH!^^iyEJbA;eA=wJ;Xu0~F?mtX8H4{}?mC<NktCiSCg&XBetn^7}Bh(RSZQj$u?5Ja9W^N^?ntDMz(>B*sBnjyQN`%qhVDGG%Us09CEzALvQe&nG2juBrNz`XMeaQ
Axk*ZSz!CXNU=^gEkxA`*+ie21eo-xfC(R}BrRAx&EbgENclC@H1m{gN}bn2IS7H#(c4!nQ*(|`Z-U;gn=|LrgT_Wvr3TA45rcGRYhC8^znfOSd4%DyaDJufR}3%-XJ#M)^6bo0p)-
{EtwK|DJK#=ER@G-
Nm0q;BnrVz9`I2z(m?Ww^(19hT!e#@l4gy2^6KfenC1aoZ?eQ2+wwW(iLEicGB*iqqUL#$d0+7%ZYFT(TXc*A9FmjXuiClMTn;raGa`mFHIgL0e&|1V`^cHs#SOaD`QKo<O56flq37HzP?IOkL8jP8
B)6!sjC>HR~dGiuAsf3<?!Wj&;vPH<3pQ3uV5)bgZwUzO*SrgpkU3BNOMI>{eu)wW2KU_{+{b754IL#gN^M$X27P-L%@3&^^-=SB3~2ysiYQTgRxA#)x~R{o>v--_AKS+5zF(m{c=HeIJko2HT{<Xm
$x&xB)DFh>Dpm2ueFcI?p}GpM(i_B9t6s?o?<Db?M484MR-%<2Lth$HVg5S*)z9mb(nTO2?(&M?2piQnLDKe@eK>fiN$z7ux2&(C7~q^VN6{-
lKKM!aXkT4n7a>g@&Y5TQ3cGYFBV<Ec4{&j~WGaP#FEmbw1ys!wv2_4@BENnfDuUL3Xf1=XHWeha=CaEVsQQ>feDLSkYV`lhKZmaESi&%-
}?x(>vzv@Zj}kqjxk`9wPRUo6_hXHEg0yrMc+=;%_nOgHi|EcyIH*)C0UjPz>Yi@!n85<ko1w^f{>Bz#sXIZzT1)n~(Wr8nJj<*9}DlLK;Be$6JA%EyXkY)F7~JK*Vc*v@7h)gxR{-
R;K^6GJQ>diRn>5Lz1HPok@yV04ITbob}hjmWweCjzK?zy>v{jOVjgrQw|DRH>(5hXfOK^(9XK0y4@%Pc#Z83<8SRn;mh*H<vjybR5CJ-
cY^5&)LlX3aI!4dMq$0cT%wp}dGD_QNB~}V&3vZ!KqW!B&znZg*j`xZ!9IHcO*J_i%@da!y9@0}`QAX%Wh4bo-}AmI#5-W9C*n0hO;iwf4$BxbYu_R{3Qkl=KFN|*nPlNZw8;_J{WaqSc{JLZfko-
Bhw0i{Lo;lPo9=}j$!1Ria*JFNHgVzY4M|Hhv0XQEy~M-IdXvBec@0U+7(l>F3V^ik{@No6X;DHdN+%*`Bl2djdDF9-UO>?_chhM>;D>Kj$jtT@M6V{lzRSd3OVlLMH-jY53x>sTUFHGDvg<&s3}D|
!%+!&b<rbuARI(D2sbm&!kvHQ-
>>XC0=&^H~f=gnE>A%(I7&CWY&ZUrNWU%*K3z08@!_3=gi~L`H5XxMmiTayDKB@j1TSPtH&Jy}bU5{X8NQs>K5qqW1;gy4O4Iwu6cs;3XJC$*dHwSlPOkCRq%AB+f)_Q0oa9dH@7hL%+C4&i{8OiOI
zFBCCb-
Y7*)vTDwVuO+QG2_UFuPL%3iLy!jX7JzdK#@^_u#*KYS4&PZEO^h4cYrH@xFX*^2b&=~tu%%phS}2I0L0^<o+_|C8NFLSfxOh^h0RfUun^NNRd~^wD8z0>xP;bRvuaKCc(de|a~X<9urg3UJP(VH5(
VpG&qDr4*@Af_Nlb5>l8HxDhM6pB-
u(+nW5h)4su<yog3n$01RxQLk&!lAU(AehHO0Rue^MrRR>CkJWyn0?XdyhwMfV7C66XUG3iFG@m)?FNiOL1l2HrIP6k^t#5F^A$hb!OZ_%HFzJTB4T1Z7^OxMZ~ke*0pDnkS0n6%})NT;-gZ11h`I-
_mjPU^<<(M6*LN?CGkqFN;U0m`xB}5;Uy9W2^(3C0mWeY56HEv+4RR$gME+20n#q<W#Yr=&+2;;~XBjC7{2Fjy3r9n9XjAnqtsX0XMd|8o(>-
4&6D?O62+Eyv!a%Y9_ULT%s@come0g@H#uWB#r=YPjb`-nq`EmjR`_o_`7H7yMpF1Tx7McW}A64QiVY2u97oeoJyU-smQmX>_&yJM`l-2yYc3?qh1aKC0NQ8VTu-
2?^YcSxjt7?D^}w&?dE&pY^aYquQu0X1ld~{`_+b%+C7s%3t5z$V(sv`T~=GYM4K9e9GuQP@%7|0MqNL_atrFXXkQobx4P&U;Ac(~KIzzIue-
f=6e{v5!8=fPxQLpzK1(Y%Q=CV|oC;P9y|_XQ$PGja4gEebR`O0A;|Ul+)qBO8sfiL&_DTGKWO^MX4diM7WJ?c_WV6HW+oi=G1xc6kN}gOIVBq%AT91$(M<nwn7FZ=bLFxdn>w69ZHk{)_(4(4gR!E
#~NLD=!(0x0J*PB~{+}Uc^6$`iO1{86W@TFHqzGyr_)76kjuQQ_|m?X9SD#gRcs+xRQYb;Jh&#YvOnv^ko7*J69-
c}HcR7J+Zn$Efb5Kz6MjKrcgLUlFLbkJk~x{<`dBTbqg+1`!Q?O(8Ni56Fry;F5|GTB+#KRQIzPnL~v*<0pE6z4``LvgXSb;3eyi<YJ;=WZ9yY5+3{X4)pJ-
aDf@j^?Ji-}+QQqy41_E>ns(I4wQcU}o&fE5e5GY_K*v7j9cD-m4~pl?<{pAfbdjYTTbnXrkj+Z)0tQrRu&cQzD-_sm^r+_A)=cV-;5y5x@!0wc3#qqmS%`K11Ptp{i9wfR~q-
oF{y42XT%|76UjgGp*wQih5{Zf7He1st^64FI9iW1dSR$vL4o{6UYMYb!UEkSH9XB@oiSEdTnnuy!5Q&UbVo4^+%{X)luMYIk@)|lBuO5ttyh{A>FJ6-
2K6*2(MG1DoWTkVZB8#IYv%AOC^t`#%#^zb;oF`7T!GmetXACxDv=sEcXSVu=ZYH^z0F7EB%^CDp=tL3M-i<?c~v8?v`|IsB@+d#Dep~W&-
eOT{z_sKQo;EKFidwfHekLy5PML_@q=dW>O&ftWCrGm-^yhY(^HAn2XvdKUpa7YuUaWESMW)%Im!jKbUP(_$O+8aXG=gu6(knobv<m7xP$_CZa#4I!W^G5vj2dk2-k~n-
_+>_9xV)%4n4n`rv#s{ta64bY!r4GVbDtvcDB8P@S$1D`F*>&PNz33>#s0M^SMZGnpcc@YjF;*FXK`U;g|be^3x%ij=}BFtpK}5w#SXcQG|pLsaN@9j^A~|1iRLTu+u5!sQyEKWPzb$X~4YkP*T*?q
p=t2-
r!8nlrBEB;9``!7u~O1ktLdYT5v??8a^5r5D$ug9iAVJm>GX?LhNig+OsS4*_=LiLR}{zTG}ER_JzasRb}pjq6VYS?@znXghe>No#hN416p&nH)4(bwqADn4NbxgeNQH8kyDU9F8iI=}ex?Z_B;<7`
B7<h-$HuU;+gl_*-R6U>E;X9%P+W&q|9mdB3e^aD?+{5wUPGx-Q`Ygvd_81!`&oofdMbg1vgO>Y|qbl2QdeSPf@P5Rsp(?KKypl9o0Ml$c8zbo6Cp-%oViMN8Fl*YTVtmyKcQnO!-
ha=R9%H2?60a3cgccK;1QbkXE!lXTW83_g=hUzomTY#Qhmn+(gEXJ;~w5~*g?Wui1Ffr<{hO}ZL<9r<&`@Vu2Z>?Q!=UT_m$0!JVwR479;CZNc%P>>1i$lN#tVY)ggVKBZ9Q%oMtLG+70bfBQRgu%U
~C;8(zVhI)(2?E-Y>^PWzZUH?^Lo2sGeMb>WSU<E_U1Wt0q$~nC)a-#qgSVtaETjVh8gnt}Lyii|EphqaO>yr!6v2qojG94SAURgTlCGlA6-
?EP*M3q)b|$Yn(0Y~P=lvBucOv4s|3Sdd!K6;G!f?AsMeW{Jy0$t}+9SgOd~JSRLtzcO>f7phPiq{6<$!CXts}^qLD_oBi@#-
%$>Bnf3j|gSL`E$L4iLzxL3Yrb>Voj1i%P?iJ|9OkVX#<jU|Q>r_~Xim3eG^M#5PhId-
r!?q3qZ!V$(F4yBHts3Z*?NY<5=?h||K!$glp8mqp!I*q)1wsgTl*71$TRq~((AOrEt`nP844viNG3)Yo+_#1!krn>8-
Rc`Ggw&KFXKKB^W%`&Y(fcSsc2gYD)G!K|9@CLAs)Ty{<LKP$M$LgRU*&VBcMQQUh)iMEX_GZ$?jqWwhu25$=Fqs8$7n=bNfX2=Hy{ZCYz^O6GRux=ep=OI#P2i?({;XPbT?kG_)U94p=2Sv6Aqr+6
JN9^(#J-H5xYjZ8;_NsdE6F3eUTFw<&4*i;Df4%~`5TFzZ-%Gx1106ZKPJ*xJ#WYuDO9X=6`9{HZb@I`IcJv5z%dO-5+5S$n5cC#<{>#pwcf#y@W>;5wPvc1~QHk_<c+1x@-
tA1xxc4XY$B5t%QXLq@`NHhMlVMy1k{Nn+b0-rCLRB^LzTsckK@}3N1SE>Q(K31yEi3@?3#MUUn0<g(5lK0shWbekRROM+_|a#?!Orke)NjGr?DLPg@!pk8+K=)vfPcp)-$%OiAK)Yo-
9#NY4M1S~pZV4qSKfU|?xzu~!!XHyoc(QQsxJEY<oQ?0r|kory^pN2DyBiN0#&&SQ{;IyWBDJ$&QMNv1SS{@nj?!*CUwA5Oq1wYw4un!^$x+9)QmZBtTJJ&_MPbwjupx;RM+d!A}@@6q=#5JSNx{8a
k&<6bzGh9QWH-x*EjvFCME}Eh%s=i>uDy(TC-wZY4J0%Yq;EZdEWF!kqz2g&8X&9B5&pdo|<k;vP$Wo-
Y1c#TX8qK`A>W&Lde1=>~wc;rabCF#jbf+0ZQROa5)GlYi2nzlwvA!;_F4M1;4t(IyK5QReCdoUL`=q5H^t$YX+*|Y^KU-
5lgF$HB)3VveL!$<!POob86JBVr2@RFuO!BNLB;ya&ERyfcX$Z(C3j3Po75tM27)$)dN*Uv|Zy~qaFpdlRC(|9gL|%xgj;)m}{}IU{LVx{H(>rLtbP;lTH|UuZaotlawGQgP7XJNCct%;Vc}j&qQK@
Y@iB9UbE+w*$i^j0&%ADn=m8oFe){)=8gnfGbS=tMun<3=FBK<0$B#!<Q)XWDmBs6-
MH1lqPLQ;=Uznx`o#Ob0^jwA`lTtUhted(Out(ucHJr65v1zeom%x>{D?zsx}vxax<E5}Gq5O920Md(O*#B4Qgb?j8an>_%=ObjFdd=78M^j;`TY3v%28FkzR5qrA8i%u5U<3OO!1xegnU2u*zUomI
tF=lAF+);={Xv7yPNZRk*q=LA6PZG{>N@nAAV3H=2jTozEe$tQdBS<d0B1}b|3&Wc7?)(U|*9Yn2?D=YF=Zi>BJcjj=EIRMKQJ*Gu0+Il<Q`!o#~xp%^#a%?KewpNevWxER$IEflDhuS^k7!$eFxWc
|!eMOc4^edR3KSk#5E8=b`{EvDj7Y10-=4t8IUMK9dJqH*5dN)i&Em_t7M^h*sVt0gZoKIV(jq5|AYIs0qkiS2Lr|6I>;-i6(8nA$o)of#+)=cF)j)FI}Uzu${H-
7QkXHRL^dGMZOts{Y40LwMLqp{=97QA*WVsH89hbh>uu50WrJl;jkF}Fu+|pTt|6zZE|3Z__f&hBBwxkQn^_W-
UxMS1P*C1WVUR`hldl2pcXL;rCFh8wL=qyf+4WF=-7<vbu>exO1HW#Im^i4W5UT6uGh}EsPJ_CA%U`XB@>!$EfFqyES>_^dauH{EDtyWAFHIpo`+<E9F{A#4PpV7!a?2sr1sF|G!+e7PJ_9-KO9RH-
bI%N-g(BT)SWQoj6uq<s7yN2j;Mz#|A_WvCBZ~1V%KJyX~ho5$jmr$&yOySbk~)-o6E$6g-Lw2fPt_dHo;M<))w%CS#KxrF^`k*#xpGA)TBEqG1<M=sU*#)Y!;&nJnP9kLQSf#qgJU4D{dA`Y-
xFWIW&YogB1v&_Gp8h!BtEr!=y!A=?MMDUR1bcZql@hK0OLZEz~vriqpgdC=2w~RYqG0_Z9zYmK7Y`TG31EoI7%`)1p+_K?67ee$r4(=Bf-
MPmVVn<(3i{JM|~AvlKyi2%n#Hc=w&j^77*dc@%2mcfS6dA}Yj}grQl<uRC4TOmZy&$E%rKhZv_R&7fRF!WAOfS!C1RbR?TPl4c{D$+&#xdR}{a8RWE?qe%4>C^q3TN;NYd(@0vVr~Wkh>y>hGo-FL
M35ynSPEB{GR0cs<TILEUt7$vRs;qnONkzStjzs*CGOu{>bQALtVBx$6M#rowa{EQb4lC41v80PrmmyvIjEKHESyAV%Yx@%%*n7ObM{)F^Rjy!Yvl4koIbhv#dbAsPSriQg6_=TLC+SKQWZS_C+mK=
)ot|K0!8ID3kfz2~ioAprAkso7A*V*zrwWjdq<f_oM56_5#i1OKi94GGfJjR@>;-`a;DJ++`s!T@u<^SUM+a(CvEfOw9qX@Y$+kt{|5mJ8ZrBsuF_C-|LTc-
QWR!4(yqaQF#Ec?}iTuR%^Pm00H^M~vNaqzOrpzpKmt+ejH`;GGu^JWkXza|A)phLI0o7#fQHv~L>a1LtPenvJQXH8}9!%Cf-654s6(*4@;poCd{{J)L6^55T62X;iuktb-DHFRb8=yX!a8)cmb`#4
5X%u5i&T^)BJAa&*PA4L(o{$srSABU6s;qd?5v?Br`6=DYL?J}Di4u)_|LiDy9kfi1(KrLKDBN5&<YawBu_hQ#xN9J};JOk0k0@JD)Ko}H5#T~b5Jz|MMzdO_Tn1}}lacHeHt<lk%=Rb(rj|5tr<n8
=SDiD7d$nxJV*ZaZFK2Vasti&%W=+fLWKSS6Tn20h(0~*uW`-jcTl6Y53zwZFAT3H=6G1d(S9N7(W+$kO0VhR=S=r>_5>AI~xF)zQT<Ws82^-
egR>2<qRVJn(U}8mKl_BlrN{_fSAG*!eVX~XJi5o=10*-1I3u9zzWK$hRv{x=2{75Ey?GcM(TwCrh2DS}ryLV29xOXhxsxXLgQ_q_TOfHk270KkX(PpbGY#Rh7Ym^_vG&#nc<-
S`c;C`j}bu+6_d5@$pIjEe&4(<zc5ehaHB_v4~;ru0drk%b-
6moHn)oz*hPtk9FTAGGI>NMZ1Yi9KXffK}#(dqlDQCTkNBnYFx{)>|CM3e^1VH0}j{Ozrp2gV<l{gX?tgSdxoDlC+<^Qhm%fA%}rt%=GjLNqI^jn-
=t|2BH?9BYCsjEobU8K!=1DAVL_vE7?9bfCZ(T(U@x?P}j}X1iQ&C3Tn)D#QTlx8!IqPDKM@q(cyZKDJPv;d(aErO@b%Y(050T`o)~$}rEqQJ_pSb)Bl2wOW`gB>PL2w9L+yj7UqhrJ73~$x8`$gTo
k1t6$cXs*BV-mP{}AF*p=F*fS2Vo*5AImPHs1E7*rs_%|p*P8`3ak~JDY*%glHKQFeTzUL@wD?66}kqdJbF$v7EXfPPb9L0Dzbq3Ma>fjHK%IHZWC?KHn=ZA#122XB5@_&>?VnsPWhbu77cO^f#SW#
2aoS#Z~)zkSEf;DJ|N$V2Xo-6<tzHz#}<KfJssY%mW^3xFh_5jz1;R{n<0O1srPB>74618M9QC&3PpA=T%)~CL<BF370k_xP*Kw9<n>hn=i-
$@S4=CWt?lw?J0#3R^Z9#0b2wV^^=C9#a^Y8xzb%thRWkaD`8x|HCFR6eYqo}h`Qsw!YiU5t4Mc}$B~km}pD7AuLNWPgB|pu=jX9-%XQtLQJ%nE&_x2fTX08v
""".replace("\n", ""))))
def logo(name, key, height, loc, material, parent=None, rot=(0, 0, 0), sx=1.0, shear=0.0, depth=6e-5):
    k = height / 1000; P_ = [[((x * sx + y * shear) * k, y * k) for x, y in c] for c in LOGOS[key]]
    return plate(name, P_[0], P_[1:], depth, material, parent, loc, rot, bevel=min(1e-5, depth / 4))

# ================================================================== ZOTAC RTX 3090 Trinity
# local axes: X bracket(-) -> tail(+), Y PCIe fingers(-) -> top edge(+), Z backplate(-) -> fans(+)
GPU = empty('GPU')
g_back = empty('gpu_backplate_grp', parent=GPU); g_pcb = empty('gpu_pcb_grp', parent=GPU)
g_sink = empty('gpu_heatsink_grp', parent=GPU); g_shroud = empty('gpu_shroud_grp', parent=GPU); g_fans = empty('gpu_fans_grp', parent=GPU)
# SPECTRA lighting, two addressable zones: the whole graphic of the side bar, and the emblem of the backplate
M_BARLED = argb('gpu_side', 0.55, 0.05, 'X', 7.2, 0.45, 0.068, True); M_MARKLED = argb('gpu_back', 0.35, 0.30, 'Y', 24.0, 0.35, 0.0, True)
for k_, m_ in (('gpu_side', M_BARLED), ('gpu_back', M_MARKLED)): ARGB.append(m_); ZONES[k_] = m_; m_.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.20, 0.20, 0.205, 1)
FAN_X = (-0.1035, -0.0025, 0.0985); FAN_R = 0.0455
Z_PCB = -0.0195                      # front face of the PCB

MK_OUT = [(268, 104), (180, 338), (197, 370), (181, 416), (362, 612)]; MK_IN = [(268, 104), (276, 350), (338, 500), (362, 522)]
def _mk(pts, s, flip=1): return [(flip * (x - 362) / 265 * s, (355 - y) / 265 * s) for x, y in pts]
def mark_solid(s):
    """hub-cap mark: two solid horns meeting at the chin, and two slivers under them."""
    outer = _mk(MK_OUT, s) + _mk(MK_OUT[:-1], s, -1)[::-1]; inner = _mk(MK_IN[1:], s, -1) + _mk(MK_IN[1:-1], s)[::-1]
    return [outer + inner] + [_mk([(168, 492), (205, 566), (262, 580), (212, 520)], s, f) for f in (1, -1)]
def mark_lines(s, w):
    """backplate mark: the same drawing as an outline."""
    L = [_mk(MK_OUT, s) + _mk(MK_OUT[:-1], s, -1)[::-1], _mk(MK_IN, s) + _mk(MK_IN[:-1], s, -1)[::-1]]
    for f in (1, -1): L += [_mk([(356, 606), (200, 568), (166, 490), (236, 512), (318, 566)], s, f), _mk([(196, 552), (290, 566)], s, f), _mk([(246, 282), (198, 372)], s, f)]
    return [thick_line(p, w) for p in L]

# ---- PCB: positions read from the front photo (pixels) and scaled by the 89 mm PCIe connector
PS = 0.000129
def P(px, py): return (-0.157 + (px - 80) * PS, 0.050 - (py - 33) * PS)
gb = Board(-0.160, -0.070, 0.256, 0.128, 2048 if PREVIEW else 4096)
smd = {'c4': [], 'c6': [], 'c8': [], 'r4': [], 'r6': []}
KEEP = []                            # occupied rectangles in metres
def occupy(x, y, w, h): KEEP.append((x - w / 2, y - h / 2, x + w / 2, y + h / 2))
def free(x, y, w, h): return all(x + w / 2 < a or x - w / 2 > c or y + h / 2 < b or y - h / 2 > d for a, b, c, d in KEEP)

cans = {'red': [], 'blk': [], 'blue': []}; CAN_TXT = {'red': 'C21U\n1200\n2.5', 'blk': 'C15U\n330\n16', 'blue': 'ECZ12\n560\n6.3V'}
for x, ys in ((497, (162, 222, 282, 341, 401, 461, 521, 581, 641, 700)), (1312, (160, 220, 281, 341, 402, 462, 523, 585, 646, 720)), (1232, (203,))):
    cans['red'] += [P(x, y) for y in ys]
for x, ys in ((237, (200, 320, 380, 440, 558, 617, 678)), (1570, (225, 285, 345, 405, 465, 525, 585, 643, 703, 760)), (1312, (75,))): cans['blk'] += [P(x, y) for y in ys]
cans['blue'] = [P(237, 138), P(237, 498), P(1885, 470)]
for kind, tm in (('red', T_CAN_RED), ('blk', T_CAN_BLK), ('blue', T_CAN_BLUE)):
    turn = {'red': 0.0, 'blk': 0.0, 'blue': 0.0}[kind]
    scatter(f'gpu_can_{kind}', tm, [(x, y, Z_PCB, turn) for x, y in cans[kind]], g_pcb)
    h = 0.0058 if kind == 'red' else 0.0062
    for i, (x, y) in enumerate(cans[kind]):
        occupy(x, y, 0.0078, 0.0074); gb.disc(1, x, y, 0.0037, 1, 0.0036)
        text(f'gpu_can_{kind}{i}', CAN_TXT[kind], 0.0012, (x, y + 0.0007, Z_PCB + h + 2e-5), M_RES if kind != 'red' else M_RED, g_pcb, rot=(0, 0, RAD90), depth=2e-6, line=0.80)
        gb.text(x + 0.0050, y, f'C{100 + (i * 37 + len(kind) * 53) % 899}', 0.0009, vert=True)

chokeL = [172, 318, 385, 455, 530, 602, 672]; chokeR = [85, 160, 228, 298, 370, 440, 513, 585, 657, 728]
ch = [P(402, y) for y in chokeL] + [P(1410, y) for y in chokeR]; mos = [P(322, y + 3) for y in chokeL] + [P(1482, y + 2) for y in chokeR]
scatter('gpu_chokes', T_CHOKE, [(x, y, Z_PCB, rnd.uniform(-0.01, 0.01)) for x, y in ch] + [(*P(1237, 125), Z_PCB, RAD90)], g_pcb)
scatter('gpu_mosfets', T_MOS, [(x, y, Z_PCB, 0) for x, y in mos], g_pcb)
for i, (x, y) in enumerate(ch): occupy(x, y, 0.0125, 0.0082); gb.rect(1, x, y, 0.0118, 0.0084, 0.00012); gb.text(x - 0.0068, y - 0.002, f'L{16 + i * 3 % 60}', 0.0009, vert=True)
for x, y in mos: occupy(x, y, 0.0066, 0.0066); gb.rect(1, x, y, 0.0068, 0.0066, 0.00010); gb.rect(2, x, y, 0.0062, 0.0056, None, 0.5)
occupy(*P(1237, 125), 0.0085, 0.0115)
grey = [P(573, 157), P(573, 755), P(1883, 543)]
scatter('gpu_grey_chokes', T_CHOKE_G, [(x, y, Z_PCB, 0) for x, y in grey], g_pcb)
for (x, y), s in zip(grey, ('2R2\n2018', '2R2\n2018', '4R7')): occupy(x, y, 0.008, 0.008); text('gpu_gc', s, 0.0021, (x, y, Z_PCB + 0.00352), M_RES, g_pcb, rot=(0, 0, RAD90), depth=2e-6, line=0.8); gb.rect(1, x, y, 0.0082, 0.0082, 0.00012)
sm = [P(1645, 280), P(1740, 280)]
scatter('gpu_small_chokes', T_CHOKE_S, [(x, y, Z_PCB, 0) for x, y in sm] + [(*P(1768, 762), Z_PCB, 0.0, 0.85)], g_pcb)
for x, y in sm: occupy(x, y, 0.009, 0.009); text('gpu_1r0', '1R0', 0.0028, (x, y, Z_PCB + 0.00402), M_LASER, g_pcb, rot=(0, 0, RAD90), depth=2e-6); gb.rect(1, x, y, 0.0092, 0.0092, 0.00012)
occupy(*P(1768, 762), 0.008, 0.008)
sh = [(*P(x, y), a) for x, y, a in ((1655, 222, 0), (1745, 222, 0), (1643, 337, 0), (1728, 337, 0), (1637, 630, 0))]
scatter('gpu_shunts', T_SHUNT, [(x, y, Z_PCB, a) for x, y, a in sh], g_pcb)
for x, y, a in sh: occupy(x, y, 0.0085, 0.0045); text('gpu_r005', 'R005', 0.0013, (x, y, Z_PCB + 0.00092), M_SILK, g_pcb, depth=2e-6)
tn = [(*P(720, 173), RAD90), (*P(1090, 137), RAD90), (*P(1090, 210), RAD90), (*P(1207, 722), RAD90), (*P(1248, 722), RAD90)]
scatter('gpu_tantalum', T_TANT, [(x, y, Z_PCB, a) for x, y, a in tn], g_pcb)
for x, y, a in tn: occupy(x, y, 0.0045, 0.0098)
ics = [(*P(1770, 428), 1.1), (*P(1770, 588), 1.0), (*P(1885, 612), 1.15), (*P(1175, 115), 1.15), (*P(630, 125), 1.0), (*P(1870, 90), 0.8)]
scatter('gpu_ics', T_IC5, [(x, y, Z_PCB, 0, s) for x, y, s in ics], g_pcb)
for i, (x, y, s) in enumerate(ics): occupy(x, y, 0.0066 * s, 0.0066 * s); gb.rect(1, x, y, 0.0064 * s, 0.0064 * s, 0.00012); gb.text(x, y + 0.0044, f'U{i * 7 + 4}', 0.0009)
scatter('gpu_bios', T_SOIC, [(*P(760, 742), Z_PCB, 0, 1.15), (*P(1195, 775), Z_PCB, 0, 0.6)], g_pcb); occupy(*P(760, 742), 0.008, 0.009)

# GPU package: nickel stiffener frame, green build-up substrate, capacitor rows, bare GA102 die
gx, gy = P(906, 467); occupy(gx, gy, 0.056, 0.056)
G_PKG = empty('gpu_package', (gx, gy, Z_PCB), g_pcb)
box('gpu_substrate', (0.0535, 0.0535, 0.0012), (0, 0, 0.0010), M_CONN, G_PKG, 0.0001)
sb = Board(-0.0205, -0.0205, 0.041, 0.041, 1024 if PREVIEW else 2048)
for a in range(4):                  # fan-out under the green mask
    for i in range(46):
        t = (i / 45 - 0.5) * 0.030; u = (i / 45 - 0.5) * 0.038; c_, s_ = math.cos(a * RAD90), math.sin(a * RAD90)
        sb.line(0, [(x * c_ - y * s_, x * s_ + y * c_) for x, y in ((t, 0.0152), (t, 0.0163), (u, 0.0180), (u, 0.0204))], 0.00016, 0.9)
sb.route(26, 5)
for sx_, sy_ in ((-1, 1), (1, 1), (1, -1), (-1, -1)): sb.disc(2, sx_ * 0.0182, sy_ * 0.0182, 0.0004)
M_SUBST = board_material('substrate_green', sb, mask=(0.002, 0.036, 0.046), track=(0.004, 0.054, 0.064), edge=(0.10, 0.12, 0.05), rough=0.24, metal=(1, 0.75, 0.4))
plate('gpu_green', rrect(0, 0, 0.0402, 0.0402, 0.0006, 3), [], 0.0004, M_SUBST, G_PKG, (0, 0, 0.0017), bevel=0.00005)
plate('gpu_stiffener', [(-0.0270, -0.0270), (0.0270, -0.0270), (0.0270, 0.0270), (-0.0252, 0.0270), (-0.0270, 0.0252)], [rrect(0, 0, 0.0400, 0.0400, 0.0012, 5)], 0.0015, M_FRAME, G_PKG, (0, 0, 0.00235), bevel=0.0002)
rows = []
for s in (-1, 1):
    rows += [(-0.0155 + i * 0.00105, s * 0.0176, 0.0019, RAD90, 0.62) for i in range(30) if (s < 0 and i % 9 < 7) or s > 0]
    rows += [(s * 0.0172, -0.0145 + i * 0.00105, 0.0019, 0, 0.62) for i in range(28)]
scatter('gpu_sub_caps', T_0402, rows, G_PKG)
DIE_W, DIE_H = 0.0258, 0.0288
lathe_z = 0.0019
box('gpu_die_underfill', (DIE_W + 0.0012, DIE_H + 0.0012, 0.0003), (0, 0, lathe_z + 0.0001), M_RES, G_PKG, 0.0001)
box('gpu_die', (DIE_W, DIE_H, 0.0008), (0, 0, lathe_z + 0.0005), M_DIE, G_PKG, 0.00006)
M_DIETXT = mat('die_text', (0.42, 0.46, 0.55), metal=0.5, rough=0.5)
zt = lathe_z + 0.00091
logo('die_brand', 'nvidia_word', 0.0036, (0.0004, 0.0064, zt), M_DIETXT, G_PKG, depth=4e-6)
for s, y in (('S TW 2032A1', 0.0006), ('SNNB1P.000', -0.0020), ('GA102-300-A1', -0.0058)): text('die_txt', s, 0.0019, (0, y, zt), M_DIETXT, G_PKG, depth=2e-6, spacing=1.12)

# GDDR6X: twelve on this side, twelve behind
vr = [(620, y) for y in (311, 415, 518, 624)] + [(1197, y) for y in (311, 415, 518, 624)] + [(x, 164) for x in (803, 909, 1014)] + [(993, 743)]
VRAM = [P(x, y) for x, y in vr]
def _gddr(bm):
    add_box(bm, (0, 0, 0.00025), (0.0136, 0.0118, 0.0003), 1); add_box(bm, (0, 0, 0.0008), (0.0140, 0.0120, 0.0009), 0)
T_GDDR = template(_gddr, [M_EPOXY, M_BLACK], 0.00012, 2)
vrot = [RAD90 if y in (164, 743) else 0.0 for x, y in vr]
scatter('gpu_vram', T_GDDR, [(x, y, Z_PCB, r_) for (x, y), r_ in zip(VRAM, vrot)], g_pcb)
def _dot(bm): add_lathe(bm, [(0.00042, 0), (0.00042, 0.00001)], 20)
T_DOT = template(_dot, [M_LASER])
for i, ((x, y), r_) in enumerate(zip(VRAM, vrot)):
    occupy(x, y, 0.0128 if r_ else 0.0148, 0.0148 if r_ else 0.0128); gb.rect(1, x, y, 0.0128 if r_ else 0.0148, 0.0148 if r_ else 0.0128, 0.00012)
    gb.text(x + 0.0088, y, f'M{i + 1}', 0.0010, vert=True)
    e = empty(f'vram_t{i}', (x, y, Z_PCB + 0.00126), g_pcb, (0, 0, r_))
    text('vt', '0PT77', 0.0017, (0.0004, 0.0016, 0), M_LASER, e, depth=2e-6, spacing=1.1); text('vt', 'D8BGX', 0.0024, (0.0004, -0.0012, 0), M_LASER, e, depth=2e-6, spacing=1.08)
    text('vt', 'M', 0.0024, (-0.0050, 0.0014, 0), M_LASER, e, depth=2e-6, bold=0.02)
scatter('vram_dots', T_DOT, [(x - (0.0045 if r_ else 0.0057), y - (0.0057 if r_ else 0.0045), Z_PCB + 0.00126) for (x, y), r_ in zip(VRAM, vrot)], g_pcb)

# connectors on the PCB: 3 DisplayPort + HDMI, two 8-pin power, fan and LED headers
def display_port(name, loc, w, parent, hdmi=False):
    root = empty(name, loc, parent, (0, -RAD90, 0))       # opens towards -X
    o_ = rrect(0, 0, 0.0074, w, 0.0008, 4)
    plate(name + '_shell', o_, [rrect(0, 0, 0.0062, w - 0.0012, 0.0006, 4)], 0.0195, M_NICKEL, root, (0, 0, -0.0085), bevel=0.0001)
    boxes(name + '_core', [(0.0004, 0, -0.0120, 0.0060, w - 0.0014, 0.012), (0.0002, 0, -0.0035, 0.0014, w - 0.0052, 0.010)], M_CONN, root, 0.0002)
    boxes(name + '_pin', [(0.00100, (i - 9) * (w - 0.007) / 18, -0.0030, 0.0002, 0.0005, 0.0085) for i in range(19)], M_GOLD, root, 0)
    boxes(name + '_spring', [(0.0038, s * w * 0.22, -0.009, 0.0004, 0.0022, 0.0075) for s in (-1, 1)] + [(0.0038, s * w * 0.40, -0.012, 0.0006, 0.0012, 0.011) for s in (-1, 1)], M_NICKEL, root, 0.0002)
    return root
PORT_Y = [P(0, y)[1] for y in (195, 367, 545, 725)]
for i, y in enumerate(PORT_Y):
    display_port(f'gpu_port{i}', (-0.1588, y, Z_PCB + 0.0042), 0.0172 if i < 3 else 0.0152, g_pcb, i == 3); occupy(-0.150, y, 0.020, 0.021)
    boxes(f'gpu_port_pins{i}', [(-0.1392, y + (k - 9) * 0.0007, Z_PCB + 0.0006, 0.0030, 0.0003, 0.0005) for k in range(19)], M_TIN, g_pcb, 0)
PWR = []
for i, px in enumerate((1615, 1775)):
    x, y = P(px, 75); PWR.append((x, 0.0545)); occupy(x, y - 0.004, 0.0195, 0.024)
    power_socket(f'gpu_pwr{i}', 4, 2, (x, 0.0545 - 0.0115, Z_PCB + 0.0052), g_pcb, (-RAD90, 0, 0), clip=1)
    boxes(f'gpu_pwr_legs{i}', [(x + (k - 1.5) * 0.0042, 0.0405 - r_ * 0.0024, Z_PCB + 0.0022 + r_ * 0.0021, 0.0011, 0.0065 + r_ * 0.0045, 0.0011) for k in range(4) for r_ in (0, 1)] +
          [(x + (k - 1.5) * 0.0042, 0.0378 - r_ * 0.0048, Z_PCB + 0.0010 + r_ * 0.001, 0.0011, 0.0011, 0.0024 + r_ * 0.002) for k in range(4) for r_ in (0, 1)], M_TIN, g_pcb, 0.0002)
    for k in range(4):
        for r_ in (0, 1): gb.disc(2, x + (k - 1.5) * 0.0042, 0.0378 - r_ * 0.0048, 0.0013, 0.8)
def header(name, cols, loc, m, parent, rot=0.0, w=0.0058):
    r_ = empty(name, loc, parent, (0, 0, rot)); L_ = cols * 0.002 + 0.003
    plate(name + '_w', rrect(0, 0, L_, w, 0.0003, 2), [rrect(0, 0.0004, L_ - 0.0014, w - 0.0018, 0.0002, 2)], 0.0050, m, r_, (0, 0, 0.0026), bevel=0.0001)
    boxes(name + '_f', [(0, 0, 0.0006, L_ * 0.98, w * 0.98, 0.0012)], m, r_, 0.0001)
    boxes(name + '_p', [((k - (cols - 1) / 2) * 0.002, 0.0003, 0.0026, 0.0005, 0.0005, 0.0038) for k in range(cols)], M_TIN, r_, 0); return r_
for nm, c_, px, m_, rot in (('hdr_fan', 4, (760, 62), M_CONN, 0), ('hdr_fan2', 4, (1118, 65), M_CREAM, 0), ('hdr_led', 6, (1915, 232), M_CONN, RAD90), ('hdr_led2', 7, (1915, 373), M_CREAM, RAD90)):
    x, y = P(*px); header('gpu_' + nm, c_, (x, y, Z_PCB), m_, g_pcb, rot); occupy(x, y, *((0.0075, 0.016) if rot else (0.0125, 0.0070)))
# plated screw holes
HOLES = [P(*p) for p in ((138, 68), (838, 50), (1480, 50), (672, 190), (1148, 190), (672, 748), (1148, 745), (843, 790), (1090, 790), (1482, 787), (1818, 787))]
for x, y in HOLES:
    gb.disc(2, x, y, 0.0036, 1.0, 0.0016); occupy(x, y, 0.0078, 0.0078)
    for k in range(10): gb.disc(2, x + 0.0029 * math.cos(k * 0.628), y + 0.0029 * math.sin(k * 0.628), 0.00022, 0.25)
px_o = [(85, 45), (205, 45), (205, 98), (212, 98), (212, 45), (356, 45), (356, 100), (374, 100), (374, 45), (553, 45), (575, 100), (600, 33), (1535, 33), (1950, 38), (1950, 805),
        (1402, 805), (1380, 775), (1232, 775), (1232, 860), (1165, 860), (1148, 878), (1148, 926), (1144, 930), (564, 930), (560, 926), (560, 868), (547, 868), (547, 926), (543, 930),
        (459, 930), (455, 926), (455, 805), (85, 805)]
outline = [P(*p) for p in px_o]
def on_board(x, y, m=0.0011):
    """inside the board outline with a margin: nothing may hang over the edge."""
    def inside(px, py):
        c_ = False
        for (x0, y0), (x1, y1) in zip(outline, outline[1:] + outline[:1]):
            if (y0 > py) != (y1 > py) and px < (x1 - x0) * (py - y0) / (y1 - y0) + x0: c_ = not c_
        return c_
    return all(inside(x + a, y + b) for a in (-m, m) for b in (-m, m))
# everything small is measured on a straight-on photo of this very board (trinity_pcb.json, hundredths of a millimetre): the
# chip capacitors and resistors, the solder pads, the copper dots, the printed outlines and names, the tracks and PCIe pairs
import json
R = random.Random(11); BOARD = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trinity_pcb.json'))); U = BOARD['unit']
def P2(x, y): return P(x / 2.302, y / 2.302)                             # pixels of the full-size photo
for l_ in (0, 1): gb.a[l_][:] = 0                                        # the print of the real board replaces the drawn one
for rings in BOARD['silk']: gb.poly(1, [np.array(r).reshape(-1, 2) * U for r in rings], 0.95)
for rings in BOARD['tracks']: gb.poly(0, [np.array(r).reshape(-1, 2) * U for r in rings], 0.9)
for q in BOARD['pairs']:
    q = np.array(q).reshape(-1, 2) * U; t = np.gradient(q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-12; n_ = np.column_stack([-t[:, 1], t[:, 0]])
    for k in (-1, 1): gb.line(0, [tuple(v) for v in q + n_ * k * 0.000165], 0.00017, 1.0)
for x, y, r_ in BOARD['dots']: gb.disc(2, x * U, y * U, r_ * U)
small = []                                                               # little black bodies between the chips
for x, y, w, h, z in ((1705, 496, 0.0045, 0.0026, 0.0009), (1641, 440, 0.0017, 0.0026, 0.0009), (1629, 460, 0.0017, 0.0026, 0.0009), (1622, 527, 0.0017, 0.0032, 0.0009)): small.append((*P(x, y), Z_PCB + z / 2, w, h, z))
small.append((*P2(1047, 1800), Z_PCB + 0.0005, 0.0028, 0.0014, 0.0010)); boxes('gpu_small_ics', small, M_EPOXY, g_pcb, 0.0001)
box('gpu_crystal', (0.0034, 0.0026, 0.0008), (*P2(1602, 1620), Z_PCB + 0.0004), M_NICKEL, g_pcb, 0.00025)
def clear(x, y, w, h, m=0.0004): return all(x + w / 2 < a + m or x - w / 2 > c - m or y + h / 2 < b + m or y - h / 2 > d - m for a, b, c, d in KEEP) and on_board(x, y, 0.0004)
for x, y, z_, w, h, _ in small: occupy(x, y, w, h)
occupy(*P2(1602, 1620), 0.0034, 0.0026); n_small = 0
for x, y, a, L_, W_, tan in BOARD['parts']:
    x, y, L_, W_ = x * U, y * U, L_ * U, W_ * U; w, h = (W_, L_) if a == 90 else (L_, W_)
    if not clear(x, y, w, h): continue
    kind = 'c8' if L_ > 0.0019 else ('c6' if L_ > 0.00132 else 'c4') if tan else 'r6' if L_ > 0.00132 else 'r4'
    smd[kind].append((x, y, Z_PCB, math.radians(a), min(1.7, L_ / {'c4': 0.0010, 'c6': 0.0016, 'c8': 0.0020, 'r4': 0.0010, 'r6': 0.0016}[kind]))); n_small += 1
for k, tm in (('c4', T_0402), ('c6', T_0603), ('c8', T_0805), ('r4', T_R0402), ('r6', T_R0603)): scatter('gpu_smd_' + k, tm, smd[k], g_pcb)
tin = [(x * U, y * U, Z_PCB + 0.00006, max(w * U, 0.00018), max(h * U, 0.00018), 0.00012) for x, y, w, h in BOARD['pads'] if clear(x * U, y * U, w * U, h * U)]
tin += [(*P2(x, y), Z_PCB + 0.0001, 0.0024, 0.0030, 0.0002) for x, y in ((1109, 1742), (1227, 1742))] + [(*P2(1748, 1868), Z_PCB + 0.0002, 0.0020, 0.0015, 0.0004)]
boxes('gpu_pads_tin', tin, M_TIN, g_pcb, 0); print('BOARD small parts', n_small, 'pads', len(tin))
# gold fingers
box('gpu_latch_tab', (0.0128, 0.0050, 0.0014), (*P(1222, 885), Z_PCB - 0.0008), mat('fr4_cream', (0.62, 0.58, 0.28), rough=0.5), g_pcb, 0.0002)
box('gpu_tab_label', (0.0072, 0.0022, 0.00006), (*P(1213, 882), Z_PCB - 0.00008), M_LABEL, g_pcb, 0); text('gpu_tab_t', 'B0382', 0.0019, (*P(1213, 882), Z_PCB - 0.00004), M_RES, g_pcb, depth=2e-6)
fx0, fx1, fy0, fy1 = P(464, 0)[0], P(1140, 0)[0], P(0, 926)[1], P(0, 887)[1]
fing = []; x = fx0
while x < fx1:
    if not (P(543, 0)[0] < x < P(564, 0)[0]): fing.append((x, (fy0 + fy1) / 2, 0, 0.00072, fy1 - fy0, 0.00005))
    x += 0.0010
boxes('gpu_fingers', [(a, b, Z_PCB + 0.00001, *s) for a, b, _, *s in fing] + [(a, b, Z_PCB - 0.00161, *s) for a, b, _, *s in fing], M_GOLD, g_pcb, 0)
boxes('gpu_nvlink', [(P(px, 0)[0], P(0, 58)[1], Z_PCB + 0.00001, 0.0005, 0.0030, 0.00005) for px in range(216, 550, 6) if not 354 < px < 376], M_GOLD, g_pcb, 0)
box('gpu_qr', (0.0082, 0.0082, 0.00006), (*P(490, 838), Z_PCB + 0.00003), M_LABEL, g_pcb, 0)
boxes('gpu_qr_px', [(P(490, 838)[0] - 0.0024 + i * 0.0004, P(490, 838)[1] - 0.0026 + j * 0.0004, Z_PCB + 0.00007, 0.0004, 0.0004, 0.00003) for i in range(12) for j in range(12) if R.random() < 0.52 or i == 0 or j == 0], M_RES, g_pcb, 0)
M_GPCB = board_material('gpu_pcb_mask', gb, energy=(gx, gy))
plate('gpu_pcb', outline, [circle_pts(x, y, 0.0016, 28) for x, y in HOLES], 0.0016, M_GPCB, g_pcb, (0, 0, Z_PCB - 0.0008), bevel=0.00006)
scatter('gpu_vram_back', T_GDDR, [(x, -y, 0, r_) for (x, y), r_ in zip(VRAM, vrot)], g_pcb, (0, 0, Z_PCB - 0.0016), (math.pi, 0, 0))
scatter('gpu_smd_back', T_0603, [(gx + (i % 14 - 6.5) * 0.0026, -gy + (i // 14 - 5) * 0.0022, 0, (i % 3 == 0) * RAD90) for i in range(154)], g_pcb, (0, 0, Z_PCB - 0.0016), (math.pi, 0, 0))

# ---- heatsink: two nickel-plated fin stacks, six heat pipes, cold plate with thermal pads
FIN_Z0, FIN_Z1 = -0.0088, 0.0102
M_FINS = mat('fin_nickel', (0.62, 0.61, 0.59), metal=1, rough=0.30); M_FINCORE = mat('fin_shadow', (0.05, 0.05, 0.05), metal=0.6, rough=0.6)
fins = []; FIN_P = 0.00310                                            # pitch: open enough to read as fins, not as a block, at this size on screen
for i in range(96):
    x = -0.1500 + i * FIN_P
    if x > 0.1445: break
    near = abs(x - gx) < 0.033
    fins.append((x, 0.0, (FIN_Z1 + (-0.0060 if near else FIN_Z0)) / 2, 0.00042, 0.0880, FIN_Z1 - (-0.0060 if near else FIN_Z0)))
boxes('gpu_fins', fins, M_FINS, g_sink, 0)
boxes('gpu_fin_core', [(0.0620, y, 0.0002, 0.1600, 0.0012, 0.0120) for y in (-0.027, -0.009, 0.009, 0.027)], M_FINCORE, g_sink, 0)
# the end fin is the face the exploded view shows: heat pipe ends, lightening slots and the folded lip
pipe_y = [-0.0275 + k * 0.0110 for k in range(6)]
plate('gpu_endfin', rrect(0, (FIN_Z0 + FIN_Z1) / 2, 0.0880, FIN_Z1 - FIN_Z0, 0.0012, 3), [rrect(y + 0.0055, 0.0040, 0.0060, 0.0026, 0.0012, 4) for y in pipe_y[:-1]] + [rrect(s_ * 0.0375, 0.0010, 0.0052, 0.0090, 0.0012, 4) for s_ in (-1, 1)], 0.0006, M_FINS, g_sink, (0.1472, 0, 0), (RAD90, 0, RAD90), bevel=0.00015)
boxes('gpu_endlip', [(0.1462, s_ * 0.0436, (FIN_Z0 + FIN_Z1) / 2, 0.0020, 0.0007, 0.0170) for s_ in (-1, 1)] + [(0.1462, 0, FIN_Z1 - 0.0002, 0.0020, 0.0860, 0.0004)], M_FINS, g_sink, 0.0001)
for y in pipe_y: lathe('gpu_pipe_end', [(0.0030, -0.0040), (0.0030, 0.0022), (0.0025, 0.0034), (0.0012, 0.0040), (0.0002, 0.0041)], M_NICKEL, g_sink, (0.1474, y, -0.0058), (0, RAD90, 0), seg=28)
boxes('gpu_fin_locks', [(-0.0015, y, z, 0.2970, 0.0011, 0.00025) for y in (-0.036, -0.018, 0.0, 0.018, 0.036) for z in (FIN_Z1, )] +
      [(0.0633, y, FIN_Z0, 0.166, 0.0011, 0.00025) for y in (-0.040, -0.022, 0.022, 0.040)], M_ALU, g_sink, 0)
boxes('gpu_sink_rails', [(0.055, s * 0.0452, -0.0060, 0.180, 0.0022, 0.0050) for s in (-1, 1)] + [(-0.1175, s * 0.0452, -0.0060, 0.050, 0.0022, 0.0050) for s in (-1, 1)], M_ANOD, g_sink, 0.0003)
plate('gpu_coldplate_carrier', rrect(gx, gy, 0.0780, 0.0740, 0.0085, 5), [circle_pts(gx + a * 0.0340, gy + b * 0.0320, 0.0014, 20) for a in (-1, 1) for b in (-1, 1)], 0.0016, M_NICKEL, g_sink, (0, 0, -0.0140), bevel=0.0002)
box('gpu_coldplate', (0.0480, 0.0480, 0.0060), (gx, gy, -0.0116), M_IHS, g_sink, 0.0006)
boxes('gpu_pads', [(gx + a * 0.0372, gy, -0.0153, 0.0125, 0.052, 0.0011) for a in (-1, 1)] + [(gx, gy + 0.0385, -0.0153, 0.040, 0.0125, 0.0011)], M_PAD, g_sink, 0.0003)
for k in range(6):
    y = -0.0275 + k * 0.0110; yc = gy + (k - 2.5) * 0.0072
    wire(f'gpu_heatpipe{k}', [(-0.1480, y, -0.0065), (-0.1000, y, -0.0072), (gx - 0.030, yc, -0.0098), (gx + 0.030, yc, -0.0098), (0.0050, y, -0.0072), (0.0600, y, -0.0070), (0.1440, y, -0.0058)], 0.0030, M_NICKEL, g_sink, res=6)
# ---- shroud: a faceted block with three through holes, crease facets, the raised top strip, bracket
def shroud_body():
    """outline (y up) at the face and at the flank: the face is inset, which gives the wide chamfer all round."""
    flank = [(-0.1475, -0.0480), (-0.1540, -0.0200), (-0.1540, 0.0230), (-0.1455, 0.0500), (0.1580, 0.0500), (0.1588, 0.0060), (0.1490, -0.0400), (0.1405, -0.0490)]
    face = [(-0.1410, -0.0445), (-0.1478, -0.0190), (-0.1478, 0.0215), (-0.1408, 0.0462), (0.1525, 0.0462), (0.1532, 0.0070), (0.1440, -0.0375), (0.1375, -0.0452)]
    bm = bmesh.new(); lv = [(flank, 0.0135), (flank, 0.0235), (face, 0.0290)]
    rings = [[bm.verts.new((x, y, z)) for x, y in pts] for pts, z in lv]; n = len(flank)
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return finish('gpu_shroud', bm, M_SHROUD, g_shroud, smooth=False)
o = shroud_body(); cut = []
for i, fx in enumerate(FAN_X):
    bm = bmesh.new(); add_lathe(bm, [(FAN_R + 0.0008, 0.0), (FAN_R + 0.0008, 0.0262), (FAN_R + 0.0026, 0.0300)], 160); cut.append(finish(f'cut{i}', bm, M_BLACK, g_shroud))
for fx, c_ in zip(FAN_X, cut): c_.location = (fx, 0, 0)
for mx in ((FAN_X[0] + FAN_X[1]) / 2, (FAN_X[1] + FAN_X[2]) / 2):     # the folded notches between the fans
    for s in (-1, 1):
        bm = bmesh.new(); pts = [(-0.0085, 0.0480), (0.0085, 0.0480), (0.0036, 0.0315), (-0.0036, 0.0315)]
        lo = [bm.verts.new((mx + x, s * y, 0.0272 if y > 0.04 else 0.0289)) for x, y in pts]; hi = [bm.verts.new((mx + x * 1.05, s * y, 0.0320)) for x, y in pts]
        bm.faces.new(lo); bm.faces.new(hi)
        for i in range(4): bm.faces.new((lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
        cut.append(finish('notch', bm, M_BLACK, g_shroud))
bm = bmesh.new(); add_prism(bm, thick_line([(0.1435, 0.0350), (0.1475, 0.0215)], 0.0030), 0.0270, 0.0320); cut.append(finish('slot', bm, M_BLACK, g_shroud))
bpy.context.view_layer.update(); boolean_cut(o, cut)
bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = 0.00045; bv.segments = 3; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(18); bv.harden_normals = True
# the inner walls of the fan wells are black
for fx in FAN_X: ring('gpu_well', FAN_R + 0.0008, FAN_R + 0.0002, 0.0120, 0.0258, M_SHROUD2, g_shroud, (fx, 0, 0), seg=128, ch=0.0001)
# flanks: the top one carries the print, the bottom one leaves the fins open to the air
def flank(name, pts, y, th, m, sgn):                                   # polygon in X-Z, standing on the long edge
    return plate(name, [(x, z * sgn) for x, z in pts], [], th, m, g_shroud, (0, y, 0), (RAD90 * sgn, 0, 0), bevel=0.0003)
flank('gpu_flank_top', [(-0.1470, 0.0200), (-0.1470, 0.0085), (-0.1180, 0.0085), (-0.1060, -0.0020), (0.0700, -0.0020), (0.0860, 0.0020), (0.1450, 0.0020), (0.1575, 0.0100), (0.1575, 0.0200)], 0.0490, 0.0018, M_SHROUD, 1)
flank('gpu_flank_bot', [(-0.1470, 0.0200), (-0.1470, 0.0095), (-0.1000, 0.0115), (0.0600, 0.0115), (0.0800, 0.0075), (0.1380, 0.0075), (0.1400, 0.0200)], -0.0476, 0.0018, M_SHROUD, 1)
# raised strip along the top edge: chamfered bar, chevrons and the lit word mark
bm = bmesh.new(); prof = [(0.0500, 0.0215), (0.0560, 0.0175), (0.0592, 0.0125), (0.0592, -0.0030), (0.0560, -0.0065), (0.0500, -0.0075)]
xa = [(-0.0930, 0), (-0.0800, 1), (0.0660, 1), (0.0790, 0)]
rings = [[bm.verts.new((x, 0.0500 + (y - 0.0500) * (k if k else 0.12), z)) for y, z in prof] for x, k in xa]
for a, b in zip(rings[:-1], rings[1:]):
    for i in range(len(prof)): bm.faces.new((a[i], a[(i + 1) % len(prof)], b[(i + 1) % len(prof)], b[i]))
bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
for f in bm.faces: f.material_index = 1 if f.calc_center_median().z > 0.0145 and f.calc_center_median().y > 0.050 else 0
finish('gpu_strip', bm, [M_SHROUD, M_GUN], g_shroud, bevel=0.0005, seg=3, smooth=False)
TOP = (-RAD90, 0, 0)                                                     # text lying on the +Y edge, read from the front side
def on_top(name, polys, y, m, th=0.00012): return [plate(name, p, [], th, m, g_shroud, (0, y, 0), TOP, bevel=0.00002) for p in polys]
# the graphic of the side bar, traced from a straight-on photo of the card (pixels of that photo): three stripes that bend
# on both sides, the emblem and the interlocked word mark; everything is one diffuser and lights together
ZG_WORD = [[[433,138.1],[406,138.3],[404,138.1],[403,137.4],[403,127.6],[404,121.2],[420,85.4],[419,84.2],[418,83.6],[412,84.1],[409,83.8],[406,82.9],[406,80.0],[406,73.8],[407,71.8],[408,71.1],[415,70.5],[432,70.3],[436,70.6],[437,71.6],[437,85.3],[432,98.6],[422,121.8],[422,123.1],[434,123.2],[436,124.3],[436,125.5],[436,136.2],[435,137.8]],[[464,138.6],[452,138.5],[449,137.5],[444,134.2],[441,128.8],[441,113.3],[443,80.4],[444,77.7],[445,75.0],[449,71.8],[453,70.2],[467,70.0],[476,71.1],[480,73.7],[482,76.0],[482,78.7],[482,122.7],[481,130.9],[478,134.6],[474,137.2],[471,138.2]],[[510,138.0],[498,138.1],[496,137.6],[495,135.8],[497,85.4],[496,83.9],[489,83.8],[488,82.8],[488,72.4],[489,70.6],[493,70.1],[520,70.3],[522,70.6],[522,71.4],[523,78.3],[522,82.6],[521,83.6],[515,83.8],[514,85.2],[513,134.4],[512,137.3]],[[555,137.9],[549,138.0],[547,137.2],[546,135.3],[546,129.3],[544,127.9],[540,127.9],[538,128.6],[537,136.4],[536,137.9],[532,138.3],[522,138.0],[521,136.2],[522,125.5],[530,82.1],[532,73.5],[533,71.5],[534,70.5],[553,70.3],[554,70.9],[554,72.6],[558,95.6],[559,97.0],[563,129.8],[563,132.0],[559,135.9],[557,137.4]],[[568,126.9],[567,126.8],[566,125.9],[566,122.8],[567,80.5],[567,78.0],[568,75.3],[572,72.1],[577,70.1],[594,70.2],[598,70.9],[600,71.8],[604,75.7],[605,78.9],[606,86.7],[605,90.7],[604,92.9],[602,93.7],[590,93.8],[589,92.4],[588,84.0],[587,82.8],[584,83.1],[583,85.2],[583,111.8],[582,114.3]],[[463,123.8],[464,123.0],[464,121.6],[465,85.2],[464,83.3],[462,82.9],[460,83.5],[460,85.2],[459,121.4],[460,123.6]],[[618,152.0],[601,152.3],[596,150.5],[593,148.9],[591,145.2],[589,139.7],[589,111.6],[590,108.2],[593,105.0],[611,88.7],[614,85.8],[617,85.0],[624,87.3],[626,89.3],[628,91.8],[629,96.5],[629,109.5],[628,110.5],[627,111.0],[613,111.3],[612,109.3],[612,99.3],[611,98.1],[609,97.8],[607,98.5],[607,99.8],[607,112.8],[608,113.6],[610,112.4],[613,112.2],[626,112.3],[628,112.8],[629,114.7],[630,126.0],[629,140.4],[629,143.9],[627,147.3],[624,149.7],[621,151.1]],[[726,151.2],[716,151.4],[712,150.9],[711,148.4],[710,135.7],[709,138.6],[708,149.1],[707,150.7],[703,151.5],[697,151.6],[692,151.0],[691,150.2],[691,148.4],[690,141.4],[688,134.2],[688,137.8],[688,148.0],[687,150.4],[686,151.3],[675,151.4],[674,150.8],[673,149.1],[672,150.7],[670,151.5],[657,151.4],[655,148.6],[654,143.5],[653,142.6],[651,142.3],[648,142.4],[647,143.1],[646,149.1],[644,151.3],[633,151.8],[631,151.1],[630,148.5],[632,133.6],[639,91.3],[640,86.4],[644,85.7],[656,85.6],[660,85.9],[661,87.0],[665,104.6],[671,141.2],[672,143.7],[673,141.3],[673,94.3],[674,86.4],[677,85.7],[688,85.6],[694,85.7],[695,86.3],[700,109.8],[701,108.1],[703,88.2],[704,85.8],[712,85.4],[726,86.0],[726,87.0],[727,97.8],[728,148.6],[728,150.4]],[[746,151.0],[733,151.2],[732,150.5],[731,148.5],[730,121.7],[730,88.3],[731,86.5],[732,85.7],[745,85.6],[746,85.9],[746,86.8],[748,112.9],[749,144.6],[748,149.6]],[[789,151.0],[779,151.2],[775,150.5],[774,148.5],[769,133.7],[767,129.0],[767,131.3],[767,148.6],[767,150.4],[764,151.2],[762,151.3],[754,151.2],[752,150.4],[751,147.4],[751,106.3],[751,89.0],[751,86.8],[752,85.8],[762,85.5],[766,86.0],[769,91.6],[772,100.6],[774,104.5],[774,103.3],[775,86.2],[776,85.6],[786,85.6],[788,86.7],[789,95.3],[791,143.1],[791,149.1],[790,150.4]],[[821,151.4],[807,151.5],[801,150.2],[796,146.5],[794,142.1],[793,138.6],[793,125.3],[793,94.7],[795,89.5],[798,86.6],[801,85.5],[809,85.0],[820,85.6],[825,87.9],[828,90.2],[829,93.2],[830,97.5],[831,108.2],[831,109.4],[830,110.1],[816,110.2],[815,108.9],[815,100.9],[814,98.2],[813,97.1],[811,97.1],[810,97.8],[809,99.0],[810,111.9],[810,113.7],[813,112.3],[827,112.2],[831,112.7],[832,115.1],[833,138.6],[832,143.8],[830,146.9],[826,149.7]],[[543,113.6],[544,113.1],[544,111.9],[543,105.4],[542,102.6],[541,105.5],[541,112.3],[541,113.5]],[[651,127.8],[652,126.9],[652,125.2],[650,116.6],[650,117.6],[649,126.5],[649,127.7]],[[611,137.6],[612,136.1],[612,127.2],[612,126.3],[608,125.5],[607,127.0],[607,136.0],[608,137.4]],[[815,137.4],[816,135.8],[816,126.8],[815,125.5],[811,124.5],[810,127.4],[811,135.7],[812,137.2]]]
ZG_LINES = [[(-156, 56), (130, 56), (216, 110), (280, 110), (280, 131), (204, 131), (118, 74), (-140, 74)], [(-144, 88), (76, 88), (168, 146), (281, 146), (281, 158), (160, 158), (64, 104), (-128, 104)],
            [(6, 109), (44, 109), (122, 165), (1101, 165), (1160, 56), (1195, 56), (1129, 177), (112, 177), (22, 121)], [(376, 110), (397, 110), (397, 131), (376, 131)], [(378, 146), (588, 146), (588, 158), (378, 158)],
            [(840, 146), (1054, 146), (1103, 56), (1141, 56), (1085, 158), (840, 158)], [(840, 110), (1006, 110), (1035, 56), (1076, 56), (1035, 131), (840, 131)]]
def ZG(p): return [((x - 519.5) * 0.0000985 - 0.0095, -(y - 116) * 0.0000915) for x, y in p]
for p_ in ZG_LINES: plate('gpu_led_line', ZG(p_), [], 0.00014, M_BARLED, g_shroud, (0, 0.05926, -0.0002), TOP, bevel=0.00002)
area_ = lambda p: abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(p, p[1:] + p[:1]))) / 2
in_ = lambda q, p: min(x for x, _ in p) < q[0][0] < max(x for x, _ in p) and min(y for _, y in p) < q[0][1] < max(y for _, y in p)
big = [p for p in ZG_WORD if area_(p) > 900]
for p_ in big: plate('gpu_led_word', ZG(p_), [ZG(q) for q in ZG_WORD if q not in big and in_(q, p_)], 0.00030, M_BARLED, g_shroud, (0, 0.05932, -0.0002), TOP, bevel=0.00003)
ex, ey = ZG([(328, 111)])[0]
for p_ in mark_solid(0.0049): plate('gpu_led_mark', [(x + ex, y + ey) for x, y in p_], [], 0.00030, M_BARLED, g_shroud, (0, 0.05932, -0.0002), TOP, bevel=0.00003)
logo('gpu_geforce', 'geforce_rtx', 0.0064, (0.1130, 0.04995, 0.0108), M_INK_GREY, g_shroud, TOP)
# bracket: two slots, triangular vents, four ports
br = [(-0.0600, -0.0262), (0.0565, -0.0262), (0.0565, 0.0095), (-0.0600, 0.0095)]
tri = []
for r_ in range(4):
    for k in range(14):
        cx, cz = -0.0455 + k * 0.0070 + (r_ % 2) * 0.0035, -0.0060 + r_ * 0.0046 + 0.0004; up = (k + r_) % 2
        if cx > 0.0470: continue
        h_ = 0.0019 * (1 if up else -1); tri.append([(cx - 0.0030, cz - h_), (cx + 0.0030, cz - h_), (cx, cz + h_)])
ports = [rrect(y, Z_PCB + 0.0042, 0.0176 if i < 3 else 0.0156, 0.0078, 0.0008, 4) for i, y in enumerate(PORT_Y)]
M_BRK = mat('bracket_nickel', (0.27, 0.25, 0.232), metal=1, rough=0.3, grain=('cast', 7000, 6e-6), vary=0.05)
plate('gpu_bracket', br, tri + ports, 0.0010, M_BRK, g_pcb, (-0.1595, 0, 0), (RAD90, 0, RAD90), bevel=0.0002)
plate('gpu_bracket_tab', [(0.0005, -0.0262), (0.0005, 0.0125), (-0.0110, 0.0125), (-0.0110, 0.0030), (-0.0072, 0.0030), (-0.0072, -0.0005), (-0.0110, -0.0005), (-0.0110, -0.0170), (-0.0072, -0.0170), (-0.0072, -0.0205), (-0.0110, -0.0205), (-0.0110, -0.0262)],
      [rrect(-0.0050, -0.0085, 0.0035, 0.0058, 0.0017, 4)], 0.0010, M_BRK, g_pcb, (-0.1595, 0.0570, 0), (RAD90, 0, 0), bevel=0.0002)
for z in (-0.0190, 0.0010): plate('gpu_bracket_foot', [(-0.0052, 0.002), (0.0052, 0.002), (0.0052, -0.0040), (0.0036, -0.0070), (0.0036, -0.0135), (-0.0036, -0.0135), (-0.0036, -0.0070), (-0.0052, -0.0040)], [], 0.0010, M_BRK, g_pcb, (-0.1595, -0.0600, z), (0, -RAD90, 0), bevel=0.0002)
scatter('gpu_bracket_screws', T_SCREW_S, [(y, z, 0, 0.4 * i) for i, (y, z) in enumerate(((0.0520, -0.0010), (-0.0530, -0.0010), (0.0046, -0.0100)))], g_pcb, (-0.1600, 0, 0), (RAD90, 0, -RAD90))

# ---- fans: eleven swept blades, thin at the edges, a spun-metal hub cap
def blade_mesh(name, r0, r1, count, mats, parent, height, pitch0, pitch1, sweep, chord=1.25, thick=0.0011, camber=0.10, nr=18, nc=14, direction=1, lip=0.0, sweep_pow=1.35):
    """blade section by section: pitch falls from hub to tip, the section is cambered and tapers to both edges."""
    bm = bmesh.new()
    for k in range(count):
        a0 = 2 * math.pi * k / count; top, bot = [], []
        for i in range(nr + 1):
            s = i / nr; r = r0 + (r1 - r0) * s; span = 2 * math.pi / count * chord * (1 - 0.18 * s) * (0.72 + 0.28 * math.sin(math.pi * min(1, s * 1.15 + 0.18)))
            pitch = pitch0 + (pitch1 - pitch0) * s; rt, rb = [], []
            for j in range(nc + 1):
                u = j / nc - 0.5; ang = a0 + direction * (sweep * s ** sweep_pow + u * span)
                arc = u * span * r; z = math.tan(pitch) * arc; z = max(-height / 2, min(height / 2, z))
                z += camber * span * r * (0.25 - u * u) + (lip * s ** 6)
                t = thick * (0.22 + 0.78 * (1 - (2 * u) ** 4)) * (1.25 - 0.55 * s)
                c_, s_ = math.cos(ang), math.sin(ang); rt.append(bm.verts.new((r * c_, r * s_, z + t / 2))); rb.append(bm.verts.new((r * c_, r * s_, z - t / 2)))
            top.append(rt); bot.append(rb)
        for i in range(nr):
            for j in range(nc): bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1])); bm.faces.new((bot[i][j], bot[i][j + 1], bot[i + 1][j + 1], bot[i + 1][j]))
            for j in (0, nc): bm.faces.new((top[i][j], bot[i][j], bot[i + 1][j], top[i + 1][j]))
        for j in range(nc): bm.faces.new((top[nr][j], bot[nr][j], bot[nr][j + 1], top[nr][j + 1])); bm.faces.new((top[0][j], top[0][j + 1], bot[0][j + 1], bot[0][j]))
    return finish(name, bm, mats, parent, angle=50)

for i, fx in enumerate(FAN_X):
    f_ = empty(f'gpu_fan{i}', (fx, 0, 0.0205), g_fans); rot = empty(f'gpu_fan{i}_rotor', (0, 0, 0), f_)
    lathe(f'gpu_hub{i}', [(0.0150, -0.0065), (0.0166, -0.0050), (0.0168, 0.0050), (0.0160, 0.0066), (0.0156, 0.0068)], M_BLADE, rot, seg=96)
    lathe(f'gpu_hubcap{i}', [(0.0154, 0.0064), (0.0154, 0.0074), (0.0148, 0.0078), (0.0146, 0.0078), (0.0143, 0.0075), (0.0002, 0.0075)], [M_SPUNRIM, M_SPUN], rot, seg=128, mi=[0, 0, 0, 0, 1])
    if i == 1: logo('gpu_hubtxt', 'zotac', 0.0045, (0.0008, 0, 0.00756), M_INK_WHITE, rot, rot=(0, 0, math.radians(-20)))
    else:
        for q, p in enumerate(mark_solid(0.0112)): plate(f'gpu_hubmark{i}{q}', p, [], 0.00008, M_INK_WHITE, rot, (0, 0, 0.00756), (0, 0, math.radians((-24, 0, 14)[i])), bevel=0.00001)
    blade_mesh(f'gpu_blades{i}', 0.0162, FAN_R - 0.0006, 11, M_BLADE, rot, 0.0125, math.radians(38), math.radians(21), 0.52, chord=1.62, lip=0.0010, direction=-1)
    boxes(f'gpu_struts{i}', [(math.cos(a) * 0.028, math.sin(a) * 0.028, -0.0088, 0.035, 0.0034, 0.0016, a) for a in (0.5, 0.5 + 2.094, 0.5 + 4.189)], M_SHROUD2, f_, 0.0004)
    lathe(f'gpu_motor{i}', [(0.0140, -0.0098), (0.0140, -0.0072)], M_SHROUD2, f_, seg=48)
    SPIN.append((rot, -1))

# ---- backplate: read from the back photo (pixels), fingers up
def B(px, py): return (-0.159 + (px - 1048) * 0.000345, (py - 352) * 0.000340)
def BL(pts, w): return thick_line([B(*p) for p in pts], w * 0.00034)
bp_out = [B(*p) for p in ((1050, 208), (1905, 208), (1945, 270), (1968, 330), (1968, 480), (1740, 486), (1722, 500), (1310, 500), (1290, 482), (1050, 474))]
slots = [BL(p, w) for p, w in (
    ([(1060, 312), (1060, 388), (1082, 424)], 6), ([(1072, 332), (1072, 376), (1098, 418)], 5), ([(1062, 402), (1090, 440)], 6),
    ([(1200, 312), (1290, 312), (1340, 262), (1430, 262)], 5), ([(1196, 326), (1300, 326), (1348, 278), (1450, 278)], 5), ([(1204, 341), (1330, 341), (1382, 290), (1466, 290)], 5),
    ([(1350, 330), (1378, 330), (1412, 300), (1480, 300)], 6), ([(1370, 345), (1402, 345), (1436, 313), (1500, 313)], 6), ([(1390, 360), (1420, 360), (1452, 328), (1480, 328)], 6),
    ([(1530, 285), (1505, 330)], 5), ([(1548, 285), (1512, 345)], 5), ([(1566, 285), (1522, 358)], 5), ([(1580, 288), (1538, 358)], 5),
    ([(1282, 381), (1372, 381)], 7), ([(1306, 398), (1380, 398)], 7),
    ([(1752, 258), (1850, 258)], 5), ([(1758, 272), (1845, 272)], 5), ([(1766, 287), (1838, 287)], 5),
    ([(1872, 226), (1872, 300), (1848, 340), (1848, 420)], 7), ([(1888, 226), (1888, 306), (1864, 346), (1864, 400)], 7), ([(1904, 232), (1904, 330), (1880, 372)], 7),
    ([(1920, 262), (1920, 340), (1866, 432)], 7), ([(1936, 300), (1936, 350), (1872, 456)], 7), ([(1950, 330), (1950, 366), (1890, 466)], 7), ([(1952, 400), (1914, 466)], 7), ([(1954, 436), (1936, 468)], 7))]
bp_holes = [circle_pts(*B(*p), 0.0040, 32) for p in ((1254, 228), (1430, 228), (1254, 429), (1430, 429))] + [circle_pts(*B(*p), 0.0034, 28) for p in ((1730, 222), (1727, 452))]
plate('gpu_backplate', bp_out, slots + bp_holes, 0.0012, M_BACKPLATE, g_back, (0, 0, -0.0258), bevel=0.0002)
boxes('gpu_backplate_fold', [(-0.0203, B(0, 500)[1] + 0.0013, -0.0230, 0.0967, 0.0010, 0.0062)], M_BACKPLATE, g_back, 0.0003)
UNDER = (math.pi, 0, 0)                                                  # printed on the -Z face, fingers up
logo('bp_geforce', 'geforce_rtx', 0.0082, (*B(1186, 272), -0.02644), M_INK_GREY, g_back, UNDER)
text('bp_live', 'LIVE TO\nGAME_', 0.0080, (*B(1512, 404), -0.02644), mat('ink_dark', (0.055, 0.03, 0.03), rough=0.35), g_back, UNDER, bold=0.02, line=0.85, depth=3e-5)
for q, p in enumerate(mark_lines(0.0185, 0.0011)): plate(f'bp_mark{q}', p, [], 0.0001, M_MARKLED, g_back, (*B(1633, 328), -0.02648 - q * 1e-6), UNDER, bevel=0.00001)
scatter('bp_screws', T_SCREW_S, [(x, -y, 0, 0.7 * i) for i, (x, y) in enumerate([B(*p) for p in ((1317, 212), (1408, 212), (1550, 212), (1672, 212), (1317, 480), (1549, 480))])], g_back, (0, 0, -0.0264), UNDER)
scatter('bp_gpu_screws', T_SCREW, [(x, -y, 0, 0.5 * i, 1.05) for i, (x, y) in enumerate([B(*p) for p in ((1254, 228), (1430, 228), (1254, 429), (1430, 429))])], g_back, (0, 0, -0.0240), UNDER)
for p in ((1254, 228), (1430, 228), (1254, 429), (1430, 429)): ring('bp_ring', 0.0039, 0.0030, -0.0244, -0.0240, M_COPPER, g_back, (*B(*p), 0), seg=40, ch=0.0001)

# ================================================================== the build: every part hangs from PC in its final place
PC = empty('PC')
CW, CD, CH = 0.470, 0.294, 0.425         # case X (depth), Y (width), Z (height)
MB_Y = 0.0425                            # motherboard plane; components face -Y, towards the side glass
MB_X, MB_TOP = -CW / 2 + 0.1335, CH - 0.075
ANIM = {}                                # moving parts: name -> object

# ================================================================== TUF GAMING A620M-PLUS WIFI (244 x 244 mm)
MB = empty('MB', (MB_X, MB_Y, MB_TOP - 0.122), PC, (RAD90, 0, 0)); ANIM['MB'] = MB   # local XY -> world XZ, local +Z -> world -Y
QS = 0.0003005
def Q(px, py): return ((px - 1460) * QS, (464 - py) * QS)               # front photo pixels -> metres
mbt = Board(-0.122, -0.122, 0.244, 0.244, 2048 if PREVIEW else 4096); mbt.route(330, 21)
KEEP.clear(); smd = {k: [] for k in smd}
M_GREYPRINT = mat('tuf_grey_print', (0.13, 0.13, 0.135), rough=0.5)
MB_HOLES = [Q(*p) for p in ((1162, 78), (1604, 78), (1847, 78), (1086, 604), (1604, 604), (1847, 604), (1086, 757), (1604, 825))]
for x, y in MB_HOLES:
    mbt.disc(2, x, y, 0.0048, 1, 0.0021); occupy(x, y, 0.0105, 0.0105)
    for k in range(8): mbt.disc(1, x + 0.0039 * math.cos(k * 0.785), y + 0.0039 * math.sin(k * 0.785), 0.0005, 0.0)
scatter('mb_screws', T_SCREW, [(x, y, 0.0009, i * 0.7) for i, (x, y) in enumerate(MB_HOLES)], MB)
SOCK = Q(1497, 308)
# socket: contact field, plastic body, hinged steel frame, lever, cooler brackets
occupy(*SOCK, 0.062, 0.100)
box('mb_socket', (0.0470, 0.0560, 0.0050), (*SOCK, 0.0034), M_CONN, MB, 0.0006)
def _pin(bm): add_box(bm, (0, 0, 0.0003), (0.00042, 0.00050, 0.0006), 0)
T_PIN = template(_pin, [M_GOLD])
scatter('mb_socket_pins', T_PIN, [(SOCK[0] - 0.0165 + i * 0.00094, SOCK[1] - 0.0165 + j * 0.00094, 0.0058, 0.3) for i in range(36) for j in range(36) if not (15 < i < 20 and 15 < j < 20)], MB)
boxes('mb_socket_rim', [(SOCK[0], SOCK[1] + s * 0.0220, 0.0068, 0.0470, 0.0030, 0.0024) for s in (-1, 1)] + [(SOCK[0] + s * 0.0220, SOCK[1], 0.0068, 0.0030, 0.0440, 0.0024) for s in (-1, 1)], M_CONN, MB, 0.0004)
FRAME_HINGE = empty('mb_frame_hinge', (SOCK[0], SOCK[1] - 0.0335, 0.0096), MB)
fr_out = [(-0.0270, -0.0010), (-0.0165, -0.0010), (-0.0140, -0.0045), (0.0140, -0.0045), (0.0165, -0.0010), (0.0270, -0.0010), (0.0285, 0.0030), (0.0285, 0.0640), (0.0270, 0.0670), (0.0120, 0.0670), (0.0100, 0.0705),
          (0.0040, 0.0705), (0.0030, 0.0680), (-0.0030, 0.0680), (-0.0040, 0.0705), (-0.0100, 0.0705), (-0.0120, 0.0670), (-0.0270, 0.0670), (-0.0285, 0.0640), (-0.0285, 0.0030)]
fr_in = [(-0.0165, 0.0165), (-0.0150, 0.0150), (0.0150, 0.0150), (0.0165, 0.0165), (0.0165, 0.0285), (0.0178, 0.0300), (0.0178, 0.0370), (0.0165, 0.0385), (0.0165, 0.0505), (0.0150, 0.0520), (-0.0150, 0.0520), (-0.0165, 0.0505), (-0.0165, 0.0385), (-0.0178, 0.0370), (-0.0178, 0.0300), (-0.0165, 0.0285)]
M_ILM = mat('ilm_steel', (0.66, 0.655, 0.64), metal=1, rough=0.24, grain=('cast', 6000, 5e-6), vary=0.06)
plate('mb_ilm', fr_out, [fr_in], 0.0013, M_ILM, FRAME_HINGE, (0, 0, 0.0012), bevel=0.0003)
plate('mb_ilm_step', rrect(0, 0.0335, 0.0460, 0.0520, 0.003, 4), [rrect(0, 0.0335, 0.0372, 0.0408, 0.002, 4)], 0.0008, M_ILM, FRAME_HINGE, (0, 0, 0.0020), bevel=0.0003)
logo('mb_ilm_t', 'amd', 0.0026, (0, 0.0582, 0.0022), M_INK_GREY, FRAME_HINGE, depth=2e-5); text('mb_ilm_t2', 'AM5', 0.0030, (0, 0.0095, 0.0021), M_INK_GREY, FRAME_HINGE, depth=1e-5)
scatter('mb_ilm_screws', T_SCREW, [(sx_ * 0.0235, y, 0.0018, sx_ + y * 90, 1.05) for sx_ in (-1, 1) for y in (0.0045, 0.0625)], FRAME_HINGE)
LEVER = empty('mb_lever', (SOCK[0] + 0.0315, SOCK[1] - 0.0330, 0.0072), MB)
wire('mb_lever_w', [(-0.0060, 0, 0), (0, 0, 0), (0.0003, 0.0300, 0.0), (0.0, 0.0560, 0.0004), (0.0040, 0.0640, 0.0030), (0.0030, 0.0720, 0.0034)], 0.00095, M_ILM, LEVER, res=5)
for s in (-1, 1):                          # AM5 cooler retention brackets
    y0 = SOCK[1] + s * 0.0455
    plate('mb_retention', [(-0.0330, y0 - 0.0045), (-0.0230, y0 - 0.0045), (-0.0140, y0 + s * 0.0015 - 0.0040), (0.0140, y0 + s * 0.0015 - 0.0040), (0.0230, y0 - 0.0045), (0.0330, y0 - 0.0045), (0.0330, y0 + 0.0045), (-0.0330, y0 + 0.0045)], [],
          0.0065, M_BLACK, MB, (SOCK[0], 0, 0.0042), bevel=0.0010)
    scatter('mb_ret_screws', T_SCREW, [(SOCK[0] + a * 0.0270, y0, 0.0076, a, 1.2) for a in (-1, 1)], MB)

# VRM heatsinks: extruded aluminium, angled face, diagonal cuts, TUF print
def hs(name, pts, h, mats, bev=0.0008): return plate(name, [Q(*p) for p in pts], [], h, mats, MB, (0, 0, h / 2 + 0.0035), bevel=bev)
hs('mb_vrm_a', [(1075, 60), (1090, 60), (1205, 160), (1205, 495), (1090, 495), (1075, 470)], 0.0335, M_ANOD, 0.0014)
hs('mb_vrm_b', [(1207, 152), (1235, 110), (1262, 110), (1308, 160), (1308, 495), (1207, 495)], 0.0245, M_ANOD, 0.0012)
o_ = [bpy.data.objects[n] for n in ('mb_vrm_a', 'mb_vrm_b')]
for ob in o_:
    cuts = []
    for k in range(3):
        a = Vector(Q(1062, 60 + k * 30)); b = Vector(Q(1330, 262 + k * 30)); c = (a + b) / 2; d = b - a
        cuts.append(box('cut', (d.length, 0.0022, 0.0080), (c.x, c.y, 0.0350 if ob.name.endswith('a') else 0.0262), M_ANOD, MB, 0, (0, 0, math.atan2(d.y, d.x))))
    if ob.name.endswith('b'): cuts += [box('cut', (0.0014, 0.130, 0.0060), (Q(px, 0)[0], Q(0, 320)[1], 0.0275), M_ANOD, MB, 0) for px in (1232, 1256, 1280)]
    bpy.context.view_layer.update(); boolean_cut(ob, cuts)
    bv = ob.modifiers.new('bevel', 'BEVEL'); bv.width = 0.0003; bv.segments = 2; bv.limit_method = 'ANGLE'; bv.harden_normals = True
occupy(*Q(1190, 280), 0.070, 0.132)
zt = 0.03702
for k in range(9):
    y = 150 + k * 21; m_ = M_ORANGE if k < 3 else M_GREYPRINT
    plate('mb_bar', [Q(*p) for p in ((1100, y + 14), (1127, y - 12), (1127, y + 1), (1100, y + 27))], [], 0.00006, m_, MB, (0, 0, zt), bevel=0.00001)
for k in range(5):
    x, y = Q(1147, 192 + k * 24); a = RAD90 / 2 if k % 2 else 0
    boxes('mb_plus', [(0, 0, 0, 0.0030, 0.0005, 0.00006), (0, 0, 0, 0.0005, 0.0030, 0.00006)], M_ORANGE, MB, 0, (x, y, zt), (0, 0, a))
text('mb_tuf', 'TUF GAMING', 0.0092, (*Q(1147, 398), zt), M_INK_GREY, MB, (0, 0, RAD90), bold=0.012, sx=0.80, depth=3e-5)

# rear I/O stack
for px, py, w, h, z, m_ in ((1060, 118, 0.022, 0.0245, 0.0260, M_STEEL), (1063, 195, 0.018, 0.0170, 0.0120, M_STEEL), (1063, 300, 0.018, 0.0160, 0.0150, M_STEEL), (1063, 372, 0.018, 0.0170, 0.0260, M_STEEL), (1063, 440, 0.018, 0.0215, 0.0290, M_STEEL), (1080, 557, 0.026, 0.0110, 0.0300, M_STEEL)):
    x, y = Q(px, py); w += 0.0072; x = -0.1307 + w / 2                      # flush with the back panel
    box('mb_io', (w, h, z), (x, y, z / 2 + 0.001), m_, MB, 0.0004); occupy(x, y, w, h)
    boxes('mb_io_hole', [(-0.1309, y + j * h * 0.24, z * (0.28 + 0.44 * i) + 0.001, 0.0012, h * 0.36, z * 0.30) for i in (0, 1) for j in (-1, 1)], M_CONN, MB, 0.0002)
for j, c_ in enumerate((M_BLUE, mat('jack_green', (0.05, 0.45, 0.15), rough=0.35), mat('jack_pink', (0.75, 0.18, 0.30), rough=0.35))): ring('mb_jack', 0.0032, 0.0018, 0, 0.0030, c_, MB, (-0.1334, Q(0, 557)[1], 0.0055 + j * 0.0100), (0, RAD90, 0), seg=32, ch=0.0003)
box('mb_wifi', (0.0412, 0.0098, 0.0085), (Q(1118, 512)[0] - 0.0036, Q(1118, 512)[1], 0.0052), M_ILM, MB, 0.0004); occupy(*Q(1118, 512), 0.036, 0.011)
for z in (0.0085, 0.0200): lathe('mb_sma', [(0.0031, 0), (0.0031, 0.009), (0.0026, 0.0095)], M_GOLD, MB, (-0.1307, Q(0, 512)[1], z), (0, -RAD90, 0), seg=24)

# power: EPS 8-pin, 24-pin, chokes and capacitors around the socket
EPS = Q(1243, 78); ATX = (0.1158, Q(0, 327)[1])
power_socket('mb_eps', 4, 2, (*EPS, 0.001), MB, clip=1); occupy(*EPS, 0.019, 0.011)
power_socket('mb_atx', 12, 2, (*ATX, 0.001), MB, (0, 0, -RAD90), clip=1); occupy(*ATX, 0.011, 0.054)
gc = [Q(1375, 98), Q(1462, 98), Q(1805, 220)]; scatter('mb_chokes', T_CHOKE_G, [(x, y, 0.0009, 0, 1.2) for x, y in gc], MB)
for x, y in gc: occupy(x, y, 0.0100, 0.0100); mbt.rect(1, x, y, 0.0096, 0.0096, 0.00015)
M_BLKCAN = mat('can_black', (0.02, 0.02, 0.021), metal=0.3, rough=0.32)
def _bcan(bm):
    r = 0.0032; q = r * 1.05; c = q * 0.45; add_prism(bm, [(-q, -q), (q, -q), (q, q - c), (q - c, q), (-q + c, q), (-q, q - c)], 0, 0.0010, 1)
    add_lathe(bm, [(r * 0.93, 0.0009), (r, 0.0014), (r, 0.0020), (r * 0.95, 0.0023), (r, 0.0026), (r, 0.0072), (r * 0.95, 0.0077), (r * 0.88, 0.0078)], 32, 0)
T_BCAN = template(_bcan, [M_BLKCAN, M_BLACK])
bc = [Q(1352, 165 + k * 37) for k in range(8)] + [Q(x, y) for x, y in ((1296, 100), (1330, 80), (1420, 80), (1418, 118), (1496, 78), (1496, 118), (1335, 122), (1386, 127), (1802, 88), (1802, 185), (1828, 185), (1803, 330), (1610, 512), (1612, 568), (1205, 640), (1238, 640), (1712, 700), (1820, 655), (1820, 694), (1414, 835), (1555, 760))]
scatter('mb_caps', T_BCAN, [(x, y, 0.0009, 0) for x, y in bc], MB)
for x, y in bc: occupy(x, y, 0.0076, 0.0076); mbt.disc(1, x, y, 0.0039, 1, 0.0037)
M_GOLDCAN = mat('can_gold', (0.75, 0.42, 0.10), metal=1, rough=0.25)
ac = [Q(1142, 808), Q(1142, 832), Q(1118, 808), Q(1118, 834)]
scatter('mb_audio_caps', (T_BCAN[0], T_BCAN[1], T_BCAN[2], [M_GOLDCAN, M_BLACK]), [(x, y, 0.0009, 0) for x, y in ac], MB); [occupy(x, y, 0.0074, 0.0074) for x, y in ac]

# memory slots
DIMM_X = [Q(px, 0)[0] for px in (1685, 1716, 1747, 1778)]; DIMM_Y = Q(0, 302)[1]
for k, x in enumerate(DIMM_X):
    boxes('mb_dimm', [(x - 0.0025, DIMM_Y, 0.0050, 0.0018, 0.1400, 0.0082), (x + 0.0025, DIMM_Y, 0.0050, 0.0018, 0.1400, 0.0082), (x, DIMM_Y, 0.0020, 0.0066, 0.1400, 0.0022), (x, DIMM_Y - 0.0011, 0.0042, 0.0036, 0.0013, 0.0066)], M_CONN, MB, 0.0003)
    boxes('mb_dimm_ribs', [(x + s * 0.0035, DIMM_Y - 0.066 + i * 0.0044, 0.0045, 0.0004, 0.0012, 0.0065) for s in (-1, 1) for i in range(31)], M_CONN, MB, 0.0001)
    boxes('mb_dimm_pins', [(x + s * 0.0014, DIMM_Y - 0.0640 + i * 0.00170, 0.0072, 0.0004, 0.0005, 0.0030) for s in (-1, 1) for i in range(76)], M_GOLD, MB, 0)
    boxes('mb_dimm_end', [(x, DIMM_Y + s * 0.0715, 0.0062, 0.0068, 0.0055, 0.0105) for s in (-1, 1)] + [(x, DIMM_Y + 0.0735, 0.0140, 0.0050, 0.0050, 0.0080)], M_BLACK, MB, 0.0006)
    occupy(x, DIMM_Y, 0.0085, 0.152)
# PCIe, M.2, SATA, headers
SLOT = Q(1343, 600)
boxes('mb_pcie16', [(SLOT[0], SLOT[1] + s * 0.0030, 0.0060, 0.0890, 0.0018, 0.0100) for s in (-1, 1)] + [(SLOT[0], SLOT[1], 0.0022, 0.0890, 0.0075, 0.0026), (SLOT[0] - 0.0328, SLOT[1], 0.0060, 0.0018, 0.0070, 0.0100)], M_CONN, MB, 0.0003)
plate('mb_pcie_armor', rrect(*SLOT, 0.0925, 0.0098, 0.0008, 3), [rrect(*SLOT, 0.0890, 0.0060, 0.0005, 3)], 0.0095, M_ILM, MB, (0, 0, 0.0060), bevel=0.0002)
boxes('mb_pcie_pins', [(SLOT[0] - 0.0435 + i * 0.001, SLOT[1] + s * 0.0016, 0.0070, 0.0005, 0.0006, 0.0065) for i in range(88) for s in (-1, 1)], M_GOLD, MB, 0)
boxes('mb_pcie_latch', [(SLOT[0] + 0.0505, SLOT[1], 0.0034, 0.0070, 0.0070, 0.0050), (SLOT[0] + 0.0600, SLOT[1] + 0.002, 0.0055, 0.0100, 0.0130, 0.0022)], M_BLACK, MB, 0.0007); occupy(SLOT[0] + 0.008, SLOT[1], 0.112, 0.0140)
for py in (670, 806):
    x, y = Q(1235, py); boxes('mb_pcie1', [(x, y + s * 0.0028, 0.0055, 0.0250, 0.0018, 0.0100) for s in (-1, 1)] + [(x, y, 0.0020, 0.0250, 0.0070, 0.0026), (x - 0.0045, y, 0.0055, 0.0016, 0.0066, 0.0100)], M_CONN, MB, 0.0003); occupy(x, y, 0.027, 0.009)
def m2(px, py):
    x, y = Q(px, py); boxes('mb_m2', [(x + 0.0015, y, 0.0026, 0.0050, 0.0225, 0.0042), (x - 0.0020, y, 0.0043, 0.0036, 0.0225, 0.0008), (x - 0.0020, y, 0.0010, 0.0036, 0.0225, 0.0008)], M_CONN, MB, 0.0003)
    boxes('mb_m2_pins', [(x + 0.0050, y - 0.0095 + i * 0.0005, 0.0010, 0.0014, 0.00024, 0.0003) for i in range(39)], M_GOLD, MB, 0); occupy(x, y, 0.012, 0.024); return x, y
M2A = m2(1462, 540); M2B = m2(1447, 730)
for cx, cy, dxs in ((*M2A, (0.0814, 0.0614, 0.0434)), (*M2B, (0.0814, 0.0614, 0.0434))):
    for d in dxs: lathe('mb_standoff', [(0.0022, 0.0008), (0.0022, 0.0024), (0.0019, 0.0026), (0.0010, 0.0026)], M_STEEL, MB, (cx - d, cy, 0), seg=6); mbt.disc(2, cx - d, cy, 0.0034, 1, 0.001); occupy(cx - d, cy, 0.0075, 0.0075)
for px in (1622, 1680, 1738, 1792):
    x, y = Q(px, 858); plate('mb_sata', rrect(x, y, 0.0155, 0.0072, 0.0004, 2), [[(x - 0.0060, y - 0.0018), (x + 0.0048, y - 0.0018), (x + 0.0048, y + 0.0018), (x + 0.0034, y + 0.0018), (x + 0.0034, y), (x - 0.0060, y)]], 0.0080, M_CONN, MB, (0, 0, 0.0048), bevel=0.0002); occupy(x, y, 0.0165, 0.0085)
for nm, c_, r_, px, py, m_, rot in (('aafp', 5, 2, 1152, 858, M_CONN, 0), ('cf2', 4, 1, 1228, 858, M_CONN, 0), ('rgb', 4, 1, 1315, 857, M_WHITE, 0), ('add3', 3, 1, 1360, 857, M_WHITE, 0), ('usb1', 5, 2, 1435, 856, M_CONN, 0), ('usb2', 5, 2, 1488, 856, M_CONN, 0), ('com', 5, 2, 1556, 856, M_CONN, 0), ('dbg', 3, 2, 1262, 828, M_CONN, 0),
                                ('add1', 3, 1, 1852, 122, M_WHITE, 1), ('add2', 3, 1, 1852, 168, M_WHITE, 1), ('cpufan', 4, 1, 1645, 72, M_CONN, 0), ('chafan', 4, 1, 1150, 560, M_CONN, 1), ('fpanel', 5, 2, 1838, 828, M_CONN, 1)):
    x, y = Q(px, py); t = template(pin_header(c_, r_), [m_, M_TIN], 0.0002); scatter('mb_h_' + nm, t, [(x, y, 0.0008, rot * RAD90)], MB); w, h = c_ * 0.00254 + 0.001, r_ * 0.00254 + 0.001; occupy(x, y, *((h, w) if rot else (w, h))); mbt.rect(1, x, y, *((h, w) if rot else (w, h)), 0.00015)
USBC = (0.1165, -0.0226); plate('mb_usbc', rrect(*USBC, 0.0060, 0.0118, 0.0006, 3), [rrect(*USBC, 0.0046, 0.0102, 0.0004, 3)], 0.0088, M_ILM, MB, (0, 0, 0.0052), bevel=0.0002); boxes('mb_usbc_p', [(*USBC, 0.0045, 0.0012, 0.0084, 0.0060)], M_CONN, MB, 0.0001); occupy(*USBC, 0.009, 0.014)
USB3 = (0.1165, -0.0010); plate('mb_usb3', rrect(*USB3, 0.0088, 0.0262, 0.0005, 3), [rrect(*USB3, 0.0066, 0.0240, 0.0004, 3)], 0.0088, M_CONN, MB, (0, 0, 0.0052), bevel=0.0002); boxes('mb_usb3_p', [(USB3[0] + s * 0.001, USB3[1] - 0.009 + i * 0.002, 0.004, 0.0005, 0.0005, 0.006) for s in (-1, 1) for i in range(10)], M_TIN, MB, 0); occupy(*USB3, 0.010, 0.034)
# chipset heatsink, battery cover
cx, cy = Q(1734, 680); bm = bmesh.new(); add_box(bm, (cx, cy, 0.0055), (0.0360, 0.0370, 0.0080), 0)
finish('mb_chipset', bm, M_ANOD, MB, bevel=0.0010, seg=3); boxes('mb_chipset_l', [(cx - 0.0235, cy, 0.0045, 0.0100, 0.0370, 0.0060)], M_ANOD, MB, 0.0008); occupy(cx - 0.005, cy, 0.049, 0.040)
wg = [[(-0.0085, 0.0095), (-0.0030, 0.0065), (-0.0030, -0.0005), (-0.0060, 0.0012), (-0.0085, 0.0035)], [(0.0085, 0.0095), (0.0030, 0.0065), (0.0030, -0.0005), (0.0060, 0.0012), (0.0085, 0.0035)], [(-0.0022, 0.0060), (0.0022, 0.0060), (0.0022, -0.0020), (0, -0.0035), (-0.0022, -0.0020)]]
for p_ in wg: plate('mb_tufmark', p_, [], 0.00008, M_INK_GREY, MB, (cx, cy + 0.0045, 0.00955), bevel=0.00001)
text('mb_tuf2', 'TUF GAMING', 0.0041, (cx, cy - 0.0075, 0.00953), M_ORANGE, MB, bold=0.015, sx=0.92, depth=3e-5)
for k in range(9): plate('mb_stripes', [(-0.0010, -0.0012), (0.0004, -0.0012), (0.0016, 0.0012), (0.0002, 0.0012)], [], 0.00006, M_GREYPRINT, MB, (cx - 0.0128 + k * 0.0032, cy - 0.0122, 0.00953), bevel=0.00001)
bx, by = Q(1597, 687); lathe('mb_battery', [(0.0102, 0.0008), (0.0102, 0.0040), (0.0098, 0.0044)], M_BLACK, MB, (bx, by, 0), seg=64); ring('mb_battery_r', 0.0100, 0.0091, 0.0043, 0.0046, mat('battery_ring', (0.80, 0.55, 0.36), metal=0.8, rough=0.35), MB, (bx, by, 0), seg=64, ch=0.0001); occupy(bx, by, 0.022, 0.022)
plate('mb_bolt', [(0.0015, 0.0062), (-0.0040, -0.0006), (-0.0006, -0.0006), (-0.0018, -0.0062), (0.0040, 0.0010), (0.0008, 0.0010)], [], 0.0001, M_INK_WHITE, MB, (bx, by, 0.00448), bevel=0.00001)
# chips
for px, py, s in ((1540, 100, 1.7), (1560, 560, 1.6), (1368, 765, 1.5), (1545, 620, 2.6), (1097, 825, 2.0), (1802, 128, 1.0), (1220, 575, 1.2), (1700, 560, 1.2)):
    x, y = Q(px, py)
    if s == 1.6: scatter('mb_soic', T_SOIC, [(x, y, 0.0008, RAD90, 1.3)], MB)
    else: scatter('mb_ic', T_IC5, [(x, y, 0.0008, 0, s)], MB)
    occupy(x, y, 0.0062 * s, 0.0062 * s); mbt.rect(1, x, y, 0.0060 * s, 0.0060 * s, 0.00015)
# printing on the board
text('mb_name', 'TUF GAMING A620M-PLUS WIFI', 0.0062, (*Q(1398, 670), 0.00082), M_INK_GREY, MB, bold=0.006, sx=0.80, depth=1e-5); occupy(*Q(1398, 670), 0.070, 0.007)
logo('mb_asus', 'asus', 0.0048, (*Q(1325, 703), 0.00083), M_INK_GREY, MB, depth=2e-5); occupy(*Q(1325, 703), 0.026, 0.008)
pl = [(1645, 228 + k * 25, 0) for k in range(6)] + [(1233 + k * 25, 764, 0) for k in range(5)] + [(1847, 632 + k * 16, 1) for k in range(3)] + [(1847, 775 + k * 15, 1) for k in range(3)] + [(1541 + k * 18, 783, 1) for k in range(3)]
for i, (px, py, o_) in enumerate(pl):
    x, y = Q(px, py); boxes('mb_px', [(0, 0, 0, 0.0030, 0.00055, 0.00003), (0, 0, 0, 0.00055, 0.0030, 0.00003)], M_ORANGE if o_ else M_INK_GREY, MB, 0, (x, y, 0.00083), (0, 0, RAD90 / 2 * (i % 2))); occupy(x, y, 0.0036, 0.0036)
for k in range(8): x, y = Q(1847, 684 + k * 11); plate('mb_ostr', [(-0.0018, -0.0014), (0.0018, 0.0006), (0.0018, 0.0016), (-0.0018, -0.0004)], [], 0.00003, M_ORANGE, MB, (x, y, 0.00083), bevel=0.000005)
mbt.line(2, [Q(1068, 785), Q(1068, 602), Q(1128, 590), Q(1128, 548)], 0.0007, 0.9)
R = random.Random(5)
def grid_cluster(px0, py0, px1, py1, n):
    hubs = [(R.uniform(px0, px1), R.uniform(py0, py1)) for _ in range(max(2, n // 26))]      # parts crowd around the chips they serve
    for _ in range(int(n * 0.72)):
        h_ = R.choice(hubs); x, y = Q(R.gauss(h_[0], 17), R.gauss(h_[1], 11)); x, y = round(x / 0.0011) * 0.0011, round(y / 0.0011) * 0.0011; k = R.choice(('c4', 'c4', 'r4', 'r4', 'c6', 'r6'))
        L_, W_ = {'c4': (0.0010, 0.0005), 'c6': (0.0016, 0.0008), 'r4': (0.0010, 0.0005), 'r6': (0.0016, 0.0008)}[k]; a = R.choice((0, RAD90)); w, h = (W_, L_) if a else (L_, W_)
        if abs(x) > 0.1195 or abs(y) > 0.1195 or not free(x, y, w + 0.0005, h + 0.0005): continue
        occupy(x, y, w + 0.0004, h + 0.0004); smd[k].append((x, y, 0.0008, a)); mbt.rect(1, x, y, w + 0.0007, h + 0.0006, 0.0001, 0.7); mbt.rect(2, x, y, w + 0.0004, h + 0.0001, None, 0.5)
for z in ((1130, 70, 1240, 105, 60), (1320, 62, 1600, 140, 420), (1310, 440, 1400, 590, 240), (1110, 535, 1330, 595, 240), (1500, 470, 1660, 660, 380), (1100, 640, 1200, 790, 260), (1290, 640, 1560, 660, 60), (1470, 700, 1570, 850, 220), (1300, 720, 1440, 845, 160), (1640, 750, 1840, 840, 330), (1790, 60, 1850, 580, 240), (1160, 700, 1300, 850, 200), (1700, 550, 1850, 620, 160)): grid_cluster(*z)
for k, tm in (('c4', T_0402), ('c6', T_0603), ('r4', T_R0402), ('r6', T_R0603)): scatter('mb_smd_' + k, tm, smd[k], MB)
for s, px, py, v in (('ATX_12V', 1305, 62, 0), ('CPU_FAN', 1645, 58, 0), ('PCIEX16', 1186, 600, 1), ('PCIEX1_1', 1186, 670, 1), ('PCIEX1_2', 1186, 806, 1), ('BATTERY', 1612, 750, 0), ('SATA6G_4 SATA6G_3', 1650, 840, 0), ('SATA6G_2 SATA6G_1', 1765, 803, 0), ('2280', 1197, 560, 0), ('2260', 1264, 560, 0), ('2242', 1324, 560, 0), ('ADD_GEN2_1', 1832, 170, 1), ('ADD_GEN2_2', 1832, 118, 1),
                    ('RGB_HEADER', 1315, 842, 0), ('CHA_FAN2', 1228, 842, 0), ('AAFP', 1152, 840, 0), ('USB_1415', 1435, 838, 0), ('USB_1617', 1488, 838, 0), ('ATX_PWR', 1826, 327, 1), ('DDR5 DIMM_A1', 1669, 520, 1), ('LGA1718', 1595, 128, 0), ('M.2_1', 1492, 505, 0), ('M.2_2', 1480, 700, 0), ('AUDIO', 1100, 640, 1)): mbt.text(*Q(px, py), s, 0.0013, vert=bool(v))
for _ in range(420):
    x, y = R.uniform(-0.118, 0.118), R.uniform(-0.118, 0.118)
    if free(x, y, 0.0042, 0.0013): mbt.text(x, y, R.choice('CRUQDL') + str(R.randint(10, 999)), 0.0009); occupy(x, y, 0.0042, 0.0013)
M_MB = board_material('mb_mask', mbt, mask=(0.0042, 0.0042, 0.0045), track=(0.0105, 0.0105, 0.0115), rough=0.40, metal=(0.85, 0.62, 0.34), edge=(0.05, 0.05, 0.045), silk=(0.52, 0.52, 0.51), energy=ATX)
plate('mb_pcb', rrect(0, 0, 0.244, 0.244, 0.003, 5), [circle_pts(x, y, 0.0020, 24) for x, y in MB_HOLES], 0.0016, M_MB, MB, bevel=0.0001)

# ================================================================== Ryzen 7 7800X3D
CPU = empty('CPU', (*SOCK, 0.0067), MB); ANIM['CPU'] = CPU
cs = Board(-0.02, -0.02, 0.04, 0.04, 1024); cs.route(60, 9)
for k in range(4): cs.disc(2, (-1) ** k * 0.0180, (1 if k < 2 else -1) * 0.0180, 0.0004)
M_CPUSUB = board_material('cpu_substrate', cs, mask=(0.003, 0.050, 0.030), track=(0.006, 0.075, 0.045), edge=(0.10, 0.12, 0.05), rough=0.26, metal=(1, 0.75, 0.4))
plate('cpu_sub', [(-0.0200, -0.0200), (0.0200, -0.0200), (0.0200, 0.0200), (-0.0186, 0.0200), (-0.0200, 0.0186)], [], 0.0012, M_CPUSUB, CPU, (0, 0, 0.0006), bevel=0.00008)
ihs = []                                                               # heat spreader with eight legs
for q in range(4):
    a = q * RAD90; ca, sa = round(math.cos(a)), round(math.sin(a))
    for x, y in ((0.0163, -0.0130), (0.0190, -0.0130), (0.0190, -0.0070), (0.0163, -0.0070), (0.0150, -0.0055), (0.0150, 0.0055), (0.0163, 0.0070), (0.0190, 0.0070), (0.0190, 0.0130), (0.0163, 0.0130), (0.0148, 0.0148)): ihs.append((x * ca - y * sa, x * sa + y * ca))
plate('cpu_ihs_legs', ihs, [], 0.0016, M_IHS, CPU, (0, 0, 0.0021), bevel=0.0003)
box('cpu_ihs', (0.0310, 0.0310, 0.0028), (0, 0, 0.0036), M_IHS, CPU, 0.0011, seg=5)
scatter('cpu_smd', T_0402, [(sx_ * (0.0168 + 0.0011 * j), -0.0045 + i * 0.0010, 0.0012, 0, 0.8) for sx_ in (-1, 1) for i in range(10) for j in (0, 1)] + [(-0.0045 + i * 0.0010, sy_ * 0.0172, 0.0012, RAD90, 0.8) for sy_ in (-1, 1) for i in range(10)], CPU)
M_LASERCPU = mat('cpu_laser', (0.10, 0.10, 0.105), metal=0.3, rough=0.6)
for s, y, sz, b_ in (('RYZEN', 0.0046, 0.0056, 0.022), ('AMD Ryzen 7 7800X3D', -0.0008, 0.0021, 0.004), ('100-000000910', -0.0038, 0.0019, 0), ('CF 2318PGE', -0.0063, 0.0019, 0), ('DIFFUSED IN TAIWAN', -0.0098, 0.0014, 0), ('MADE IN MALAYSIA', -0.0119, 0.0014, 0)): text('cpu_t', s, sz, (0, y, 0.00502), M_LASERCPU, CPU, bold=b_, depth=1e-6)

logo('cpu_amd', 'amd', 0.0030, (0, 0.0098, 0.00502), M_LASERCPU, CPU, depth=1.2e-5)

# thermal paste: one pea in the middle, pressed flat by the cold plate
M_PASTE = mat('thermal_paste', (0.30, 0.305, 0.315), metal=0.25, rough=0.42); PASTE = lathe('paste', [(0.0044, 0), (0.0046, 0.0003), (0.0042, 0.0010), (0.0032, 0.0016), (0.0019, 0.0021), (0.0008, 0.0026), (0.0001, 0.0029)], M_PASTE, CPU, (0, 0, 0.0050), seg=48)

# ================================================================== NVMe SSD, M.2 2280
SSD = empty('SSD', (M2A[0] - 0.0014, M2A[1], 0.0031), MB); ANIM['SSD'] = SSD
sb2 = Board(-0.082, -0.0115, 0.084, 0.023, 2048); sb2.route(70, 33)
M_SSD = board_material('ssd_mask', sb2, mask=(0.004, 0.030, 0.130), track=(0.008, 0.050, 0.190), rough=0.34, metal=(1, 0.75, 0.4), edge=(0.25, 0.28, 0.16))
plate('ssd_pcb', [(-0.0800, -0.0110), (-0.0035, -0.0110), (-0.0035, -0.0100), (0.0, -0.0100), (0.0, -0.0062), (-0.0035, -0.0062), (-0.0035, -0.0050), (0.0, -0.0050), (0.0, 0.0100), (-0.0035, 0.0100), (-0.0035, 0.0110), (-0.0800, 0.0110)] +
      [(-0.0800 + 0.0018 * math.cos(t), 0.0018 * math.sin(t)) for t in [RAD90 - math.pi * i / 10 for i in range(11)]], [], 0.0008, M_SSD, SSD, bevel=0.00004)
boxes('ssd_gold', [(-0.0013, -0.0096 + i * 0.0005, s * 0.00042, 0.0024, 0.0003, 0.00004) for i in range(40) for s in (-1, 1) if not -0.0063 < -0.0096 + i * 0.0005 < -0.0049], M_GOLD, SSD, 0)
boxes('ssd_chips', [(-0.0180, 0.0, 0.0010, 0.0130, 0.0130, 0.0012), (-0.0410, 0.0, 0.0010, 0.0140, 0.0180, 0.0013), (-0.0620, 0.0, 0.0010, 0.0140, 0.0180, 0.0013)], M_EPOXY, SSD, 0.00015)
scatter('ssd_smd', T_0402, [(-0.0080 + (i % 3) * 0.0014, -0.0085 + (i // 3) * 0.0012, 0.0004, 0) for i in range(45)] + [(-0.0290 + (i % 3) * 0.0014, -0.0085 + (i // 3) * 0.0014, 0.0004, RAD90) for i in range(36)], SSD)
box('ssd_label', (0.0600, 0.0190, 0.00012), (-0.0440, 0, 0.00172), M_LABEL, SSD, 0.00003)
logo('ssd_k', 'kingston', 0.0076, (-0.0690, 0.0030, 0.00180), M_RES, SSD, depth=4e-6); text('ssd_t', 'NVMe', 0.0062, (-0.0555, 0.0035, 0.00179), M_RES, SSD, bold=0.02, depth=2e-6); text('ssd_t', 'PCIe 4.0 x4  M.2 2280', 0.0022, (-0.0580, -0.0022, 0.00179), M_RES, SSD, depth=2e-6); text('ssd_t', '1 TB', 0.0062, (-0.0235, 0.0040, 0.00179), M_RES, SSD, bold=0.02, depth=2e-6)
boxes('ssd_bar', [(-0.0700 + i * 0.0006, -0.0066, 0.00179, rnd.choice((0.0002, 0.0003, 0.0004)), 0.0032, 0.000004) for i in range(44)], M_RES, SSD, 0); box('ssd_stripe', (0.0600, 0.0012, 0.000006), (-0.0440, 0.0088, 0.00179), M_BLUE, SSD, 0)
SSD_SCREW = empty('SSD_SCREW', (M2A[0] - 0.0814, M2A[1], 0.0036), MB); scatter('ssd_screw', T_SCREW_S, [(0, 0, 0, 0.3, 1.15)], SSD_SCREW); ANIM['SSD_SCREW'] = SSD_SCREW

# ================================================================== FURY Beast RGB DDR5: traced from the front photo
def F(px, py): return ((px - 496) * 0.0001407, (345 - py) * 0.0001407)
spread = [F(*p) for p in ((24, 311), (24, 132), (36, 122), (36, 84), (98, 84), (100, 102), (522, 102), (548, 62), (718, 54), (752, 84), (888, 84), (946, 92), (957, 124), (968, 132), (968, 311))]
bar = [F(*p) for p in ((98, 112), (98, 67), (540, 67), (558, 58), (712, 47), (742, 62), (856, 67), (856, 96))]
M_SPREAD = mat('fury_black', (0.013, 0.013, 0.014), metal=0.5, rough=0.42, grain=('cast', 5200, 1.2e-5), vary=0.05)
for k, slot in enumerate((1, 3)):
    RM = empty(f'RAM{k}', (DIMM_X[slot], DIMM_Y, 0.0062), MB); ANIM[f'RAM{k}'] = RM
    S_ = empty(f'ram{k}_s', (0, 0, 0), RM, (RAD90, 0, RAD90))              # x = length, y = height, z = thickness
    M_RGB = argb(f'ram_rgb{k}', 0.8, 0.12 * k, 'X', 7.2); ARGB.append(M_RGB); ZONES[f'ram{k}'] = M_RGB
    plate('ram_pcb', [F(*p) for p in ((22, 344), (22, 130), (970, 130), (970, 344), (494, 344), (494, 326), (482, 326), (482, 344))], [], 0.0012, M_CONN, S_, bevel=0.00008)
    boxes('ram_gold', [(-0.0645 + i * 0.00085, 0.0014, s * 0.00062, 0.00058, 0.0025, 0.00005) for i in range(152) if not F(476, 0)[0] < -0.0645 + i * 0.00085 < F(500, 0)[0] for s in (-1, 1)], M_GOLD, S_, 0)
    plate('ram_bar', bar, [], 0.0062, M_RGB, S_, bevel=0.0009)
    for a_, b_ in ((30, 66), (888, 945)): plate('ram_barend', [F(a_, 96), F(a_, 68), F(b_, 68), F(b_, 96)], [], 0.0062, M_RGB, S_, bevel=0.0007)
    for s in (1, -1):
        G_ = empty('ram_side', (0, 0, 0), S_, (0, 0 if s > 0 else math.pi, 0)); z0 = 0.0024
        plate('ram_spread', spread, [], 0.0016, M_SPREAD, G_, (0, 0, z0), bevel=0.0003)
        for p_ in ([(340, 308), (520, 176), (560, 176), (430, 308)], [(545, 136), (640, 128), (752, 150), (806, 200), (740, 176), (560, 176)], [(500, 282), (700, 262), (930, 262), (940, 306), (474, 306)], [(112, 306), (126, 288), (250, 288), (234, 306)], [(832, 176), (900, 230), (936, 306), (880, 250)]): plate('ram_relief', [F(*q) for q in p_], [], 0.0008, M_SPREAD, G_, (0, 0, z0 + 0.0009), bevel=0.0003)
        plate('ram_window', [F(*q) for q in ((563, 85), (684, 93), (704, 78), (722, 120), (704, 121), (700, 112), (690, 119), (680, 112), (574, 101))], [], 0.0004, M_RGB, G_, (0, 0, z0 + 0.0008), bevel=0.0001)
        zt = z0 + 0.00083
        text('ram_t', 'KINGSTON', 0.0020, (*F(168, 155), zt), M_INK_WHITE, G_, spacing=1.7, depth=8e-6); logo('ram_fury', 'fury', 0.0104, (*F(231, 206), zt), M_INK_WHITE, G_, depth=2e-5)
        logo('ram_beast', 'beast', 0.0036, (*F(638, 232), zt + 0.0005), M_INK_WHITE, G_, depth=2e-5); text('ram_t', 'DDR5', 0.0032, (*F(808, 120), zt), M_INK_WHITE, G_, bold=0.01, depth=8e-6)
    text('ram_top', 'FURY', 0.0040, (*F(640, 50), 0), M_RES, S_, (-RAD90, 0, math.radians(3.5)), bold=0.02, shear=0.2, depth=1e-5)

# ================================================================== fans
def fan_120(name, parent, loc, rot, style, glow=None, direction=1):
    """120 x 120 x 25 mm. style 'aio': square frame, seven wide blades. style 'argb': octagonal frame, eleven thin
    blades and the light ribbon that crosses the face and wraps over the side."""
    root = empty(name, loc, parent, rot); rotor = empty(name + '_rotor', (0, 0, 0), root); r0 = 0.0570 if style == 'aio' else 0.0565
    c = 0.0085 if style == 'aio' else 0.0150
    out = [(-0.060 + c, -0.060), (0.060 - c, -0.060), (0.060, -0.060 + c), (0.060, 0.060 - c), (0.060 - c, 0.060), (-0.060 + c, 0.060), (-0.060, 0.060 - c), (-0.060, -0.060 + c)]
    if style == 'aio': out = rrect(0, 0, 0.120, 0.120, 0.0050, 5)
    screws = [circle_pts(a * 0.0525, b * 0.0525, 0.0022, 20) for a in (-1, 1) for b in (-1, 1)]
    if style == 'argb': screws = [circle_pts(a * 0.0500, b * 0.0500, 0.0022, 20) for a in (-1, 1) for b in (-1, 1)]
    for z in (-0.0110, 0.0110): plate(name + '_face', out, [circle_pts(0, 0, r0, 128)] + screws, 0.0030, M_BLACK, root, (0, 0, z), bevel=0.0005)
    inn = [(x * 0.955, y * 0.955) for x, y in out]
    plate(name + '_wall', inn, [circle_pts(0, 0, r0 + 0.0002, 128)], 0.0200, M_BLACK, root, bevel=0.0003)
    pads = [(a * 0.0525, b * 0.0525) for a in (-1, 1) for b in (-1, 1)]
    if style == 'aio':
        for x, y in pads:
            for z in (-0.0124, 0.0124): plate(name + '_pad', rrect(x, y, 0.0135, 0.0135, 0.0022, 4), [circle_pts(x, y, 0.0024, 20)], 0.0012, M_RUBBER, root, (0, 0, z), bevel=0.0003)
        ring(name + '_lip', r0 + 0.0016, r0, 0.0118, 0.0128, M_BLACK, root, seg=128)
        scatter(name + '_screws', T_SCREW_BLK, [(x, y, 0.0128, x * 90, 1.0) for x, y in pads], root)
        lathe(name + '_hub', [(0.0195, -0.0080), (0.0202, -0.0060), (0.0202, 0.0070), (0.0194, 0.0084), (0.0002, 0.0086)], M_BLADE2, rotor, seg=96)
        ring(name + '_hubring', 0.0190, 0.0178, 0.0084, 0.0089, M_GUN, rotor, seg=96, ch=0.0001)
        logo(name + '_logo', 'deepcool', 0.0125, (0, 0, 0.0087), M_INK_GREY, rotor)
        blade_mesh(name + '_blades', 0.0195, r0 - 0.0012, 7, M_BLADE2, rotor, 0.0190, math.radians(42), math.radians(24), 0.95, chord=1.30, thick=0.0016, camber=0.13, nr=22, nc=18, direction=direction, sweep_pow=1.5)
    else:
        for a in range(4): plate(name + '_brace', [(0.0290, 0.0602), (0.0440, 0.0602), (0.0602, 0.0440), (0.0602, 0.0290), (0.0560, 0.0330), (0.0330, 0.0560)], [circle_pts(0.0500, 0.0500, 0.0024, 20)], 0.0252, M_BLACK, root, rot=(0, 0, a * RAD90), bevel=0.0008)
        lathe(name + '_hub', [(0.0195, -0.0080), (0.0200, -0.0060), (0.0200, 0.0078), (0.0192, 0.0090), (0.0002, 0.0092)], M_BLADE2, rotor, seg=96)
        logo(name + '_mark', 'pcyes', 0.0064, (0, 0, 0.00925), M_INK_GREY, rotor, sx=1.18)
        blade_mesh(name + '_blades', 0.0192, r0 - 0.0012, 11, M_BLADE2, rotor, 0.0180, math.radians(46), math.radians(33), 0.34, chord=0.92, thick=0.0013, camber=0.12, nr=18, nc=12, direction=direction)
        for h in (0, 1):                                            # two light ribbons, half a turn apart
            arc = []; back = []
            for i in range(61):
                t = i / 60; a = math.radians(100 + 160 * t); w_ = 0.0010 + 0.0052 * math.exp(-((t - 0.50) / 0.16) ** 2); arc.append(((r0 + w_) * math.cos(a), (r0 + w_) * math.sin(a))); back.append(((r0 - 0.0002) * math.cos(a), (r0 - 0.0002) * math.sin(a)))
            arc = [(max(-0.0604, x), y) for x, y in arc]
            for z in (0.0126, -0.0126): plate(name + '_ribbon', arc + back[::-1], [], 0.0006, glow, root, (0, 0, z), rot=(0, 0, math.pi * h), bevel=0.0001)
            plate(name + '_side', [(-0.0128, 0.0155), (0.0128, 0.0010), (0.0128, -0.0165), (-0.0128, -0.0020)], [], 0.0028, glow, root, (-0.0594 if h == 0 else 0.0594, 0, 0), (0, RAD90, 0) if h == 0 else (math.pi, RAD90, 0), bevel=0.0004)
    boxes(name + '_struts', [(math.cos(a) * 0.037, math.sin(a) * 0.037, -0.0102, 0.046, 0.0042, 0.0034, a) for a in (0.4, 0.4 + RAD90, 0.4 + 2 * RAD90, 0.4 + 3 * RAD90)], M_BLACK, root, 0.0006)
    lathe(name + '_motor', [(0.0190, -0.0122), (0.0190, -0.0090)], M_BLACK, root, seg=64); SPIN.append((rotor, direction))
    return root

# ================================================================== DeepCool LE360: pump head, radiator, sleeved tubes
PUMP = empty('PUMP', (*SOCK, 0.0126), MB); ANIM['PUMP'] = PUMP
def squircle(a, n=4.2, k=128, b=None):
    b = b or a; return [(a * abs(math.cos(t)) ** (2 / n) * (1 if math.cos(t) >= 0 else -1), b * abs(math.sin(t)) ** (2 / n) * (1 if math.sin(t) >= 0 else -1)) for t in [2 * math.pi * i / k for i in range(k)]]
PA = 0.0400
plate('pump_cold', [(-0.026, -0.021), (-0.021, -0.026), (0.021, -0.026), (0.026, -0.021), (0.026, 0.021), (0.021, 0.026), (-0.021, 0.026), (-0.026, 0.021)], [], 0.0030, M_COPPER, PUMP, (0, 0, 0.0010), bevel=0.0004)
plate('pump_base', squircle(PA - 0.0010), [], 0.0100, M_BLACK, PUMP, (0, 0, 0.0075), bevel=0.0008)
def pump_shell():
    """body with vertical ribs that die into a smooth shoulder: the ribs are geometry, 132 of them."""
    n = 792; base = squircle(PA, k=n); bm = bmesh.new(); lv = [(0.0120, 0, 0.985), (0.0135, 0.0009, 1.0), (0.0400, 0.0009, 0.985), (0.0440, 0.0002, 0.968), (0.0470, 0, 0.945), (0.0492, 0, 0.905), (0.0500, 0, 0.860)]
    R_ = []
    for z, d, s in lv: R_.append([bm.verts.new((x * s * (1 - d / PA * (0.5 - 0.5 * math.cos(i * 2 * math.pi / 6))), y * s * (1 - d / PA * (0.5 - 0.5 * math.cos(i * 2 * math.pi / 6))), z)) for i, (x, y) in enumerate(base)])
    for a, b in zip(R_[:-1], R_[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(R_[0][::-1]); bm.faces.new(R_[-1]); return finish('pump_shell', bm, M_BLACK, PUMP, angle=60)
pump_shell()
M_PUMP = argb('pump_glow', 1.0, 0.1); ARGB.append(M_PUMP); ZONES['pump'] = M_PUMP
bm = bmesh.new(); n = 160; rings = []                                  # turned top: fine concentric grooves that follow the squircle
for j in range(61):
    s = 0.862 - j * 0.0092; z = 0.0500 + (0.00012 if j % 2 else 0.0) + 0.0006 * (1 - (s / 0.862) ** 2)
    rings.append([bm.verts.new((x * s, y * s, z)) for x, y in squircle(PA, k=n)])
for a, b in zip(rings[:-1], rings[1:]):
    for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
bm.faces.new(rings[-1]); finish('pump_top', bm, M_SPUN2 if 'M_SPUN2' in globals() else mat('pump_top', (0.045, 0.045, 0.048), metal=0.9, rough=0.24), PUMP, smooth=False)
plate('pump_halo', squircle(PA * 0.880, k=128), [squircle(PA * 0.852, k=128)], 0.0010, M_PUMP, PUMP, (0, 0, 0.0498), bevel=0.0002)
M_BADGE = mat('pump_badge', (0.018, 0.018, 0.019), rough=0.34)
plate('pump_badge', squircle(PA * 0.315, 5, 96), [], 0.0012, M_BADGE, PUMP, (0, 0, 0.0506), bevel=0.0003)
logo('pump_logo', 'deepcool', 0.0118, (0, 0, 0.0513), M_PUMP, PUMP, depth=0.0002)
for s in (-1, 1):
    boxes('pump_arm', [(s * 0.0330, t * 0.0410, 0.0050, 0.0100, 0.0220, 0.0030) for t in (-1, 1)], M_ANOD, PUMP, 0.0006)
scatter('pump_thumb', template(lambda bm: add_lathe(bm, [(0.0040, 0), (0.0044, 0.0006), (0.0044, 0.0078), (0.0038, 0.0088), (0.0014, 0.0088), (0.0014, 0.0070)], 20), [M_STEEL]), [(a * 0.0270, b * 0.0455, 0.0050) for a in (-1, 1) for b in (-1, 1)], PUMP)
PORTS = [0.0125, -0.0125]; PORT_TILT = math.radians(58)                # swivel elbows turned outwards: the tubes pass in front of the memory
PORT_TIP = Vector((0.0330 + math.cos(PORT_TILT) * 0.0230, 0, 0.0330 + math.sin(PORT_TILT) * 0.0230))
for y in PORTS:
    lathe('pump_port', [(0.0078, 0), (0.0084, 0.0006), (0.0084, 0.0046), (0.0078, 0.0052)], M_BLACK, PUMP, (0.0365, y, 0.0330), (0, RAD90, 0), seg=40)
    lathe('pump_elbow', [(0.0074, 0), (0.0076, 0.0060), (0.0076, 0.0110), (0.0070, 0.0116), (0.0070, 0.0140), (0.0075, 0.0145), (0.0075, 0.0220), (0.0066, 0.0228)], M_BLACK, PUMP, (0.0330, y, 0.0330), (0, RAD90 - PORT_TILT, 0), seg=40)

RAD_Y = -0.066; RAD = empty('RAD', (0.012, RAD_Y, CH - 0.0355), PC); ANIM['RAD'] = RAD
RL = 0.402
boxes('rad_tanks', [(-RL / 2 + 0.0100, 0, 0, 0.0200, 0.1200, 0.0270), (RL / 2 - 0.0140, 0, 0, 0.0280, 0.1200, 0.0270)], M_ANOD, RAD, 0.0014, seg=3)
boxes('rad_rails', [(-0.004, s * 0.0590, 0, RL - 0.050, 0.0020, 0.0270) for s in (-1, 1)], M_ANOD, RAD, 0.0004)
boxes('rad_flat_tubes', [(-0.004, -0.0540 + i * 0.0090, 0, RL - 0.048, 0.0020, 0.0200) for i in range(13)], M_ANOD, RAD, 0.0004)
M_FIN = mat('rad_fin', (0.035, 0.035, 0.037), metal=0.8, rough=0.38)
boxes('rad_fins', [(-0.1760 + i * 0.00150, -0.0495 + j * 0.0090, 0, 0.00022, 0.0072, 0.0200, 0.10 * (1 if i % 2 else -1)) for i in range(231) for j in range(12)], M_FIN, RAD, 0)
for i in range(3): fan_120(f'rad_fan{i}', RAD, (-0.1245 + i * 0.1205, 0, -0.0262), (math.pi, 0, 0), 'aio', direction=1)
RP = [(RL / 2 - 0.0095, 0.0250), (RL / 2 - 0.0095, -0.0250)]
for x, y in RP: lathe('rad_barb', [(0.0080, 0), (0.0080, -0.0060), (0.0068, -0.0066), (0.0068, -0.0120), (0.0074, -0.0125), (0.0074, -0.0170), (0.0062, -0.0176)][::-1], M_BLACK, RAD, (x, y, -0.0135), seg=36)

# ================================================================== paths: tubes and cables that grow along a curve and carry their plug
def spline_pts(ctrl, n=80):
    """centripetal Catmull-Rom through the control points, resampled by arc length."""
    P_ = [Vector(p) for p in ctrl]; P_ = [P_[0] * 2 - P_[1]] + P_ + [P_[-1] * 2 - P_[-2]]; out = []
    for i in range(1, len(P_) - 2):
        p0, p1, p2, p3 = P_[i - 1:i + 3]; t0 = 0.0; t1 = t0 + max(1e-6, (p1 - p0).length) ** 0.5; t2 = t1 + max(1e-6, (p2 - p1).length) ** 0.5; t3 = t2 + max(1e-6, (p3 - p2).length) ** 0.5
        for k in range(24):
            t = t1 + (t2 - t1) * k / 24; a1 = p0 * ((t1 - t) / (t1 - t0)) + p1 * ((t - t0) / (t1 - t0)); a2 = p1 * ((t2 - t) / (t2 - t1)) + p2 * ((t - t1) / (t2 - t1)); a3 = p2 * ((t3 - t) / (t3 - t2)) + p3 * ((t - t2) / (t3 - t2))
            b1 = a1 * ((t2 - t) / (t2 - t0)) + a2 * ((t - t0) / (t2 - t0)); b2 = a2 * ((t3 - t) / (t3 - t1)) + a3 * ((t - t1) / (t3 - t1)); out.append(b1 * ((t2 - t) / (t2 - t1)) + b2 * ((t - t1) / (t2 - t1)))
    out.append(P_[-2]); L_ = [0.0]
    for a, b in zip(out[:-1], out[1:]): L_.append(L_[-1] + (b - a).length)
    res = []; j = 0
    for k in range(n):
        d = L_[-1] * k / (n - 1)
        while j < len(L_) - 2 and L_[j + 1] < d: j += 1
        u = (d - L_[j]) / max(1e-9, L_[j + 1] - L_[j]); res.append(out[j].lerp(out[j + 1], u))
    return res
CABLES = []                                                            # (name, [curve objects], plug or None, path, start frame, length)
M_BRAID = braid_material('tube_braid', along=700, around=26, height=3.0e-4)
def poly_curve(name, pts, r, material, parent, res=4):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res; cu.use_fill_caps = True; cu.bevel_factor_mapping_end = 'SPLINE'; cu.materials.append(material)
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_smooth = True
    for p, c_ in zip(sp.points, pts): p.co = (*c_, 1)
    return link(bpy.data.objects.new(name, cu), parent)
def harness(name, ctrl, right0, right1, cols, rows, r, pitch, material, start, length, plug=None, comb=None, turn=(0.0, 1.0), flat=False):
    """a flat bundle of wires: the row direction turns from right0 at the start to right1 at the plug."""
    path = spline_pts(ctrl, 150); n = len(path); objs = []; T = [(path[min(n - 1, i + 1)] - path[max(0, i - 1)]).normalized() for i in range(n)]; frames = []
    for i in range(n):
        k = min(1, max(0, (i / (n - 1) - turn[0]) / (turn[1] - turn[0]))); k = k * k * (3 - 2 * k); s = (T[i].cross(Vector((0, 1, 0))) if flat else Vector(right0)).lerp(Vector(right1), k); s = (s - T[i] * s.dot(T[i])).normalized(); frames.append((s, T[i].cross(s)))
    R_ = random.Random(len(name) * 7)
    for a in range(cols):
        for b in range(rows):
            ja, jb = R_.uniform(-0.25, 0.25), R_.uniform(-0.25, 0.25); pts = []
            for i in range(n):
                loose = 0.94 - 0.10 * math.sin(math.pi * i / (n - 1)); w_ = math.sin(math.pi * i / (n - 1)) * r
                pts.append(path[i] + frames[i][0] * ((a - (cols - 1) / 2) * pitch * loose + ja * w_) + frames[i][1] * ((b - (rows - 1) / 2) * pitch * loose + jb * w_))
            objs.append(poly_curve(f'{name}_{a}_{b}', pts, r, material, PC, 2))
    if comb:
        for c_ in comb:
            i = int(c_ * (n - 1)); m_ = Matrix((frames[i][0], frames[i][1], T[i])).transposed().to_4x4(); m_.translation = path[i]
            o = plate(name + '_comb', rrect(0, 0, cols * pitch * 0.93 + 0.0022, rows * pitch * 0.93 + 0.0018, 0.0012, 3), [], 0.0024, M_BLACK, PC, bevel=0.0004); o.matrix_basis = m_; objs.append((o, c_))
    CABLES.append((name, objs, plug, path, start, length, frames, T)); return path

# ================================================================== EVGA SuperNOVA 1000 G6, 150 x 86 x 140 mm, rear chamber
# local axes: X grille(-) -> modular panel(+), Y cover(-) -> fan(+), Z the 150 mm side; read from the review photos
TRAY_Y = MB_Y + 0.0080
def hexmesh(name, w, h, pitch, thick, material, parent, loc=(0, 0, 0), rot=(0, 0, 0), wall=0.30, mask=None):
    """perforated steel: every hexagon is a real hole, built as one ring of quads per cell."""
    bm = bmesh.new(); R_ = pitch / math.sqrt(3); r_ = R_ * (1 - wall); nx, ny = int(w / pitch) + 1, int(h / (R_ * 1.5)) + 1
    for j in range(ny):
        for i in range(nx):
            cx = (i - (nx - 1) / 2) * pitch + (j % 2 - 0.5) * pitch / 2; cy = (j - (ny - 1) / 2) * R_ * 1.5
            if mask and not mask(cx, cy): continue
            V_ = [[bm.verts.new((cx + q * math.cos(math.radians(60 * k + 30)), cy + q * math.sin(math.radians(60 * k + 30)), z)) for k in range(6)] for q, z in ((R_, thick / 2), (r_, thick / 2), (r_, -thick / 2), (R_, -thick / 2))]
            for k in range(6):
                l_ = (k + 1) % 6
                for a, b in ((0, 1), (1, 2), (2, 3)): bm.faces.new((V_[a][k], V_[a][l_], V_[b][l_], V_[b][k]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return finish_me(name, me, material, parent, loc, rot, smooth=False)
PSU = empty('PSU', (-CW / 2 + 0.0750, TRAY_Y + 0.0470, 0.0970), PC); ANIM['PSU'] = PSU
M_PSU = mat('psu_powder', (0.013, 0.013, 0.014), metal=0.25, rough=0.46, grain=('cast', 3600, 4.5e-5), vary=0.05)
M_PSUIN = mat('psu_inside', (0.004, 0.004, 0.004), rough=0.8); M_PRINT = mat('psu_print', (0.42, 0.42, 0.43), rough=0.5)
boxes('psu_core', [(0.0070, -0.0140, 0, 0.1020, 0.0560, 0.1480)], M_PSUIN, PSU, 0)
boxes('psu_shell', [(0, -0.0424, 0, 0.1400, 0.0012, 0.1500), (0, 0.0000, 0.0744, 0.1400, 0.0850, 0.0012), (0, 0.0000, -0.0744, 0.1400, 0.0850, 0.0012)], M_PSU, PSU, 0.0005)
plate('psu_fanframe', rrect(0, 0, 0.1400, 0.1476, 0.0020, 4), [circle_pts(0, 0, 0.0655, 96)], 0.0012, M_PSU, PSU, (0, 0.0422, 0), (-RAD90, 0, 0), bevel=0.0004)
def arc_slot(r0, r1, a0, a1, n=20):
    m_, w = (r0 + r1) / 2, (r1 - r0) / 2; o_ = [(r1 * math.cos(lerp_(a0, a1, i / n)), r1 * math.sin(lerp_(a0, a1, i / n))) for i in range(n + 1)] + [(r0 * math.cos(lerp_(a1, a0, i / n)), r0 * math.sin(lerp_(a1, a0, i / n))) for i in range(n + 1)]; return o_
def lerp_(a, b, t): return a + (b - a) * t
slots_ = []
for r_, n_, ph in ((0.0610, 6, 0.0), (0.0525, 6, 0.52), (0.0425, 6, 0.0), (0.0325, 4, 0.78), (0.0220, 4, 0.0)):
    for k in range(n_): a0 = ph + 2 * math.pi * k / n_ + 0.0050 / r_; slots_.append(arc_slot(r_ - 0.0026, r_ + 0.0026, a0, a0 + 2 * math.pi / n_ - 0.0100 / r_))
gr = [(0.0700 * math.cos(t), 0.0700 * math.sin(t)) for t in [2 * math.pi * i / 96 for i in range(96)]]; gr = [(max(-0.0640, min(0.0640, x)), max(-0.0665, min(0.0665, y))) for x, y in gr]
plate('psu_grille', gr, slots_, 0.0016, M_PSU, PSU, (0, 0.0436, 0), (-RAD90, 0, 0), bevel=0.0006)
for a in (-1, 1):
    for b in (-1, 1): plate('psu_lobe', rrect(a * 0.0545, b * 0.0575, 0.0230, 0.0230, 0.0040, 5), [], 0.0014, M_PSU, PSU, (0, 0.0434, 0), (-RAD90, 0, 0), bevel=0.0005); scatter('psu_scr', T_SCREW_BLK_S, [(0, 0, 0, a + b)], PSU, (a * 0.0500, 0.0441, b * 0.0530), (-RAD90, 0, 0))
lathe('psu_boss', [(0.0150, 0), (0.0145, 0.0012), (0.0100, 0.0016), (0.0002, 0.0014)], M_PSU, PSU, (0, 0.0442, 0), (-RAD90, 0, 0), seg=64)
logo('psu_g', 'evga', 0.0052, (0, 0.0458, 0), M_ANOD, PSU, (-RAD90, 0, 0), sx=0.8)
psu_rotor = empty('psu_rotor', (0, 0, 0), empty('psu_fan', (0, 0.0300, 0), PSU, (-RAD90, 0, 0))); lathe('psu_hub', [(0.0190, -0.0080), (0.0195, 0.0060), (0.0185, 0.0075), (0.0002, 0.0077)], M_BLADE2, psu_rotor, seg=64)
blade_mesh('psu_blades', 0.0190, 0.0625, 9, M_BLADE2, psu_rotor, 0.0140, math.radians(40), math.radians(24), 0.5, chord=1.15, thick=0.0012, nr=14, nc=10); SPIN.append((psu_rotor, 1))
# back: hexagonal grille, inlet, rocker, ECO switch; the coils show through the holes
def back_mask(x, y): return not (-0.0700 < x < -0.0100 and -0.0160 < y < 0.0080) and not (0.0580 < x < 0.0700 and -0.0170 < y < 0.0060) and not (-0.060 < x < -0.034 and 0.008 < y < 0.0190)
BK = Matrix(((0, 0, -1), (0, -1, 0), (-1, 0, 0))).to_euler()                # x -> -Z, y -> -Y, normal -> -X
hexmesh('psu_hex', 0.1420, 0.0780, 0.0058, 0.0012, M_PSU, PSU, (-0.0696, 0, 0), BK, wall=0.26, mask=back_mask)
plate('psu_rim', rrect(0, 0, 0.1490, 0.0850, 0.0020, 4), [rrect(0, 0, 0.1400, 0.0770, 0.0020, 4)], 0.0014, M_PSU, PSU, (-0.0697, 0, 0), BK, bevel=0.0003)
pb = empty('psu_backparts', (-0.0700, 0, 0), PSU, BK)
plate('psu_plate', [(-0.0720, -0.0170), (-0.0090, -0.0170), (-0.0090, 0.0200), (-0.0720, 0.0200)], [rrect(-0.0480, -0.0045, 0.0270, 0.0190, 0.003, 4)], 0.0012, M_PSU, pb, (0, 0, -0.0003), bevel=0.0002)
plate('psu_inlet', rrect(-0.0480, -0.0045, 0.0310, 0.0230, 0.0030, 5), [[(-0.0590, -0.0125), (-0.0370, -0.0125), (-0.0360, 0.0000), (-0.0400, 0.0045), (-0.0560, 0.0045), (-0.0600, 0.0000)]], 0.0030, M_CONN, pb, (0, 0, 0.0008), bevel=0.0005)
boxes('psu_inlet_in', [(-0.0480, -0.0045, -0.0100, 0.0250, 0.0180, 0.0010)], M_PSUIN, pb, 0); boxes('psu_prong', [(-0.0545, -0.0030, -0.0050, 0.0016, 0.0045, 0.0100), (-0.0415, -0.0030, -0.0050, 0.0016, 0.0045, 0.0100), (-0.0480, -0.0085, -0.0050, 0.0016, 0.0045, 0.0100)], M_NICKEL, pb, 0.0002)
box('psu_rocker', (0.0110, 0.0180, 0.0040), (-0.0230, -0.0045, 0.0012), M_CONN, pb, 0.0010, rot=(0.10, 0, 0)); text('psu_o', 'O', 0.0040, (-0.0230, 0.0003, 0.0040), M_INK_WHITE, pb, (0.10, 0, 0), depth=1e-5); text('psu_i', 'I', 0.0040, (-0.0230, -0.0090, 0.0031), M_INK_WHITE, pb, (0.10, 0, 0), depth=1e-5)
box('psu_eco', (0.0070, 0.0120, 0.0030), (0.0635, -0.0060, 0.0008), M_CONN, pb, 0.0008); text('psu_ecot', 'ECO', 0.0032, (0.0635, -0.0190, 0.0010), M_PRINT, pb, bold=0.01, depth=1e-5)
text('psu_volt', '100-240V~\n60/50Hz', 0.0034, (-0.0480, 0.0135, 0.0004), M_PRINT, pb, bold=0.01, depth=1e-5); logo('psu_bk', 'evga', 0.0046, (-0.0690, -0.0045, 0.0004), M_PRINT, pb, (0, 0, -RAD90))
def _coil(bm):
    for k in range(34): 
        a = 2 * math.pi * k / 34; q = Matrix.Translation((0.0125 * math.cos(a), 0.0125 * math.sin(a), 0)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(RAD90, 4, 'X'); v0 = len(bm.verts); add_lathe(bm, [(0.0052, -0.0006), (0.0058, 0), (0.0052, 0.0006)], 14); bm.verts.ensure_lookup_table(); bmesh.ops.transform(bm, matrix=q, verts=bm.verts[v0:])
bm = bmesh.new(); _coil(bm); finish('psu_coil', bm, M_COPPER, PSU, (-0.0560, -0.0100, -0.0330), (0, RAD90, 0))
lathe('psu_film', [(0.0050, 0), (0.0056, 0.0010), (0.0056, 0.0140), (0.0050, 0.0150)], M_BLUE, PSU, (-0.0560, -0.0260, -0.0120), (-RAD90, 0, 0), seg=28); lathe('psu_film2', [(0.0050, 0), (0.0056, 0.0010), (0.0056, 0.0140), (0.0050, 0.0150)], M_BLUE, PSU, (-0.0560, -0.0280, 0.0280), (-RAD90, 0, 0), seg=28)
# modular panel: every socket where the photo has it
def SK(px, py): return (0.0695, (py - 282) * 0.00017, (px - 1500) * 0.0001685)
SKR = Matrix(((0, 0, 1), (0, -1, 0), (1, 0, 0))).to_euler()                 # x -> Z, y -> -Y, normal -> +X
SOCKETS = {'PERIF': (1142, 180, 3), 'MB_A': (1256, 180, 5), 'MB_B': (1443, 180, 9), 'CPU1': (1630, 180, 4), 'CPU2': (1742, 180, 4), 'VGA1': (1857, 180, 4), 'SATA1': (1152, 290, 3), 'SATA2': (1240, 290, 3), 'SATA3': (1326, 290, 3), 'SATA4': (1412, 290, 3), 'VGA2': (1508, 290, 4), 'VGA3': (1618, 290, 4), 'VGA4': (1730, 290, 4), 'VGA5': (1842, 290, 4)}
pn = [rrect((x - 1500) * 0.0001685, -(y - 282) * 0.00017, c_ * 0.0042 + 0.0016, 0.0100, 0.0004, 2) for x, y, c_ in SOCKETS.values()]
plate('psu_panel', rrect(0, 0, 0.1488, 0.0850, 0.0020, 4), pn, 0.0012, M_PSU, PSU, (0.0695, 0, 0), SKR, bevel=0.0002)
pp = empty('psu_panelprint', (0.07012, 0, 0), PSU, SKR)
for k_, (x, y, c_) in SOCKETS.items():
    q = SK(x, y); power_socket('psu_' + k_, c_, 2, (q[0] - 0.0108, q[1], q[2]), PSU, SKR, clip=1 if y < 200 else -1)
for s_, x, y in (('PERIF', 1162, 228), ('MB', 1373, 228), ('CPU1', 1630, 228), ('CPU2', 1742, 228), ('VGA1', 1857, 228), ('SATA1', 1152, 365), ('SATA2', 1240, 365), ('SATA3', 1326, 365), ('SATA4', 1412, 365), ('VGA2', 1508, 365), ('VGA3', 1618, 365), ('VGA4', 1730, 365), ('VGA5', 1842, 365)): text('psu_sl', s_, 0.0030, ((x - 1500) * 0.0001685, (282 - y) * 0.00017, 0), M_PRINT, pp, bold=0.015, spacing=1.1, depth=1e-5)
text('psu_warn', 'Do not remove this cover,\nthere are no serviceable components inside.', 0.0031, (-0.0680, (282 - 466) * 0.00017, 0), M_PRINT, pp, bold=0.008, align='LEFT', depth=1e-5)
logo('psu_e1', 'evga', 0.0094, ((1772 - 1500) * 0.0001685, (282 - 424) * 0.00017, 0), M_PRINT, pp); logo('psu_e2', 'supernova', 0.0036, ((1772 - 1500) * 0.0001685, (282 - 476) * 0.00017, 0), M_PRINT, pp)
# label side and series side
lb = empty('psu_labelside', (0, 0, 0.07502), PSU); box('psu_label', (0.1392, 0.0450, 0.00012), (0, 0.0040, 0.00006), M_RES, lb, 0)
M_EVGAOR = mat('evga_orange', (0.90, 0.27, 0.01), rough=0.4); M_EVGARED = mat('evga_red', (0.70, 0.01, 0.07), rough=0.4); M_BADGE80 = mat('gold_badge', (0.95, 0.72, 0.01), rough=0.4)
zl = 0.00015
logo('psu_l1', 'evga', 0.0052, (-0.0540, 0.0208, zl), M_INK_WHITE, lb); logo('psu_l2', 'supernova', 0.0019, (-0.0540, 0.0160, zl), M_EVGARED, lb); logo('psu_l3', 'g6', 0.0066, (-0.0430, 0.0026, zl), M_EVGAOR, lb)
text('psu_l4', '1000W GOLD\nSWITCHING POWER SUPPLY', 0.0027, (-0.0672, -0.0125, zl), M_INK_GREY, lb, bold=0.006, spacing=1.14, align='LEFT', depth=5e-6)
rows_t = [(0.0095, 'Model No.', '1000 G6'), (0.0053, 'AC Input', '100-240V~, 13-6.5A, 60/50Hz'), (0.0011, 'DC Output', '+3.3V    +5V    +12V    -12V    +5Vsb'), (-0.0031, 'Max Output, A', '25A    25A    83.3A    0.5A    3A'), (-0.0073, 'Combined, W', '125W    1000W    6W    15W'), (-0.0115, 'Output Power', '1000W @ +50 C')]
for y, a_, b_ in rows_t: text('psu_t1', a_, 0.0021, (-0.0110, y, zl), M_INK_GREY, lb, bold=0.012, align='LEFT', depth=5e-6); text('psu_t2', b_, 0.0021, (0.0385, y, zl), M_INK_GREY, lb, depth=5e-6)
boxes('psu_tl', [(0.0270, 0.0116 - k * 0.0042, zl, 0.0790, 0.00016, 0.000006) for k in range(7)] + [(x, -0.0010, zl, 0.00016, 0.0252, 0.000006) for x in (-0.0125, 0.0120, 0.0665)], M_INK_GREY, lb, 0)
plate('psu_80a', rrect(0.0590, 0.0185, 0.0130, 0.0160, 0.0022, 5), [rrect(0.0590, 0.0185, 0.0120, 0.0150, 0.0018, 5)], 0.00006, M_BADGE80, lb, (0, 0, zl), bevel=0.00001); plate('psu_80b', rrect(0.0590, 0.0204, 0.0112, 0.0104, 0.0014, 5), [], 0.00005, M_BADGE80, lb, (0, 0, zl), bevel=0.00001)
text('psu_80', '80', 0.0074, (0.0590, 0.0221, zl + 0.00004), M_RES, lb, bold=0.03, sx=0.85, depth=5e-6); text('psu_80p', 'PLUS', 0.0033, (0.0590, 0.0170, zl + 0.00004), M_RES, lb, bold=0.03, depth=5e-6); text('psu_80g', 'GOLD', 0.0026, (0.0590, 0.0131, zl + 0.00004), M_INK_WHITE, lb, bold=0.025, depth=5e-6)
sr = empty('psu_seriesside', (0, 0, -0.07502), PSU, (math.pi, 0, 0)); logo('psu_s1', 'evga', 0.0075, (-0.0420, 0.0080, 0), M_INK_WHITE, sr); text('psu_s2', 'G6', 0.0170, (-0.0480, -0.0080, 0), M_INK_WHITE, sr, bold=0.03, depth=1e-5); text('psu_s3', 'SERIES  POWER SUPPLY', 0.0062, (0.0150, -0.0080, 0), M_INK_WHITE, sr, bold=0.012, depth=1e-5)

# ================================================================== graphics card in its slot, case fans
GPU.parent = PC
slot_w = MB.matrix_basis @ Vector((SLOT[0], SLOT[1], 0.0))
GPU_POS = Vector((slot_w.x - (fx0 + fx1) / 2 + 0.0005, MB_Y - 0.0040 + fy0 - 0.0005, slot_w.z + Z_PCB - 0.0008))
GPU_FINAL = Matrix.Translation(GPU_POS) @ Matrix.Rotation(math.pi, 4, 'X')
CF = []
for i in range(6):
    g_ = argb(f'fan_glow{i}', 1.0, 0.12 * i); ARGB.append(g_); ZONES[f'fan{i}'] = g_
    if i < 3: CF.append(fan_120(f'case_fan{i}', PC, (-0.1360 + i * 0.1226, RAD_Y, 0.0270), (0, 0, RAD90), 'argb', g_, direction=-1))
    elif i > 3: CF.append(fan_120(f'case_fan{i}', PC, (0.1500, TRAY_Y - 0.0157, (0.1420, 0.2700)[i - 4]), (RAD90, 0, 0), 'argb', g_, direction=-1))   # side intakes on the tray's own mounts
    else: CF.append(fan_120('case_fan3', PC, (-CW / 2 + 0.0160, RAD_Y - 0.002, CH - 0.142), (0, RAD90, 0), 'argb', g_, direction=1))
    ANIM[f'CF{i}'] = CF[-1]

# ================================================================== aquarium case: steel body, two glass walls that meet without a pillar
CASE = empty('CASE', (0, 0, 0), PC); M_CASE = mat('case_steel', (0.030, 0.030, 0.032), rough=0.50, grain=('cast', 6500, 2.6e-5))                 # satin powder coat, one even tone
M_COLUMN = mat('column_aluminium', (0.045, 0.045, 0.049), metal=1, rough=0.34, aniso=0.5, grain=('brushed', 5200, 5e-6))
def part(key, children):
    e = empty(key, (0, 0, 0), CASE); ANIM[key] = e
    for c_ in children: c_.parent = e
    return e
XZ = (RAD90, 0, 0); YZ = (RAD90, 0, RAD90)
# outline of the steel body: 4.6 mm behind the two glass walls, and open at the corner where the front column stands
XG, YG, YC, XC = CW / 2 - 0.0046, -CD / 2 + 0.0046, 0.0570, CW / 2 - 0.0310
BODY = [(-CW / 2, YG), (XG, YG), (XG, YC - 0.0004), (XC - 0.0004, YC - 0.0004), (XC - 0.0004, CD / 2), (-CW / 2, CD / 2)]
def inset(d): return [(-CW / 2 + d, YG + d), (XG - d, YG + d), (XG - d, YC - 0.0004 - d), (XC - 0.0004 - d, YC - 0.0004 - d), (XC - 0.0004 - d, CD / 2 - d), (-CW / 2 + d, CD / 2 - d)]
# floor: base with a rim, intake mesh, feet
fl = [plate('floor', BODY, [rrect(-0.0125, RAD_Y, 0.366, 0.118, 0.003, 3)], 0.0020, M_CASE, None, (0, 0, 0.0110), bevel=0.0004), hexmesh('floor_mesh', 0.368, 0.120, 0.0058, 0.0009, M_CASE, None, (-0.0125, RAD_Y, 0.0108)),
      plate('floor_rim', BODY, [inset(0.0080)], 0.0260, M_CASE, None, (0, 0, 0.0080), bevel=0.0010)]
for sx_ in (-1, 1):
    for sy_ in (-1, 1): fl += [lathe('foot', [(0.0148, -0.0250), (0.0156, -0.0240), (0.0156, -0.0070), (0.0165, -0.0055)], M_CASE, None, (sx_ * 0.207, sy_ * 0.122, 0), seg=64), lathe('foot_pad', [(0.0128, -0.0280), (0.0136, -0.0270), (0.0136, -0.0250)], M_RUBBER, None, (sx_ * 0.207, sy_ * 0.122, 0), seg=48)]
for i in range(3):                                                     # the screws that hold the intake fans, from below, and the slotted rails they run in
    fl += [plate('floor_rail', rrect(-0.1360 + i * 0.1226, RAD_Y + sy_ * 0.0668, 0.1080, 0.0100, 0.0020, 4), [rrect(-0.1360 + i * 0.1226 + a * 0.0345, RAD_Y + sy_ * 0.0668, 0.0300, 0.0042, 0.0020, 5) for a in (-1, 1)], 0.0012, M_CASE, None, (0, 0, 0.0127), bevel=0.0003) for sy_ in (-1, 1)]
fl += [boxes('floor_slots', [(-0.196 + i * 0.0120, 0.0290, 0.01215, 0.0072, 0.0026, 0.0004) for i in range(33)], M_PSUIN, None, 0)]
part('case_floor', fl)
# motherboard tray with rubber grommets
GROM = {'atx': (MB_X + 0.1460, CH - 0.1570, 0.0200, 0.0700), 'gpu': (MB_X + 0.1460, CH - 0.2165, 0.0200, 0.0400), 'eps': (MB_X - 0.0500, CH - 0.0520, 0.0460, 0.0160), 'low': (MB_X + 0.0350, CH - 0.3370, 0.1100, 0.0160)}
FAN_LEAD_X = (-0.086, 0.0355, 0.157); FP_X = Q(1838, 828)[0] + MB_X + 0.024; FP_Z = Q(1838, 828)[1] + MB_TOP - 0.122 + 0.0073; UH = (MB_X + 0.1460, CH - 0.2640); holes = [rrect(*v, 0.0070, 5) for v in GROM.values()] + [rrect(*UH, 0.0260, 0.0130, 0.0040, 4), rrect(FP_X, FP_Z, 0.0100, 0.0160, 0.0030, 4)] + [rrect(x, 0.0340, 0.0140, 0.0090, 0.0030, 4) for x in FAN_LEAD_X]
MOUNT = [(0.1500, 0.1420), (0.1500, 0.2700)]; TIES = [(0.0720, 0.060 + i * 0.052) for i in range(7)] + [(-0.200, 0.120), (-0.200, 0.180)]
HOLES_T = [(0.0865 + a * 0.127, z + b * 0.0525) for a in (0, 1) for _, z in MOUNT for b in (-1, 1)] + [(-0.190 + i * 0.030, 0.0440) for i in range(8)] + [(-0.190 + i * 0.030, 0.1020) for i in range(3)]
holes += [rrect(x, z, 0.1080, 0.1080, 0.0060, 5) for x, z in MOUNT] + [circle_pts(x, z, 0.0018, 16) for x, z in HOLES_T] + [rrect(x + a * 0.0052, z, 0.0032, 0.0110, 0.0015, 4) for x, z in TIES for a in (-1, 1)]
tr = [plate('tray', [(-CW / 2 + 0.0045, 0.0215), (CW / 2 - 0.0056, 0.0215), (CW / 2 - 0.0056, CH - 0.0205), (-CW / 2 + 0.0045, CH - 0.0205)], holes, 0.0012, M_CASE, None, (0, TRAY_Y, 0), XZ, bevel=0.0002)]
for x, z, w, h in GROM.values(): tr += [plate('grommet', rrect(x, z, w + 0.0050, h + 0.0050, 0.0090, 6), [rrect(x, z, w - 0.0030, h - 0.0030, 0.0060, 5)], 0.0040, M_RUBBER, None, (0, TRAY_Y, 0), XZ, bevel=0.0010), plate('grommet_f', rrect(x, z, w, h, 0.0070, 5), [], 0.0008, M_RUBBER, None, (0, TRAY_Y + 0.001, 0), XZ, bevel=0.0001)]
for x, z, w, h in [(*UH, 0.0260, 0.0130), (FP_X, FP_Z, 0.0100, 0.0160)] + [(x, 0.0340, 0.0140, 0.0090) for x in FAN_LEAD_X]: tr += [plate('grommet', rrect(x, z, w + 0.0026, h + 0.0026, 0.0042, 5), [rrect(x, z, w - 0.0016, h - 0.0016, 0.0030, 4)], 0.0030, M_RUBBER, None, (0, TRAY_Y, 0), XZ, bevel=0.0007), plate('grommet_f', rrect(x, z, w, h, 0.0036, 4), [], 0.0008, M_RUBBER, None, (0, TRAY_Y + 0.001, 0), XZ, bevel=0.0001)]
tr += [lathe('standoff', [(0.0030, 0), (0.0030, 0.0065)], M_GOLD, None, (MB_X + x, TRAY_Y, MB_TOP - 0.122 + y), (RAD90, 0, 0), seg=6) for x, y in MB_HOLES]
for x, z in MOUNT:
    tr += [hexmesh('mount_mesh', 0.1100, 0.1100, 0.0058, 0.0009, M_CASE, None, (x, TRAY_Y + 0.0004, z), XZ), plate('mount_frame', rrect(x, z, 0.1190, 0.1190, 0.0080, 6), [rrect(x, z, 0.1080, 0.1080, 0.0050, 5)] + [rrect(x + a * 0.0567, z + b * 0.030, 0.0026, 0.0300, 0.0012, 4) for a in (-1, 1) for b in (-1, 1)], 0.0018, M_CASE, None, (0, TRAY_Y - 0.0012, 0), XZ, bevel=0.0006)]
def relief(x, z, w, h, r=0.006, t=0.0020): return plate('tray_relief', rrect(x, z, w, h, r, 6), [rrect(x, z, w - 2 * t, h - 2 * t, max(0.001, r - t), 6)], 0.0014, M_CASE, None, (0, TRAY_Y - 0.0009, 0), XZ, bevel=0.0006)
tr += [relief(-0.110, 0.0720, 0.1900, 0.0480), relief(-0.004, 0.0720, 0.0140, 0.0480, 0.004), relief(0.150, 0.0530, 0.1180, 0.0300, 0.005), relief(0.150, CH - 0.0450, 0.1180, 0.0220, 0.005)]
tr += [plate('cable_bar', rrect(0.0750, CH / 2, 0.0150, CH - 0.0700, 0.0030, 5), [rrect(0.0750, 0.052 + i * 0.0165, 0.0052, 0.0105, 0.0020, 4) for i in range(20)], 0.0012, M_CASE, None, (0, TRAY_Y - 0.0088, 0), XZ, bevel=0.0003), boxes('cable_bar_leg', [(0.0750 + a * 0.0070, TRAY_Y - 0.0047, CH / 2, 0.0010, 0.0082, CH - 0.0760) for a in (-1, 1)], M_CASE, None, 0.0002),
       scatter('cable_bar_scr', T_SCREW_BLK_S, [(0.0750, z, 0, z * 50) for z in (0.0430, CH - 0.0430)], None, (0, TRAY_Y - 0.0094, 0), (RAD90, 0, 0)),
       boxes('tray_flange', [(-0.004, TRAY_Y - 0.0046, 0.0222, 0.4400, 0.0080, 0.0012), (CW / 2 - 0.0062, TRAY_Y - 0.0046, CH / 2, 0.0010, 0.0080, CH - 0.0480)], M_CASE, None, 0.0003), scatter('tray_flange_scr', T_SCREW_BLK_S, [(x, TRAY_Y - 0.0048, 0.0228, x * 60) for x in (-0.200, -0.110, -0.020, 0.080, 0.205)]),
       boxes('drive_sled', [(-0.1560, TRAY_Y - 0.0040, 0.0720, 0.0780, 0.0060, 0.0360)], M_ANOD, None, 0.0010), plate('drive_sled_face', rrect(-0.1560, 0.0720, 0.0780, 0.0360, 0.0030, 5), [rrect(-0.1560 + a * 0.0255, 0.0720 + b * 0.0085, 0.0180, 0.0040, 0.0019, 5) for a in (-1, 0, 1) for b in (-1, 0, 1)], 0.0010, M_CASE, None, (0, TRAY_Y - 0.0078, 0), XZ, bevel=0.0003),
       scatter('drive_sled_scr', T_SCREW_S, [(-0.1560 + a * 0.0345, 0.0720 + b * 0.0140, 0, a + b) for a in (-1, 1) for b in (-1, 1)], None, (0, TRAY_Y - 0.0083, 0), (RAD90, 0, 0)),
       text('tray_std', 'M-ATX', 0.0042, (0.0290, TRAY_Y - 0.00065, 0.1120), M_GREYPRINT, None, XZ, bold=0.01, depth=1e-5), text('tray_std2', 'ATX', 0.0042, (0.0290, TRAY_Y - 0.00065, 0.0960), M_GREYPRINT, None, XZ, bold=0.01, depth=1e-5)]
tr += [boxes('tray_tie', [(x, TRAY_Y - 0.0016, z, 0.0074, 0.0014, 0.0060) for x, z in TIES], M_CASE, None, 0.0004)]
tr += [scatter('tray_rivets', T_SCREW_BLK_S, [(x, z, 0, x * 40) for x, z in ((-0.224, 0.030), (0.2170, 0.030), (0.2170, 0.3950), (-0.224, 0.3950), (0.2170, 0.2060), (0.0800, 0.2060))], None, (0, TRAY_Y - 0.0006, 0), (RAD90, 0, 0))]
part('case_tray', tr)
# back: fan vent, I/O cut-out, expansion slots, PSU opening, thumbscrews
io_c = (MB_Y - 0.0205, MB_TOP - 0.0790)
bk = [plate('back', [(-CD / 2 + 0.0045, 0.0215), (CD / 2 - 0.0025, 0.0215), (CD / 2 - 0.0025, CH - 0.0205), (-CD / 2 + 0.0045, CH - 0.0205)], [circle_pts(RAD_Y - 0.002, CH - 0.142, 0.0575, 72), [(-0.0905, CH - 0.3150), (0.0335, CH - 0.3150), (0.0335, CH - 0.2318), (0.0442, CH - 0.2318), (0.0442, CH - 0.0765), (-0.0002, CH - 0.0765), (-0.0002, CH - 0.2300), (-0.0905, CH - 0.2300)], rrect(PSU.location.y, PSU.location.z, 0.0800, 0.1420, 0.002, 3)] + [rrect(-0.1220 + i * 0.0080, CH - 0.0500, 0.0044, 0.0300, 0.0021, 5) for i in range(14)] + [rrect(-0.1220 + i * 0.0080, CH - 0.3480, 0.0044, 0.0320, 0.0021, 5) for i in range(20)],
            0.0012, M_CASE, None, (-CW / 2 + 0.0015, 0, 0), YZ, bevel=0.0002),
      hexmesh('back_mesh', 0.118, 0.118, 0.0058, 0.0009, M_CASE, None, (-CW / 2 + 0.0015, RAD_Y - 0.002, CH - 0.142), YZ, mask=lambda x, y: x * x + y * y < 0.0590 ** 2),
      plate('io_shield', rrect(io_c[0], io_c[1], 0.0436, 0.1545, 0.001, 3), [rrect(io_c[0] + a, io_c[1] + b, w, h, 0.0008, 3) for a, b, w, h in ((0.0065, 0.0610, 0.0262, 0.0250), (0.0135, 0.0378, 0.0125, 0.0175), (0.0120, 0.0063, 0.0155, 0.0165), (0.0065, -0.0154, 0.0265, 0.0175), (0.0050, -0.0358, 0.0295, 0.0220), (0.0045, -0.0708, 0.0305, 0.0112))] + [circle_pts(io_c[0] + a, io_c[1] - 0.0574, 0.0037, 24) for a in (0.0120, 0.0005)], 0.0006, M_CONN, None, (-CW / 2 + 0.0008, 0, 0), YZ, bevel=0.0001)]
for k in range(2):
    z = CH - 0.2780 - k * 0.0203
    bk.append(plate('slot_cover', rrect(-0.0230, z, 0.1120, 0.0185, 0.001, 2), [rrect(-0.0230 + (i - 7) * 0.0072, z, 0.0040, 0.0110, 0.0019, 4) for i in range(15)], 0.0010, M_CASE, None, (-CW / 2 + 0.0015, 0, 0), YZ, bevel=0.0002))
bk += [lathe('thumb', [(0.0040, 0), (0.0046, 0.0005), (0.0046, 0.0060), (0.0038, 0.0068)], M_ANOD, None, (-CW / 2 + 0.001, y, z), (0, -RAD90, 0), seg=20) for y, z in ((CD / 2 - 0.010, 0.060), (CD / 2 - 0.010, CH - 0.060), (-CD / 2 + 0.012, CH - 0.060))]
bk += [lathe('slot_screw', [(0.0040, 0), (0.0046, 0.0005), (0.0046, 0.0060), (0.0038, 0.0068)], M_ANOD, None, (-CW / 2 - 0.0020, GPU_POS.y - 0.0570 - 0.0008, GPU_POS.z + 0.0085), (RAD90, 0, 0), seg=20)]
bk += [plate('back_fanframe', rrect(RAD_Y - 0.002, CH - 0.142, 0.1300, 0.1240, 0.0050, 5), [rrect(RAD_Y - 0.002, CH - 0.142, 0.1255, 0.1195, 0.0035, 5)], 0.0012, M_CASE, None, (-CW / 2 + 0.0004, 0, 0), YZ, bevel=0.0004),
       plate('back_rib', rrect(0.0985, CH - 0.1050, 0.0700, 0.1300, 0.0060, 5), [rrect(0.0985, CH - 0.1050, 0.0660, 0.1260, 0.0045, 5)], 0.0012, M_CASE, None, (-CW / 2 + 0.0004, 0, 0), YZ, bevel=0.0004)]
part('case_back', bk)
# right side: steel door with an intake field for the chamber
sd = [plate('door', [(-CW / 2 + 0.001, 0.0215), (XC - 0.0008, 0.0215), (XC - 0.0008, CH - 0.0205), (-CW / 2 + 0.001, CH - 0.0205)], [rrect(-0.128, 0.098, 0.150, 0.130, 0.004, 4), rrect(0.140, CH / 2, 0.096, CH - 0.130, 0.004, 4)], 0.0012, M_CASE, None, (0, CD / 2 - 0.0012, 0), XZ, bevel=0.0003),
      hexmesh('door_mesh', 0.152, 0.132, 0.0058, 0.0009, M_CASE, None, (-0.128, CD / 2 - 0.0014, 0.098), XZ), hexmesh('door_mesh2', 0.098, CH - 0.128, 0.0058, 0.0009, M_CASE, None, (0.140, CD / 2 - 0.0014, CH / 2), XZ)]
part('case_door', sd)
# front column: a brushed aluminium profile that closes the second chamber beside the glass
co_ = [(XC, YC), (CW / 2 - 0.0008, YC), (CW / 2, YC + 0.0008)] + [(CW / 2 - 0.0070 + 0.0070 * math.cos(t), CD / 2 - 0.0070 + 0.0070 * math.sin(t)) for t in [RAD90 * i / 10 for i in range(11)]] + [(XC, CD / 2)]
part('case_column', [plate('column', co_, [], CH - 0.0040, M_COLUMN, None, (0, 0, CH / 2 + 0.0004), bevel=0.0010), boxes('column_groove', [(CW / 2 - 0.0002, YC + 0.0140, CH / 2, 0.0006, 0.0012, CH - 0.0400)], M_PSUIN, None, 0)])
# top: exhaust mesh, front controls
M_BTN = mat('button_ring', (0.55, 0.55, 0.56), metal=0.2, rough=0.35, emit=(0.35, 0.75, 1.0), emit_str=0.0)
BUTTON = lathe('power', [(0.0070, -0.0030), (0.0070, 0.0009), (0.0064, 0.0014), (0.0002, 0.0012)], M_ANOD, None, (0.178, 0.098, CH), seg=64)
RXC = RAD.location.x
tp = [plate('top', BODY, [rrect(RXC - 0.006, RAD_Y, 0.366, 0.114, 0.003, 3)], 0.0020, M_CASE, None, (0, 0, CH - 0.0010), bevel=0.0005), hexmesh('top_mesh', 0.368, 0.116, 0.0058, 0.0009, M_CASE, None, (RXC - 0.006, RAD_Y, CH - 0.0012)),
      plate('top_rim', BODY, [inset(0.0080)], 0.0180, M_CASE, None, (0, 0, CH - 0.0110), bevel=0.0010)]
for k in range(2): tp += [plate('usb_a', rrect(0.095 + k * 0.024, 0.098, 0.0145, 0.0068, 0.0008, 3), [rrect(0.095 + k * 0.024, 0.098, 0.0125, 0.0048, 0.0005, 3)], 0.0008, M_ILM, None, (0, 0, CH + 0.0002), bevel=0.0001), boxes('usb_in', [(0.095 + k * 0.024, 0.0990, CH + 0.0001, 0.0115, 0.0018, 0.0004)], M_BLUE, None, 0)]
tp += [plate('usb_c', rrect(0.143, 0.098, 0.0100, 0.0040, 0.0019, 6), [rrect(0.143, 0.098, 0.0084, 0.0026, 0.0012, 6)], 0.0008, M_ILM, None, (0, 0, CH + 0.0002), bevel=0.0001), BUTTON, ring('power_ring', 0.0080, 0.0071, 0, 0.0005, M_BTN, None, (0.178, 0.098, CH), seg=64, ch=0.0001)]
tp += [plate('filter_frame', rrect(RXC - 0.006, RAD_Y, 0.3840, 0.1320, 0.0060, 6), [rrect(RXC - 0.006, RAD_Y, 0.3680, 0.1160, 0.0030, 4)], 0.0010, M_CASE, None, (0, 0, CH + 0.0004), bevel=0.0004)]
tp += [scatter('top_screws', T_SCREW_BLK, [(RXC - 0.1245 + i * 0.1205 + a * 0.0525, RAD_Y + b * 0.0525, CH - 0.0009, i + a, 0.85) for i in range(3) for a in (-1, 1) for b in (-1, 1)])]
part('case_top', tp)
# thin light bar inside the top edge
M_BAR = argb('case_bar', 1.0, 0.0, 'X', 2.3); ARGB.append(M_BAR); ZONES['bar'] = M_BAR
part('case_led', [boxes('light_bar', [(0.004, -CD / 2 + 0.0135, CH - 0.0275, CW - 0.040, 0.0030, 0.0034)], M_BAR, None, 0.0006), boxes('light_bar_back', [(0.004, -CD / 2 + 0.0135, CH - 0.0250, CW - 0.036, 0.0070, 0.0020)], M_CASE, None, 0.0005)])
# glass: 4 mm tempered, lightly smoked, polished green edge, black ceramic print round the border that hides the steel
def glass(key, w, h, loc, rot, frit, extra=()):
    g = plate(key, rrect(0, 0, w, h, 0.0030, 6), [], 0.0040, M_GLASS, None, loc, rot, bevel=0.0006)
    e = plate(key + '_edge', rrect(0, 0, w + 0.0002, h + 0.0002, 0.0031, 6), [rrect(0, 0, w - 0.0003, h - 0.0003, 0.0029, 6)], 0.0026, M_GLASSEDGE, None, loc, rot, bevel=0.00005)
    l_, r_, b_, t_ = frit; b = plate(key + '_border', rrect(0, 0, w - 0.0012, h - 0.0012, 0.0026, 6), [rrect((l_ - r_) / 2, (b_ - t_) / 2, w - l_ - r_, h - b_ - t_, 0.0045, 6)], 0.00006, M_FRIT, None, loc, rot, bevel=0.00001)
    n = Vector((0, 0, 1)); n.rotate(Euler(rot)); s_ = 1 if (Vector(loc).dot(n) < 0) else -1; b.location = Vector(loc) + n * 0.00212 * s_
    return part(key, [g, e, b, *extra])
ZG, HG = CH / 2 + 0.0010, CH - 0.0120                                    # the panes run almost from edge to edge
thumbs = []
for sx_ in (-1, 1):
    for sz_ in (-1, 1): p_ = (-0.0004 + sx_ * (CW / 2 - 0.0135), -CD / 2, ZG + sz_ * (HG / 2 - 0.0110)); thumbs += [lathe('glass_washer', [(0.0062, 0), (0.0062, 0.0009)], M_RUBBER, None, p_, (RAD90, 0, 0), seg=40), lathe('glass_screw', [(0.0050, 0.0009), (0.0054, 0.0014), (0.0054, 0.0046), (0.0048, 0.0054), (0.0020, 0.0054), (0.0020, 0.0040)], M_ANOD, None, p_, (RAD90, 0, 0), seg=28)]
glass('GLASS_SIDE', CW - 0.0008, HG, (0, -CD / 2 + 0.0021, ZG), XZ, (0.0120, 0.0075, 0.0225, 0.0225), thumbs)
yw = (YC - 0.0006) - (-CD / 2 + 0.0046); glass('GLASS_FRONT', yw, HG, (CW / 2 - 0.0021, -CD / 2 + 0.0046 + yw / 2, ZG), YZ, (0.0040, 0.0090, 0.0225, 0.0225))

# ================================================================== the wiring: every cable ends in the header it belongs to
def cable_material(name, base=(0.010, 0.010, 0.011), rough=0.34, braid=False):
    """black PVC wire; 'pulse' is where along the cable the surge is (0..1), 'level' how bright."""
    m = braid_material(name, base, along=420, around=12, height=1.6e-4) if braid else mat(name, base, rough=rough, coat=0.25, coat_rough=0.3)
    nt = m.node_tree; b_ = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['UV'], sp.inputs[0])
    d_ = nmath(nt, 'SUBTRACT', value(nt, 'pulse', -1.0), sp.outputs[0]); head = nmath(nt, 'EXPONENT', nmath(nt, 'MULTIPLY', nmath(nt, 'ABSOLUTE', d_), -60.0)); tail = nmath(nt, 'MULTIPLY', nmath(nt, 'GREATER_THAN', d_, 0.0), nmath(nt, 'EXPONENT', nmath(nt, 'MULTIPLY', d_, -7.0)))
    nt.links.new(nmath(nt, 'MULTIPLY', nmath(nt, 'ADD', head, nmath(nt, 'MULTIPLY', tail, 0.16)), value(nt, 'level', 0.0)), b_.inputs['Emission Strength']); b_.inputs['Emission Color'].default_value = (0.10, 0.45, 1.0, 1); return m
PULSE = {}                                                              # cable name -> material
def plug_head(name, cols, rows=2, clip=1, parent=None): return power_socket(name, cols, rows, (0, 0, 0), parent or PC, depth=0.0150, clip=clip, plug=True)
def psu_plug(name, key, cols):                                           # the modular end, seated in its own socket
    q = SK(*SOCKETS[key][:2]); e_ = plug_head(name, cols, clip=1 if SOCKETS[key][1] < 200 else -1, parent=PSU); m_ = Matrix(((0, 0, -1), (0, -1, 0), (-1, 0, 0))); e_.matrix_basis = Matrix.Translation((q[0] + 0.0006 + 0.0086, q[1], q[2])) @ m_.to_4x4(); return e_
def psu_out(px, py): return PSU.matrix_basis @ Vector((0.0695 + 0.0092, (py - 282) * 0.00017, (px - 1500) * 0.0001685))
MBW = MB.matrix_basis; X_, Y_, Z_ = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
T_CAB = {'atx': (368, 24), 'eps': (373, 24), 'gpu': (424, 20)}
PSU_PLUGS = [(psu_plug('plug_psu_mba', 'MB_A', 5), T_CAB['atx'][0]), (psu_plug('plug_psu_mbb', 'MB_B', 9), T_CAB['atx'][0]), (psu_plug('plug_psu_cpu', 'CPU1', 4), T_CAB['eps'][0]), (psu_plug('plug_psu_vga1', 'VGA1', 4), T_CAB['gpu'][0]), (psu_plug('plug_psu_vga2', 'VGA2', 4), T_CAB['gpu'][0] + 2)]
def pcable(name): PULSE[name] = cable_material('wire_' + name); return PULSE[name]
atx = MBW @ Vector((*ATX, 0.0125)); g = GROM['atx']; s0 = psu_out(1373, 180)
harness('cab_atx', [s0, s0 + X_ * 0.016, (-0.034, TRAY_Y + 0.016, s0.z + 0.040), (-0.030, TRAY_Y + 0.013, 0.170), (-0.018, TRAY_Y + 0.013, g[1] - 0.012), (g[0] - 0.016, TRAY_Y + 0.013, g[1]), (g[0] + 0.001, TRAY_Y + 0.006, g[1]), (g[0], TRAY_Y - 0.010, g[1]), (g[0] - 0.006, atx.y - 0.030, (g[1] + atx.z) / 2), (atx.x + 0.002, atx.y - 0.036, atx.z), (atx.x, atx.y - 0.0086, atx.z)], Z_, Z_, 12, 2, 0.00150, 0.0042, pcable('atx'), *T_CAB['atx'], plug_head('plug_atx', 12), comb=(0.88,), turn=(0.60, 0.72), flat=True)
eps = MBW @ Vector((*EPS, 0.0125)); g = GROM['eps']; s0 = psu_out(1630, 180)
harness('cab_eps', [s0, s0 + X_ * 0.012 + Y_ * 0.004, (-0.062, TRAY_Y + 0.056, 0.150), (-0.072, TRAY_Y + 0.060, 0.205), (-0.125, TRAY_Y + 0.040, 0.300), (g[0] - 0.006, TRAY_Y + 0.022, g[1] - 0.012), (g[0] - 0.010, TRAY_Y + 0.004, g[1]), (g[0] - 0.010, TRAY_Y - 0.006, g[1]), (eps.x, eps.y - 0.018, g[1] - 0.004), (eps.x, eps.y - 0.028, eps.z + 0.006), (eps.x, eps.y - 0.0086, eps.z)], Z_, -X_, 4, 2, 0.00150, 0.0042, pcable('eps'), *T_CAB['eps'], plug_head('plug_eps', 4), turn=(0.45, 0.70), flat=True)
g = GROM['gpu']
for i, (px, py) in enumerate(PWR):                                       # the far cable passes over the near one
    p = GPU_FINAL @ Vector((px, py, Z_PCB + 0.0052)); z0 = GPU_POS.z + (0.0510, 0.0315)[i]; top = GPU_POS.z + (0.0640, 0.0470)[i]; s0 = psu_out(*((1857, 180), (1508, 290))[i]); yy = TRAY_Y + (0.034, 0.054)[i]
    harness(f'cab_gpu{i}', [s0, s0 + X_ * 0.022, (-0.030, yy, lerp_(s0.z, z0, 0.45)), (g[0] - 0.024, yy - 0.006, z0 - 0.004), (g[0] - 0.002, TRAY_Y + 0.014, z0), (g[0], TRAY_Y - 0.012, z0), (g[0] - 0.010, p.y + 0.082, lerp_(z0, top, 0.7)), (p.x + 0.030, p.y + 0.026, top), (p.x + 0.004, p.y - 0.012 - 0.002 * i, top - 0.006), (p.x, p.y - 0.0300 + 0.004 * i, p.z + 0.014), (p.x, p.y - 0.0200, p.z + 0.0005), (p.x, p.y - 0.0086, p.z)],
            Z_, X_, 4, 2, 0.00150, 0.0042, pcable(f'gpu{i}'), T_CAB['gpu'][0] + i * 2, T_CAB['gpu'][1], plug_head(f'plug_gpu{i}', 4, clip=-1), comb=(0.72,), turn=(0.62, 0.90))
# signal leads: cooler, fans, addressable light, front panel
def lead(name, pts, r, start, length=14, material=None, group=None):
    if material is None: material = PULSE.get(group) or PULSE.setdefault(group, cable_material('wire_' + group))
    CABLES.append((name, [poly_curve(name, spline_pts(pts, 64), r, material, PC, 2)], None, None, start, length, None, None))
def mbp(px, py, z=0.0095): return MBW @ Vector((*Q(px, py), z))
LEADPLUG = []
def lead_plug(name, at, w, h, start, m=None): LEADPLUG.append((box(name, (w, 0.0075, h), tuple(at + Vector((0, -0.0006, 0))), m or M_CONN, PC, 0.0004), start))
a = PUMP.matrix_basis.translation; pw = MBW @ (a + Vector((0.020, 0.0425, 0.014))); c_ = mbp(1645, 72)
lead('lead_pump', [pw, pw + Vector((0.004, -0.004, 0.010)), c_ + Vector((-0.006, -0.012, -0.010)), c_ + Vector((0, -0.010, 0)), c_ + Vector((0, -0.004, 0))], 0.0013, 410, group='signal'); lead_plug('lp_pump', c_, 0.0102, 0.0030, 421)
g = GROM['atx']
for k, py in enumerate((122, 168)):                                      # ADD_GEN2_2 and ADD_GEN2_1: the light of the fans and of the cooler
    c_ = mbp(1852, py); lead(f'lead_argb{k}', [(g[0] - 0.005 + k * 0.006, TRAY_Y + 0.003, g[1] + 0.0305), (g[0] - 0.005 + k * 0.006, TRAY_Y - 0.010, g[1] + 0.031), c_ + Vector((0.010 + 0.004 * k, -0.012 - 0.004 * k, -0.008)), c_ + Vector((0.001, -0.012, 0)), c_ + Vector((0, -0.004, 0))], 0.0011, 380 + k * 3, group='argb'); lead_plug(f'lp_argb{k}', c_, 0.0030, 0.0076, 391 + k * 3)
g = GROM['low']                                                          # bottom edge, left to right: front audio, case-fan header, light header, front USB
for k, (px, py, w, n_) in enumerate(((1152, 858, 0.0128, 'aafp'), (1228, 858, 0.0102, 'chafan'), (1360, 857, 0.0076, 'argb3'), (1435, 856, 0.0128, 'usb2'))):
    c_ = mbp(px, py); gx_ = g[0] - 0.042 + k * 0.024; lead(f'lead_{n_}', [(gx_, TRAY_Y + 0.003, g[1]), (gx_, TRAY_Y - 0.010, g[1] + 0.001), c_ + Vector((0.001, -0.011, -0.010)), c_ + Vector((0, -0.012, 0)), c_ + Vector((0, -0.004, 0))], 0.0017 if n_ in ('aafp', 'usb2') else 0.0011, 384 + k * 3, group='argb' if n_ == 'argb3' else 'signal'); lead_plug(f'lp_{n_}', c_, w, 0.0056 if n_ in ('aafp', 'usb2') else 0.0030, 395 + k * 3)
for i in range(3): x = FAN_LEAD_X[i]; lead(f'lead_fan{i}', [(x, RAD_Y + 0.0610, 0.0225), (x, RAD_Y + 0.074, 0.0195), (x, TRAY_Y - 0.022, 0.0205), (x, TRAY_Y - 0.008, 0.0325), (x, TRAY_Y + 0.003, 0.0340)], 0.0014, 442 + i * 2, group='fans')
u3 = MBW @ Vector((*USB3, 0.0100)); g = GROM['atx']
lead('lead_usb3', [(UH[0] - 0.0060, TRAY_Y + 0.006, UH[1]), (UH[0] - 0.0060, TRAY_Y - 0.0080, UH[1] + 0.002), (u3.x + 0.0115, TRAY_Y - 0.0085, UH[1] + 0.022), (u3.x + 0.0110, u3.y - 0.008, u3.z - 0.010), u3 + Vector((0.006, -0.0200, -0.001)), u3 + Vector((0.001, -0.016, 0)), u3 + Vector((0, -0.006, 0))], 0.0030, 378, group='signal'); LEADPLUG.append((box('usb3_plug', (0.0060, 0.0120, 0.0232), tuple(u3 + Vector((0, -0.004, 0))), M_CONN, PC, 0.0006), 389))
uc = MBW @ Vector((*USBC, 0.0100)); g = GROM['gpu']
lead('lead_usbc', [(UH[0] + 0.0060, TRAY_Y + 0.004, UH[1]), (UH[0] + 0.0060, TRAY_Y - 0.0080, UH[1] + 0.002), (uc.x + 0.0215, uc.y + 0.003, uc.z - 0.018), uc + Vector((0.012, -0.0160, -0.003)), uc + Vector((0.001, -0.016, 0)), uc + Vector((0, -0.006, 0))], 0.0021, 382, group='signal'); LEADPLUG.append((box('usbc_plug', (0.0042, 0.0120, 0.0096), tuple(uc + Vector((0, -0.004, 0))), M_ILM, PC, 0.0006), 393))
fp = mbp(1838, 828); x_ = fp.x + 0.024                                  # F_PANEL: power switch, reset and activity light, one thin pair each
for k in range(4): lead(f'lead_fpanel{k}', [(x_, TRAY_Y + 0.004, fp.z + 0.004 + k * 0.0022), (x_, TRAY_Y - 0.010, fp.z + 0.004 + k * 0.0022), fp + Vector((0.010, -0.014, -0.0035 + k * 0.0024)), fp + Vector((0.001, -0.013, -0.0038 + k * 0.0025)), fp + Vector((0, -0.004, -0.0038 + k * 0.0025))], 0.0008, 388 + k, group='power'); 
lead_plug('lp_fpanel', fp, 0.0056, 0.0128, 400)
# cooler tubes: out of the pump, over the front of the memory with air between them, up to the radiator barbs
TUBE = []
for k in range(2):
    p0 = MBW @ (PUMP.matrix_basis.translation + PORT_TIP + Vector((0, PORTS[k], 0))); d0 = Vector((math.cos(PORT_TILT), -math.sin(PORT_TILT), 0)); p1 = RAD.matrix_basis @ Vector((*RP[k], -0.0300)); lo = 0.030 * k
    TUBE.append([p0 - d0 * 0.0035, p0 + d0 * 0.010, Vector((p0.x + 0.040, p0.y - 0.024 - 0.006 * k, p0.z - 0.001)), Vector((p0.x + 0.115, p0.y - 0.030 - 0.014 * k, p0.z - 0.004)), Vector((p1.x - 0.020, lerp_(p0.y - 0.030, p1.y, 0.75), p0.z + 0.006)), Vector((p1.x, p1.y, p1.z - 0.045)), p1 + Vector((0, 0, -0.012)), p1 + Vector((0, 0, 0.004))])
    lead(f'aio_tube{k}', TUBE[-1], 0.0061, 412, 20, M_BRAID); CABLES[-1][1][0].data.bevel_resolution = 7

# ================================================================== effects: electricity and moving air
def emit_material(name, color, alpha_fn=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*color, 1)
    lv = value(nt, 'level', 0.0)
    if alpha_fn:
        tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(alpha_fn(nt, lv), mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
    else: nt.links.new(lv, em.inputs['Strength']); nt.links.new(em.outputs[0], out.inputs[0])
    return m
def air_alpha(nt, lv):
    """one soft dash runs along each curve, at its own moment; the ends of the curve fade out."""
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['UV'], sp.inputs[0]); oi = nt.nodes.new('ShaderNodeObjectInfo'); u = sp.outputs[0]
    d = nmath(nt, 'FRACT', nmath(nt, 'SUBTRACT', nmath(nt, 'ADD', value(nt, 'flow', 0.0), oi.outputs['Random']), nmath(nt, 'MULTIPLY', u, 0.75)))
    dash = nmath(nt, 'MULTIPLY', nmath(nt, 'POWER', nmath(nt, 'SUBTRACT', 1.0, d), 38.0), nmath(nt, 'MINIMUM', 1.0, nmath(nt, 'MULTIPLY', d, 24.0)))
    ends = nmath(nt, 'POWER', nmath(nt, 'SINE', nmath(nt, 'MULTIPLY', u, math.pi)), 0.7)
    return nmath(nt, 'MULTIPLY', nmath(nt, 'MULTIPLY', dash, ends), lv)
M_ARC = emit_material('arc_core', (0.42, 0.66, 1.0)); M_AIR = emit_material('air', (0.62, 0.82, 1.0), air_alpha); M_AIRG = emit_material('air_gpu', (0.70, 0.86, 1.0), air_alpha)
for m_, e_ in ((M_AIR, 1.7), (M_AIRG, 1.4)): m_.node_tree.nodes['Emission'].inputs['Strength'].default_value = e_
ARCS = []                                                                # (object, first frame, last frame)
def bolt(a, b, rough, R_, depth=5):
    """midpoint displacement: every split throws the middle sideways by a shrinking amount."""
    pts = [Vector(a), Vector(b)]; s = rough * (Vector(b) - Vector(a)).length
    for _ in range(depth):
        new = [pts[0]]
        for p, q in zip(pts[:-1], pts[1:]): new += [(p + q) / 2 + Vector((R_.gauss(0, 1), R_.gauss(0, 1), R_.gauss(0, 1))) * s * 0.5, q]
        pts = new; s *= 0.52
    return pts
def arcs(name, pairs, f0, f1, r=0.00035, rough=0.16, seed=1, per=2, parent=None):
    """new bolts every two frames between random pairs of points, each with a couple of thin branches."""
    R_ = random.Random(seed)
    for f in range(f0, f1, 2):
        for k in range(per):
            a, b = R_.choice(pairs); main = bolt(a, b, rough, R_); L_ = [(main, r)]
            for _ in range(2): i = R_.randrange(6, len(main) - 4); d = (main[i + 1] - main[i - 1]).normalized() + Vector((R_.gauss(0, 0.7), R_.gauss(0, 0.7), R_.gauss(0, 0.7))); L_.append((bolt(main[i], main[i] + d * (Vector(b) - Vector(a)).length * R_.uniform(0.15, 0.35), rough, R_, 4), r * 0.5))
            cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.materials.append(M_ARC)
            for pts, w_ in L_:
                sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); n = len(pts)
                for i, (p, q) in enumerate(zip(sp.points, pts)): p.co = (*q, 1); p.radius = (w_ / r) * (0.55 + 0.45 * math.sin(math.pi * (0.12 + 0.88 * i / (n - 1))))
            ARCS.append((link(bpy.data.objects.new(f'{name}_{f}_{k}', cu), parent or PC), f, f + 2))
F_BUTTON, F_SURGE, F_FANS, F_FULL = 480, 482, 506, 522                    # pressed, current leaves the supply, fans start, everything on
def mbv(px, py, h): return MBW @ Vector((*Q(px, py), h))
btn = Vector((0.178, 0.098, CH + 0.002)); arcs('arc_btn', [(btn + Vector((0.0085 * math.cos(a), 0.0085 * math.sin(a), 0)), btn + Vector((0.0085 * math.cos(a + 2.4), 0.0085 * math.sin(a + 2.4), 0.0015))) for a in range(6)], 480, 488, 0.00022, 0.20, 3)
arcs('arc_atx', [(mbv(1850, y, 0.017), mbv(x2, y2, 0.004)) for y, x2, y2 in ((270, 1805, 215), (330, 1800, 400), (390, 1815, 470), (300, 1830, 180))], 494, 508, 0.00030, 0.18, 4)
arcs('arc_eps', [(mbv(1243, 88, 0.016), mbv(x2, y2, h)) for x2, y2, h in ((1352, 170, 0.010), (1300, 105, 0.010), (1420, 85, 0.010))], 498, 512, 0.00030, 0.17, 5)
arcs('arc_soc', [(mbv(1352, y, 0.010), mbv(1420, y + 20, 0.020)) for y in (200, 280, 350, 420)], 502, 516, 0.00028, 0.20, 6)
PWRW = [GPU_FINAL @ Vector((x, 0.060, Z_PCB + 0.0045)) for x, _ in PWR]
arcs('arc_gpu', [(PWRW[0], PWRW[0] + Vector((-0.045, 0.002, -0.006))), (PWRW[1], PWRW[1] + Vector((0.050, 0.004, -0.010))), (PWRW[0], PWRW[1])], 508, 522, 0.00034, 0.15, 7)
arcs('arc_slot', [(mbv(1343 + a, 585, 0.013), mbv(1343 + a + 70, 580, 0.008)) for a in (-120, -40, 60)], 506, 518, 0.00026, 0.2, 8)

# ---- air: helical streaks through each fan, drawn as thin curves with a travelling dash
AIR = []
def stream(name, pts, r, m, parent): o = poly_curve(name, spline_pts(pts, 44), r, m, parent, 1); o.visible_shadow = False; o.visible_diffuse = False; AIR.append(o); return o
def helix(c, ax, u, v, r0, r1, z0, z1, a0, turns, n=9): return [Vector(c) + (u * math.cos(a0 + turns * 6.283 * t) + v * math.sin(a0 + turns * 6.283 * t)) * lerp_(r0, r1, t) + ax * lerp_(z0, z1, t) for t in [i / (n - 1) for i in range(n)]]
R_A = random.Random(12)
for i in range(3):                                                       # intake from below: swirls up; under the card it turns towards the card's own fans
    c = Vector((CF[i].location.x, RAD_Y, 0.0405)); under = i < 2
    for k in range(20):
        r_ = R_A.uniform(0.022, 0.050); stream(f'air_in{i}', helix(c, Z_, X_, Y_, r_, r_ * R_A.uniform(0.75, 1.0), 0.004, R_A.uniform(0.060, 0.095) if under else R_A.uniform(0.16, 0.25), R_A.uniform(0, 6.283), 0.30 if under else 0.75), R_A.uniform(0.00012, 0.00026), M_AIR, PC)
AIR_G = []
for fx in FAN_X:                                                         # the card alone: air drawn into its three fans
    for k in range(13): r_ = R_A.uniform(0.016, 0.042); AIR_G.append(stream('air_gpu', helix((fx, 0, 0), Vector((0, 0, 1)), X_, Y_, r_ * 1.5, r_ * 0.85, R_A.uniform(0.075, 0.110), 0.0300, R_A.uniform(0, 6.283), -0.55), R_A.uniform(0.00014, 0.00028), M_AIRG, GPU))

# ================================================================== studio: gradient soft boxes that travel with the camera side
w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True; nt = w.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
mp.inputs['Rotation'].default_value = (0, 0, math.radians(120))
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = 0.24

def softbox(name, size, energy, color=(1, 1, 1), feather=0.35):
    """area light whose brightness falls off towards its edges: black plastic then shows a gradient, not a white card."""
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = energy; l.color = color; l.use_nodes = True
    t = l.node_tree; em = t.nodes.get('Emission') or t.nodes.new('ShaderNodeEmission'); g = t.nodes.new('ShaderNodeNewGeometry'); sp = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(g.outputs['Parametric'], sp.inputs[0]); prev = None
    for k in (0, 1):
        a = t.nodes.new('ShaderNodeMath'); a.operation = 'PINGPONG'; a.inputs[1].default_value = 0.5; t.links.new(sp.outputs[k], a.inputs[0])
        r = t.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHERSTEP'; r.inputs['From Max'].default_value = feather; t.links.new(a.outputs[0], r.inputs['Value'])
        if prev:
            m = t.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; t.links.new(prev, m.inputs[0]); t.links.new(r.outputs['Result'], m.inputs[1]); prev = m.outputs[0]
        else: prev = r.outputs['Result']
    t.links.new(prev, em.inputs['Strength'])
    o = bpy.data.objects.new(name, l); link(o); o.visible_camera = o.visible_transmission = False
    return o

def studio_rig(centre, view, scale=1.0, power=1.0):
    """place the boxes in the camera's own axes: V to the camera, U up, R right."""
    V = Vector(view).normalized(); R_ = Vector((0, 0, 1)).cross(V).normalized(); U = V.cross(R_); C = Vector(centre); out = {}
    for name, (r_, u, v), size, e, col in (
        ('key_top', (-0.30, 0.95, 0.35), (1.25, 0.75), 42, (1.0, 0.975, 0.94)),
        ('strip_left', (-1.00, 0.10, 0.28), (0.20, 1.25), 22, (1.0, 0.985, 0.96)),
        ('rim_right', (0.92, 0.28, -0.42), (0.22, 1.25), 36, (0.84, 0.91, 1.0)),
        ('rim_back', (-0.35, 0.75, -0.95), (1.1, 0.25), 20, (0.92, 0.96, 1.0)),
        ('front_card', (0.45, 0.30, 1.35), (1.0, 1.0), 20, (1.0, 0.99, 0.97)),
        ('front_fill', (0.10, 0.45, 1.30), (0.8, 0.8), 0, (1.0, 0.985, 0.96)),
        ('turn_card', (0.10, -0.72, 0.95), (1.0, 0.45), 0, (0.95, 0.97, 1.0)),
        ('sheen_side', (-0.92, -0.02, 0.42), (0.42, 1.30), 0, (0.93, 0.96, 1.0)), ('sheen_front', (1.00, 0.10, -0.40), (0.30, 1.30), 0, (0.93, 0.96, 1.0)),
        ('low_kick', (0.25, -0.95, 0.45), (0.9, 0.3), 4, (0.9, 0.95, 1.0))):
        o = bpy.data.objects.get(name) or softbox(name, (size[0] * scale, size[1] * scale), e * power * scale ** 2, col)
        o.location = C + (R_ * r_ + U * u + V * v) * scale
        o.rotation_euler = (C - o.location).to_track_quat('-Z', 'Y').to_euler(); out[name] = o
    for k in ('sheen_side', 'sheen_front'): out[k].visible_diffuse = False; out[k].rotation_euler.rotate_axis('Z', math.radians(24))   # seen only as a soft diagonal gleam in the panes
    out['front_fill'].visible_glossy = False                          # lights through the glass without showing in it
    return out

# ================================================================== camera and stage
VIEW_DIR = Vector((0.55, -0.78, 0.33)).normalized()                    # from the PC towards the camera
CENTER = Vector((0.0, 0.0, CH / 2))
RIG = studio_rig(CENTER, VIEW_DIR, 1.0)
def inner(name, loc, size, target, color):                               # the light the case makes for itself once it is on
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = 0; l.color = color
    o = link(bpy.data.objects.new(name, l), PC); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = o.visible_glossy = o.visible_transmission = False; return o
INNER = [(inner('inner_top', (0.02, -CD / 2 + 0.016, CH - 0.027), (0.36, 0.03), (-0.03, MB_Y, CH * 0.45), (0.80, 0.86, 1.0)), 9.0), (inner('inner_low', (0.03, -CD / 2 + 0.020, 0.030), (0.34, 0.02), (0.0, MB_Y, CH * 0.55), (0.45, 0.32, 1.0)), 2.5)]
SWEEP = softbox('vram_sweep', (0.030, 0.22), 1.0, (1.0, 0.98, 0.95), 0.5)

cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 46; cam_d.sensor_width = 36; cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 36 * 16 / 9
cam_d.shift_y = 0.125                                                    # the object sits below the speaker's chin in the 9:16 frame
CAM = bpy.data.objects.new('cam', cam_d); link(CAM); sc.camera = CAM; cam_d.clip_start = 0.005
FOCUS = empty('focus'); cam_d.dof.use_dof = True; cam_d.dof.focus_object = FOCUS; cam_d.dof.aperture_blades = 9

r = sc.render; r.engine = 'CYCLES'
r.resolution_x, r.resolution_y = (1080, 1920) if not PREVIEW else (540, 960)
r.film_transparent = True
c = sc.cycles; c.device = 'GPU'; c.film_transparent_glass = True; c.film_transparent_roughness = 0.1
c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02; c.adaptive_min_samples = 48; c.samples = 512
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = True; c.denoising_prefilter = 'ACCURATE'
c.sample_clamp_indirect = 3; c.blur_glossy = 0.6; c.caustics_reflective = c.caustics_refractive = False
c.max_bounces = 12; c.transmission_bounces = 12; c.transparent_max_bounces = 16; c.glossy_bounces = 6; c.diffuse_bounces = 4
r.use_persistent_data = True; r.use_motion_blur = True; r.motion_blur_shutter = 0.5
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'
for rotor, _ in SPIN:
    for ob in rotor.children_recursive: ob.cycles.motion_steps = 5

# ================================================================== motion
def whizz(t):
    """cubic-bezier(0.9, 0, 0.1, 1): slow off, fast middle, soft landing."""
    t = min(1.0, max(0.0, t)); lo, hi = 0.0, 1.0
    for _ in range(26):
        u = (lo + hi) / 2; x = 3 * (1 - u) ** 2 * u * 0.9 + 3 * (1 - u) * u ** 2 * 0.1 + u ** 3; lo, hi = (u, hi) if x < t else (lo, u)
    u = (lo + hi) / 2; return 3 * (1 - u) * u ** 2 + u ** 3
def glide(t):
    """smootherstep: zero speed and zero acceleration at both ends."""
    t = min(1.0, max(0.0, t)); return t * t * t * (t * (6 * t - 15) + 10)
def seg(f, a, b): return (f - a) / (b - a)
lerp = lerp_
def soften(a, sigma):
    """gaussian over time: joins neighbouring moves so no channel ever changes speed in one frame."""
    a = np.asarray(a, float); k = int(sigma * 4) + 1; w_ = np.exp(-0.5 * (np.arange(-k, k + 1) / sigma) ** 2); w_ /= w_.sum()
    p = np.concatenate([np.repeat(a[:1], k, 0), a, np.repeat(a[-1:], k, 0)]); return np.stack([np.convolve(p[:, i], w_, 'valid') for i in range(a.shape[1])], 1)
def track(o, path, values):
    """write one value per frame straight into the action (fast, and nothing is left to auto handles)."""
    values = np.asarray(values, float); values = values.reshape(len(values), -1); idx = getattr(o.path_resolve(path), '__len__', None)
    o.keyframe_insert(path, frame=1); act = o.animation_data.action; fcs = [fc for l in act.layers for s in l.strips for b in s.channelbags for fc in b.fcurves if fc.data_path == path]
    for fc in fcs:
        i = fc.array_index if idx else 0; kp = fc.keyframe_points; kp.add(N - 1); co = np.empty(N * 2); co[0::2] = np.arange(1, N + 1); co[1::2] = values[:, i]
        kp.foreach_set('co', co); kp.foreach_set('interpolation', [1] * N); fc.update()   # 1 = linear between consecutive frames
def track_matrix(o, mats):
    o.rotation_mode = 'QUATERNION'; L_, Q_, prev = [], [], None
    for m in mats:
        l, q, _ = m.decompose()
        if prev and q.dot(prev) < 0: q.negate()
        prev = q; L_.append(l[:]); Q_.append(q[:])
    track(o, 'location', L_); track(o, 'rotation_quaternion', Q_)
BOARD_IN = 276                                                           # first frame of the motherboard
def show_from(objs, f0, f1=None):
    for o in objs:
        for ob in [o] + list(o.children_recursive):
            if f0 > BOARD_IN and ob.animation_data and ob.animation_data.action:      # it hangs from the motherboard but has its own entrance
                try: ob.keyframe_delete('hide_render', frame=BOARD_IN)
                except RuntimeError: pass
            if f0 > 1: ob.hide_render = True; ob.keyframe_insert('hide_render', frame=1)
            ob.hide_render = False; ob.keyframe_insert('hide_render', frame=f0)
            if f1: ob.hide_render = True; ob.keyframe_insert('hide_render', frame=f1)
F_ = range(1, N + 1)
D_GPU, D_MACRO, D_BUILD, D_BOARD = 0.60, 0.225, 1.12, 0.76; BOARD_C = Vector((MB_X + 0.02, MB_Y - 0.03, MB_TOP - 0.118))

# ---- graphics card: enters, shows its front, turns for the exploded view, faces the lens for the close-up, leaves, slots in
q_face = (-VIEW_DIR).to_track_quat('-Z', 'Y')                            # local +Z (fans) towards the camera
def pose(yaw, pitch, roll=0.0, off=(0, 0, 0)):
    q = q_face @ Quaternion((0, 0, 1), math.radians(roll)) @ Quaternion((0, 1, 0), math.radians(yaw)) @ Quaternion((1, 0, 0), math.radians(pitch)); return Matrix.LocRotScale(CENTER + Vector(off), q, None)
KEYS = [(1, pose(120, -40, 20, (0.36, -0.22, -0.40)), None), (42, pose(-30, 14), 'whizz'), (62, pose(-26, 13), 'glide'), (102, pose(-60, 16), 'whizz'), (122, pose(-54, 15), 'glide'), (152, pose(-14, 9), 'whizz'), (200, pose(-5, 5), 'glide'),
        (232, pose(-26, 17), 'whizz'), (258, pose(-20, 46), 'whizz'), (286, pose(-13, 53), 'glide'), (308, pose(20, 34, -30, (-0.85, -0.45, -0.10)), 'whizz')]
def gpu_at(f):
    if f <= 308:
        for (a, ma, _), (b, mb, e) in zip(KEYS[:-1], KEYS[1:]):
            if a <= f <= b:
                t = (whizz if e == 'whizz' else glide)(seg(f, a, b)) if e == 'whizz' else seg(f, a, b); la, qa, _ = ma.decompose(); lb, qb, _ = mb.decompose(); return Matrix.LocRotScale(la.lerp(lb, t), qa.slerp(qb, t), None)
    return None
m_ = [gpu_at(f) for f in range(1, 309)]
lq = []; prev = None
for m in m_:
    l, q, _ = m.decompose(); q = -q if prev and q.dot(prev) < 0 else q; prev = q; lq.append([*l, *q])
lq = soften(lq, 2.0); GPU_M = [Matrix.LocRotScale(Vector(v[:3]), Quaternion(v[3:]).normalized(), None) for v in lq]
GPU_START, GPU_LAND = 396, 424                                           # arrives from the glass side and slides straight into the slot
for f in range(309, N + 1):
    t = whizz(seg(f, GPU_START, GPU_LAND)); push = 1 - glide(seg(f, GPU_LAND - 9, GPU_LAND + 1)); q0 = Quaternion((0.3, 1.0, 0.25), 1.1 * (1 - t)); l, q, _ = GPU_FINAL.decompose()
    GPU_M.append(Matrix.LocRotScale(l + Vector((-0.75, -0.62, 0.05)) * (1 - t) + Vector((0, -0.014, 0)) * push, q0 @ q, None))
track_matrix(GPU, GPU_M); show_from([GPU], 1, 309); show_from([GPU], GPU_START)
for ob in [GPU] + list(GPU.children_recursive): ob.hide_render = True; ob.keyframe_insert('hide_render', frame=309); ob.hide_render = False; ob.keyframe_insert('hide_render', frame=1)

# exploded view: the layers leave one after the other and come back in reverse; the cooler clears the frame for the close-up
PCB_OFF = None
LAYERS = [(g_fans, 0.150, 0, (1.3, 1.8, 0.5)), (g_shroud, 0.098, 3, (1.1, 1.6, 0.4)), (g_sink, 0.034, 6, (0.9, 1.4, 0.3)), (g_pcb, -0.034, 9, (0, 0, -0.034)), (g_back, -0.088, 11, (0, 0, -0.110))]
for g, z, d, clear in LAYERS:
    v = []
    for f in F_:
        e = whizz(seg(f, 60 + d, 98 + d)) - whizz(seg(f, 214 - d, 236 - d)); k = whizz(seg(f, 118 + d // 3, 152 + d // 3)) - whizz(seg(f, 188 + (11 - d) // 3, 216 + (11 - d) // 3)); v.append(Vector((0, 0, z * e)).lerp(Vector(clear), max(0.0, k)) if f < 250 else (0, 0, 0))
    v = soften(v, 1.4); track(g, 'location', v)
    if g is g_pcb: PCB_OFF = [Vector(q) for q in v]

# ---- the build. Every part starts outside the picture, travels to a point just above its seat, then is pressed home along
# the last axis. (part, first frame, landing frame, offset in its parent, tumble in radians, axis, press)
BUILD = [('MB', 276, 318, (0.75, 0.85, 0.10), 0.9, (0.3, 1, 0.2), (0, 0, 0)), ('CPU', 306, 335, (-0.55, 0.15, 0.75), 0.9, (0.2, 0.3, 1), (0, 0, 0.030)), ('SSD', 312, 346, (-0.75, 0.10, 0.55), 0, (0, 1, 0), (0, 0, 0)), ('SSD_SCREW', 330, 356, (-0.75, -0.30, 0.50), 9.0, (0, 0, 1), (0, 0, 0.020)),
         ('RAM0', 320, 350, (0.70, 0.20, 0.60), 0.5, (0.3, 1, 0), (0, 0, 0.055)), ('RAM1', 326, 356, (0.80, 0.20, 0.55), 0.5, (0.3, 1, 0), (0, 0, 0.055)), ('PUMP', 384, 410, (-0.70, -0.10, 0.70), -0.9, (0.2, 0.4, 1), (0, 0, 0.040)), ('RAD', 392, 418, (0.95, -0.55, 0.10), 0.5, (0.1, 0.3, 1), (0, 0, 0.045)),
         ('CF0', 412, 438, (0.0, -0.95, 0.0), 2.4, (1, 0, 0), (0, -0.030, 0.0)), ('CF1', 415, 441, (0.0, -0.95, 0.0), 2.4, (1, 0, 0), (0, -0.030, 0.0)), ('CF2', 418, 444, (0.0, -0.95, 0.0), 2.4, (1, 0, 0), (0, -0.030, 0.0)), ('CF4', 379, 405, (0.55, -0.80, 0.0), 0.0, (1, 0, 0), (0, -0.030, 0.0)), ('CF5', 384, 410, (0.55, -0.80, 0.0), 0.0, (1, 0, 0), (0, -0.030, 0.0)), ('CF3', 422, 447, (-0.85, -0.40, 0.05), 1.6, (0, 1, 0.3), (0, -0.040, 0)),
         ('case_tray', 332, 366, (-1.00, 0.0, 0.0), 0.0, (0, 0, 1), (0, 0.030, 0)), ('case_back', 426, 453, (-0.95, 0.0, 0), 0.0, (0, 0, 1), (-0.040, 0, 0)), ('case_floor', 430, 456, (0.0, 0.0, -0.95), 0.0, (1, 0.4, 0), (0, 0, -0.030)), ('case_top', 434, 460, (0.90, 0.40, 0.30), 0.0, (1, 0.4, 0), (0, 0, 0.040)),
         ('case_led', 436, 462, (0.90, 0, 0.0), 0, (0, 0, 1), (0, 0, 0)), ('case_door', 438, 465, (0.80, 0.80, 0), 0.0, (0, 0, 1), (0, 0.040, 0)), ('case_column', 441, 468, (0.95, 0.30, 0), 0.0, (0, 0, 1), (0.040, 0, 0)), ('GLASS_SIDE', 443, 470, (-0.80, -0.45, 0.02), 0.0, (0, 0, 1), (0, -0.040, 0)), ('GLASS_FRONT', 447, 474, (0.95, 0.25, 0.02), 0.0, (0, 0, 1), (0.040, 0, 0))]
PRESS = 9                                                                # frames of the last push
finals = {k: ANIM[k].matrix_basis.copy() for k in ANIM}
for key, s, e, off, spin, axis, press in BUILD:
    l, q, _ = finals[key].decompose(); ms = []
    for f in F_:
        t = whizz(seg(f, s, e - 3)); p_ = Vector(press) * (1 - glide(seg(f, e - PRESS, e)))
        if key == 'SSD':                                                 # goes in at an angle, then is pressed flat
            tilt = math.radians(22) * (1 - glide(seg(f, e - 12, e))); ms.append(Matrix.LocRotScale(l + Vector(off) * (1 - whizz(seg(f, s, e - 13))) + Vector((-0.012 * (1 - glide(seg(f, e - 18, e - 8))), 0, 0.0012 * tilt / 0.384)), Quaternion((0, 1, 0), tilt) @ q, None)); continue
        ms.append(Matrix.LocRotScale(l + Vector(off) * (1 - t) + p_, Quaternion(axis, spin * (1 - t)) @ q, None))
    track_matrix(ANIM[key], ms); show_from([ANIM[key]], s)
# the power supply shows its label and its fan first, then goes to its place behind the board
v_ = Vector((0.34, 0.52, 0.78)).normalized(); up_ = (Vector((0, 1, 0)) - v_ * v_.y).normalized(); L3 = Matrix((up_.cross(v_), up_, v_)).transposed(); w_v = VIEW_DIR; w_u = (Vector((0, 0, 1)) - w_v * w_v.z).normalized(); W3 = Matrix((w_u.cross(w_v), w_u, w_v)).transposed(); q_show = (W3 @ L3.inverted()).to_quaternion()
p_show = BOARD_C + w_u.cross(w_v) * 0.150 + w_u * -0.095 + w_v * 0.130; lF, qF, _ = finals['PSU'].decompose(); q_in = Quaternion(w_u, 1.9) @ q_show; rows_p = []
for f in F_:
    a = whizz(seg(f, 308, 334)); b = glide(seg(f, 342, 358)); c_ = glide(seg(f, 351, 368)); d_ = glide(seg(f, 361, 372)); drift = Quaternion(w_u, math.radians(9) * (seg(f, 328, 356) - 0.5) * (1 - b)); mid = Vector((0.25, 0.23, 0.12)); far = Vector((lF.x, 0.215, lF.z))   # leaves to the right of the board and comes round behind it
    p = (p_show + w_u.cross(w_v) * 0.75 * (1 - a)); p = p.lerp(mid, b).lerp(far, c_).lerp(lF, d_); q = (drift @ q_in.slerp(q_show, a)).slerp(qF, b); rows_p.append([*p, *q])
prev = None
for r_ in rows_p:
    q = Quaternion(r_[3:]);
    if prev and q.dot(prev) < 0: r_[3:] = [-x for x in r_[3:]]; q = Quaternion(r_[3:])
    prev = q
rows_p = soften(rows_p, 1.6); track_matrix(PSU, [Matrix.LocRotScale(Vector(v[:3]), Quaternion(v[3:]).normalized(), None) for v in rows_p]); show_from([PSU], 308)
show_from([PASTE], 364); track(PASTE, 'scale', [(lerp(0.02, 1, glide(seg(f, 364, 380))) * lerp(1, 2.7, glide(seg(f, 404, 410))),) * 2 + (lerp(0.02, 1, glide(seg(f, 364, 380))) * lerp(1, 0.10, glide(seg(f, 403, 409))),) for f in F_])
# the socket frame swings down over the CPU, then the lever locks it
track(FRAME_HINGE, 'rotation_euler', [(math.radians(112) * (1 - glide(seg(f, 332, 346))), 0, 0) for f in F_])
track(LEVER, 'rotation_euler', [(math.radians(118) * (1 - glide(seg(f, 340, 353))), 0, 0) for f in F_])
# cables grow from the supply, through the grommets, and carry their plug to the header
for e_, s in PSU_PLUGS: show_from([e_], s)
for ob, s in LEADPLUG: show_from([ob], s)
for name, objs, plug, path, s, length, frames, T in CABLES:
    e = s + length; grow = [glide(seg(f, s, e)) for f in F_]
    for o in objs:
        if isinstance(o, tuple):
            ob, at = o; f0 = next(f for f in F_ if grow[f - 1] >= at); show_from([ob], f0); continue
        track(o.data, 'bevel_factor_end', [max(0.002, g_) for g_ in grow]); show_from([o], s)
    if plug:
        ms = []
        for g_ in grow:
            x = g_ * (len(path) - 1); i = min(len(path) - 2, int(x)); u = x - i; m = Matrix((frames[i][0].lerp(frames[i + 1][0], u), frames[i][1].lerp(frames[i + 1][1], u), T[i].lerp(T[i + 1], u))).transposed().to_quaternion(); ms.append(Matrix.LocRotScale(path[i].lerp(path[i + 1], u), m, None))
        track_matrix(plug, ms); show_from([plug], s + 7)

# ---- fans, current, light
for rotor, d in SPIN:
    on = 258 if rotor.name.startswith('gpu_') else F_SURGE + 4 if rotor.name.startswith('psu_') else F_FANS; a = 0.0; v = []
    for f in F_:
        w_ = 0.37 * 2 * math.pi * (1 - math.exp(-(max(0, f - on) / FPS) / 0.55))
        if rotor.name.startswith('gpu_') and f >= 309: w_ = 0.37 * 2 * math.pi * (1 - math.exp(-(max(0, f - F_FANS - 4) / FPS) / 0.55))
        a += w_; v.append((0, 0, d * a))
    track(rotor, 'rotation_euler', v)
def bump(f, a, b): return math.sin(math.pi * min(1, max(0, seg(f, a, b)))) ** 2
def track_value(m, name, fn):
    s = m.node_tree.nodes[name].outputs[0]
    for f in F_: s.default_value = fn(f); s.keyframe_insert('default_value', frame=f)
def node_input(m, node, sock, fn):
    s = m.node_tree.nodes[node].inputs[sock]
    for f in F_: s.default_value = fn(f); s.keyframe_insert('default_value', frame=f)
# surge along each cable: (leaves, arrives)
SURGE = {'power': (480, 485), 'atx': (482, 495), 'eps': (485, 499), 'signal': (494, 504), 'argb': (498, 507), 'gpu0': (496, 509), 'gpu1': (498, 511), 'fans': (500, 507)}
for k, (a_, b_) in SURGE.items():
    if k not in PULSE: continue
    track_value(PULSE[k], 'pulse', lambda f: -0.2 + 1.7 * max(0, seg(f, a_, b_ + 6)) if f < 540 else -0.2 + 1.5 * ((f - 540 + 9 * len(k)) % 56) / 34.0); track_value(PULSE[k], 'level', lambda f: 5.0 * bump(f, a_ - 3, b_ + 9) + 0.16 * glide(seg(f, 540, 560)))
# copper: one strong wave out of the 24-pin connector, a faint glow behind it, then a slow heartbeat
track_value(M_MB, 'front', lambda f: -0.05 + 0.42 * seg(f, 492, 524) if f < 545 else -0.05 + 0.42 * ((f - 545) % 58) / 40.0); track_value(M_MB, 'level', lambda f: 18.0 * bump(f, 486, 536) + 3.0 * glide(seg(f, 545, 560))); track_value(M_MB, 'after', lambda f: 0.30 * bump(f, 494, 566) + 0.03 * glide(seg(f, 545, 575)))
# on the card's own board, during the close-up: out of the die, into the memory
track_value(M_GPCB, 'front', lambda f: -0.02 + 0.17 * seg(f, 160, 196)); track_value(M_GPCB, 'level', lambda f: 5.0 * bump(f, 154, 204)); track_value(M_GPCB, 'after', lambda f: 0.05 * bump(f, 160, 210))
track_value(M_ARC, 'level', lambda f: 46.0 * (0.7 + 0.3 * math.sin(f * 2.7)))
for o, a_, b_ in ARCS:
    show_from([o], a_, b_)
FILL = {'pump': (506, 518), 'ram0': (502, 516), 'ram1': (505, 519), 'fan0': (507, 520), 'fan1': (509, 522), 'fan2': (511, 524), 'fan3': (510, 523), 'fan4': (511, 524), 'fan5': (514, 527), 'bar': (512, 528)}
for k, m in ZONES.items():
    if k.startswith('gpu_'): continue
    a_, b_ = FILL[k]; o0 = m['offset']; quick = 0.030 if k != 'bar' else 0.018
    track_value(m, 'fill', lambda f: 1.15 * glide(seg(f, a_, b_))); track_value(m, 'level', lambda f: 2.7 * (1 + 1.1 * math.exp(-((f - b_) / 5.0) ** 2)) if f >= a_ else 0.0)
    track_value(m, 'phase', lambda f: o0 - 0.0095 * f); track_value(m, 'run', lambda f: quick * max(0, f - a_))
# the card's own light: a quick yellow run from the bracket to the tail, a beat at full yellow, then the RGB wave takes over
def spectra(k, f):
    a_ = (252 if f < 309 else 508) + (3 if k == 'gpu_back' else 0); on = f >= a_ and not 306 < f < 500; u = f - a_
    return dict(fill=1.15 * glide(u / 9.0) if on else 0.0, boot=1 - glide((u - 11) / 8.0), level=((1.9 if f < 309 else 1.25) * (1 + 0.6 * math.exp(-((u - 9) / 4.0) ** 2)) if on else 0.0), run=0.034 * max(0, u))
for k in ('gpu_side', 'gpu_back'):
    m = ZONES[k]; o0 = m['offset']
    for n_ in ('fill', 'boot', 'level', 'run'): track_value(m, n_, lambda f: spectra(k, f)[n_])
    track_value(m, 'phase', lambda f: o0 - 0.0110 * f)
node_input(M_BTN, 'Principled BSDF', 'Emission Strength', lambda f: 9.0 * glide(seg(f, F_BUTTON - 1, F_BUTTON + 3)) * (0.55 + 0.45 * math.exp(-max(0, f - F_BUTTON - 3) / 14)))
bl = BUTTON.location.copy(); track(BUTTON, 'location', [(bl.x, bl.y, bl.z - 0.0013 * bump(f, F_BUTTON - 7, F_BUTTON + 6)) for f in F_])
for o, e in INNER: track(o.data, 'energy', [e * (glide(seg(f, F_FANS, F_FULL)) * (1 + 0.9 * math.exp(-((f - F_FULL) / 6.0) ** 2)) + 0.35 * bump(f, 494, 512)) for f in F_])
STOPS = [(0.0, (0.0, 0.50, 1.0)), (0.22, (0.01, 0.10, 1.0)), (0.42, (0.26, 0.01, 1.0)), (0.60, (1.0, 0.005, 0.32)), (0.74, (1.0, 0.06, 0.03)), (0.86, (0.45, 0.02, 1.0)), (1.0, (0.0, 0.50, 1.0))]
def led_colour(h):
    h %= 1.0
    for (a_, c0), (b_, c1) in zip(STOPS[:-1], STOPS[1:]):
        if h <= b_: t = (h - a_) / (b_ - a_); return [lerp(x, y, t) for x, y in zip(c0, c1)]
# the LEDs also light the room they are in: one soft lamp per fan and one for the cooler, in the colour of the moment
for i, (loc, tgt, e_, key) in enumerate([((CF[k].location.x, RAD_Y, 0.046), (CF[k].location.x, RAD_Y, 0.30), 1.5, f'fan{k}') for k in range(3)] + [((-CW / 2 + 0.034, RAD_Y, CH - 0.142), (0.1, RAD_Y + 0.03, CH - 0.15), 1.1, 'fan3')] + [((0.1500, TRAY_Y - 0.0330, z_), (0.13, -0.2, z_), 1.2, k_) for z_, k_ in ((0.1420, 'fan4'), (0.2700, 'fan5'))] + [((MB_X + SOCK[0], MB_Y - 0.071, MB_TOP - 0.122 + SOCK[1]), (MB_X + 0.05, -0.2, CH * 0.5), 0.7, 'pump')]):
    o = inner(f'led_lamp{i}', loc, (0.095, 0.095), tgt, (1, 1, 1)); a_, b_ = FILL[key]; o0 = ZONES[key]['offset']
    track(o.data, 'energy', [e_ * glide(seg(f, a_, b_)) * (1 + 1.1 * math.exp(-((f - b_) / 5.0) ** 2)) for f in F_]); track(o.data, 'color', [led_colour(o0 - 0.0095 * f + 0.5) for f in F_])
track_value(M_AIR, 'flow', lambda f: 0.036 * max(0, f - F_FANS)); track_value(M_AIR, 'level', lambda f: 0.36 * glide(seg(f, F_FANS + 6, F_FANS + 34)) * lerp(1.0, 0.7, glide(seg(f, 560, 600))))
track_value(M_AIRG, 'flow', lambda f: 0.040 * max(0, f - 258)); track_value(M_AIRG, 'level', lambda f: 0.16 * glide(seg(f, 262, 276)) * (1 - glide(seg(f, 286, 298))))
for o in AIR: show_from([o], F_FANS)
for o in AIR_G: o.animation_data_clear(); show_from([o], 260, 306)
# the studio dims while the machine wakes up, so its own light carries the moment
to_glass = lambda f: glide(seg(f, 446, 474)); night = lambda f: 1 - 0.78 * (glide(seg(f, 238, 254)) - glide(seg(f, 299, 316)))      # the card's own light is on show: the studio goes down
dim = lambda f: night(f) - 0.62 * glide(seg(f, 474, 492)) + 0.40 * glide(seg(f, 524, 556))
BASE = {n: o.data.energy for n, o in RIG.items()}
for n, o in RIG.items():
    e0 = {'front_card': lambda f: lerp(9, 2.5, to_glass(f)) , 'front_fill': lambda f: lerp(0, 30, to_glass(f)), 'sheen_side': lambda f: 2.6 * to_glass(f), 'sheen_front': lambda f: 1.7 * to_glass(f), 'turn_card': lambda f: 24.0 * bump(f, 556, 600), 'strip_left': lambda f: lerp(BASE['strip_left'], 0.35, to_glass(f)), 'rim_right': lambda f: lerp(BASE['rim_right'], 1.3, to_glass(f))}.get(n, lambda f: BASE[n]); track(o.data, 'energy', [e0(f) * dim(f) for f in F_])

# ---- camera: close on the card, in on the die and its memory, back out for the build; it never stops completely
PC_M = [glide(seg(f, 530, 632)) for f in F_]; track(PC, 'rotation_euler', [(0, 0, 2 * math.pi * k) for k in PC_M])
CABLE_C = Vector((MB_X + 0.040, MB_Y - 0.03, MB_TOP - 0.108))
def build_cam(f):
    """board, then closer while the cables go in, back for the case, a step in for the power-on, out for the turn."""
    c_ = glide(seg(f, 354, 382)); o_ = glide(seg(f, 424, 468)); p_ = glide(seg(f, 470, 498)) * (1 - glide(seg(f, 520, 548)))
    return BOARD_C.lerp(CABLE_C, c_).lerp(CENTER, o_), lerp(lerp(lerp(D_BOARD, 0.55, c_), D_BUILD, o_), 0.95, p_)
rows_ = []; foc = []; die_w = []; vr_w = []
for f in F_:
    pcb = GPU_M[f - 1] @ Matrix.Translation(PCB_OFF[f - 1]); dw = pcb @ Vector((gx + 0.004, gy + 0.002, Z_PCB + 0.003)); vw = pcb @ Vector((gx + 0.030, gy + 0.008, Z_PCB + 0.002)); die_w.append(dw); vr_w.append(vw)
    k = whizz(seg(f, 120, 156)) - whizz(seg(f, 200, 232)); b_ = whizz(seg(f, 284, 324)); hold = glide(seg(f, 150, 206))
    macro = dw.lerp(vw, 0.75 * hold); tgt = CENTER.lerp(macro, k) if f < 284 else CENTER; dist = lerp(D_GPU + 0.02 * math.cos(f / 60), lerp(D_MACRO, D_MACRO - 0.030, hold), k); bt, bd = build_cam(f); dist = lerp(dist + 0.07 * (whizz(seg(f, 64, 108)) - whizz(seg(f, 120, 150))), bd, b_); tgt = tgt.lerp(bt, b_)
    az = math.radians(2.6) * math.sin(2 * math.pi * f / 420); el = math.radians(1.2) * math.sin(2 * math.pi * f / 330 + 1.0)
    rows_.append([*tgt, dist, az, el]); foc.append([*lerp(CENTER, dw.lerp(vw, glide(seg(f, 168, 194))), k)] if f < 284 else [*rows_[-1][:3]])
rows_ = soften(rows_, 1.8); foc = soften(foc, 1.8); cam_m = []
for v in rows_:
    d = VIEW_DIR.copy(); d.rotate(Quaternion((0, 0, 1), v[4])); side = Vector((0, 0, 1)).cross(d).normalized(); d.rotate(Quaternion(side, -v[5])); p = Vector(v[:3]) + d * v[3]; cam_m.append(Matrix.LocRotScale(p, (-d).to_track_quat('-Z', 'Y'), None))
track_matrix(CAM, cam_m); track(FOCUS, 'location', foc)
ap = [lerp(7.1, 4.5, glide(seg(f, 128, 156)) - glide(seg(f, 200, 226))) if f < 284 else lerp(7.1, 8.0, glide(seg(f, 284, 320))) for f in F_]; track(cam_d, 'dof.aperture_fstop', ap)
# a narrow strip light slides over the die and the memory during the close-up
sw = []; se = []
for f in F_:
    t = seg(f, 146, 204); c0 = die_w[f - 1].lerp(vr_w[f - 1], 0.6); cam_p = cam_m[f - 1].translation; n_ = (GPU_M[f - 1].to_3x3() @ Vector((0, 0, 1))).normalized(); x_ = (GPU_M[f - 1].to_3x3() @ Vector((1, 0, 0))).normalized(); y_ = n_.cross(x_)
    p = c0 + n_ * 0.16 + x_ * lerp(-0.13, 0.13, min(1, max(0, t))) + y_ * 0.05; sw.append(Matrix.LocRotScale(p, (c0 - p).to_track_quat('-Z', 'Y'), None)); se.append(0.9 * math.sin(math.pi * min(1, max(0, t))) ** 2)
track_matrix(SWEEP, sw); track(SWEEP.data, 'energy', se)
# a tall narrow box passes in front of the card while it is on show: the highlight travels over shroud, blades and hub caps
GLINT = softbox('glint', (0.10, 0.80), 1.0, (1.0, 0.985, 0.96), 0.5); gl = []; ge = []
g_r = Vector((0, 0, 1)).cross(VIEW_DIR).normalized(); g_u = VIEW_DIR.cross(g_r)
for f in F_:
    t = seg(f, 30, 70) if f < 150 else seg(f, 228, 290) if f < 300 else seg(f, 324, 366); p = CENTER + VIEW_DIR * 0.62 + g_r * lerp(-0.75, 0.75, min(1, max(0, t))) + g_u * 0.18
    gl.append(Matrix.LocRotScale(p, (CENTER - p).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), math.radians(14)), None)); ge.append((9.0 if f < 228 or f > 310 else 2.5) * bump(t, 0.0, 1.0) if 0 < t < 1 else 0.0)
track_matrix(GLINT, gl); track(GLINT.data, 'energy', ge)

# for clash.py: which object belongs to which part, and which pairs are supposed to touch
for k, o in ANIM.items(): o['part'] = k
for o in (GPU, g_back, g_pcb, g_sink, g_shroud, g_fans, FRAME_HINGE, LEVER): o['part'] = o.name
for name, objs, plug, *_ in CABLES:
    for o in objs: (o[0] if isinstance(o, tuple) else o)['part'] = name
    if plug: plug['part'] = plug.name
for e_, _ in PSU_PLUGS: e_['part'] = e_.name
for o, _ in LEADPLUG: o['part'] = o.name
sc['clash_seats'] = json.dumps([('plug_', 'gpu_pwr'), ('plug_', 'mb_atx'), ('plug_', 'mb_eps'), ('plug_psu', 'psu_'), ('cab_', 'plug_'), ('cab_', 'grommet_f'), ('lead_', 'grommet_f'), ('plug_', 'grommet'), ('lead_', 'lp_'), ('lead_', 'usb'), ('lead_pump', 'pump_shell'), ('usb3_plug', 'mb_usb3'), ('usbc_plug', 'mb_usbc'), ('lp_', 'mb_h_'),
                                ('aio_tube', 'pump_elbow'), ('aio_tube', 'rad_barb'), ('ssd_', 'mb_m2'), ('gpu_fingers', 'mb_pcie'), ('gpu_pcb', 'mb_pcie'), ('ram_gold', 'mb_dimm'), ('gpu_pads', 'gpu_vram'), ('gpu_coldplate', 'gpu_die')])
sc['clash_skip'] = json.dumps(['mb_screws', 'mb_smd', 'gpu_smd', 'bp_', 'mb_plus', 'arc_', 'air_'])
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print('BUILT', OUT, 'objects', len(bpy.data.objects))
