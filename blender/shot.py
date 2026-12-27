"""python shot.py <file.blend> <texdir> <out.png> <view>  - hero renders"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero import *
f, tex, out, v = sys.argv[1:5]; bpy.ops.wm.open_mainfile(filepath=f); textured(tex)
for n, s in (('glow', 7), ('fire', 9), ('lamp', 8)):
    if n in bpy.data.materials: next(x for x in bpy.data.materials[n].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = s

def pose(**k):
    for n, r in k.items(): bpy.data.objects[n].rotation_euler = [math.radians(a) for a in r]
pose(pelvis=(6, 0, 4), torso=(13, 0, -8), head=(-9, 0, 6), thighL=(-30, 0, 0), shinL=(24, 0, 0), footL=(0, 0, 0), thighR=(12, 0, 0), shinR=(16, 0, 0), footR=(-22, 0, 0),
     uarmL=(2, -13, 0), farmL=(-24, 0, 0), handL=(-8, 0, 0), uarmR=(-34, 13, 0), farmR=(-30, 0, 0), handR=(-6, 0, 0))
if v == 'hero': pose(pelvis=(2, 0, 10), torso=(3, 0, -14), head=(2, 0, 12), thighL=(-14, -9, 0), shinL=(16, 0, 0), footL=(-4, 0, 0), thighR=(7, 11, 0), shinR=(7, 0, 0), footR=(-16, 0, 0),
     uarmL=(10, -17, 0), farmL=(-20, 0, 0), handL=(-6, 0, 0), uarmR=(-20, 20, 0), farmR=(-52, 0, 0), handR=(-14, 0, 0))
HZ = (.93, .43, .17); r = random.Random(4)
def hazy(name, col, dens):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; b = next(x for x in N if x.type == 'BSDF_PRINCIPLED'); o = next(x for x in N if x.type == 'OUTPUT_MATERIAL')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .95; e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = (*HZ, 1); e.inputs[1].default_value = .62; mx = N.new('ShaderNodeMixShader'); cd = N.new('ShaderNodeCameraData')
    q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = -dens; L.new(cd.outputs['View Distance'], q.inputs[0]); x = N.new('ShaderNodeMath'); x.operation = 'EXPONENT'; L.new(q.outputs[0], x.inputs[0]); L.new(x.outputs[0], mx.inputs[0]); L.new(e.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs['Surface']); return m
def ob(me, m): o = bpy.data.objects.new('o', me); me.materials.append(m); bpy.context.collection.objects.link(o); return o
sand, rock = hazy('sand', (.42, .23, .12), .0011), hazy('mesa', (.3, .15, .09), .0012)
N = 200; H = lambda x, y: 5 * math.sin(x * .012 + 1.6 * math.sin(y * .011)) * math.cos(y * .014) + .5 * math.sin(x * .16 + 2 * math.sin(y * .05)) + .22 * math.sin(y * .4 + x * .1) - 1
sp = lambda i: (abs(i / N * 2 - 1) ** 1.8) * (1 if i > N / 2 else -1) * 1800
me = bpy.data.meshes.new('g'); me.from_pydata([(sp(i), sp(j) - 100, H(sp(i), sp(j) - 100)) for j in range(N + 1) for i in range(N + 1)], [], [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(N) for i in range(N)]); me.shade_smooth(); ob(me, sand)
for i in range(16):
    a = r.uniform(.9, 2.3); d = r.uniform(600, 1500); h = r.uniform(60, 190); w = r.uniform(60, 170); me = bpy.data.meshes.new('m'); n = 26
    R = [(1.25, 0), (1.05, .35), (.95, .38), (.9, .8), (.84, .82), (.8, 1)]; J = [r.uniform(.75, 1.2) for _ in range(n)]
    me.from_pydata([(math.cos(a) * d + math.cos(t / n * 6.283) * w * q * J[t], math.sin(a) * d + math.sin(t / n * 6.283) * w * q * J[t], z * h - 5) for q, z in R for t in range(n)], [], [(k * n + t, k * n + (t + 1) % n, (k + 1) * n + (t + 1) % n, (k + 1) * n + t) for k in range(5) for t in range(n)] + [list(range(5 * n, 6 * n))]); ob(me, rock)
lamp = material('lamp'); cl = hazy('tent', (.4, .1, .07), .0005); dk = hazy('man', (.05, .04, .04), .0005)
for x, y, s in ((-36, -78, 1), (-46, -70, 1.2), (-30, -92, .8), (36, -62, 1), (46, -52, 1.3), (-58, -86, 1), (30, -96, .7)):     # camp, people for scale
    z = H(x, y); me = bpy.data.meshes.new('t'); w = 3 * s; me.from_pydata([(x - w, y - w, z - .5), (x + w, y - w, z - .5), (x + w, y + w, z - .5), (x - w, y + w, z - .5), (x, y - w, z + 3.6 * s), (x, y + w, z + 3.6 * s)], [], [(0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5)]); ob(me, cl); bpy.ops.mesh.primitive_cube_add(size=.6, location=(x, y - w - .3, z + 1.6)); bpy.context.object.data.materials.append(lamp)
for x, y in ((-24, -96), (-22.6, -97), (-20, -93), (20, -88), (22, -90), (-6, -112), (-4.4, -113)): bpy.ops.mesh.primitive_cylinder_add(radius=.32, depth=1.8, location=(x, y, H(x, y) + .9)); bpy.context.object.data.materials.append(dk)
sc = bpy.context.scene; w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; bg = next(n for n in T.nodes if n.type == 'BACKGROUND')
tc = T.nodes.new('ShaderNodeTexCoord'); sx = T.nodes.new('ShaderNodeSeparateXYZ'); cr = T.nodes.new('ShaderNodeValToRGB'); T.links.new(tc.outputs['Generated'], sx.inputs[0]); T.links.new(sx.outputs[2], cr.inputs[0]); T.links.new(cr.outputs[0], bg.inputs[0])
e = cr.color_ramp.elements; e[0].position = 0; e[0].color = (*HZ, 1); e[1].position = .75; e[1].color = (.05, .1, .15, 1); q = e.new(.16); q.color = (.62, .27, .16, 1); q = e.new(.38); q.color = (.17, .17, .2, 1)
bg.inputs[1].default_value = .62
cam = {'hero': ((52, -178, 9), (1, 0, 62), (620, 860), 40), 'full': ((46, -205, 5), (2, 0, 62), (900, 1125), 34), 'head': ((34, -96, 72), (4, -12, 92), (960, 760), 40), 'back': ((-110, 190, 40), (0, 0, 66), (720, 900), 36)}[v]
sun = {'hero': (62, 0, -52), 'full': (74, 0, -62), 'head': (68, 0, -50), 'back': (66, 0, 120)}[v]
preview(out, cam[0], cam[1], cam[2], cam[3], int(sys.argv[5]) if len(sys.argv) > 5 else 24, sun=sun)
from PIL import Image, ImageFilter, ImageChops, ImageEnhance
im = Image.open(out).convert('RGB').filter(ImageFilter.MedianFilter(3) if len(sys.argv) < 6 else ImageFilter.SHARPEN); hi = im.point(lambda p: max(0, p - 170) * 2.2)
for rd in (5, 18, 50): im = ImageChops.screen(im, hi.filter(ImageFilter.GaussianBlur(rd)).point(lambda p: p * .5))
ImageEnhance.Contrast(im).enhance(1.12).save(out)
