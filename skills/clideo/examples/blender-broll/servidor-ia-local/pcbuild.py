"""
"Meu servidor de IA local" — procedural, real-scale PC parts and their animation, for a transparent b-roll.
Story (30 fps): the RTX 3090 arrives -> exploded view -> focus on the VRAM -> closes, fans spin, LEDs on ->
the build assembles fast (motherboard, CPU, RAM, cooler, PSU, GPU, case fans, aquarium case) -> power on -> a turn.

  blender -b --factory-startup --python pcbuild.py -- HDRI.exr OUT.blend [--preview]

Units: metres. World: Z up. Case axes: X back(-) -> front(+), Y left glass(-) -> motherboard tray(+).
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Euler, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:]
HDRI, OUT = argv[0], argv[1]
PREVIEW = '--preview' in argv
FPS, N = 30, 540
rnd = random.Random(7)

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
sc = bpy.context.scene
sc.render.fps = FPS; sc.frame_start, sc.frame_end = 1, N

# ------------------------------------------------------------------ materials
MATS = {}
def mat(name, base=(0.5, 0.5, 0.5), metal=0.0, rough=0.5, coat=0.0, coat_rough=0.08, aniso=0.0, trans=0.0,
        ior=1.45, emit=None, emit_str=0.0, spec=0.5, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_rough
    b.inputs['Anisotropic'].default_value = aniso
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_str
    MATS[name] = m
    return m

def add_bump(m, scale=400.0, strength=0.08, kind='noise', detail=6.0, color_mix=None):
    """micro surface: noise (cast/anodised), brushed (stretched noise) or traces (voronoi edges, PCB)."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    if kind == 'brushed':
        mp.inputs['Scale'].default_value = (scale * 0.02, scale, scale)
    else:
        mp.inputs['Scale'].default_value = (scale, scale, scale)
    if kind == 'traces':
        tex = nt.nodes.new('ShaderNodeTexVoronoi'); tex.feature = 'DISTANCE_TO_EDGE'
        nt.links.new(mp.outputs['Vector'], tex.inputs['Vector'])
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.0; ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
        ramp.color_ramp.elements[1].position = 0.03; ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(tex.outputs['Distance'], ramp.inputs['Fac'])
        hgt = ramp.outputs['Color']
        if color_mix:
            mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
            mix.inputs['A'].default_value = (*color_mix[0], 1); mix.inputs['B'].default_value = (*color_mix[1], 1)
            nt.links.new(hgt, mix.inputs['Factor']); nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    else:
        tex = nt.nodes.new('ShaderNodeTexNoise'); tex.inputs['Detail'].default_value = detail
        nt.links.new(mp.outputs['Vector'], tex.inputs['Vector'])
        hgt = tex.outputs['Fac']
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = 0.0002
    nt.links.new(hgt, bump.inputs['Height']); nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m

M_BLACK = add_bump(mat('black_plastic', (0.018, 0.018, 0.02), rough=0.42), 900, 0.05)
M_SHROUD = add_bump(mat('shroud_black', (0.01, 0.01, 0.012), rough=0.42, coat=0.15, coat_rough=0.25), 1400, 0.04)
M_GUN = add_bump(mat('gunmetal', (0.11, 0.115, 0.125), metal=1.0, rough=0.33, aniso=0.5), 300, 0.04, 'brushed')
M_ALU = add_bump(mat('alu_brushed', (0.85, 0.86, 0.88), metal=1.0, rough=0.24, aniso=0.7), 300, 0.05, 'brushed')
M_ALU_BLACK = add_bump(mat('alu_black_anod', (0.03, 0.03, 0.034), metal=1.0, rough=0.38, aniso=0.4), 300, 0.04, 'brushed')
M_NICKEL = add_bump(mat('nickel_ihs', (0.78, 0.77, 0.75), metal=1.0, rough=0.16, aniso=0.3), 600, 0.03, 'brushed')
M_COPPER = mat('copper', (0.95, 0.55, 0.38), metal=1.0, rough=0.22)
M_GOLD = mat('gold', (1.0, 0.76, 0.33), metal=1.0, rough=0.18)
M_STEEL = add_bump(mat('steel', (0.6, 0.6, 0.62), metal=1.0, rough=0.3), 500, 0.04)
M_PCB = add_bump(mat('pcb_black', (0.008, 0.011, 0.01), rough=0.42, coat=0.15, coat_rough=0.3), 90, 0.12, 'traces',
                 color_mix=((0.012, 0.016, 0.014), (0.03, 0.045, 0.038)))
M_PCB_GREEN = add_bump(mat('pcb_green', (0.02, 0.09, 0.04), rough=0.3, coat=0.5, coat_rough=0.15), 140, 0.1, 'traces',
                       color_mix=((0.02, 0.09, 0.04), (0.05, 0.16, 0.07)))
M_CHIP = add_bump(mat('chip_epoxy', (0.02, 0.021, 0.023), rough=0.62), 2500, 0.04)
M_DIE = mat('silicon_die', (0.18, 0.2, 0.26), metal=0.7, rough=0.08)
M_SILK = mat('silkscreen', (0.8, 0.8, 0.78), rough=0.5)
M_CAP = mat('capacitor', (0.55, 0.5, 0.42), rough=0.35)
M_GLASS = mat('glass', (1, 1, 1), rough=0.0, trans=1.0, ior=1.5)
M_RUBBER = add_bump(mat('rubber_sleeve', (0.02, 0.02, 0.022), rough=0.65), 1500, 0.15)
M_BLADE_GPU = mat('gpu_blade', (0.015, 0.015, 0.017), rough=0.35)
M_BLADE_ARGB = mat('argb_blade', (0.9, 0.9, 0.92), rough=0.45, trans=0.85, ior=1.49)
M_YELLOW = mat('tuf_accent', (0.55, 0.42, 0.06), rough=0.4)
LED_COLORS = [(0.1, 0.75, 1.0), (0.55, 0.2, 1.0), (1.0, 0.15, 0.6)]
M_LED = [mat(f'led_{i}', (0, 0, 0), rough=0.4, emit=c, emit_str=0.0) for i, c in enumerate(LED_COLORS)]
M_LED_WHITE = mat('led_white', (0, 0, 0), rough=0.4, emit=(0.85, 0.92, 1.0), emit_str=0.0)
M_GPU_LED = mat('gpu_led', (0, 0, 0), rough=0.4, emit=(0.1, 0.75, 1.0), emit_str=0.0)
LED_MATS = M_LED + [M_LED_WHITE]

