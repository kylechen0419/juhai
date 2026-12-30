"""The hangar behind the machine on the first pages. python blender/hangar.py <assets dir> <door.png> <out dir> <left|right|glow> [scale] [samples]
Seen from exactly where the game stands, on a plane 1600 x 330 at y = 0; everything lies between 0 and 150 behind it. Lit three times in white, once from each side and once by its own lamps: the game gives every light its colour.
People are seven high: beside them the machine is as large as it is meant to be."""
import bpy, sys, math, random
TX, DOOR, OUT, WHICH = sys.argv[1:5]; K = float(sys.argv[5]) if len(sys.argv) > 5 else 1; SMP = int(sys.argv[6]) if len(sys.argv) > 6 else 96; R = random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; WALL = 150
def img(f, data=False): i = bpy.data.images.load(f); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def mat(name, c, rough=.5, metal=0., tex=None, size=80, bump=.4, dirt=.5, emit=0, nrm=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; p = N['Principled BSDF']; tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L.new(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = (1 / size,) * 3
    if emit: p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = emit; return m
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; L.new(mp.outputs[0], n.inputs[0]); r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .72; d = 1 - dirt; r.color_ramp.elements[0].color = (*[x * d for x in c], 1); r.color_ramp.elements[1].color = (*c, 1); L.new(n.outputs[0], r.inputs[0]); src = r.outputs[0]
    if tex:
        t = N.new('ShaderNodeTexImage'); t.image = img(f'{TX}/{tex}'); t.projection = 'BOX'; t.projection_blend = .2; L.new(mp.outputs[0], t.inputs[0]); q = N.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; q.inputs[0].default_value = .85; L.new(src, q.inputs[6]); g = N.new('ShaderNodeBrightContrast'); g.inputs[1].default_value = .35; L.new(t.outputs[0], g.inputs[0]); L.new(g.outputs[0], q.inputs[7]); src = q.outputs[2]
    L.new(src, p.inputs['Base Color']); p.inputs['Metallic'].default_value = metal; mr = N.new('ShaderNodeMapRange'); mr.inputs[3].default_value = max(.05, rough - .18); mr.inputs[4].default_value = min(1, rough + .2); L.new(n.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], p.inputs['Roughness']); b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = 1.2; L.new(n.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal']); return m
M = dict(conc=mat('conc', (.30, .32, .34), .75, size=70, bump=.45), wall=mat('wall', (.36, .40, .44), .55, .15, size=120, dirt=.4), dark=mat('dark', (.075, .085, .10), .5, .3), steel=mat('steel', (.48, .51, .55), .34, .85, size=50, dirt=.45), white=mat('white', (.72, .75, .78), .42, .1, size=50, dirt=.3), org=mat('org', (.80, .30, .02), .42, .1, size=40, dirt=.4), yel=mat('yel', (.85, .52, .02), .42, .1, size=40, dirt=.4), red=mat('red', (.62, .05, .02), .4, .1, size=30), blue=mat('blue', (.04, .16, .34), .45, .1, size=30), rubber=mat('rubber', (.03, .03, .034), .7, 0, size=10), vest=mat('vest', (.95, .30, .02), .8), skin=mat('skin', (.12, .14, .18), .8), hat=mat('hat', (.9, .9, .88), .4), lampw=mat('lampw', (1, .97, .92), emit=34 if WHICH == 'glow' else .4), scr=mat('scr', (.25, .9, 1), emit=7 if WHICH == 'glow' else .2), bea=mat('bea', (1, .32, .03), emit=26 if WHICH == 'glow' else .2))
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
def bar(p, q, r, m='steel'):
    "a straight member of square steel"
    from mathutils import Vector as V
    p, q = V(p), V(q); v = q - p; o = box(0, 0, 0, r, r, v.length, m, .15); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = v.to_track_quat('Z', 'Y'); o.location = (p + q) / 2; return o
# ---- floor, wall with its ribs
box(0, 60, -2, 2200, 420, 4, 'conc', .1); box(0, WALL + 14, 240, 2200, 10, 500, 'wall', .1)
for x in range(-960, 961, 80):
    if abs(x) > 300: box(x, WALL + 4, 240, 12, 14, 500, 'steel', 1); box(x + 40, WALL + 7, 118, 58, 3, 92, 'wall', 1.4); box(x + 40, WALL + 7, 228, 58, 3, 92, 'wall', 1.4)
# ---- the blast door: two leaves that meet in a slanting step, stencilled
im = M['wall'].copy(); N, L = im.node_tree.nodes, im.node_tree.links; p = N['Principled BSDF']; g = N.new('ShaderNodeNewGeometry'); sx = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sx.inputs[0]); cb = N.new('ShaderNodeCombineXYZ')
for i, (o, k, a) in enumerate((('X', 1 / 600, .5), ('Z', 1 / 260, -.02))): q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = k; q.inputs[2].default_value = a; L.new(sx.outputs[o], q.inputs[0]); L.new(q.outputs[0], cb.inputs[i])
t = N.new('ShaderNodeTexImage'); t.image = img(DOOR); t.extension = 'CLIP'; L.new(cb.outputs[0], t.inputs[0]); old = p.inputs['Base Color'].links[0].from_socket; mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(t.outputs[1], mx.inputs[0]); L.new(old, mx.inputs[6]); L.new(t.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], p.inputs['Base Color'])
def leaf(P, y, th): n = len(P); V = [(x, y, z) for x, z in P] + [(x, y + th, z) for x, z in P]; F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]; return bev(add(mesh(V, F), im), 1.6, 3)
for x0, x1 in ((-300, -202), (-198, -102), (-98, None)): leaf([(x0, 5), (x0, 265), (x1 or 26, 265)] + ([(x1, 5)] if x1 else [(26, 170), (-26, 118), (-26, 5)]), WALL - 2, 12)
for x0, x1 in ((None, 98), (102, 198), (202, 300)): leaf(([(x0, 5), (x0, 265)] if x0 else [(-22, 5), (-22, 116), (30, 168), (30, 265)]) + [(x1, 265), (x1, 5)], WALL - 2, 12)
for x in (-150, 150):
    for z in (60, 130, 205): box(x, WALL - 5, z, 84, 5, 7, 'steel', 1.2)
