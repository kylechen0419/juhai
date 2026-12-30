"""The garage behind the machine on the first pages. python blender/garage.py <assets dir> <mural.png> <out dir> <left|right|glow> [scale] [samples]
Seen from exactly where the game stands, on a plane 1600 x 330 at y = 0; everything lies between 0 and 70 behind it. Lit three times in white, once from each side and once by its own tubes: the game gives every light its colour."""
import bpy, sys, math, random
TX, MURAL, OUT, WHICH = sys.argv[1:5]; K = float(sys.argv[5]) if len(sys.argv) > 5 else 1; SMP = int(sys.argv[6]) if len(sys.argv) > 6 else 96; R = random.Random(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; WALL = 62
def img(f, data=False): i = bpy.data.images.load(f); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def mat(name, c, rough=.5, metal=0., tex=None, size=80, bump=.4, dirt=.5, emit=0, nrm=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = (1 / size,) * 3
    if emit: p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = emit; return m
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; L.new(mp.outputs[0], n.inputs[0]); r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .72; d = 1 - dirt; r.color_ramp.elements[0].color = (*[x * d for x in c], 1); r.color_ramp.elements[1].color = (*c, 1); L.new(n.outputs[0], r.inputs[0]); src = r.outputs[0]
    if tex:
        t = N.new('ShaderNodeTexImage'); t.image = img(f'{TX}/{tex}'); t.projection = 'BOX'; t.projection_blend = .2; L.new(mp.outputs[0], t.inputs[0]); q = N.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; q.inputs[0].default_value = .85; L.new(src, q.inputs[6]); g = N.new('ShaderNodeBrightContrast'); g.inputs[1].default_value = .35; L.new(t.outputs[0], g.inputs[0]); L.new(g.outputs[0], q.inputs[7]); src = q.outputs[2]
    L.new(src, p.inputs['Base Color']); p.inputs['Metallic'].default_value = metal; mr = N.new('ShaderNodeMapRange'); mr.inputs[3].default_value = max(.05, rough - .18); mr.inputs[4].default_value = min(1, rough + .2); L.new(n.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], p.inputs['Roughness']); b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = 1.2; L.new(n.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal']); return m
M = dict(conc=mat('conc', (.34, .33, .33), .8, tex='wallc.jpg' if 0 else None, size=60, bump=.55), dark=mat('dark', (.10, .10, .115), .55, .2), steel=mat('steel', (.42, .43, .45), .38, .9, size=40, dirt=.62), rust=mat('rust', (.30, .15, .08), .7, .4, size=22, dirt=.7), red=mat('red', (.55, .04, .05), .4, .1, size=30), blue=mat('blue', (.03, .16, .5), .4, .1, size=30), yel=mat('yel', (.75, .46, .03), .42, .1, size=30), white=mat('white', (.72, .70, .66), .5, 0, size=30), wood=mat('wood', (.36, .21, .11), .7, 0, size=14, dirt=.6), rubber=mat('rubber', (.03, .03, .033), .75, 0, size=10), cap=mat('cap', (.8, .06, .3), .35), teal=mat('teal', (.02, .5, .48), .4, .1), tube=mat('tube', (1, 1, 1), emit=11 if WHICH == 'glow' else .0001))
def add(me, m, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    me.materials.append(M[m] if isinstance(m, str) else m); o = bpy.data.objects.new('o', me); o.location = loc; o.rotation_euler = rot; col.objects.link(o)
    if smooth:
        for q in me.polygons: q.use_smooth = True
    return o
def mesh(V, F): me = bpy.data.meshes.new('m'); me.from_pydata(V, [], F); me.update(); return me
def bev(o, w, n=2): b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = n; b.limit_method = 'ANGLE'; return o
def box(x, y, z, a, b, c, m, bv=.5, rot=0): V = [(sx * a / 2, sy * b / 2, sz * c / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]; return bev(add(mesh(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]), m, (x, y, z), (0, 0, rot)), bv)
def lathe(P, m, loc, rot=(0, 0, 0), n=40):
    V = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in P for i in range(n)]; F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(P) - 1) for i in range(n)]; F += [tuple(range(n))[::-1], tuple((len(P) - 1) * n + i for i in range(n))]; o = add(mesh(V, F), m, loc, rot, True); e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = .6; return o