# ------------------------------------------------------------------ geometry helpers
def link(o, parent=None):
    sc.collection.objects.link(o)
    if parent: o.parent = parent
    return o

def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None); e.location = loc; e.empty_display_size = 0.02
    return link(e, parent)

def bm_box(bm, cx, cy, cz, sx, sy, sz):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']:
        v.co = Vector((cx + v.co.x * sx, cy + v.co.y * sy, cz + v.co.z * sz))

def mesh_obj(name, bm, material, parent=None, bevel=0.0006, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); me.materials.append(material)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if bevel:
        bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = bevel; bv.segments = 2; bv.limit_method = 'ANGLE'
        bv.harden_normals = True
    return link(o, parent)

def box(name, size, loc, material, parent=None, bevel=0.0006, rot=(0, 0, 0)):
    bm = bmesh.new(); bm_box(bm, 0, 0, 0, *size)
    o = mesh_obj(name, bm, material, parent, bevel)
    o.location = loc; o.rotation_euler = rot
    return o

def boxes(name, items, material, parent=None, bevel=0.0004):
    """many boxes in one mesh: items = [(cx,cy,cz,sx,sy,sz), ...]"""
    bm = bmesh.new()
    for it in items: bm_box(bm, *it)
    return mesh_obj(name, bm, material, parent, bevel)

def cyl(name, r, depth, loc, material, parent=None, rot=(0, 0, 0), verts=64, bevel=0.0005):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r, radius2=r, depth=depth)
    o = mesh_obj(name, bm, material, parent, bevel)
    o.location = loc; o.rotation_euler = rot
    return o

def tube(name, r_out, r_in, depth, material, parent=None, loc=(0, 0, 0), verts=96, bevel=0.0005):
    bm = bmesh.new()
    rings = []
    for z in (-depth / 2, depth / 2):
        for r in (r_out, r_in):
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / verts), r * math.sin(2 * math.pi * i / verts), z))
                          for i in range(verts)])
    ob, ib, ot, it = rings
    def strip(a, b, flip=False):
        for i in range(verts):
            j = (i + 1) % verts
            f = [a[i], a[j], b[j], b[i]]
            bm.faces.new(f[::-1] if flip else f)
    strip(ob, ot); strip(it, ib); strip(ot, it); strip(ib, ob)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_obj(name, bm, material, parent, bevel)
    o.location = loc
    return o

def blades_mesh(name, r_hub, r_tip, count, material, parent=None, twist=0.9, thick=0.0012, sweep=0.5, chord=1.0):
    """fan blades: curved, twisted thin plates around Z."""
    bm = bmesh.new()
    nr, nc = 10, 8
    for k in range(count):
        a0 = 2 * math.pi * k / count
        grid = []
        for i in range(nr + 1):
            r = r_hub + (r_tip - r_hub) * i / nr
            row = []
            span = (2 * math.pi / count) * 0.82 * chord
            for j in range(nc + 1):
                u = j / nc - 0.5
                ang = a0 + u * span + sweep * (i / nr) ** 1.5
                z = u * 0.007 * math.cos(twist * i / nr) + 0.0015 * math.sin(math.pi * (j / nc))
                row.append((r * math.cos(ang), r * math.sin(ang), z))
            grid.append(row)
        for side in (-1, 1):
            vs = [[bm.verts.new((x, y, z + side * thick / 2)) for x, y, z in row] for row in grid]
            for i in range(nr):
                for j in range(nc):
                    f = [vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]]
                    bm.faces.new(f if side > 0 else f[::-1])
    o = mesh_obj(name, bm, material, parent, bevel=0)
    so = o.modifiers.new('solid', 'SOLIDIFY'); so.thickness = 0.0002
    return o

def fan(name, size, parent, blade_mat, frame_mat, led_mat=None, loc=(0, 0, 0), rot=(0, 0, 0), depth=0.025, frameless=False):
    """a fan around local Z: frame (square or ring), hub, 9 blades on a spinning child; optional LED ring."""
    root = empty(name, loc, parent); root.rotation_euler = rot
    r = size / 2 - 0.003
    if not frameless:
        tube(name + '_ring', size / 2 - 0.002, r, depth, frame_mat, root)
        c = size / 2 - 0.006
        corners = [(sx * c, sy * c, 0, 0.012, 0.012, depth) for sx in (-1, 1) for sy in (-1, 1)]
        boxes(name + '_corners', corners, frame_mat, root)
        boxes(name + '_sides', [(0, sy * (size / 2 - 0.002), 0, size, 0.004, depth) for sy in (-1, 1)] +
              [(sx * (size / 2 - 0.002), 0, 0, 0.004, size, depth) for sx in (-1, 1)], frame_mat, root)
        # four struts behind the hub
        boxes(name + '_struts', [(math.cos(a) * r / 2, math.sin(a) * r / 2, -depth / 2 + 0.002, r, 0.003, 0.003)
                                 for a in (0.3, 0.3 + math.pi / 2, 0.3 + math.pi, 0.3 + 3 * math.pi / 2)], frame_mat, root)
    else:
        tube(name + '_ring', r + 0.003, r + 0.0005, 0.006, frame_mat, root)
    rot_e = empty(name + '_rotor', (0, 0, 0), root)
    hub = cyl(name + '_hub', size * 0.17, depth * 0.7, (0, 0, 0), frame_mat if blade_mat == M_BLADE_GPU else M_BLACK, rot_e, verts=48)
    blades_mesh(name + '_blades', size * 0.16, r - 0.0015, 9 if size < 0.11 else 7, blade_mat, rot_e)
    if led_mat:
        tube(name + '_led', r + 0.0006, r - 0.0004, depth * 0.6, led_mat, root, bevel=0)
        tube(name + '_ledhub', size * 0.172, size * 0.15, depth * 0.72, led_mat, rot_e, bevel=0)
    SPIN.append(rot_e)
    return root