for s in (-1, 1): box(s * 312, WALL - 8, 150, 24, 34, 300, 'steel', 2); box(s * 312, WALL - 26, 24, 26, 4, 48, 'yel', 1); [box(s * 312, WALL - 28.4, 6 + i * 12, 26, .8, 5, 'dark', .1) for i in range(4)]
box(0, WALL - 8, 284, 660, 34, 34, 'steel', 3); [lathe([(6, 0), (6, 5), (5, 8), (2, 10)], 'bea', (x, WALL - 26, 284), (math.pi / 2, 0, 0), 20) for x in (-280, 280)]
# ---- people
def man(x, y, z=0, s=1, arm=0):
    lathe([(.1, 0), (.95, .1), (1., 2.4), (.8, 3.4)], 'skin', (x - .7 * s, y, z), n=10); lathe([(.1, 0), (.95, .1), (1., 2.4), (.8, 3.4)], 'skin', (x + .7 * s, y, z), n=10); lathe([(1.2, 0), (1.7, .5), (1.8, 2.2), (1.1, 2.9), (.5, 3)], 'vest', (x, y, z + 3), n=14); lathe([(.1, 0), (.8, .2), (.9, 1), (.3, 1.7)], 'skin', (x, y, z + 5.9), n=12); lathe([(1.35, 0), (1.3, .5), (.8, 1.1), (.1, 1.3)], 'hat', (x, y, z + 6.7), n=14); pipe([(x + 1.7 * s, y, z + 5.4), (x + 2.6 * s, y - .8, z + 4.3 + arm), (x + 3.2 * s, y - 1.6, z + 4.6 + 2 * arm)], .42, 'vest'); pipe([(x - 1.7 * s, y, z + 5.4), (x - 2.2 * s, y - .3, z + 4), (x - 1.8 * s, y - 1.2, z + 3)], .42, 'vest')
# ---- the gantries on both sides: towers, three decks, rails, stairs, arms that reach for the machine
def rail(x0, x1, y, z):
    for h in (5, 9): pipe([(x0, y, z + h), (x1, y, z + h)], .45, 'yel')
    n = max(1, int(abs(x1 - x0) / 14)); [pipe([(x0 + (x1 - x0) * i / n, y, z), (x0 + (x1 - x0) * i / n, y, z + 9)], .45, 'yel') for i in range(n + 1)]
