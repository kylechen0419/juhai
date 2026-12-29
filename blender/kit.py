"""Small hard-surface modelling kit on top of Blender's bmesh.
World: Z up, model front = -Y (exports to glTF Y up, front = +Z)."""
import bpy, bmesh, json, math, random
from mathutils import Matrix, Vector, Euler

MATS = {  # name: (base colour, metallic, roughness, emissive)
    'armor': ((.42, .16, .09), .6, .5, None), 'bone': ((.78, .72, .6), .15, .6, None),
    'frame': ((.12, .125, .14), .85, .45, None), 'rust': ((.36, .19, .11), .5, .8, None),
    'wood': ((.3, .22, .15), 0, .9, None), 'cloth': ((.5, .12, .08), 0, .95, None),
    'lamp': ((1, .7, .35), 0, .5, (1, .55, .2)), 'glow': ((1, .35, .15), 0, .5, (1, .25, .08)),
    'facade': ((.6, .58, .55), 0, .9, None), 'concrete': ((.45, .43, .4), 0, .95, None),
    'rock': ((.42, .3, .22), 0, .95, None), 'suit': ((.16, .18, .2), .3, .6, None),
    'white': ((.8, .8, .78), .2, .45, None), 'visor': ((.2, .9, 1), 0, .2, (.15, .8, 1)),
}

