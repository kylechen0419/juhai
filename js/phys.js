// Triangle-accurate collision: every rigid part carries its own BVH, tested in part-local space.
import { THREE, V, clamp } from './core.js';
const a = V(), b = V(), c = V(), e1 = V(), e2 = V(), lo = V(), ld = V(), cp = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V();
const SOFT = new Set(['moss', 'cape', 'cloth']);

const SR = new Int32Array(256), SN = new Int32Array(256); // traversal stacks, kept
export class BVH {
  constructor(tris) {      // tris: Float32Array, 9 numbers each
    const n = this.n = tris.length / 9, cen = new Float32Array(n * 3), id = Array.from({ length: n }, (_, i) => i); this.box = []; this.meta = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) cen[i * 3 + k] = (tris[i * 9 + k] + tris[i * 9 + 3 + k] + tris[i * 9 + 6 + k]) / 3;
    const order = [], build = ids => {
      const me = this.meta.length / 2, B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const i of ids) for (let v = 0; v < 9; v++) { const x = tris[i * 9 + v], k = v % 3; if (x < B[k]) B[k] = x; if (x > B[k + 3]) B[k + 3] = x; }
      this.box.push(...B); this.meta.push(0, 0); if (ids.length <= 6) { this.meta[me * 2] = -order.length - 1; this.meta[me * 2 + 1] = ids.length; order.push(...ids); return; }
      let k = 0; for (let j = 1; j < 3; j++) if (B[j + 3] - B[j] > B[k + 3] - B[k]) k = j; ids.sort((p, q) => cen[p * 3 + k] - cen[q * 3 + k]); const m = ids.length >> 1; build(ids.slice(0, m)); this.meta[me * 2] = this.meta.length / 2; build(ids.slice(m));
    };
    if (n) build(id); this.t = new Float32Array(n * 9); order.forEach((o, i) => this.t.set(tris.subarray(o * 9, o * 9 + 9), i * 9)); this.box = new Float32Array(this.box); this.meta = new Int32Array(this.meta);
    this.c = V(); this.r = 0; if (n) { const B = this.box; this.c.set((B[0] + B[3]) / 2, (B[1] + B[4]) / 2, (B[2] + B[5]) / 2); this.r = Math.hypot(B[3] - B[0], B[4] - B[1], B[5] - B[2]) / 2; }
  }
  ray(o, d, max, out) {    // nearest hit; out is the face normal turned towards the ray. plain numbers throughout: this runs dozens of times a frame
    if (!this.n) return max; const S = SR, B = this.box, M = this.meta, T = this.t, ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let sp = 1, best = max, at = -1; S[0] = 0;
    while (sp) {
      const i = S[--sp], k = i * 6, x1 = (B[k] - ox) * ix, x2 = (B[k + 3] - ox) * ix, y1 = (B[k + 1] - oy) * iy, y2 = (B[k + 4] - oy) * iy, z1 = (B[k + 2] - oz) * iz, z2 = (B[k + 5] - oz) * iz;
      const n = Math.max(x1 < x2 ? x1 : x2, y1 < y2 ? y1 : y2, z1 < z2 ? z1 : z2), f = Math.min(x1 > x2 ? x1 : x2, y1 > y2 ? y1 : y2, z1 > z2 ? z1 : z2); if (!(f >= 0 && n <= f && n <= best)) continue;
      const m = M[i * 2]; if (m >= 0) { // the half whose middle comes first along the ray is opened first
        const p = (i + 1) * 6, q = m * 6; if ((B[q] + B[q + 3] - B[p] - B[p + 3]) * dx + (B[q + 1] + B[q + 4] - B[p + 1] - B[p + 4]) * dy + (B[q + 2] + B[q + 5] - B[p + 2] - B[p + 5]) * dz > 0) { S[sp++] = m; S[sp++] = i + 1; } else { S[sp++] = i + 1; S[sp++] = m; } continue; }
      for (let j = -m - 1, e = j + M[i * 2 + 1]; j < e; j++) {
        const q = j * 9, ax = T[q], ay = T[q + 1], az = T[q + 2], ux = T[q + 3] - ax, uy = T[q + 4] - ay, uz = T[q + 5] - az, wx = T[q + 6] - ax, wy = T[q + 7] - ay, wz = T[q + 8] - az, hx = dy * wz - dz * wy, hy = dz * wx - dx * wz, hz = dx * wy - dy * wx, det = ux * hx + uy * hy + uz * hz; if (det < 1e-9 && det > -1e-9) continue;
        const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue; const t = (wx * qx + wy * qy + wz * qz) / det; if (t > 1e-5 && t < best) { best = t; at = q; }
      }
    }
    if (at >= 0) { a.set(T[at], T[at + 1], T[at + 2]); e1.set(T[at + 3] - a.x, T[at + 4] - a.y, T[at + 5] - a.z); e2.set(T[at + 6] - a.x, T[at + 7] - a.y, T[at + 8] - a.z); out.crossVectors(e1, e2).normalize(); if (out.dot(d) > 0) out.negate(); } return best;
  }
  near(p, r, fn) {         // calls fn(closestPoint, distance) for every triangle within r
    if (!this.n) return; const S = SN; let sp = 1; S[0] = 0; const B = this.box, M = this.meta, T = this.t;
    while (sp) {
      const i = S[--sp], k = i * 6; if (p.x < B[k] - r || p.x > B[k + 3] + r || p.y < B[k + 1] - r || p.y > B[k + 4] + r || p.z < B[k + 2] - r || p.z > B[k + 5] + r) continue;
      const m = M[i * 2]; if (m >= 0) { S[sp++] = i + 1; S[sp++] = m; continue; }
      for (let j = -m - 1, e = j + M[i * 2 + 1]; j < e; j++) { const q = j * 9; a.set(T[q], T[q + 1], T[q + 2]); b.set(T[q + 3], T[q + 4], T[q + 5]); c.set(T[q + 6], T[q + 7], T[q + 8]); closest(p, cp); const d = cp.distanceTo(p); if (d < r) fn(cp, d); }
    }
  }
}
function closest(p, o) {   // closest point on triangle abc
  const ab = t1.subVectors(b, a), ac = t2.subVectors(c, a), ap = t3.subVectors(p, a), d1 = ab.dot(ap), d2 = ac.dot(ap); if (d1 <= 0 && d2 <= 0) return o.copy(a);
  const bp = t4.subVectors(p, b), d3 = ab.dot(bp), d4 = ac.dot(bp); if (d3 >= 0 && d4 <= d3) return o.copy(b); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return o.copy(a).addScaledVector(ab, d1 / (d1 - d3));
  const q = t4.subVectors(p, c), d5 = ab.dot(q), d6 = ac.dot(q); if (d6 >= 0 && d5 <= d6) return o.copy(c); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return o.copy(a).addScaledVector(ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return o.copy(b).lerp(c, w); }
  const dn = 1 / (va + vb + vc); return o.copy(a).addScaledVector(ab, vb * dn).addScaledVector(ac, vc * dn);
}
export function partBVH(P, part, only) {
  P.bvh ||= {}; if (P.bvh[part]) return P.bvh[part]; const g = P.geo, A = g.attributes.position.array, I = g.index.array, p = P.parts[part].pivot, o = [];
  for (const [st, n, m] of P.ranges[part] || []) if (!SOFT.has(m)) for (let i = st; i < st + n; i++) { const v = I[i] * 3; o.push(A[v] - p.x, A[v + 1] - p.y, A[v + 2] - p.z); }
  return P.bvh[part] = new BVH(new Float32Array(o));
}