def pipe(P, r, m):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 5; s = c.splines.new('BEZIER'); s.bezier_points.add(len(P) - 1)
    for q, p in zip(s.bezier_points, P): q.co = p; q.handle_left_type = q.handle_right_type = 'AUTO'
    c.materials.append(M[m]); o = bpy.data.objects.new('c', c); col.objects.link(o); return o
# ---- floor, wall, three shutters in frames of steel
box(0, 40, -2, 1900, 240, 4, 'conc', .1); box(0, WALL + 14, 200, 1900, 10, 420, 'conc', .1)
PW, PH = 520, 236                     # one shutter
def shutter(cx):
    V, F, n = [], [], 0; st = 9.2
    prof = [(0, 0), (1.2, 1.4), (3.6, 2.2), (6.2, 1.6), (7.8, .2), (8.6, -.3)]
    for k in range(int(PH / st)):
        for z, d in prof:
            for x in (-PW / 2, PW / 2): V.append((x, -d, k * st + z))
    for i in range(len(V) // 2 - 1): F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    m = M['steel'].copy(); N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); g = N.new('ShaderNodeNewGeometry'); L.new(g.outputs['Position'], mp.inputs[0]); mp.vector_type = 'POINT'; mp.inputs['Rotation'].default_value = (0, 0, 0); sx = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sx.inputs[0]); cx_ = N.new('ShaderNodeCombineXYZ')
    for i, (o, k, a) in enumerate((('X', 1 / 1640, .5), ('Z', 1 / 297, -.03))): q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = k; q.inputs[2].default_value = a; L.new(sx.outputs[o], q.inputs[0]); L.new(q.outputs[0], cx_.inputs[i])
    t = N.new('ShaderNodeTexImage'); t.image = img(MURAL); t.extension = 'CLIP'; L.new(cx_.outputs[0], t.inputs[0]); old = p.inputs['Base Color'].links[0].from_socket; mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(t.outputs[1], mx.inputs[0]); L.new(old, mx.inputs[6]); L.new(t.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], p.inputs['Base Color']); q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = -.85; q.inputs[2].default_value = .85; L.new(t.outputs[1], q.inputs[0]); L.new(q.outputs[0], p.inputs['Metallic'])
    add(mesh(V, F), m, (cx, WALL + 6, 4), smooth=True); box(cx, WALL + 3, 4, PW, 7, 7, 'dark'); box(cx, WALL, PH + 22, PW + 26, 26, 44, 'steel', 2)
    for s in (-1, 1): box(cx + s * (PW / 2 + 4), WALL + 2, PH / 2, 10, 12, PH, 'dark')
    for i in range(9): lathe([(1.5, 0), (1.5, 1.2), (.4, 1.6)], 'dark', (cx - PW / 2 + 20 + i * (PW - 40) / 8, WALL - 13.4, PH + 38), (math.pi / 2, 0, 0), 12)
for c in (-560, 0, 560): shutter(c)
for x in (-280, 280):
    box(x, WALL - 2, 170, 34, 26, 340, 'conc', 2); box(x, WALL - 16, 16, 38, 6, 32, 'yel', 1)
    for i in range(4): o = box(x - 15 + i * 10, WALL - 19.2, 16, 4.6, .5, 31, 'dark', .1); o.rotation_euler = (0, .42, 0)
    pipe([(x - 9, WALL - 20, 330), (x - 9, WALL - 20, 200), (x - 9, WALL - 20, 122)], 2.6, 'steel'); box(x - 9, WALL - 20, 108, 17, 9, 25, 'dark', 1.4); box(x - 9, WALL - 25, 112, 5, 2, 8, 'red', .6)
    for z in (150, 210, 270): box(x - 9, WALL - 18, z, 9, 6, 3, 'dark', .4)