def gantry(s):
    a, b = s * 205, s * 385
    for x in (a, (a + b) / 2, b):
        for y in (46, 100): box(x, y, 150, 9, 9, 300, 'org', .8); box(x, y, 3, 18, 18, 6, 'dark', 1)
    for k, z in enumerate((62, 126, 190)):
        x0, x1 = a - s * (34 - 9 * k), b + s * 14; c, w = (x0 + x1) / 2, abs(x1 - x0); box(c, 73, z, w, 66, 3.4, 'steel', .5); box(c, 39.6, z - 1.4, w, 2.4, 8, 'yel', .4); [box(c - w / 2 + 6 + i * 12, 38.2, z - 1.4, 6, .5, 8, 'dark', .1).__setattr__('rotation_euler', (0, .5, 0)) for i in range(int(w / 12))]; rail(x0, x1, 41, z + 1.7); rail(x0, x0 + s, 104, z + 1.7)
        for x in range(int(min(a, b)), int(max(a, b)), 30): box(x + 12, 56, z - 6, 14, 3, 2.2, 'lampw', .4)
    for z0, z1 in ((6, 62), (62, 126), (126, 190), (190, 296)):
        for x0, x1 in ((a, (a + b) / 2), ((a + b) / 2, b)): bar((x0, 100, z0), (x1, 100, z1), 3.2, 'org'); bar((x1, 100, z0), (x0, 100, z1), 3.2, 'org')
    for i in range(3):   # stairs
        z = (0, 62, 126)[i]; h = (62, 64, 64)[i]; x0, x1 = b + s * 22, b + s * 80
        if i % 2: x0, x1 = x1, x0
        for y in (60, 82): bar((x0, y, z), (x1, y, z + h), 3, 'org'); pipe([(x0, y, z + 9), (x1, y, z + h + 9)], .5, 'yel')
        [box(x0 + (x1 - x0) * j / 12, 71, z + h * j / 12, 7, 22, 1, 'steel', .2) for j in range(1, 12)]; box((x1 if not i % 2 else x1) , 71, z + h, 22, 40, 2.4, 'steel', .4)
    # arms
    for z, r in ((150, 40), (92, 30)):
        x = a - s * 14; box(x, 66, z, 22, 22, 18, 'white', 3); lathe([(8, -13), (8, 13)], 'dark', (x - s * 10, 66, z), (math.pi / 2, 0, 0), 24); bar((x - s * 10, 62, z), (x - s * (10 + r), 58, z + 16), 9, 'white'); lathe([(6, -8), (6, 8)], 'dark', (x - s * (10 + r), 58, z + 16), (math.pi / 2, 0, 0), 24); bar((x - s * (10 + r), 58, z + 16), (x - s * (24 + r), 54, z - 4), 6, 'white'); box(x - s * (25 + r), 54, z - 8, 8, 8, 8, 'org', 1); pipe([(x, 60, z + 9), (x - s * r * .5, 50, z + 26), (x - s * (10 + r), 54, z + 20)], 1, 'rubber')
    box(a + s * 60, 62, 80, 34, 12, 32, 'dark', 1.5); box(a + s * 60, 55.4, 86, 28, .6, 14, 'scr', .3); man(a + s * 34, 52, 64, s, .5); man(a + s * 96, 50, 128, -s); man(a + s * 20, 50, 192, -s, .9)
    for i in range(6): x = a + s * R.uniform(0, 170); pipe([(x, 96, 296), (x + 8, 92, R.uniform(205, 250)), (x + s * 30, 96, 296)], R.uniform(.8, 1.6), 'rubber')
gantry(-1); gantry(1)
# ---- overhead: trusses, crane, floodlights
for y in (20, 96):
    for z in (300, 326): box(0, y, z, 1700, 7, 7, 'steel', .6)
    for x in range(-840, 840, 40): bar((x, y, 300), (x + 20, y, 326), 3, 'steel'); bar((x + 20, y, 326), (x + 40, y, 300), 3, 'steel')