SPIN = []          # rotor empties (spin about local Z)
ANIM = {}          # name -> (object, final matrix in parent space) for the build moves

# ------------------------------------------------------------------ RTX 3090 (Trinity-like), local: X length, Y height, Z thickness (fans +Z)
L, H, T = 0.318, 0.120, 0.058
GPU = empty('GPU')
g_back = empty('gpu_backplate_grp', parent=GPU); g_pcb = empty('gpu_pcb_grp', parent=GPU)
g_sink = empty('gpu_heatsink_grp', parent=GPU); g_shroud = empty('gpu_shroud_grp', parent=GPU); g_fans = empty('gpu_fans_grp', parent=GPU)
# backplate with a vent pattern and a fold
box('gpu_backplate', (L - 0.004, H - 0.006, 0.0025), (0, 0, -0.026), M_GUN, g_back, 0.0008)
boxes('gpu_backplate_ribs', [(-0.11 + i * 0.012, 0.0, -0.0276, 0.004, 0.07, 0.0008) for i in range(6)], M_ALU_BLACK, g_back)
# PCB (front +Z faces the cooler) with GA102 die, 12 front + 12 back GDDR6X, VRM, caps, PCIe fingers, power plugs
PCBL, PCBH = 0.268, 0.108
box('gpu_pcb', (PCBL, PCBH, 0.0016), (-0.02, 0.0, -0.022), M_PCB, g_pcb, 0.0002)
dx = -0.05
box('gpu_substrate', (0.052, 0.052, 0.0015), (dx, 0.004, -0.0205), M_PCB_GREEN, g_pcb, 0.0002)
box('gpu_die', (0.0285, 0.022, 0.0009), (dx, 0.004, -0.0193), M_DIE, g_pcb, 0.0001)
vram = []
for i in range(4):
    vram += [(dx - 0.033 + i * 0.022, 0.004 + 0.042, -0.0207, 0.014, 0.012, 0.0012),
             (dx - 0.033 + i * 0.022, 0.004 - 0.042, -0.0207, 0.014, 0.012, 0.0012)]
for j in range(2):
    vram += [(dx - 0.048, 0.004 - 0.011 + j * 0.022, -0.0207, 0.012, 0.014, 0.0012),
             (dx + 0.048, 0.004 - 0.011 + j * 0.022, -0.0207, 0.012, 0.014, 0.0012)]
VRAM_FRONT = boxes('gpu_vram_front', vram, M_CHIP, g_pcb, 0.0002)
boxes('gpu_vram_back', [(x, y, -0.0235, sx, sy, sz) for (x, y, _, sx, sy, sz) in vram], M_CHIP, g_pcb, 0.0002)
boxes('gpu_vram_dots', [(x - sx / 2 + 0.0015, y + sy / 2 - 0.0015, -0.0200, 0.0008, 0.0008, 0.0001) for (x, y, _, sx, sy, sz) in vram], M_SILK, g_pcb, 0)
boxes('gpu_chokes', [(0.035 + i * 0.0105, 0.03 - (i % 2) * 0.0, -0.0175, 0.0085, 0.0085, 0.006) for i in range(9)] +
      [(0.035 + i * 0.0105, -0.03, -0.0175, 0.0085, 0.0085, 0.006) for i in range(9)], M_CHIP, g_pcb, 0.0006)
boxes('gpu_mosfets', [(0.035 + i * 0.0105, 0.0, -0.0205, 0.005, 0.006, 0.0012) for i in range(9)], M_CHIP, g_pcb, 0.0002)
caps = []
for i in range(40):
    caps.append((rnd.uniform(-0.14, 0.1), rnd.uniform(-0.05, 0.05), -0.0208, 0.0016, 0.0009, 0.0006))