# ---- under the roof: ducts, cable trays, a fan
lathe([(19, -760), (19, 760)], 'steel', (0, WALL - 24, 312), (0, math.pi / 2, 0)); [lathe([(21, -2), (21, 2)], 'steel', (x, WALL - 24, 312), (0, math.pi / 2, 0)) for x in range(-740, 760, 74)]
for i, (z, r, m) in enumerate(((286, 3.4, 'red'), (278, 2.2, 'steel'), (292, 2., 'teal'))): pipe([(-800, WALL - 22 - i, z), (-120, WALL - 22 - i, z - 1), (420, WALL - 22 - i, z + .5), (800, WALL - 22 - i, z)], r, m)
for i in range(11): x = R.uniform(-760, 760); l = R.uniform(90, 260); pipe([(x, WALL - 26, 290), (x + l * .5, WALL - 28, 290 - R.uniform(14, 44)), (x + l, WALL - 26, 288)], R.uniform(.7, 1.5), 'rubber')
for x in (-416, 404):
    box(x, WALL - 16, 268, 58, 8, 58, 'dark', 1.5); lathe([(25, 0), (25, 6), (22, 6), (22, 0)], 'steel', (x, WALL - 20, 268), (math.pi / 2, 0, 0)); [box(x + math.cos(a) * 11, WALL - 23, 268 + math.sin(a) * 11, 20, 1.2, 8, 'steel', .3).__setattr__('rotation_euler', (.5, -a, 0)) for a in [i * 2.094 + .4 for i in range(3)]]
# ---- tubes of light
def neon(P, r=1.7): pipe(P, r, 'tube')
for x in (-300, -260, 260, 300): neon([(x, WALL - 19, 30), (x, WALL - 19, 140), (x, WALL - 19, 250)], 1.5)
# ---- what stands about: drums, crates, tyres, paint, a ladder
def drum(x, y, m, z=0, tip=0): lathe([(17, 0), (17.6, .8), (17, 2), (17, 17), (18, 18), (17, 19), (17, 33), (18, 34), (17, 35), (17, 50), (17.8, 51), (17, 52), (15.8, 52), (15.8, 50.6), (.1, 50.6)], m, (x, y, z), (0, tip, R.uniform(0, 6)))
def can(x, y, m, s=1, z=0): lathe([(6.4 * s, 0), (6.6 * s, .5), (6.4 * s, 1), (6.4 * s, 13 * s), (6.8 * s, 13.6 * s), (6.2 * s, 14 * s), (5.6 * s, 13.4 * s), (.1, 13.3 * s)], 'steel', (x, y, z)); lathe([(6.5 * s, 2.4 * s), (6.5 * s, 11 * s)], m, (x, y, z)); pipe([(x - 6.5 * s, y, z + 12 * s), (x, y - 5 * s, z + 6 * s), (x + 6.5 * s, y, z + 12 * s)], .25, 'steel')
def spray(x, y, m, rot=0, z=0): e = (0, math.pi / 2, rot) if rot else (0, 0, 0); lathe([(2.4, 0), (2.4, 9.6), (2.2, 10.4), (1.2, 11.2), (1.2, 12), (1.9, 12), (1.9, 14.6), (.1, 14.6)], m, (x, y, z + (2.4 if rot else 0)), e, 20)
def crate(x, y, s, m='wood', z=0, r=0):
    c, q = math.cos(r), math.sin(r); box(x, y, z + s / 2, s * .92, s * .92, s * .92, 'dark', .2, r)
    for i in range(4): zz = z + s * (.13 + .245 * i); box(x, y, zz, s, s, s * .2, m, .5, r)
    for a in (-1, 1): box(x + (a * c * .44 + q * .5) * s, y + (a * q * .44 - c * .5) * s, z + s / 2, s * .11, s * .06, s, m, .4, r)