box(-96, 58, 300, 46, 60, 20, 'yel', 3); [pipe([(-96 + d, 58, 292), (-96 + d, 58, 246)], .7, 'rubber') for d in (-6, 6)]; box(-96, 58, 240, 24, 12, 14, 'yel', 2); pipe([(-96, 58, 234), (-96, 58, 222), (-88, 58, 216), (-96, 58, 211), (-103, 58, 217)], 2.2, 'steel')
for x in (-470, -330, -30, 90, 330, 470):
    box(x, 24, 290, 52, 12, 18, 'dark', 1.6); [box(x - 17 + i * 17, 17.6, 290, 13, 1, 13, 'lampw', .6) for i in range(3)]
# ---- on the ground: containers, carts, drums, cable, people
def cont(x, y, w, h, m, z=0): box(x, y, z + h / 2, w, 34, h, m, 1.4); [box(x - w / 2 + 5 + i * 7, y - 17.6, z + h / 2, 3, 1.6, h - 8, m, .4) for i in range(int((w - 6) / 7))]
cont(-520, 88, 96, 40, 'blue'); cont(-508, 88, 82, 40, 'white', 40); cont(-610, 70, 60, 40, 'org'); cont(520, 90, 92, 40, 'org'); cont(536, 90, 74, 40, 'blue', 40); cont(622, 74, 66, 40, 'white')
def cart(x, y, m): box(x, y, 9, 34, 15, 5, m, .8); box(x + 12, y, 17, 9, 14, 12, 'dark', 1); box(x + 12, y - 7.4, 19, 6, .5, 5, 'scr', .2); [lathe([(3.4, -1.4), (3.6, 0), (3.4, 1.4)], 'rubber', (x + d, y - 8, 3.6), (math.pi / 2, 0, 0), 18) for d in (-11, 11)]; [lathe([(3, 0), (3, 9), (2, 11)], 'red', (x - 11 + i * 7, y, 11.5), n=16) for i in range(3)]
cart(-150, 30, 'yel'); cart(168, 36, 'org'); man(-124, 28, 0, 1, .6); man(-172, 34, 0, -1); man(140, 30, 0, -1, .4); man(-420, 40, 0, 1); man(440, 34, 0, -1, .8); man(90, 100, 0, 1); man(60, 104, 0, -1)
for x, y in ((-250, 26), (-232, 30), (262, 28), (460, 60), (478, 66), (-460, 44)): lathe([(8, 0), (8.3, .6), (8, 1), (8, 9), (8.5, 9.6), (8, 10), (8, 23), (7.2, 24), (.1, 23.6)], ('red', 'yel', 'blue')[int(abs(x)) % 3], (x, y, 0), n=28)
for i in range(7): x = R.uniform(-330, 330); pipe([(x, 60, .8), (x + 20, R.uniform(14, 40), .8), (x + 60, R.uniform(14, 40), .8), (x + 110, 70, .8)], 1.1, 'rubber')
# ---- light
def area(loc, to, e, sx, sy=None):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy or sx; o = bpy.data.objects.new('l', l); col.objects.link(o); o.location = loc; from mathutils import Vector as V; o.rotation_euler = (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
W = bpy.data.worlds.new('w'); sc.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
if WHICH != 'glow':
    s = -1 if WHICH == 'left' else 1; area((s * 330, -170, 280), (s * 210, 110, 90), 1.7e6, 110, 150); area((s * 640, -60, 300), (s * 520, 110, 70), 9e5, 90); area((s * 130, -40, 322), (s * 100, 150, 120), 4.6e5, 90, 40); area((s * 420, 60, 320), (s * 330, 100, 60), 2e5, 260, 20)
# ---- seen from where the game stands
cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); col.objects.link(co); sc.camera = co; D = 470; co.location = (0, -D, 34); co.rotation_euler = (math.pi / 2, 0, 0); cd.sensor_width = 36; cd.lens = 36 * D / 1600; cd.shift_y = (165 - 34) / 1600; cd.clip_end = 6000
r = sc.render; r.engine = 'CYCLES'; r.resolution_x = int(3200 * K); r.resolution_y = int(660 * K); sc.cycles.samples = SMP; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.cycles.max_bounces = 5; sc.cycles.use_adaptive_sampling = True; sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; r.image_settings.file_format = 'OPEN_EXR' if 0 else 'PNG'; r.image_settings.color_depth = '16'; r.threads_mode = 'FIXED'; r.threads = 4; r.filepath = f'{OUT}/g_{WHICH}.png'; bpy.ops.render.render(write_still=True); print('OK', WHICH)