boxes('gpu_smd', [c for c in caps if abs(c[0] - dx) > 0.065 or abs(c[1] - 0.004) > 0.055], M_CAP, g_pcb, 0)
boxes('gpu_pcie_fingers', [(-0.11 + i * 0.001, -0.0565, -0.022, 0.0006, 0.007, 0.0017) for i in range(82)], M_GOLD, g_pcb, 0)
boxes('gpu_power', [(0.075 + k * 0.022, 0.052, -0.016, 0.02, 0.008, 0.012) for k in range(2)], M_BLACK, g_pcb, 0.0004)
# heatsink: fin stack, copper base, heatpipes
fins = [(-0.15 + i * 0.0026, 0.0, 0.0, 0.0004, 0.104, 0.032) for i in range(112)]
boxes('gpu_fins', fins, M_ALU, g_sink, 0)
box('gpu_coldplate', (0.06, 0.06, 0.004), (dx, 0.004, -0.0165), M_NICKEL, g_sink, 0.0005)
for k in range(6):
    c = bpy.data.curves.new(f'heatpipe{k}', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 0.003; c.bevel_resolution = 4
    sp = c.splines.new('BEZIER'); sp.bezier_points.add(2)
    y = -0.025 + k * 0.01
    for p, co in zip(sp.bezier_points, [(-0.14, y, 0.0), (dx, y, -0.0135), (0.13, y, 0.0)]):
        p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(f'gpu_heatpipe{k}', c); c.materials.append(M_COPPER); link(o, g_sink)
# shroud: plate with 3 fan openings, gunmetal accents, RGB light bar on the top edge, I/O bracket
bm = bmesh.new(); bm_box(bm, 0, 0, 0, L, H, 0.007)
o = mesh_obj('gpu_shroud', bm, M_SHROUD, g_shroud, 0.001); o.location = (0, 0, 0.022)
for i, fx in enumerate((-0.104, 0.0, 0.104)):
    cut = cyl(f'cut{i}', 0.0465, 0.05, (fx, 0, 0.0), M_BLACK, parent=o, verts=96, bevel=0)
    bo = o.modifiers.new(f'hole{i}', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'; bo.solver = 'EXACT'
    cut.hide_render = True; cut.hide_viewport = True
o.modifiers.move(0, len(o.modifiers) - 1)  # bevel after the holes
box('gpu_shroud_side_top', (L, 0.006, T - 0.012), (0, H / 2 - 0.003, -0.002), M_SHROUD, g_shroud, 0.001)
box('gpu_shroud_side_bot', (L, 0.006, 0.03), (0, -H / 2 + 0.003, 0.008), M_SHROUD, g_shroud, 0.001)
boxes('gpu_accents', [(-0.052, 0.054, 0.0262, 0.06, 0.004, 0.0012), (0.052, 0.054, 0.0262, 0.06, 0.004, 0.0012),
                      (-0.052, -0.054, 0.0262, 0.06, 0.004, 0.0012), (0.052, -0.054, 0.0262, 0.06, 0.004, 0.0012),
                      (-0.157, 0.0, 0.0262, 0.003, 0.09, 0.0012), (0.157, 0.0, 0.0262, 0.003, 0.09, 0.0012)], M_GUN, g_shroud, 0.0003)
box('gpu_lightbar', (0.16, 0.0012, 0.006), (0.05, H / 2 + 0.0004, 0.006), M_GPU_LED, g_shroud, 0.0002)
box('gpu_bracket', (0.002, 0.12, 0.04), (-L / 2 - 0.001, 0.0, -0.004), M_STEEL, g_shroud, 0.0004)
boxes('gpu_ports', [(-L / 2 - 0.0025, -0.03 + k * 0.016, -0.006, 0.0015, 0.011, 0.005) for k in range(4)], M_BLACK, g_shroud, 0.0002)
for i, fx in enumerate((-0.104, 0.0, 0.104)):
    fan(f'gpu_fan{i}', 0.092, g_fans, M_BLADE_GPU, M_SHROUD, loc=(fx, 0, 0.02), depth=0.012, frameless=True)

# ------------------------------------------------------------------ the build (final transforms), all under PC
PC = empty('PC', (0, 0, 0))
CW, CD, CH = 0.47, 0.285, 0.46            # case X (depth), Y (width), Z (height)
MB_Y = CD / 2 - 0.1                      # motherboard plane (faces -Y)
# motherboard: mATX 244 mm, standing in the XZ plane, top-back corner at the I/O
MB = empty('MB', (-CW / 2 + 0.03 + 0.122, MB_Y, CH - 0.06 - 0.122), PC)
MB.rotation_euler = (math.radians(90), 0, 0)   # local XY -> world XZ, local +Z -> world -Y (component side)
box('mb_pcb', (0.244, 0.244, 0.0016), (0, 0, 0), M_PCB, MB, 0.0003)
SOCK = (0.03, 0.035)
box('mb_socket', (0.065, 0.075, 0.006), (*SOCK, 0.004), M_BLACK, MB, 0.0006)
boxes('mb_socket_frame', [(SOCK[0], SOCK[1] + 0.034, 0.0075, 0.06, 0.004, 0.002), (SOCK[0], SOCK[1] - 0.034, 0.0075, 0.06, 0.004, 0.002),
                          (SOCK[0] - 0.03, SOCK[1], 0.0075, 0.003, 0.07, 0.002), (SOCK[0] + 0.03, SOCK[1], 0.0075, 0.003, 0.07, 0.002)], M_STEEL, MB, 0.0003)
box('mb_vrm_top', (0.1, 0.022, 0.026), (0.0, 0.098, 0.014), M_GUN, MB, 0.0015)
box('mb_vrm_left', (0.022, 0.08, 0.026), (-0.05, 0.035, 0.014), M_GUN, MB, 0.0015)
boxes('mb_vrm_fins', [(-0.04 + i * 0.008, 0.098, 0.0275, 0.003, 0.02, 0.002) for i in range(11)], M_ALU_BLACK, MB, 0.0002)
box('mb_io_shroud', (0.03, 0.09, 0.034), (-0.107, 0.065, 0.018), M_SHROUD, MB, 0.002)
boxes('mb_tuf_stripes', [(-0.107, 0.03 + i * 0.006, 0.0352, 0.026, 0.0015, 0.0006) for i in range(3)], M_YELLOW, MB, 0.0001)
DIMM_X = [0.085 + k * 0.0095 for k in range(4)]
boxes('mb_dimm_slots', [(x, 0.03, 0.004, 0.0065, 0.135, 0.006) for x in DIMM_X], M_BLACK, MB, 0.0003)
boxes('mb_dimm_latches', [(x, 0.03 + s * 0.07, 0.006, 0.006, 0.006, 0.008) for x in DIMM_X for s in (-1, 1)], M_BLACK, MB, 0.0004)
PCIE_Y = -0.045
box('mb_pcie16', (0.09, 0.0075, 0.011), (-0.03, PCIE_Y, 0.006), M_BLACK, MB, 0.0004)
box('mb_pcie16_armor', (0.092, 0.0085, 0.0085), (-0.03, PCIE_Y, 0.0065), M_STEEL, MB, 0.0003)
box('mb_pcie1', (0.025, 0.0075, 0.011), (-0.075, -0.1, 0.006), M_BLACK, MB, 0.0004)
box('mb_m2_sink', (0.08, 0.024, 0.006), (-0.04, -0.075, 0.004), M_GUN, MB, 0.0008)
box('mb_chipset', (0.04, 0.04, 0.008), (0.06, -0.08, 0.005), M_GUN, MB, 0.0012)
box('mb_atx24', (0.008, 0.052, 0.016), (0.116, 0.0, 0.008), M_BLACK, MB, 0.0005)
boxes('mb_sata', [(0.116, -0.07 + k * 0.012, 0.004, 0.008, 0.009, 0.006) for k in range(2)], M_BLACK, MB, 0.0003)
boxes('mb_caps', [(SOCK[0] - 0.045 + i * 0.006, SOCK[1] + 0.052, 0.004, 0.004, 0.004, 0.007) for i in range(13)], M_ALU_BLACK, MB, 0.0005)
boxes('mb_silk', [(rnd.uniform(-0.1, 0.11), rnd.uniform(-0.11, 0.11), 0.0009, rnd.choice([0.006, 0.012, 0.02]), 0.0005, 0.0001)
                  for _ in range(60)], M_SILK, MB, 0)
ANIM['MB'] = MB
# CPU: AM5 package, nickel IHS with the side cut-outs, green substrate, gold pads
CPU = empty('CPU', (*SOCK, 0.0085), MB)
box('cpu_substrate', (0.04, 0.04, 0.0012), (0, 0, 0), M_PCB_GREEN, CPU, 0.0002)
box('cpu_ihs', (0.033, 0.026, 0.0035), (0, 0, 0.0022), M_NICKEL, CPU, 0.0006)
boxes('cpu_ihs_legs', [(sx * 0.0135, sy * 0.0155, 0.0015, 0.006, 0.006, 0.0017) for sx in (-1, 1) for sy in (-1, 1)], M_NICKEL, CPU, 0.0003)
boxes('cpu_smd', [(sx * 0.0175, -0.012 + i * 0.003, 0.0008, 0.0012, 0.0016, 0.0005) for sx in (-1, 1) for i in range(9)], M_CAP, CPU, 0)
ANIM['CPU'] = CPU
# RAM: two Kingston FURY Beast-like DDR5 sticks in A2/B2
for k, x in enumerate((DIMM_X[1], DIMM_X[3])):
    R = empty(f'RAM{k}', (x, 0.03, 0.007), MB)
    box(f'ram{k}_pcb', (0.0012, 0.1335, 0.03), (0, 0, 0.015), M_PCB_GREEN, R, 0.0002)
    box(f'ram{k}_spreader', (0.0068, 0.13, 0.031), (0, 0, 0.0195), M_ALU_BLACK, R, 0.0007)
    boxes(f'ram{k}_ridges', [(0, -0.05 + i * 0.02, 0.0352, 0.007, 0.012, 0.0012) for i in range(6)], M_GUN, R, 0.0002)
    boxes(f'ram{k}_gold', [(0, -0.064 + i * 0.00085, 0.0015, 0.0013, 0.0005, 0.003) for i in range(150)], M_GOLD, R, 0)
    ANIM[f'RAM{k}'] = R
# AIO (DeepCool LE360-like): pump block on the CPU, radiator on the case top with 3 ARGB fans, sleeved tubes
PUMP = empty('PUMP', (*SOCK, 0.0145), MB)
cyl('pump_body', 0.034, 0.03, (0, 0, 0.015), M_BLACK, PUMP, verts=96, bevel=0.002)
cyl('pump_cap', 0.031, 0.004, (0, 0, 0.0315), M_ALU_BLACK, PUMP, verts=96, bevel=0.0008)
tube('pump_ring', 0.0342, 0.031, 0.003, M_LED[1], PUMP, (0, 0, 0.0295), bevel=0)
box('pump_bracket', (0.09, 0.012, 0.004), (0, 0, 0.002), M_GUN, PUMP, 0.0008)
ANIM['PUMP'] = PUMP
RAD = empty('RAD', (0.0, -0.035, CH - 0.03), PC)
box('rad_core', (0.397, 0.12, 0.027), (0, 0, 0), M_ALU_BLACK, RAD, 0.001)
boxes('rad_tanks', [(sx * 0.192, 0, 0, 0.014, 0.124, 0.03) for sx in (-1, 1)], M_BLACK, RAD, 0.001)
boxes('rad_fins', [(-0.18 + i * 0.004, 0, -0.0136, 0.0012, 0.112, 0.0006) for i in range(91)], M_GUN, RAD, 0)
for i in range(3):
    fan(f'rad_fan{i}', 0.12, RAD, M_BLADE_ARGB, M_BLACK, LED_MATS[i % 3], loc=(-0.125 + i * 0.125, 0, -0.027), depth=0.025)
ANIM['RAD'] = RAD
TUBES = []
for k in range(2):
    c = bpy.data.curves.new(f'aio_tube{k}', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 0.0062; c.bevel_resolution = 6
    o = bpy.data.objects.new(f'aio_tube{k}', c); c.materials.append(M_RUBBER); link(o, PC)
    TUBES.append(o)
# PSU (EVGA 1000 W-like) in the rear chamber, bottom
PSU = empty('PSU', (0.11, (MB_Y + 0.012 + CD / 2) / 2, 0.095), PC)
box('psu_body', (0.16, 0.08, 0.15), (0, 0, 0), M_BLACK, PSU, 0.0015)
tube('psu_grille', 0.06, 0.057, 0.003, M_GUN, PSU, (0, -0.0435, 0)).rotation_euler = (math.radians(90), 0, 0)
boxes('psu_grille_bars', [(-0.05 + i * 0.01, -0.0438, 0, 0.0012, 0.0015, 0.11) for i in range(11)], M_GUN, PSU, 0)
box('psu_label', (0.07, 0.0008, 0.03), (0.0, 0.0434, 0.045), M_GUN, PSU, 0.0002)
ANIM['PSU'] = PSU
# GPU in the PCIe x16 slot: horizontal, fans down, bracket at the back
GPU.parent = PC
mb_mat = MB.matrix_basis.copy()
slot_world = MB.matrix_basis @ Vector((-0.03, PCIE_Y, 0.0))
GPU_FINAL = Matrix.Translation(slot_world + Vector((-0.045, -0.006 - T / 2 - 0.004, -0.0625))) @ Euler((0, 0, 0)).to_matrix().to_4x4() \
    @ Euler((math.radians(180), 0, 0)).to_matrix().to_4x4()
GPU_FINAL = Matrix.Translation(Vector((slot_world.x + 0.07, MB_Y - 0.063, slot_world.z - 0.022))) @ \
    Euler((math.radians(180), 0, 0)).to_matrix().to_4x4()
# case fans: 3 bottom intakes, 1 rear exhaust
CF = []
for i in range(3):
    CF.append(fan(f'case_fan{i}', 0.12, PC, M_BLADE_ARGB, M_BLACK, LED_MATS[(i + 1) % 3], loc=(-0.13 + i * 0.13, -0.035, 0.045),
                  rot=(math.radians(180), 0, 0), depth=0.025))
CF.append(fan('case_fan3', 0.12, PC, M_BLADE_ARGB, M_BLACK, LED_MATS[0], loc=(-CW / 2 + 0.017, -0.03, CH - 0.15),
              rot=(0, math.radians(90), 0), depth=0.025))
for i, f in enumerate(CF): ANIM[f'CF{i}'] = f
# aquarium case: black aluminium frame, tempered glass front + left side (no pillar), tray, top/bottom mesh
CASE = empty('CASE', (0, 0, 0), PC)
fr = 0.012
frame = [(0, sy * (CD / 2 - fr / 2), z, CW, fr, fr) for sy in (-1, 1) for z in (fr / 2, CH - fr / 2)] + \
        [(sx * (CW / 2 - fr / 2), 0, z, fr, CD, fr) for sx in (-1, 1) for z in (fr / 2, CH - fr / 2)] + \
        [(-CW / 2 + fr / 2, sy * (CD / 2 - fr / 2), CH / 2, fr, fr, CH) for sy in (-1, 1)] + \
        [(CW / 2 - fr / 2, CD / 2 - fr / 2, CH / 2, fr, fr, CH)]
CASE_FRAME = boxes('case_frame', frame, M_ALU_BLACK, CASE, 0.0015)
box('case_tray', (CW - 0.02, 0.003, CH - 0.02), (0, MB_Y + 0.012, CH / 2), M_BLACK, CASE, 0.001)
box('case_back', (0.003, CD - 0.02, CH - 0.02), (-CW / 2 + 0.004, 0, CH / 2), M_BLACK, CASE, 0.001)
box('case_floor', (CW - 0.02, CD - 0.02, 0.003), (0, 0, 0.012), M_BLACK, CASE, 0.001)
box('case_top', (CW - 0.02, CD - 0.02, 0.003), (0, 0, CH - 0.012), M_BLACK, CASE, 0.001)
box('case_led_strip', (CW - 0.06, 0.003, 0.004), (0, -CD / 2 + 0.014, CH - 0.02), M_LED[2], CASE, 0.0005)
GLASS_FRONT = box('glass_front', (0.004, CD - 0.004, CH - 0.004), (CW / 2 - 0.002, 0, CH / 2), M_GLASS, CASE, 0.0008)
GLASS_SIDE = box('glass_side', (CW - 0.004, 0.004, CH - 0.004), (0, -CD / 2 + 0.002, CH / 2), M_GLASS, CASE, 0.0008)
for gname in ('glass_front', 'glass_side'):
    bpy.data.objects[gname].modifiers['bevel'].segments = 3
ANIM['GLASS_FRONT'] = GLASS_FRONT; ANIM['GLASS_SIDE'] = GLASS_SIDE; ANIM['CASE_FRAME'] = CASE_FRAME
for nm in ('case_tray', 'case_back', 'case_floor', 'case_top', 'case_led_strip'):
    ANIM[nm] = bpy.data.objects[nm]

# ------------------------------------------------------------------ light, world, camera, render
w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True; nt = w.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
mp.inputs['Rotation'].default_value = (0, 0, math.radians(120))
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color'])
nt.nodes['Background'].inputs['Strength'].default_value = 0.35
def area(name, loc, size, energy, color=(1, 1, 1), target=(0, 0, 0.23)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = energy; l.color = color
    o = bpy.data.objects.new(name, l); link(o); o.location = loc
    d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    o.data.cycles.max_bounces = 1024
    return o
area('key_top', (-0.1, 0.25, 1.45), (1.0, 0.7), 220, (1.0, 0.97, 0.93)).visible_glossy = False
area('strip_left', (-0.95, -0.35, 0.45), (0.12, 1.0), 120, (1.0, 0.98, 0.95))
area('rim_strip', (0.95, 0.7, 0.7), (0.12, 1.1), 150, (0.85, 0.92, 1.0))
area('fill_low', (0.45, -0.9, -0.3), (0.6, 0.6), 8, (0.95, 0.97, 1.0))
SWEEP = area('vram_sweep', (0, 0, 0), (0.05, 0.25), 0.0, (1.0, 0.98, 0.95))

cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 46; cam_d.sensor_width = 36; cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 36 * 16 / 9
cam_d.shift_y = 0.125   # the object sits below the speaker's chin in the 9:16 frame
CAM = bpy.data.objects.new('cam', cam_d); link(CAM); sc.camera = CAM
cam_d.dof.use_dof = True; cam_d.dof.aperture_fstop = 5.6
FOCUS = empty('focus'); cam_d.dof.focus_object = FOCUS

r = sc.render; r.engine = 'CYCLES'
r.resolution_x, r.resolution_y = (1080, 1920) if not PREVIEW else (540, 960)
r.film_transparent = True
c = sc.cycles; c.device = 'GPU'; c.film_transparent_glass = True; c.film_transparent_roughness = 0.1
c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03; c.adaptive_min_samples = 32; c.samples = 384
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = True
c.sample_clamp_indirect = 3; c.blur_glossy = 1.0; c.caustics_reflective = c.caustics_refractive = False
c.max_bounces = 10; c.transmission_bounces = 10; c.glossy_bounces = 6
r.use_persistent_data = True; r.use_motion_blur = True; r.motion_blur_shutter = 0.5
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'
for rotor in SPIN:
    for ob in rotor.children_recursive:
        try: ob.cycles.motion_steps = 4
        except AttributeError: pass

# ------------------------------------------------------------------ animation
def whizz(t):
    """cubic-bezier(0.9, 0, 0.1, 1): slow off, fast middle, soft landing (the user's ease-and-whizz)."""
    t = min(1.0, max(0.0, t)); lo, hi = 0.0, 1.0
    for _ in range(30):
        u = (lo + hi) / 2
        x = 3 * (1 - u) ** 2 * u * 0.9 + 3 * (1 - u) * u ** 2 * 0.1 + u ** 3
        lo, hi = (u, hi) if x < t else (lo, u)
    u = (lo + hi) / 2
    return 3 * (1 - u) * u ** 2 + u ** 3
def smooth(t):
    t = min(1.0, max(0.0, t)); return t * t * (3 - 2 * t)
def seg(f, a, b):
    return (f - a) / (b - a)
def lerp(a, b, t): return a + (b - a) * t
def lerp_m(m0, m1, t):
    l0, r0, s0 = m0.decompose(); l1, r1, s1 = m1.decompose()
    return Matrix.LocRotScale(l0.lerp(l1, t), r0.slerp(r1, t), s0.lerp(s1, t))

CENTER = Vector((0.0, 0.0, CH / 2))
VIEW_DIR = Vector((0.55, -0.78, 0.33)).normalized()     # from the PC towards the camera
def look(cam_pos, target):
    q = (target - cam_pos).to_track_quat('-Z', 'Y'); return q.to_euler()

# GPU showcase pose: fans facing the camera, a 3/4 yaw
SHOW_POS = CENTER + VIEW_DIR * 0.0
q_face = (-VIEW_DIR).to_track_quat('-Z', 'Y')          # local +Z (fans) towards the camera
SHOW_ROT = q_face @ Quaternion((0, 1, 0), math.radians(-28)) @ Quaternion((1, 0, 0), math.radians(8))
SHOW = Matrix.LocRotScale(SHOW_POS, SHOW_ROT, Vector((1, 1, 1)))
SIDE_ROT = q_face @ Quaternion((0, 1, 0), math.radians(-62)) @ Quaternion((1, 0, 0), math.radians(14))
SIDE = Matrix.LocRotScale(SHOW_POS, SIDE_ROT, Vector((1, 1, 1)))
FACE_ROT = q_face @ Quaternion((0, 1, 0), math.radians(-12)) @ Quaternion((1, 0, 0), math.radians(6))
FACE = Matrix.LocRotScale(SHOW_POS, FACE_ROT, Vector((1, 1, 1)))
OFFSTAGE = Matrix.LocRotScale(SHOW_POS + Vector((-0.5, -0.2, 0.9)), SHOW_ROT @ Quaternion((0, 0, 1), 1.2), Vector((1, 1, 1)))
ENTER = Matrix.LocRotScale(SHOW_POS + Vector((0.45, -0.35, -0.7)), SHOW_ROT @ Quaternion((1, 1, 0.3), 2.2), Vector((1, 1, 1)))

finals = {k: o.matrix_basis.copy() for k, o in ANIM.items()}
rest_groups = {g: g.matrix_basis.copy() for g in (g_back, g_pcb, g_sink, g_shroud, g_fans)}
EXPLODE = {g_back: (0, 0, -0.085), g_pcb: (0, 0, -0.03), g_sink: (0, 0, 0.035), g_shroud: (0, 0, 0.1), g_fans: (0, 0, 0.15)}
CLEAR = {g_sink: (0.9, 1.4, 0.3), g_shroud: (1.1, 1.6, 0.4), g_fans: (1.3, 1.8, 0.5), g_back: (0, 0, -0.1), g_pcb: (0, 0, 0.0)}

# build entries: (key, start frame, duration, offset direction in PC space, spin)
B0 = 300
BUILD = [('MB', B0, 22, (0.0, 0.9, 0.35), 0.8), ('CPU', B0 + 18, 16, (0, 0, 0.0), 0.0), ('RAM0', B0 + 26, 14, (0, 0, 0), 0.0),
         ('RAM1', B0 + 30, 14, (0, 0, 0), 0.0), ('PUMP', B0 + 38, 16, (0, 0, 0), 0.0), ('RAD', B0 + 42, 20, (0.0, 0.0, 0.7), 0.4),
         ('PSU', B0 + 48, 18, (0.4, 0.7, -0.3), 1.0), ('CF0', B0 + 70, 12, (0, 0, -0.5), 1.5), ('CF1', B0 + 73, 12, (0, 0, -0.5), 1.5),
         ('CF2', B0 + 76, 12, (0, 0, -0.5), 1.5), ('CF3', B0 + 79, 12, (-0.5, 0, 0), 1.5),
         ('case_tray', B0 + 82, 14, (0, 0.6, 0), 0), ('case_back', B0 + 84, 14, (-0.6, 0, 0), 0), ('case_floor', B0 + 86, 14, (0, 0, -0.6), 0),
         ('case_top', B0 + 88, 14, (0, 0, 0.6), 0), ('CASE_FRAME', B0 + 90, 16, (0, 0, 0.9), 0.3),
         ('case_led_strip', B0 + 96, 12, (0.6, 0, 0), 0), ('GLASS_SIDE', B0 + 100, 16, (0, -0.8, 0), 0), ('GLASS_FRONT', B0 + 104, 16, (0.8, 0, 0), 0)]
LOCAL_OFFSETS = {'CPU': (0, 0, 0.18), 'RAM0': (0, 0, 0.2), 'RAM1': (0, 0, 0.22), 'PUMP': (0, 0, 0.25)}   # in MB space (towards the viewer)
GPU_IN = (B0 + 60, 18)
POWER_ON = B0 + 125            # fans + LEDs on in the build
SPIN_START, SPIN_LEN = B0 + 140, 70

def build_matrix(key, f):
    k = [b for b in BUILD if b[0] == key][0]; _, s, d, off, spin = k
    t = whizz(seg(f, s, s + d))
    m1 = finals[key]
    if key in LOCAL_OFFSETS:
        o = Vector(LOCAL_OFFSETS[key]) * (1 - t)
        return m1 @ Matrix.Translation(o)
    o = Vector(off) * (1 - t)
    rot = Quaternion((0.3, 1, 0.2), spin * (1 - t))
    l1, r1, s1 = m1.decompose()
    return Matrix.LocRotScale(l1 + o, rot @ r1, s1)

def build_visible(key, f):
    return f >= [b for b in BUILD if b[0] == key][0][1]

spin_angle = {r: 0.0 for r in SPIN}
gpu_rotors = [r for r in SPIN if r.name.startswith('gpu_')]
cam_curve = []
for f in range(1, N + 1):
    sc.frame_set(f)
    # ---- GPU
    if f <= 40:
        M = lerp_m(ENTER, SHOW, whizz(seg(f, 1, 40)))
    elif f <= 60:
        M = SHOW
    elif f <= 100:
        M = lerp_m(SHOW, SIDE, whizz(seg(f, 60, 100)))
    elif f <= 120:
        M = SIDE
    elif f <= 150:
        M = lerp_m(SIDE, FACE, whizz(seg(f, 120, 150)))
    elif f <= 200:
        M = FACE
    elif f <= 230:
        M = lerp_m(FACE, SHOW, whizz(seg(f, 200, 230)))
    elif f <= 285:
        M = lerp_m(SHOW, SHOW @ Matrix.Rotation(math.radians(10), 4, 'Y'), smooth(seg(f, 230, 285)))
    elif f <= GPU_IN[0]:
        M = lerp_m(SHOW @ Matrix.Rotation(math.radians(10), 4, 'Y'), OFFSTAGE, whizz(seg(f, 285, 305)))
    else:
        M = lerp_m(OFFSTAGE, GPU_FINAL, whizz(seg(f, GPU_IN[0], GPU_IN[0] + GPU_IN[1])))
    GPU.matrix_basis = M
    GPU.keyframe_insert('location'); GPU.keyframe_insert('rotation_euler')
    # exploded view layers
    e_out = whizz(seg(f, 62, 100)); e_in = whizz(seg(f, 200, 228)); clear = whizz(seg(f, 120, 150)) - whizz(seg(f, 185, 205))
    for g, rest in rest_groups.items():
        ex = Vector(EXPLODE[g]) * (e_out - e_in if f < 228 else 0.0)
        cl = Vector(CLEAR[g]) - Vector(EXPLODE[g])
        g.matrix_basis = rest @ Matrix.Translation(ex + cl * max(0.0, clear) * (1 if f < 228 else 0))
        g.keyframe_insert('location')
    # ---- build parts
    for key, o in ANIM.items():
        if build_visible(key, f):
            o.matrix_basis = build_matrix(key, f)
            hide = False
        else:
            hide = True
            o.matrix_basis = build_matrix(key, [b for b in BUILD if b[0] == key][0][1])
        o.keyframe_insert('location'); o.keyframe_insert('rotation_euler')
        for ob in [o] + list(o.children_recursive):
            ob.hide_render = hide; ob.keyframe_insert('hide_render')
    # AIO tubes follow the pump and the radiator
    pump_w = (PC.matrix_world @ MB.matrix_basis @ ANIM['PUMP'].matrix_basis).translation
    rad_w = (PC.matrix_world @ ANIM['RAD'].matrix_basis).translation
    # ---- fans and LEDs
    t = f / FPS
    for rotor in SPIN:
        on = 260 if rotor in gpu_rotors else POWER_ON
        w = 0.0 if f < on else (0.37 * 2 * math.pi) * (1 - math.exp(-((f - on) / FPS) / 0.4))
        spin_angle[rotor] += w
        rotor.rotation_euler = (0, 0, spin_angle[rotor]); rotor.keyframe_insert('rotation_euler')
    for m in LED_MATS + [M_GPU_LED]:
        on = 262 if m is M_GPU_LED else POWER_ON
        s = 8.0 * smooth(seg(f, on, on + 15))
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = s
        m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].keyframe_insert('default_value')
    # VRAM light sweep
    sw = smooth(seg(f, 150, 195))
    vr = GPU.matrix_world @ g_pcb.matrix_basis @ Vector((dx + lerp(-0.07, 0.07, sw), 0.004, 0.02))
    SWEEP.location = vr + (CAM.location - vr).normalized() * 0.12 + Vector((0, 0, 0.05))
    SWEEP.rotation_euler = (vr - SWEEP.location).to_track_quat('-Z', 'Y').to_euler()
    SWEEP.data.energy = 0.8 * math.sin(math.pi * min(1, max(0, seg(f, 145, 200))))
    SWEEP.keyframe_insert('location'); SWEEP.keyframe_insert('rotation_euler'); SWEEP.data.keyframe_insert('energy')
    # ---- the final turn (whole PC about Z)
    if f >= SPIN_START:
        a = 2 * math.pi * whizz(seg(f, SPIN_START, SPIN_START + SPIN_LEN)) * 0.0 + 2 * math.pi * smooth(seg(f, SPIN_START, SPIN_START + SPIN_LEN))
        PC.rotation_euler = (0, 0, a)
    else:
        PC.rotation_euler = (0, 0, 0)
    PC.keyframe_insert('rotation_euler')
    # ---- camera: close on the GPU, in on the VRAM, back out for the build
    gpu_c = GPU.matrix_world.translation
    vram_c = GPU.matrix_world @ g_pcb.matrix_basis @ Vector((dx, 0.004, -0.02))
    d_gpu, d_vram, d_build = 0.62, 0.30, 1.32
    if f <= 120:
        dist, tgt = d_gpu, gpu_c
    elif f <= 160:
        k = whizz(seg(f, 120, 160)); dist, tgt = lerp(d_gpu, d_vram, k), gpu_c.lerp(vram_c, k)
    elif f <= 200:
        dist, tgt = d_vram, vram_c
    elif f <= 230:
        k = whizz(seg(f, 200, 230)); dist, tgt = lerp(d_vram, d_gpu, k), vram_c.lerp(gpu_c, k)
    elif f <= 285:
        dist, tgt = d_gpu, gpu_c
    else:
        k = whizz(seg(f, 285, 320)); dist, tgt = lerp(d_gpu, d_build, k), SHOW_POS.lerp(CENTER + Vector((0, 0, 0.0)), k)
    CAM.location = tgt + VIEW_DIR * dist
    CAM.rotation_euler = look(CAM.location, tgt)
    CAM.keyframe_insert('location'); CAM.keyframe_insert('rotation_euler')
    FOCUS.location = tgt; FOCUS.keyframe_insert('location')
    cam_d.dof.aperture_fstop = 2.8 if 150 <= f <= 200 else 5.6
    cam_d.dof.keyframe_insert('aperture_fstop')

# tubes: static spline from the pump to the radiator inlet (both are final at the end of the build)
for k, o in enumerate(TUBES):
    sp = o.data.splines.new('BEZIER'); sp.bezier_points.add(2)
    p0 = MB.matrix_basis @ Vector((SOCK[0] + 0.02, SOCK[1] - 0.012 + k * 0.024, 0.03))
    p2 = finals['RAD'] @ Vector((0.15, -0.02 + k * 0.04, -0.016))
    p1 = (p0 + p2) / 2 + Vector((0.05, -0.06, 0.02))
    for p, co in zip(sp.bezier_points, (p0, p1, p2)):
        p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    o.hide_render = True; o.keyframe_insert('hide_render', frame=1)
    o.hide_render = False; o.keyframe_insert('hide_render', frame=B0 + 62)
for fc_owner in [o for o in bpy.data.objects if o.animation_data and o.animation_data.action]:
    pass
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print('BUILT', OUT, 'objects', len(bpy.data.objects))
