"""Ornament tools for the bronze-age machines: sweeps, scrolls, lofts, cong columns, bells, beast faces."""
from kit import *
import numpy as np
from sculpt import Sculpt
MATS.update({'bronze': ((1, 1, 1), 1, .5, None), 'patina': ((1, 1, 1), 1, .5, None), 'fossil': ((1, 1, 1), 0, .8, None),
             'gold': ((.95, .62, .22), 1, .28, None), 'jade': ((.035, .2, .125), 0, .18, None),
             'glow': ((.2, 1, .75), 0, .5, (.1, 1, .62)), 'fire': ((1, .45, .1), 0, .5, (1, .3, .05))})
V3 = Vector

class M2(Model):
    def sweep(s, p, m, pts, n, w, t, col=0):
        """bar along pts in the plane with normal n; w,t = width/thickness (number or per-point list)"""
        pts = [V3(q) for q in pts]; n = V3(n).normalized(); L = len(pts)
        W = w if isinstance(w, list) else [w] * L; T = t if isinstance(t, list) else [t] * L
        if 2 < L <= 8:   # few points = a curve: smooth it
            K = [(pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, L - 1)]) for i in range(L - 1)]; f = [j / 5 for j in range(5)]
            q = [(b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - d) * u * u + (b * 3 - a - c * 3 + d) * u ** 3) / 2 for a, b, c, d in K for u in f] + [pts[-1]]
            lerp = lambda A: [A[i] + (A[i + 1] - A[i]) * u for i in range(L - 1) for u in f] + [A[-1]]
            pts, W, T = q, lerp(W), lerp(T); L = len(pts)
        bm = bmesh.new(); R = []; b = .22
        for i, q in enumerate(pts):
            d = (pts[min(i + 1, L - 1)] - pts[max(i - 1, 0)]).normalized(); u = n.cross(d).normalized()
            R.append([bm.verts.new(q + u * (a * W[i] / 2) + n * (c * T[i] / 2)) for a, c in ((-1, -1), (1, -1), (1, 1 - b), (1 - b, 1), (-1 + b, 1), (-1, 1 - b))])
        for a, c in zip(R, R[1:]):
            for j in range(6): bm.faces.new((a[j], a[(j + 1) % 6], c[(j + 1) % 6], c[j]))
        bm.faces.new(R[0][::-1]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); s._add(p, m, bm, Matrix())
        for i in range(0, L - 1, col) if col else ():
            a, c = pts[i], pts[min(i + col, L - 1)]; d = (c - a).normalized(); u = n.cross(d)
            s._obb(p, (a + c) / 2, (W[i] / 2, (c - a).length / 2, T[i] / 2), Matrix((u, d, n)).transposed())
    def arc(s, p, m, c, R, a0, a1, w, t, u, v, n=24, col=0):
        c, u, v = V3(c), V3(u), V3(v)
        s.sweep(p, m, [c + u * math.cos(a) * R + v * math.sin(a) * R for a in np.linspace(math.radians(a0), math.radians(a1), n)], u.cross(v), w, t, col)
    def scroll(s, p, m, c, R, u, v, turns=1.4, w=.8, t=.8, a0=0, tail=None):
        c, u, v = V3(c), V3(u).normalized(), V3(v).normalized(); n = int(18 * turns) + 4; P, W = [], []
        if tail: P.append(c + u * tail[0] + v * tail[1]); W.append(w * .35)
        for i in range(n):
            f = i / (n - 1); a = math.radians(a0) + f * turns * 2 * math.pi; r = R * (1 - f * .82)
            P.append(c + u * math.cos(a) * r + v * math.sin(a) * r); W.append(w * (1 - f * .5))
        s.sweep(p, m, P, u.cross(v), W, t)
    def loft(s, p, m, secs, seg=24, o=(0, 0, 0), r=(0, 0, 0), col=False):
        """secs: (z, cx, cy, rx, ry, squareness) 2 = round, 8 = square"""
        bm = bmesh.new(); R = []
        for z, cx, cy, rx, ry, e in secs:
            ring = []
            for i in range(seg):
                a = 2 * math.pi * (i + .5) / seg; ca, sa = math.cos(a), math.sin(a); k = (abs(ca) ** e + abs(sa) ** e) ** (-1 / e) * (1 + .012 * math.sin(a * 3 + z * .7 + cx) + .008 * math.sin(a * 7 + z * 1.9))
                ring.append(bm.verts.new((cx + rx * ca * k, cy + ry * sa * k, z)))
            R.append(ring)
        for a, b in zip(R, R[1:]):
            for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
        bm.faces.new(R[0][::-1]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        E = Euler([math.radians(a) for a in r]).to_matrix(); s._add(p, m, bm, Matrix.Translation(o) @ E.to_4x4())
        if col:
            av = lambda i: sum(q[i] for q in secs) / len(secs); z0, z1 = secs[0][0], secs[-1][0]
            s._obb(p, V3(o) + E @ V3((av(1), av(2), (z0 + z1) / 2)), (av(3) * .95, av(4) * .95, abs(z1 - z0) / 2), E)
    def cong(s, p, x, y, z0, z1, w, n=3):
        """jade cong column: square tiers round a round core, a small face on every corner"""
        h = (z1 - z0) / n; s.loft(p, 'patina', [(z0 - .4, x, y, w * .42, w * .42, 2), (z1 + .4, x, y, w * .42, w * .42, 2)], 20)
        for i in range(n):
            a = z0 + i * h; g = h * .07
            s.loft(p, 'jade' if i % 2 else 'bronze', [(a + g, x, y, w * .47, w * .47, 7), (a + g * 1.8, x, y, w * .5, w * .5, 9), (a + h - g * 1.8, x, y, w * .5, w * .5, 9), (a + h - g, x, y, w * .47, w * .47, 7)], 32)
            s.loft(p, 'glow', [(a - g * .22, x, y, w * .435, w * .435, 5), (a + g * .22, x, y, w * .435, w * .435, 5)], 24)
            for q in (-1, 1):
                for e in (-1, 1):
                    for f, t in ((.72, .1), (.6, .05), (.3, .08)): s.box(p, 'gold' if f == .72 else 'bronze', (x + q * w * .4, y + e * w * .4, a + h * f), (w * .235, w * .235, h * t), bv=.05)
        s._obb(p, (x, y, (z0 + z1) / 2), (w / 2, w / 2, (z1 - z0) / 2), Matrix.Identity(3))
    def bell(s, p, c, h, w=None, m='bronze', rope=1.5):
        x, y, z = c; w = w or h * .42; s.cyl(p, 'frame', (x, y, z), (x, y, z - rope), h * .05, seg=6, bv=0); z -= rope
        s.loft(p, m, [(z - h, x, y, w, w * .72, 2.4), (z - h * .93, x, y, w * .97, w * .7, 2.4), (z - h * .3, x, y, w * .74, w * .54, 2.4), (z - h * .22, x, y, w * .62, w * .46, 2.4), (z, x, y, w * .16, w * .16, 2)], 16)
        for i in range(8): a = i * math.pi / 4; s.ball(p, 'gold', (x + math.cos(a) * w * .84, y + math.sin(a) * w * .62, z - h * .5), h * .05, 1)
    def flange(s, p, pts, n, h=1.2, m='patina'):
        """hooked, notched ridge following pts, standing out along n"""
        n = V3(n).normalized(); P = [V3(q) for q in pts]
        for a, b in zip(P, P[1:]):
            d = b - a; k = max(1, round(d.length / 1.9)); L = d.length / k; e = d.normalized(); sd = n.cross(e)
            for j in range(k):
                q = a + d * ((j + .5) / k)
                s.sweep(p, m, [q - e * L * .4, q - e * L * .4 + n * h * .75, q + n * h, q + e * L * .3 + n * h * .7], sd, [L * .5, L * .42, L * .3, L * .16], .55)
    def taotie(s, p, c, w, u, v):
        """beast face relief on the plane u (right), v (up); w = width"""
        c, u, v = V3(c), V3(u).normalized(), V3(v).normalized(); n = u.cross(v); k = w / 10
        for q in (-1, 1):
            U = u * q; at = lambda a, b, d=0: c + U * a * k + v * b * k + n * d * k; sn = n
            s.scroll(p, 'gold', at(3.4, 3.3, .3), 1.75 * k, U, v * q, 1.35, .75 * k, k, 200 * q, (-3 * k, -1.2 * k * q))
            s.scroll(p, 'patina', at(3.9, -2.2, .3), 1.35 * k, U, v * q, 1.2, .7 * k, k * .9, 170 * q, (-2.4 * k, .6 * k * q))
            s.sweep(p, 'patina', [at(.5, .55, 1), at(2.3, 1.45, 1.1), at(5.2, 2.3, .5)], sn, [.7 * k, 1.1 * k, .2 * k], k)
            e = at(2.2, .35); f = n * 1.1 * k; s.cyl(p, 'gold', e, e + f, .85 * k, .7 * k, 18); s.cyl(p, 'glow', e + f * .9, e + f * 1.1, .36 * k, seg=14, bv=0)
            for i in range(3): s.sweep(p, 'fossil', [at(.7 + i * 1.05, -2.3, .5), at(.75 + i * 1.05, -3.5 + i * .25, .7)], n, [.6 * k, .1 * k], .5 * k)
        s.sweep(p, 'gold', [c + v * 4.4 * k + n * .3 * k, c - v * 1.9 * k + n * .5 * k], n, [.9 * k, 1.5 * k], 1.5 * k)
        s.sweep(p, 'patina', [c - u * 3.6 * k - v * 2 * k + n * .3 * k, c + u * 3.6 * k - v * 2 * k + n * .3 * k], n, .55 * k, k)
    def bones(s, p, sc, tris, m='fossil', col=(), **k):
        V, F = sc.mesh(**k); me = bpy.data.meshes.new('t'); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o)
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / len(F)); bpy.context.view_layer.update()
        ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); bm = bmesh.new(); bm.from_mesh(ev); s._add(p, m, bm, Matrix()); bpy.data.objects.remove(o)
        for a, b, r in col: a, b = V3(a), V3(b); s._obb(p, (a + b) / 2, (r, r, (b - a).length / 2), (b - a).to_track_quat('Z', 'Y').to_matrix())

