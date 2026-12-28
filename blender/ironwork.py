"""the interface as real metal: plates, bolts and letters, modelled and lit, then photographed straight on.  python3 ironwork.py <font dir> <out dir> <what,what..|all> [samples]"""
import bpy, sys, math, random
FD, OUT, WHAT = sys.argv[1], sys.argv[2], sys.argv[3]; SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 48
P = 100  # pixels to a unit
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = SPP; s.cycles.use_denoising = True; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.cycles.max_bounces = 5; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .065, .09, 1); return s
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links
    def n(k, **a):
        x = N.new(k)
        for i, v in a.items():
            if i.startswith('_'): x.inputs[int(i[1:])].default_value = v
            else: setattr(x, i, v)
        return x
    return m, n, L, N['Principled BSDF'], N
def metal(name, base=(.42, .45, .5), paint=None, rough=.34, wear=.5, seed=0, stripes=False):
    """bare or painted steel: brushed, scratched, dirty in the hollows; paint gone wherever an edge has been knocked"""
    m, n, L, b, N = nodes(name); co = n('ShaderNodeNewGeometry').outputs['Position']
    def noise(sc, st=(1, 1, 1), det=6, r=.6):
        mp = n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = st; mp.inputs['Location'].default_value = (seed * 7.1, seed * 3.3, 0); L.new(co, mp.inputs[0]); x = n('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = sc; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = r; L.new(mp.outputs[0], x.inputs[0]); return x.outputs[0]
    def ramp(v, a, c):
        r = n('ShaderNodeMapRange', clamp=True); r.inputs[1].default_value = a; r.inputs[2].default_value = c; L.new(v, r.inputs[0]); return r.outputs[0]
    def mth(op, a, c):
        x = n('ShaderNodeMath', operation=op, use_clamp=True)
        for i, v in enumerate((a, c)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[0]
    def mix(f, a, c):
        x = n('ShaderNodeMix', data_type='RGBA'); L.new(f, x.inputs[0])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            else: L.new(v, x.inputs[i])
        return x.outputs[2]
    brush, scr, big, fine = noise(7, (1, 26, 1), 4), noise(3.2, (18, 1.1, 1), 3, .5), noise(1.6), noise(9)
    # an edge: where the rounded normal is not the flat one
    bv = n('ShaderNodeBevel', samples=6); bv.inputs[0].default_value = .075; g = n('ShaderNodeNewGeometry'); d = n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L.new(bv.outputs[0], d.inputs[0]); L.new(g.outputs['Normal'], d.inputs[1]); edge = mth('SUBTRACT', 1.0, ramp(d.outputs['Value'], .86, .995))
    ao = n('ShaderNodeAmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = .35; dirt = mth('SUBTRACT', 1.0, ramp(ao.outputs['AO'], .35, .95))
    steel = mix(ramp(brush, .3, .75), tuple(c * .72 for c in base), tuple(min(1, c * 1.22) for c in base)); steel = mix(ramp(big, .52, .75), steel, tuple(c * .45 for c in base)); ro = mth('ADD', ramp(scr, .2, 1.6), rough - .12); me = 1.0; col = steel
    if paint:
        pc = mix(ramp(big, .4, .7), paint, tuple(c * .62 for c in paint))
        if stripes:
            sx = n('ShaderNodeSeparateXYZ'); L.new(co, sx.inputs[0]); a = n('ShaderNodeMath', operation='MULTIPLY_ADD'); L.new(sx.outputs[1], a.inputs[0]); a.inputs[1].default_value = .62; L.new(sx.outputs[0], a.inputs[2]); f = n('ShaderNodeMath', operation='PINGPONG'); L.new(a.outputs[0], f.inputs[0]); f.inputs[1].default_value = .17; pc = mix(ramp(f.outputs[0], .083, .088), pc, (.016, .017, .02))
        chip = mth('MAXIMUM', mth('MULTIPLY', edge, ramp(fine, .5 - wear * .22, .56 - wear * .1)), mth('MULTIPLY', ramp(fine, .665 - wear * .05, .68 - wear * .05), ramp(big, .5, .62))); chip = mth('MAXIMUM', chip, mth('MULTIPLY', ramp(scr, .69, .71), .8))
        col = mix(chip, pc, steel); L.new(chip, b.inputs['Metallic']); ro = mix(chip, (.42,) * 3, (.3,) * 3)
    else: b.inputs['Metallic'].default_value = me
    col = mix(mth('MULTIPLY', dirt, .85), col, (.012, .011, .010)); col = mix(mth('MULTIPLY', edge, .55 if not paint else 0.0), col, (.95, .96, 1)); L.new(col, b.inputs['Base Color']); L.new(ro, b.inputs['Roughness'])
    bp = n('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = .02; L.new(mth('ADD', mth('MULTIPLY', scr, .7), mth('MULTIPLY', fine, .5)), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
def shape(polys, z, h, mat, bev=.03, seg=3):
    """one plate: the first outline is the plate, the others are holes. In pixels, y up, centre 0"""
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(.001, h / 2 - bev); c.bevel_depth = bev; c.bevel_resolution = seg; c.offset = -bev
    for p in polys:
        s = c.splines.new('POLY'); s.points.add(len(p) - 1); s.use_cyclic_u = True
        for q, v in zip(s.points, p): q.co = (v[0] / P, v[1] / P, 0, 1)
    o = bpy.data.objects.new('p', c); o.location.z = z + h / 2; c.materials.append(mat); bpy.context.collection.objects.link(o); return o
def cut(w, h, c, r=None):
    """a rectangle with the top left and bottom right corners sawn off: the same diagonal as the letters. r: the other two, a little"""
    x, y = w / 2, h / 2; r = c * .22 if r is None else r; return [(-x + c, y), (x - r, y), (x, y - r), (x, -y + c), (x - c, -y), (-x + r, -y), (-x, -y + r), (-x, y - c)]
def octa(r, k=.41421): return [(-r * k, r), (r * k, r), (r, r * k), (r, -r * k), (r * k, -r), (-r * k, -r), (-r, -r * k), (-r, r * k)]
def slant(w, h, s): x, y = w / 2, h / 2; return [(-x + s, y), (x, y), (x - s, -y), (-x, -y)]
def bolt(x, y, z, r, mat, dark):
    a = random.random(); shape([[(x + r * math.cos(i * math.pi / 8), y + r * math.sin(i * math.pi / 8)) for i in range(16)], [(x + r * .5 * math.cos(a + i * math.pi / 3), y + r * .5 * math.sin(a + i * math.pi / 3)) for i in range(6)]], z, .07, mat, .018, 2); shape([[(x + r * .7 * math.cos(i * math.pi / 6), y + r * .7 * math.sin(i * math.pi / 6)) for i in range(12)]], z - .005, .02, dark, .002, 1)
def light(w, h, warm=True, dy=0, hard=False):
    """what the metal sees: a ceiling with one bright band and a dark one, a cold lamp from the upper left, a furnace low on the right"""
    W, H = max(w, 300) / P, max(h, 100) / P; m, n, L, b, N = nodes('sky'); N.remove(b); e = n('ShaderNodeEmission'); L.new(e.outputs[0], N['Material Output'].inputs[0]); g = n('ShaderNodeNewGeometry'); s = n('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], s.inputs[0]); q = n('ShaderNodeMath', operation='MULTIPLY_ADD'); L.new(s.outputs[1], q.inputs[0]); q.inputs[1].default_value = 1 / H; q.inputs[2].default_value = .5 - dy / H; r = n('ShaderNodeValToRGB'); L.new(q.outputs[0], r.inputs[0]); E = r.color_ramp.elements; E[0].position = 0; E[0].color = (.38, .40, .44, 1); E[1].position = 1; E[1].color = (1.7, 1.75, 1.85, 1)
    for p, c in (((.2, .5), (.40, .10), (.5, .035), (.53, 1.5), (.72, .75)) if hard else ((.3, .20), (.47, .11), (.53, .75), (.75, 1.0))): x = E.new(p); x.color = (c, c * 1.02, c * 1.08, 1)
    L.new(r.outputs[0], e.inputs[0]); e.inputs[1].default_value = .9; bpy.ops.mesh.primitive_plane_add(size=1, location=(0, dy, 9), rotation=(math.pi, 0, 0)); o = bpy.context.object; o.scale = (W * 3 + 20, H * 2.2 + 6, 1); o.data.materials.append(m); o.visible_camera = False; o.visible_diffuse = False
    def area(loc, sz, col, pw):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = pw; l.color = col; l.size = sz; o = bpy.data.objects.new('a', l); o.location = loc; bpy.context.collection.objects.link(o); from mathutils import Vector; o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    k = max(W, H); area((-k * .7, k * .8 + 2, 3.2), 2.5, (.82, .92, 1), (30 if hard else 115) * (1 + k * k * .22)); 
    if warm: area((k * .75, -k * .7 - 1.4, 1.5), 2, (1, .36, .08), 48 * (1 + k * k * .2))
def shoot(name, w, h, sc=1):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, h) / P; o = bpy.data.objects.new('c', c); o.location = (0, 0, 8); bpy.context.collection.objects.link(o); s.camera = o; s.render.resolution_x = int(w * sc); s.render.resolution_y = int(h * sc); s.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print('shot', name)
def word(name, t, font, size=260, paint=None, sc=1, pad=26, gold=False):
    reset(); f = bpy.data.fonts.load(f'{FD}/{font}.ttf'); c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.font = f; c.size = size / P; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = .17; c.bevel_depth = .034; c.bevel_resolution = 2; c.offset = -.012; c.space_character = 1.03
    m = metal('m', (.62, .66, .72) if not gold else (.95, .62, .2), paint, .17, .75, len(t)); c.materials.append(m); o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); o.rotation_euler.x = math.radians(-13); bpy.context.view_layer.update(); bb = [o.matrix_world @ __import__('mathutils').Vector(v) for v in o.bound_box]; x0, x1, y0, y1 = min(v.x for v in bb), max(v.x for v in bb), min(v.y for v in bb), max(v.y for v in bb); o.location.x -= (x0 + x1) / 2; o.location.y -= (y0 + y1) / 2; w, h = (x1 - x0) * P + pad, (y1 - y0) * P + pad
    light(w, h, True, 4.4, True); shoot(name, w, h, sc)
def parts(k):
    reset(); random.seed(4); st = metal('st', (.5, .53, .58), None, .3); dk = metal('dk', (.12, .13, .15), (.020, .024, .031), .4, .45, 2); hole = metal('ho', (.02,) * 3, None, .6); org = metal('or', (.6, .62, .66), (1, .19, .008), .35, .62, 3); yel = metal('ye', (.6, .62, .66), (1, .60, .012), .35, .6, 5, True); amb = metal('am', (.6, .62, .66), (1, .50, .008), .35, .4, 6)
    if k == 'panel':
        w, h = 520, 360; shape([cut(w - 12, h - 12, 46), cut(w - 40, h - 40, 38)], .1, .2, st, .035); shape([cut(w - 30, h - 30, 42)], 0, .1, dk, .01)
        for x, y in ((-1, -1), (1, 1)): bolt(x * (w / 2 - 40), y * (h / 2 - 40), .1, 11, st, hole)
        light(w, h); shoot(k, w, h)
    if k in ('go', 'goh'):
        w, h = 600, 140; o = [(-w / 2 + 40, h / 2 - 8), (w / 2 - 8, h / 2 - 8), (w / 2 - 8, -h / 2 + 44), (w / 2 - 44, -h / 2 + 8), (-w / 2 + 8, -h / 2 + 8), (-w / 2 + 8, h / 2 - 40)]
        shape([o], 0, .14, st, .03); q = 9; lx = -w / 2 + 84
        shape([[(lx + 26, h / 2 - 8 - q), (w / 2 - 8 - q, h / 2 - 8 - q), (w / 2 - 8 - q, -h / 2 + 48), (w / 2 - 48, -h / 2 + 8 + q), (lx - 12, -h / 2 + 8 + q)]], .14, .13, org, .035)
        shape([[(-w / 2 + 44, h / 2 - 8 - q), (lx + 14, h / 2 - 8 - q), (lx - 24, -h / 2 + 8 + q), (-w / 2 + 8 + q, -h / 2 + 8 + q), (-w / 2 + 8 + q, h / 2 - 44)]], .14, .1, yel, .02)
        for y in (1, -1): bolt(w / 2 - 34 if y > 0 else w / 2 - 78, y * (h / 2 - 34), .27, 9, st, hole)
        light(w, h); shoot(k, w, h)
    if k in ('btn', 'btnh'):
        w, h = 420, 108; shape([cut(w - 10, h - 10, 24)], 0, .12, st, .03); shape([cut(w - 24, h - 24, 20)], .12, .07, amb if k == 'btnh' else dk, .02); bolt(w / 2 - 28, h / 2 - 28, .19, 7, st, hole); light(w, h, k == 'btn'); shoot(k, w, h)
    if k == 'tile':
        w, h = 420, 220; shape([cut(w - 10, h - 10, 26)], 0, .06, st, .02); shape([cut(w - 18, h - 18, 23)], .06, .03, hole, .01); light(w, h); shoot(k, w, h)
    if k == 'bar':
        w, h, s = 760, 74, 0; shape([slant(w - 8, h - 8, s), slant(w - 32, h - 30, s)], 0, .22, st, .035); light(w, h); shoot(k, w, h)
    if k == 'clk':
        w, h = 240, 150; o = [(-w / 2 + 6, h / 2 - 6), (w / 2 - 6, h / 2 - 6), (w / 2 - 6, 10), (w / 2 - 40, -h / 2 + 6), (-w / 2 + 40, -h / 2 + 6), (-w / 2 + 6, 10)]; f = lambda p, q: [(x * (1 - q / w * 2), y * (1 - q / h * 2)) for x, y in p]; shape([o, f(o, 17)], 0, .24, st, .04); shape([f(o, 8)], -.05, .1, hole, .01)
        for x in (-1, 1): bolt(x * (w / 2 - 15), h / 2 - 16, .22, 6, st, hole)
        light(w, h); shoot(k, w, h)
    if k in ('oct', 'octh', 'octs'):
        w = 240; shape([octa(114), octa(91)], 0, .26, org if k == 'octh' else st, .045); shape([octa(98), octa(88)], -.02, .16, hole, .01)
        for i in range(8 if k == 'octh' else 4): a = math.pi / 4 * i * (1 if k == 'octh' else 2) + math.pi / 8 * 0; bolt(102 * math.cos(a), 102 * math.sin(a), .25, 7, st, hole)
        light(w, w); shoot(k, w, w)
    if k in ('port', 'porth'):
        w, h = 200, 190; shape([cut(w - 8, h - 8, 34, 6), cut(w - 32, h - 32, 26, 4)], 0, .2, amb if k == 'porth' else st, .035); light(w, h, k == 'port'); shoot(k, w, h)
    if k == 'knob':
        w = 200; ring = lambda r, n=40: [(r * math.cos(i * 2 * math.pi / n), r * math.sin(i * 2 * math.pi / n)) for i in range(n)]; tooth = [((95 if i % 4 < 2 else 90) * math.cos(i * math.pi / 96), (95 if i % 4 < 2 else 90) * math.sin(i * math.pi / 96)) for i in range(192)]; shape([tooth], 0, .3, st, .02); shape([ring(74), ring(64)], .3, .06, st, .025); shape([ring(52), ring(43)], .3, .06, st, .025); shape([ring(30)], .3, .06, org, .025); light(w, w); shoot(k, w, w)
    if k == 'base':
        w = 300; shape([octa(144), octa(124)], 0, .16, st, .035); [bolt(134 * math.cos(math.pi / 2 * i), 134 * math.sin(math.pi / 2 * i), .15, 7, st, hole) for i in range(4)]; light(w, w); shoot(k, w, w)
    if k == 'tag':
        w, h = 360, 76; shape([slant(w - 6, h - 6, 24)], 0, .08, st, .02); shape([slant(w - 22, h - 22, 19)], .08, .06, amb, .02); light(w, h, False); shoot(k, w, h)
NM = dict(sun='燭陽', bone='白葬', dragon='青鱗', king='無相王', flame='刑燼', lion='霜吼', moth='月繭', mount='負嶽', abyss='滄溟', sakura='緋櫻', phoenix='朱羽', asura='千臂')
WD = dict(ko=('K.O.', 'stamp', 420), vs=('VS', 'stamp', 480), fight=('開戰', 'title', 300), r1=('第一回合', 'title', 230), r2=('第二回合', 'title', 230), rf=('最終回合', 'title', 230), time=('時間到', 'title', 280), perf=('完勝', 'title', 300), train=('練習開始', 'title', 230))
for k in (['logo', *WD, *('n_' + n for n in NM), 'panel', 'go', 'btn', 'btnh', 'tile', 'bar', 'clk', 'oct', 'octh', 'port', 'porth', 'knob', 'base', 'tag'] if WHAT == 'all' else WHAT.split(',')):
    if k == 'logo': word('logo', '巨骸', 'title', 460, None, 1.3)
    elif k in WD: t, f, z = WD[k]; word(k, t, f, z, (.8, .13, .01) if k == 'ko' else None, 1, gold=k == 'perf')
    elif k.startswith('n_'): word(k, NM[k[2:]], 'title', 230)
    else: parts(k)