def material(n):
    m = bpy.data.materials.get(n)
    if m: return m
    c, met, ro, em = MATS[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = met; b.inputs['Roughness'].default_value = ro
    if em: b.inputs['Emission Color'].default_value = (*em, 1); b.inputs['Emission Strength'].default_value = 4
    return m

class Model:
    def __init__(s, name, uv=10, seed=1):
        s.name, s.uv, s.parts, s.geo, s.col, s.pts, s.wear = name, uv, {}, {}, [], [], {}
        s.r = random.Random(seed)
    def part(s, name, pivot=(0, 0, 0), parent=None): s.parts[name] = (Vector(pivot), parent)

    # ---- low level
    def _add(s, p, m, bm, mat):
        m = getattr(s, 'alias', {}).get(m, m)
        bm.transform(mat); bm.normal_update()
        if m.startswith('paint'):      # painted steel knows how far every point is from an edge, there the paint wears through
            lay = bm.verts.layers.float.get('w')
            if not lay:
                lay = bm.verts.layers.float.new('w')
                for v in bm.verts: v[lay] = getattr(s, 'worn', 1)
                big = [] if getattr(s, 'worn', 1) == 0 else [f for f in bm.faces if f.calc_area() > 2.5]
                if big:
                    bmesh.ops.inset_individual(bm, faces=big, thickness=.4, use_even_offset=True)
                    for f in big:
                        for v in f.verts: v[lay] = 0
            s.wear.setdefault((p, m), []).extend(v[lay] for v in bm.verts)
        V, F, U = s.geo.setdefault((p, m), ([], [], []))
        o = len(V); bm.verts.index_update(); V += [v.co.copy() for v in bm.verts]
        for f in bm.faces:
            F.append([o + v.index for v in f.verts]); n = f.normal; a = max(range(3), key=lambda i: abs(n[i]))
            for v in f.verts:
                c = v.co / s.uv; U.append((c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y))
        bm.free()
    def _bev(s, bm, bv, seg=1):
        if bv > 0:
            e = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .5]
            bmesh.ops.bevel(bm, geom=e, offset=bv, segments=seg, affect='EDGES', clamp_overlap=True)
    def _obb(s, p, c, h, rot):  # glTF axes: (x, z, -y)
        w = Vector(c) - s.parts[p][0]; q = rot.to_quaternion()
        s.col.append(dict(p=p, c=[round(x, 3) for x in (w.x, w.z, -w.y)], h=[round(x, 3) for x in (h[0], h[2], h[1])],
                          q=[round(x, 4) for x in (q.x, q.z, -q.y, q.w)]))
    def rescale(s, p, k):
        """scale one part, with its colliders and markers, about its pivot"""
        pv = s.parts[p][0]
        for (q, _), g in s.geo.items():
            if q == p: g[0][:] = [pv + (v - pv) * k for v in g[0]]
        for c in s.col + s.pts:
            if c['p'] == p:
                c['c'] = [round(x * k, 3) for x in c['c']]
                if 'h' in c: c['h'] = [round(x * k, 3) for x in c['h']]
    def shift(s, p, d):
        d = Vector(d); s.parts[p] = (s.parts[p][0] + d, s.parts[p][1])
        for (q, _), g in s.geo.items():
            if q == p: g[0][:] = [v + d for v in g[0]]
    def mark(s, kind, p, c, **k):
        w = Vector(c) - s.parts[p][0]; s.pts.append(dict(k=kind, p=p, c=[round(x, 3) for x in (w.x, w.z, -w.y)], **k))

    # ---- primitives (c = centre in world, s = full size)
    def box(s, p, m, c, sz, r=(0, 0, 0), bv=None, col=False, top=(1, 1), shift=(0, 0)):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            t = v.co.z > 0
            v.co.x *= sz[0] * (top[0] if t else 1); v.co.y *= sz[1] * (top[1] if t else 1)
            if t: v.co.x += shift[0]; v.co.y += shift[1]
            v.co.z *= sz[2]
        s._bev(bm, min(sz) * .12 if bv is None else bv)
        R = Euler([math.radians(a) for a in r]).to_matrix().to_4x4()
        s._add(p, m, bm, Matrix.Translation(c) @ R)
        if col: s._obb(p, c, [sz[0] / 2 * max(1, (1 + top[0]) / 2), sz[1] / 2 * max(1, (1 + top[1]) / 2), sz[2] / 2], R)
    def cyl(s, p, m, a, b, r1, r2=None, seg=16, bv=None, col=False):
        a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r1 if r2 is None else r2, depth=d.length)
        if bv is None: bv = min(r1, d.length) * .1
        s._bev(bm, bv if seg > 8 else 0)
        R = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); c = (a + b) / 2
        s._add(p, m, bm, Matrix.Translation(c) @ R)
        if col: k = max(r1, r2 or 0) * .88; s._obb(p, c, [k, k, d.length / 2], R)
    def ball(s, p, m, c, r, sub=2, sc=(1, 1, 1), jit=0, col=False):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        for v in bm.verts: v.co *= 1 + s.r.uniform(-jit, jit)
        s._add(p, m, bm, Matrix.Translation(c) @ Matrix.Diagonal((*sc, 1)))
        if col: s._obb(p, c, [r * .85 * x for x in sc], Matrix.Identity(4))
    def prism(s, p, m, prof, c, depth, axis='x', r=(0, 0, 0), bv=.25, col=None):
        """prof: 2D outline, in (y,z) when axis = x, (x,z) when axis = y; extruded along the axis"""
        bm = bmesh.new(); vs = []
        for d in (-.5, .5):
            vs.append([bm.verts.new((d * depth, a, b) if axis == 'x' else (a, d * depth, b)) for a, b in prof])
        bm.faces.new(vs[0]); bm.faces.new(vs[1][::-1])
        for i in range(len(prof)):
            j = (i + 1) % len(prof); bm.faces.new((vs[0][i], vs[1][i], vs[1][j], vs[0][j]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); s._bev(bm, bv)
        R = Euler([math.radians(a) for a in r]).to_matrix().to_4x4(); s._add(p, m, bm, Matrix.Translation(c) @ R)
        if col is not False and col is not None:
            A = [q[0] for q in prof]; B = [q[1] for q in prof]; k = col if isinstance(col, float) else .9
            ca, cb = (min(A) + max(A)) / 2, (min(B) + max(B)) / 2; ha, hb = (max(A) - min(A)) / 2 * k, (max(B) - min(B)) / 2 * k
            o = R @ Vector((0, ca, cb) if axis == 'x' else (ca, 0, cb))
            s._obb(p, Vector(c) + o, (depth / 2, ha, hb) if axis == 'x' else (ha, depth / 2, hb), R)
    def pipe(s, p, m, pts, r, seg=8):
        for a, b in zip(pts, pts[1:]): s.cyl(p, m, a, b, r, seg=seg, bv=0); s.ball(p, m, b, r * 1.25, 1)

    # ---- detail helpers
    def greeble(s, p, m, c, w, h, face, r=(0, 0, 0), t=.35, depth=3, m2='frame', dens=.85):
        """Cover a rectangle with split armour plates. face: '+x','-x','+y','-y','+z'; w,h = in-plane size"""
        R = Euler([math.radians(a) for a in r]).to_matrix(); sg = 1 if face[0] == '+' else -1; ax = face[1]
        def put(u, v, a, b, th, mt):
            q = {'x': (sg * th / 2, u, v), 'y': (u, sg * th / 2, v), 'z': (u, v, th / 2)}[ax]
            z = {'x': (th, a, b), 'y': (a, th, b), 'z': (a, b, th)}[ax]
            s.box(p, mt, Vector(c) + R @ Vector(q), z, r, bv=min(.12, th * .4, min(a, b) * .2))
        def rec(u, v, a, b, d):
            if d == 0 or (d < depth and s.r.random() < .25):
                if s.r.random() > dens: return
                g = min(a, b) * .06 + .04; th = t * s.r.uniform(.4, 1.5); k = s.r.random()
                if k < .12:
                    n = max(3, int(b / .5))
                    for i in range(min(n, 7)): put(u, v - b / 2 + (i + .5) * b / min(n, 7), a - g * 2, b / min(n, 7) * .45, th * .8, m2)
                else:
                    put(u, v, a - g, b - g, th, m)
                    if k > .7: put(u + a * .2 * s.r.choice([-1, 1]), v + b * .2 * s.r.choice([-1, 1]), a * .28, b * .28, th + t * .8, m2)
                return
            f = s.r.choice([.35, .5, .5, .65])
            if a > b: rec(u - a / 2 + a * f / 2, v, a * f, b, d - 1); rec(u + a / 2 - a * (1 - f) / 2, v, a * (1 - f), b, d - 1)
            else: rec(u, v - b / 2 + b * f / 2, a, b * f, d - 1); rec(u, v + b / 2 - b * (1 - f) / 2, a, b * (1 - f), d - 1)
        rec(0, 0, w, h, depth)
    def slab(s, p, m, c, sz, r=(0, 0, 0), faces=('+x', '-x', '+y', '-y'), t=.35, depth=3, col=True, m2='frame', core='frame', dens=.85):
        s.box(p, core, c, sz, r, col=col); R = Euler([math.radians(a) for a in r]).to_matrix()
        for f in faces:
            i = 'xyz'.index(f[1]); o = Vector((0, 0, 0)); o[i] = sz[i] / 2 * (1 if f[0] == '+' else -1)
            w, h = {'x': (sz[1], sz[2]), 'y': (sz[0], sz[2]), 'z': (sz[0], sz[1])}[f[1]]
            s.greeble(p, m, Vector(c) + R @ o, w * .96, h * .96, f, r, t, depth, m2, dens)
    def deck(s, p, c, w, d, rails='', lamps=True):
        """Walkable platform with railing on the chosen sides (any of x X y Y: -x +x -y +y)"""
        x, y, z = c; s.box(p, 'frame', (x, y, z - .2), (w, d, .4), bv=.06, col=True)
        for i in range(int(w // 2.2)): s.box(p, 'rust', (x - w / 2 + 1.1 + i * 2.2, y, z + .02), (1.9, d * .96, .08), bv=.02)
        for e in rails:
            al = 'y' if e in 'xX' else 'x'; L = d if al == 'y' else w; n = max(2, int(L / 2.4))
            for i in range(n + 1):
                o = -L / 2 + i * L / n; q = (x + (w / 2 if e == 'X' else -w / 2), y + o) if al == 'y' else (x + o, y + (d / 2 if e == 'Y' else -d / 2))
                s.box(p, 'frame', (*q, z + .55), (.1, .1, 1.1), bv=0)
                if lamps and i % 4 == 1: s.box(p, 'lamp', (*q, z + 1.2), (.24, .24, .24), bv=.04)
            for h in (.55, 1.1):
                q = (x + (w / 2 if e == 'X' else -w / 2), y, z + h) if al == 'y' else (x, y + (d / 2 if e == 'Y' else -d / 2), z + h)
                s.box(p, 'rust', q, (.09, L, .09) if al == 'y' else (L, .09, .09), bv=0)
    def shack(s, p, c, w=4, d=3.5, h=3, a=0):
        x, y, z = c; R = Matrix.Rotation(math.radians(a), 3, 'Z')
        def q(u, v, t): o = R @ Vector((u, v, 0)); return (x + o.x, y + o.y, z + t)
        m = s.r.choice(['wood', 'rust', 'armor'])
        s.box(p, m, q(0, 0, h / 2), (w, d, h), (0, 0, a), bv=.08, col=True)
        s.box(p, 'rust', q(0, 0, h + .15), (w * 1.18, d * 1.25, .2), (s.r.uniform(-9, 9), s.r.uniform(-6, 6), a), bv=.04)
        for i in range(int(w / .8)): s.box(p, 'wood', q(-w / 2 + .4 + i * .8, -d / 2 - .04, h / 2), (.12, .12, h), (0, 0, a), bv=0)
        s.box(p, 'lamp', q(-w * .22, -d / 2 - .06, h * .6), (w * .22, .1, h * .26), (0, 0, a), bv=0)
        s.box(p, 'frame', q(w * .22, -d / 2 - .06, h * .36), (w * .24, .12, h * .72), (0, 0, a), bv=0)
        if s.r.random() < .6: s.cyl(p, 'frame', q(w * .3, d * .2, h), q(w * .3, d * .2, h + 1.8), .16, seg=8, bv=0)
        if s.r.random() < .5: s.box(p, 'cloth', q(0, -d / 2 - .8, h * .85), (w * .9, 1.7, .06), (18, 0, a), bv=0)

    # ---- finish
    def build(s, ao=True, dist=8, samples=24, only=None):
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        root = bpy.data.objects.new(s.name, None); bpy.context.collection.objects.link(root); E, objs = {}, []
        for n, (pv, par) in s.parts.items():
            e = bpy.data.objects.new(n, None); bpy.context.collection.objects.link(e); E[n] = e
            e.parent = E[par] if par else root; e.location = pv - (s.parts[par][0] if par else Vector())
        for (p, m), (V, F, U) in s.geo.items():
            me = bpy.data.meshes.new(f'{p}.{m}'); pv = s.parts[p][0]
            me.from_pydata([v - pv for v in V], [], F); uv = me.uv_layers.new(name='UVMap')
            uv.data.foreach_set('uv', [x for u in U for x in u]); me.materials.append(material(m))
            if (p, m) in s.wear: w2 = me.uv_layers.new(name='Wear'); W = s.wear[p, m]; w2.data.foreach_set('uv', [x for f in F for i in f for x in (W[i], 0)]); me.uv_layers.active = uv
            me.polygons.foreach_set('use_smooth', [True] * len(F))
            if m not in ('cape', 'silk', 'bloom', 'fossil', 'moss'): me.set_sharp_from_angle(angle=math.radians(48))
            ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); ca.data.foreach_set('color', [1.] * 4 * len(V)); me.color_attributes.active_color = ca
            o = bpy.data.objects.new(f'{p}.{m}', me); bpy.context.collection.objects.link(o); o.parent = E[p]
            w = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60; objs.append(o)
        bpy.context.view_layer.update()
        if ao:
            sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'
            if not sc.world: sc.world = bpy.data.worlds.new('w')
            sc.world.light_settings.distance = dist; sc.render.bake.target = 'VERTEX_COLORS'
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                if o.name.endswith(('.lamp', '.glow', '.visor')): continue
                o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type='AO')
        s.objs = objs; return root
    def export(s, out):
        bpy.ops.export_scene.gltf(filepath=f'{out}/{s.name}.glb', export_format='GLB', export_apply=True, export_yup=True,
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_tangents=False)
        json.dump(dict(col=s.col, pts=s.pts), open(f'{out}/{s.name}.json', 'w'), separators=(',', ':'))
        print('EXPORT', s.name, 'tris', sum(len(f) - 2 for g in s.geo.values() for f in g[1]), 'cols', len(s.col), flush=True)

def preview(path, cam, look, res=(900, 900), lens=40, samples=24, sun=(50, 0, 40)):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    cd = bpy.data.cameras.new('c'); cd.lens = lens; cd.clip_end = 2000; co = bpy.data.objects.new('c', cd); bpy.context.collection.objects.link(co)
    co.location = cam; co.rotation_euler = (Vector(look) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 6; l.color = (1, .8, .6); lo = bpy.data.objects.new('s', l); bpy.context.collection.objects.link(lo)
    lo.rotation_euler = [math.radians(a) for a in sun]
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); 0 if bg.inputs[0].is_linked else setattr(bg.inputs[0], 'default_value', (.42, .3, .26, 1))
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