# how each material is painted in the game: texture, tint, metalness factor (None = plain)
SKIN = {'bronze': ('bronze', (1, 1, 1), 1), 'patina': ('patina', (1, 1, 1), 1), 'verd': ('patina', (.62, 1, .95), 1), 'ink': ('metal', (.105, .1, .12), 1), 'ivory': ('bone', (1.08, 1.04, .98), 0), 'fossil': ('bone', (.82, .76, .66), 0),
        'gold': ('metal', (1.05, .68, .27), 1.2), 'crimson': ('metal', (.5, .055, .045), .5), 'jade': ('patina', (.35, 1.15, .75), .5), 'rust': ('metal', (.36, .19, .11), 1), 'frame': ('metal', (.14, .14, .16), 1), 'armor': ('metal', (.42, .16, .09), 1), 'suit': ('metal', (.17, .19, .21), .4)}
def textured(dirn):
    """give preview materials the same textures the game uses"""
    for name, (tx, tint, mf) in SKIN.items():
        if name not in bpy.data.materials: continue
        nt = material(name).node_tree; N = nt.nodes; L = nt.links; b = next(x for x in N if x.type == 'BSDF_PRINCIPLED')
        def img(suf, cs):
            n = N.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.abspath(f'{dirn}/{tx}_{suf}.jpg'), check_existing=True); n.image.colorspace_settings.name = cs; return n
        def mul(a, c=None, v=None):
            n = N.new('ShaderNodeVectorMath'); n.operation = 'MULTIPLY'; L.new(a, n.inputs[0])
            if c: L.new(c, n.inputs[1])
            else: n.inputs[1].default_value = v
            return n.outputs[0]
        at = N.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; L.new(mul(mul(img('c', 'sRGB').outputs[0], at.outputs[0]), v=tint), b.inputs['Base Color'])
        nm = N.new('ShaderNodeNormalMap'); L.new(img('n', 'Non-Color').outputs[0], nm.inputs[1]); L.new(nm.outputs[0], b.inputs['Normal'])
        if tx != 'bone':
            sp = N.new('ShaderNodeSeparateColor'); L.new(img('r', 'Non-Color').outputs[0], sp.inputs[0]); L.new(sp.outputs[1], b.inputs['Roughness']); x = N.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = mf; x.use_clamp = True; L.new(sp.outputs[2], x.inputs[0]); L.new(x.outputs[0], b.inputs['Metallic'])
        else: b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = .75
import os