/** something solid: a BVH under a (uniformly scaled) matrix */
export class Body {
  constructor(bvh, tag = {}) { this.bvh = bvh; this.m = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.prev = new THREE.Matrix4(); this.s = 1; this.c = V(); this.r = 0; this.on = true; Object.assign(this, tag); }
  set(m, first) { if (first) this.prev.copy(m); else this.prev.copy(this.m); this.m.copy(m); this.inv.copy(m).invert(); const e = m.elements; this.s = Math.hypot(e[0], e[1], e[2]); this.c.copy(this.bvh.c).applyMatrix4(m); this.r = this.bvh.r * this.s; }
}
export const phys = { bodies: [], ground: () => 0, groundN: (x, z, o) => o.set(0, 1, 0), floor: null };
const nn = V(), sc = V();
export const hit = { d: 0, p: V(), n: V(), body: null, ground: false };
/** nearest thing along a ray; skip(body) can exclude */
export function cast(o, d, max, skip, noGround) {
  let best = max; hit.body = null; hit.ground = false;
  if (!(d.lengthSq() + o.lengthSq() < 1e12)) { hit.d = max; hit.p.copy(o); return false; } // a direction that is not a number would defeat every box test and walk through each triangle in the world
  for (const B of phys.bodies) {
    if (!B.on || skip?.(B)) continue; sc.subVectors(B.c, o); const k = sc.dot(d), l2 = sc.lengthSq(); if (l2 > B.r * B.r && (k < 0 || l2 - k * k > B.r * B.r || k - B.r > best)) continue;
    lo.copy(o).applyMatrix4(B.inv); ld.copy(d).transformDirection(B.inv); const t = B.bvh.ray(lo, ld, best / B.s, nn) * B.s; if (t < best - 1e-6) { best = t; hit.body = B; hit.n.copy(nn).transformDirection(B.m); }
  }
  if (!noGround) { let t = 0, y = o.y - phys.ground(o.x, o.z); if (y < 0) y = 0; for (let i = 0; i < 90 && t < best; i++) { const x = o.x + d.x * t, z = o.z + d.z * t, g = o.y + d.y * t - phys.ground(x, z); if (g < .02 + t * .0006) { best = t; hit.body = null; hit.ground = true; phys.groundN(x, z, hit.n); break; } if (g > 60 && d.y >= 0) break; t += Math.max(g * .6, .05); } }
  hit.d = best; hit.p.copy(o).addScaledVector(d, best); return best < max;
}
const lp = V(), push = V(), w = V(); let nd = 0, ok = 0; const nearest = (q, d) => { if (d < nd) { nd = d; push.copy(q); ok = 1; } };
/** push a sphere out of everything solid; returns the body it rests on. onHit(normal, body) */
export function resolve(p, r, onHit) {
  for (const B of phys.bodies) {
    if (!B.on || B.ghost || B.c.distanceToSquared(p) > (B.r + r) ** 2) continue;
    for (let it = 0; it < 3; it++) {
      lp.copy(p).applyMatrix4(B.inv); nd = r / B.s; ok = 0; B.bvh.near(lp, nd, nearest); if (!ok) break;
      w.copy(push).applyMatrix4(B.m); push.subVectors(p, w); const d = push.length(); if (d < 1e-5) break; push.divideScalar(d); p.addScaledVector(push, r - d + .001); onHit(push, B);
    }
  }
}
export { clamp };
