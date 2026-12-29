"""python pack.py <in.glb> <colliders.json> <out.json>: one small file per machine (16-bit positions, 8-bit normals, base64)"""
import sys, json, struct, base64, numpy as np
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; G = json.loads(b[20:20 + n]); B = b[28 + n:]
T = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; S = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; d = np.dtype(T[a['componentType']]); k = S[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', d.itemsize * k)
    r = np.frombuffer(B, 'u1', st * (a['count'] - 1) + d.itemsize * k, o); q = np.lib.stride_tricks.as_strided(r, (a['count'], d.itemsize * k), (st, 1)).copy().view(d).reshape(-1, k)
    return q / np.iinfo(d).max if a.get('normalized') else q
N = G['nodes']; parts, P, Nn, U, C, I, R, base = [], [], [], [], [], [], [], 0; WR = []; names = {}
def walk(i, org, par):
    global base
    o = N[i]; w = org + np.array(o.get('translation', (0, 0, 0)))
    if 'mesh' in o:
        for p in G['meshes'][o['mesh']]['primitives']:
            A = p['attributes']; v = acc(A['POSITION']); ix = acc(p['indices']).ravel(); c = acc(A['COLOR_0'])[:, 0] if 'COLOR_0' in A else np.ones(len(v))
            P.append(v + w); Nn.append(acc(A['NORMAL'])); U.append(acc(A['TEXCOORD_0'])); C.append(c); WR.append(1 + 254 * np.clip(acc(A['TEXCOORD_1'])[:, 0], 0, 1) if 'TEXCOORD_1' in A else np.zeros(len(v))); I.append(ix); R.append([par, G['materials'][p['material']]['name'], len(v), len(ix)]); assert len(v) < 65536
    elif i != root: parts.append([o['name'], par, [round(float(x), 4) for x in w]])
    for c in o.get('children', []): walk(c, w, o['name'] if 'mesh' not in o and i != root else par)
root = G['scenes'][0]['nodes'][0]; walk(root, np.zeros(3), None)
P = np.concatenate(P); U = np.concatenate(U); s = float(np.abs(P).max()) / 32767; u = float(np.abs(U).max()) / 32767; e = lambda a: base64.b64encode(a.tobytes()).decode()
D = json.load(open(sys.argv[2])) if sys.argv[2] != '-' else dict(col=[], pts=[])
json.dump(dict(D, parts=parts, sets=R, s=s, u=u, pos=e(np.round(P / s).astype('<i2')), nor=e(np.round(np.concatenate(Nn) * 127).astype('i1')), uv=e(np.round(U / u).astype('<i2')), ao=e(np.round(np.clip(np.concatenate(C), 0, 1) * 255).astype('u1')), **({'wr': e(np.round(np.concatenate(WR)).astype('u1'))} if any(w.any() for w in WR) else {}), idx=e(np.concatenate(I).astype('<u2'))), open(sys.argv[3], 'w'), separators=(',', ':'))
