// The ring of the hall, forged here and not in the modeller: thirty-six lengths of steel barrier and twelve columns. Every edge is broken with a chamfer, so the lamps have something to run along.
import { THREE, V } from './core.js';

/* what a face is made of: tint, texture layer, metal, glow, rough */
const SKIN = {
  plate: [.21, .225, .25, 0, .85, 0, .86], rib: [.34, .36, .395, 0, .85, 0, .74], beam: [.5, .52, .57, 0, .9, 0, .6], pipe: [.72, .75, .8, 0, .9, 0, .5], base: [.085, .09, .1, 0, 1, 0, .95],
  scar: [.3, .16, .09, 0, .9, 0, .9], cold: [.62, .84, 1, -1, 0, 1.15, 1], warm: [1, .5, .18, -1, 0, 1.5, 1],
};
const W = 39.6, q = new THREE.Quaternion(), e = new THREE.Euler(), a = V(), n = V();
class Forge {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.m = []; this.i = []; }
  vert(s, r) { /* p in a, normal in n */
    const o = this.p.length / 3, k = SKIN[s], X = Math.abs(n.x), Y = Math.abs(n.y), Z = Math.abs(n.z); this.p.push(a.x, a.y, a.z); this.n.push(n.x, n.y, n.z);
    /* corners low on the floor keep the dark */ this.c.push(k[0], k[1], k[2], k[5] ? 1 : r * (.55 + .45 * Math.min(1, a.y / 9))); this.m.push(k[3], k[4], k[5], k[6]);
    if (X > Y && X > Z) this.u.push(a.z * .043, a.y * .043); else if (Y > Z) this.u.push(a.x * .043, a.z * .043); else this.u.push(a.x * .043, a.y * .043); return o;
  }
  /** a bar with broken edges: middle, size, turn, width of the chamfer */
  bar(s, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, b = Math.min(w, h, d) * .16, ao = 1) {
    q.setFromEuler(e.set(rx, ry, rz)); const H = [w / 2, h / 2, d / 2], C = [];
    for (let k = 0; k < 8; k++) { const S = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1], r = []; for (let f = 0; f < 3; f++) { a.set(S[0] * (H[0] - (f === 0 ? 0 : b)), S[1] * (H[1] - (f === 1 ? 0 : b)), S[2] * (H[2] - (f === 2 ? 0 : b))).applyQuaternion(q); a.x += x; a.y += y; a.z += z; n.set(f === 0 ? S[0] : 0, f === 1 ? S[1] : 0, f === 2 ? S[2] : 0).applyQuaternion(q); r.push(this.vert(s, ao)); } C.push(r); }
    const I = this.i, tri = (A, B, D, flip) => flip ? I.push(A, D, B) : I.push(A, B, D);
    for (let f = 0; f < 3; f++) { const u = 1 << (f + 1) % 3, v = 1 << (f + 2) % 3, w1 = 1 << f; for (let s1 = 0; s1 < 2; s1++) { const o = s1 ? w1 : 0, A = C[o][f], B = C[o | u][f], D = C[o | u | v][f], G = C[o | v][f]; tri(A, B, D, !s1); tri(A, D, G, !s1); }
      /* the four chamfers that run along this axis */ const g = (f + 1) % 3, h1 = (f + 2) % 3; for (let k = 0; k < 4; k++) { const o = (k & 1 ? u : 0) | (k & 2 ? v : 0), odd = (k & 1) ^ (k >> 1), A = C[o][g], B = C[o | w1][g], D = C[o | w1][h1], G = C[o][h1]; tri(A, B, D, !!odd); tri(A, D, G, !!odd); } }
    for (let k = 0; k < 8; k++) { const odd = (k & 1) ^ (k >> 1 & 1) ^ (k >> 2); tri(C[k][0], C[k][1], C[k][2], !odd); }
  }
  /** a round rail along x */
  rail(s, x0, x1, y, z, r, sag = 0) { const S = 10, L = sag ? 5 : 1, o = this.p.length / 3; for (let l = 0; l <= L; l++) for (let k = 0; k <= S; k++) { const t = l / L, g = k / S * Math.PI * 2; n.set(0, Math.sin(g), Math.cos(g)); a.set(x0 + (x1 - x0) * t, y + n.y * r - Math.sin(t * Math.PI) * sag, z + n.z * r - Math.sin(t * Math.PI) * sag * 1.6); this.vert(s, 1); } for (let l = 0; l < L; l++) for (let k = 0; k < S; k++) { const A = o + l * (S + 1) + k; this.i.push(A, A + S + 1, A + 1, A + 1, A + S + 1, A + S + 2); } }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('pm', new THREE.Float32BufferAttribute(this.m, 4)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
/** hurt 0 whole, 1 driven in, 2 torn open; turn: which way the brace leans */
function length(hurt, turn) {
  const f = new Forge(), dent = x => hurt ? Math.max(0, 1 - Math.abs(x) / 15) * (hurt > 1 ? 1.5 : 1) : 0;
  f.bar('base', 0, 1.6, 0, W + .3, 3.2, 8.4, 0, 0, 0, .5); f.bar('rib', 0, 3.6, 2.2, W, 1.1, 3, 0, 0, 0, .3);
  /* pressed plate: ribs stand proud of it, every one its own piece, so a blow can fold them */
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 4.36, k = dent(x), z = -k * 5.5, tilt = k ? (i % 2 ? .22 : -.16) * k : 0; if (hurt > 1 && Math.abs(i - 4) < 2) { /* torn away: what is left stands crooked */ f.bar('plate', x, 6.6 + (i % 2) * 2, z + 1, 4.1, 6 + (i % 2) * 4, .8, -.5 * k, tilt, tilt * .8, .12, .7); continue; }
    f.bar('plate', x, 12, z, 4.32, 16.4, 1, -.2 * k, x * k * .02, 0, .14, .86); f.bar('rib', x, 12, z + 1.1, 1.5, 15.4, 1.5, -.22 * k, tilt, tilt * .3, .42); }
  if (hurt < 2) { /* the main beam and its line of light, the brace behind it */
    const cut = hurt ? 3 : 1; for (let s = 0; s < cut; s++) { const w = W / cut, x = (s - (cut - 1) / 2) * w, k = dent(x), ry = hurt ? (s - 1) * -.24 : 0; f.bar('beam', x, 20.6, 2 - k * 4.6, w + (hurt ? .9 : 0), 1.3, 5, 0, ry, 0, .28); f.bar('base', x, 18.8, 2.6 - k * 4.6, w, 2.4, 1.6, 0, ry, 0, .2); f.bar('beam', x, 17, 2 - k * 4.6, w + (hurt ? .9 : 0), 1, 4.4, 0, ry, 0, .24); if (!hurt || s !== 1) f.bar('cold', x, 18.8, 3.5 - k * 4.6, w - (hurt ? 3 : 2.4), .34, .24, 0, ry, 0, .05); }
    for (const x of [-15.2, -5.1, 5.1, 15.2]) for (let k = -1; k < 2; k += 2) f.bar('pipe', x + k * .9, 20.6, 4.7 - dent(x) * 4.6, .7, .7, .5, 0, 0, .78, .16);
  } else for (let s = -1; s < 2; s += 2) { f.bar('beam', s * 13.6, 19.8, .8, 13, 1.3, 5, 0, s * .34, s * -.16, .28); f.bar('beam', s * 13.8, 16.4, .8, 12.6, 1, 4.4, 0, s * .3, s * -.1, .24); f.bar('cold', s * 16.4, 18.1, 2.9, 5, .34, .24, 0, s * .3, s * -.13, .05); }
  /* two open rails above the plate: the hall shows between them */
  const R = [25.2, 30.4]; for (let i = 0; i < 2; i++) { if (hurt > 1) { f.bar('pipe', -14.6, R[i] - 1.4, 0, 10.6, 1.3, 1.3, 0, .2, -.26 - i * .1, .3); f.bar('pipe', 15, R[i] - 1.1, .2, 9.6, 1.3, 1.3, 0, -.2, .22 + i * .12, .3); } else f.rail(i ? 'pipe' : 'beam', -W / 2, W / 2, R[i], 1, i ? 1 : .72, hurt ? 3.4 : 0); }
  for (const x of [-13.2, 0, 13.2]) { const k = dent(x); if (hurt > 1 && !x) continue; f.bar('beam', x, 25.6, .6 - k * 4.4, 1.5, 10.2, 2.2, -.12 * k, 0, x && hurt > 1 ? -Math.sign(x) * .2 : 0, .3); f.bar('rib', x, 22, -1.6 - k * 4, 1.1, 6.4, 1.1, .62, 0, 0, .2); }
  if (!hurt) f.bar('rib', turn * 8.7, 12, 2.5, 1.7, 17.6, .7, 0, 0, turn * .72, .18);
  /* the metal is burnt where it was torn */ if (hurt) for (let i = 0; i < 7; i++) { const x = (i - 3) * 2.6; f.bar('scar', x, 2.2 + (i * 7 % 5) * 1.7, 4.4 + (i * 5 % 4), 2.4 - (i % 3) * .5, 1.8, .4, i, i * 1.7, i * .9, .08); }
  return f.done();
}
/** a column of the hall: two flanges and a web, cross plates, and one lamp that looks straight down its face */
function column() {
  const f = new Forge(); f.bar('base', 0, 2, 0, 13, 4, 13, 0, 0, 0, .7); f.bar('beam', 0, 4.7, 0, 10.6, 1.4, 11, 0, 0, 0, .35); f.bar('beam', 0, 30, 4.2, 8.4, 52, 1.5, 0, 0, 0, .3); f.bar('beam', 0, 30, -4.2, 8.4, 52, 1.5, 0, 0, 0, .3); f.bar('plate', 0, 30, 0, 1.5, 52, 7.4, 0, 0, 0, .2, .7);
  for (let i = 0; i < 6; i++) for (let s = -1; s < 2; s += 2) { f.bar('rib', s * 2.3, 9 + i * 8.6, 0, 3.4, .9, 7, 0, 0, 0, .16, .8); f.bar('pipe', s * 3, 9 + i * 8.6, 5.1, .8, .8, .5, 0, 0, .78, .18); }
  f.bar('rib', 0, 57, 0, 11.4, 2.4, 11.4, 0, 0, 0, .5); f.bar('base', 0, 53.2, 6.4, 5.6, 2, 3.4, .3, 0, 0, .35); f.bar('warm', 0, 52.1, 6.6, 4.4, .3, 2.2, .3, 0, 0, .06); f.bar('warm', 0, 30, 5.05, .34, 30, .2, 0, 0, 0, .04); return f.done();
}
/** whole, whole with the brace the other way, driven in, torn open; and the column */
export const forgeRing = () => [length(0, 1), length(0, -1), length(1, 1), length(2, 1), column()];