def tyre(x, y, z): lathe([(13, 0), (22, .6), (24, 3), (24, 9), (22, 11.4), (13, 12), (12, 9), (12, 3)], 'rubber', (x, y, z))
def ladder(x, y, h=150):
    for s in (-1, 1): pipe([(x + s * 17, y, 0), (x + s * 11, y + 20, h)], 1.7, 'yel'); pipe([(x + s * 17, y + 44, 0), (x + s * 11, y + 22, h)], 1.4, 'steel')
    for i in range(1, 9): t = i / 9; box(x, y + 20 * t, h * t, 34 - 12 * t, 7, 1.6, 'steel', .4)
    box(x, y + 20, h, 26, 17, 3, 'red', .8); can(x - 4, y + 19, 'cap', .8, h + 1.5)
drum(-700, 34, 'blue'); drum(-664, 26, 'rust'); drum(-682, 38, 'red', 52); crate(-600, 34, 48, r=.2); crate(-594, 34, 34, 'red', 48, -.1); [tyre(-520, 30, i * 12) for i in range(4)]; can(-470, 20, 'cap'); can(-452, 30, 'teal'); spray(-438, 14, 'yel'); spray(-428, 18, 'cap'); spray(-486, 10, 'teal', 1.1)
drum(-236, 36, 'yel'); drum(-200, 42, 'rust'); can(-172, 26, 'blue'); can(-158, 34, 'yel', .8); spray(-146, 18, 'red'); spray(-186, 12, 'blue', .4); can(-236, 36, 'red', 1, 52); ladder(-352, 8)
can(118, 34, 'yel'); can(134, 26, 'cap', 1.1); spray(150, 18, 'teal'); spray(158, 24, 'yel'); spray(104, 12, 'red', 2.2); crate(196, 36, 42, r=-.15); crate(238, 40, 34, 'blue', 0, .1); spray(190, 34, 'cap', 0, 42); spray(199, 36, 'blue', 0, 42); can(212, 40, 'teal', .8, 42)
ladder(346, 10, 172); drum(420, 38, 'red'); drum(456, 32, 'blue'); drum(438, 36, 'yel', 52); [tyre(530, 32, i * 12) for i in range(3)]; tyre(536, 28, 36); can(580, 22, 'yel'); can(596, 32, 'cap'); spray(612, 16, 'teal'); spray(562, 10, 'cap', .7); crate(668, 34, 52, r=.12); crate(664, 34, 36, 'yel', 52, .3); drum(730, 36, 'rust')
# ---- light
def area(loc, to, e, sx, sy=None):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy or sx; o = bpy.data.objects.new('l', l); col.objects.link(o); o.location = loc; from mathutils import Vector as V; o.rotation_euler = (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
W = bpy.data.worlds.new('w'); sc.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
if WHICH != 'glow':
    s = -1 if WHICH == 'left' else 1; area((s * 330, -150, 250), (s * 250, 60, 70), 1.25e6, 90, 160); area((s * 620, -70, 280), (s * 560, 60, 60), 6.5e5, 70); area((s * 150, -90, 300), (s * 110, 62, 150), 3e5, 60); area((s * 470, 20, 296), (s * 440, 60, 120), 9e4, 220, 14)
# ---- seen from where the game stands
cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); col.objects.link(co); sc.camera = co; D = 470; co.location = (0, -D, 34); co.rotation_euler = (math.pi / 2, 0, 0); cd.sensor_width = 36; cd.lens = 36 * D / 1600; cd.shift_y = (165 - 34) / 1600; cd.clip_end = 4000
r = sc.render; r.engine = 'CYCLES'; r.resolution_x = int(3200 * K); r.resolution_y = int(660 * K); sc.cycles.samples = SMP; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.cycles.max_bounces = 5; sc.cycles.use_adaptive_sampling = True; sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; r.image_settings.file_format = 'OPEN_EXR' if 0 else 'PNG'; r.image_settings.color_depth = '16'; r.threads_mode = 'FIXED'; r.threads = 4; r.filepath = f'{OUT}/g_{WHICH}.png'; bpy.ops.render.render(write_still=True); print('OK', WHICH)
