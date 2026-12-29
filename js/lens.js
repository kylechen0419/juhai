// The camera as an operator with a real lens: where a subject sits in the frame, how the focus is pulled, what the hand does when nothing moves, and what the lens may never pass through.
// Nothing here allocates while the game runs.
import { THREE, V, camera, clamp, smooth, angDiff, Dyn, noise1, cfg, optics, TAU } from './core.js';
import { phys } from './phys.js';
import { near, ringed } from './world.js';

const still = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1, E = new THREE.Euler(0, 0, 0, 'YXZ'), P0 = V(), Q0 = new THREE.Quaternion(), fwd = V(), X = V(), Y = V();
/** never less than m, and never abrupt about it: untouched beyond m + k, resting on m, one parabola between, so speed has no corner anywhere */
export const soft = (d, m, k) => d >= m + k ? d : d <= m - k ? m : m + (d - m + k) ** 2 / (4 * k);
export const softMin = (d, m, k) => -soft(-d, -m, k);
/** the furthest from the middle of the ring that the lens may stand; the face of the wall, lanterns and all, is at 215 */
export const ROOM = 209, EASE = 12, FLOOR = 7;

// who is standing in the way this frame
const who = [], fd = new Dyn(1.05, .8, 0, 6), ap = new Dyn(.8, 1, 0), bd = new Dyn(1.2, 1, 0, 40), ed = new Dyn(.6, 1, 0), od = new Dyn(1.1, 1, 0), cm = new Dyn(.22, 1, 0, 1), rl = new Dyn(1.7, .62, .4); const P1 = V(), Q1 = new THREE.Quaternion(); let eT = 0, eD = 1, F1 = 50; let n = 0, dt = 1 / 60, t = Math.random() * 90, rack = 0, fov0 = 50, sx0 = 0, sign = 0, fresh = true;

const QT = new THREE.Quaternion(), w = (s, x, y, z) => x * noise1(t * .13 + s) + y * noise1(t * .37 + s * 1.7) + z * noise1(t * 1.05 + s * 2.3);
export const lens = {
  pos: P0, fov: 50, focus: 100, calm: 1, A: .004, band: 40, edge: 0, roll: 0,
  tick(d) { dt = d; n = 0; }, body(T) { who[n++] = T; },
  /** a new shot: the focus starts wrong by k (1 = already right) and is pulled on to the subject */
  cut(k = 1) { eT = 0; rack = k; sign = 0; fresh = true; },
  /** the same shot carried on: from wherever the lens is now to wherever it is asked to be, along one curve, d seconds long */
  ease(d = 1) { P1.copy(P0); Q1.copy(Q0); F1 = this.fov; eD = eT = d; sign = 0; fresh = true; },
  /** how open the lens is: A in heights of the picture at infinity, band the depth kept perfectly sharp either side of the subject, edge softness towards the corners */
  open(A, band, edge = 0) { this.A = A; this.band = band; this.edge = edge; },
  /** how far round a pivot a camera h away must go to stand inside the ring, 0 when it already does */
  need(px, pz, ox, oz, sg = 0) {
    const c = Math.hypot(px, pz), h = Math.hypot(ox, oz); if (!ringed.on || c < 1 || h < 1) return 0; const R = ROOM - EASE + 2, C = (R * R - h * h - c * c) / (2 * h * c); if (C >= 1) return 0;
    const al = angDiff(Math.atan2(px, pz), Math.atan2(ox, oz)), q = Math.acos(Math.max(-1, C)), s = al < 0 ? -1 : 1; return Math.abs(al) >= q ? 0 : sg && sg !== s ? (q + Math.abs(al)) * sg : (q - Math.abs(al)) * s;
  },
  /** swing p about a pivot until there is room for it */
  orbit(p, q) { const ox = p.x - q.x, oz = p.z - q.z, k0 = this.need(q.x, q.z, ox, oz, sign); if (k0) sign = k0 < 0 ? -1 : 1; const k = fresh ? od.set(k0) : od.to(k0, dt); fresh = false; if (Math.abs(k) < 1e-4) return; const s = Math.sin(k), c = Math.cos(k); p.x = q.x + ox * c + oz * s; p.z = q.z - ox * s + oz * c; },
  /** out of bodies, houses, the wall and the ground, each with a cushion */
  free(p, r = 46) {
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < n; i++) { const T = who[i], h = T.hipY / 63, top = T.p.y + T.y + 150 * h; this.post(p, T.p.x, T.p.z, r * h, 12, 1 - smooth(top, top + 34, p.y)); }
      if (!ringed.on) { const L = near(p.x, p.z, 26); for (let i = 0; i < L.length; i++) { const b = L[i], y = phys.ground(b.x, b.z) + b.h * 1.15; this.post(p, b.x, b.z, b.r + 7, 14, 1 - smooth(y, y + 14, p.y)); } }
      else { const l = Math.hypot(p.x, p.z), m = softMin(l, ROOM, EASE); if (m < l) { p.x *= m / l; p.z *= m / l; } }
    }
    const g = Math.max(phys.ground(p.x, p.z), 0); p.y = g + soft(p.y - g, FLOOR, 5); return p;
  },
  post(p, x, z, r, k, w) { if (w <= 0) return; let dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz); if (l >= r + k) return; if (l < .01) { dx = .01; dz = 0; l = .01; } const m = l + (soft(l, r, k) - l) * w; p.x = x + dx / l * m; p.z = z + dz / l * m; },
  /** point the camera so that `at` falls on (nx, ny) of the picture (-1..1), exactly, without rolling. f is what is in focus, if not the subject itself */
  aim(p, at, fov, sx = 0, nx = 0, ny = 0, f = at) {
    P0.copy(p); this.free(P0); const narrow = camera.aspect < 1; if (narrow) { nx = 0; fov = Math.min(100, fov * (1 + (1 - camera.aspect) * .75)); }
    // a long quiet moment closes in a little and lets out again; a focus still travelling carries the angle of view with it, as real glass does
    const s = cm.to(this.calm, dt), z1 = 1 / Math.max(4, X.subVectors(f, P0).length()) * 1000; if (rack) { fd.set(z1 * rack); ap.set(this.A); bd.set(this.band); ed.set(this.edge); rack = 0; }
    fd.to(z1, dt); fov += (-1.5 + .5 * noise1(t * .11 + 31)) * s * still + clamp((fd.x - z1) / z1, -.5, .5) * 2.4; this.fov = fov;
    const ty = Math.tan(fov * Math.PI / 360), dx = nx * ty * camera.aspect, dy = ny * ty; X.subVectors(at, P0); const l = X.length() || 1, pit = clamp(Math.asin(clamp(X.y / l * Math.sqrt(1 + dx * dx + dy * dy) / Math.sqrt(1 + dy * dy), -1, 1)) - Math.atan(dy), -1.5, 1.5);
    E.set(pit, Math.atan2(-X.x, -X.z) + Math.atan2(dx, Math.cos(pit) - dy * Math.sin(pit)), 0); Q0.setFromEuler(E);
    if (eT > 0) { eT -= dt; const u = clamp(1 - eT / eD), e = u * u * u * (u * (u * 6 - 15) + 10); /* no corner in speed or in acceleration at either end */ P0.lerpVectors(P1, P0, e); this.free(P0); Q0.copy(QT.copy(Q1).slerp(Q0, e)); fov = this.fov = F1 + (fov - F1) * e; } camera.position.copy(P0); camera.quaternion.copy(Q0);
    if (Math.abs(fov0 - fov) > .002 || sx0 !== sx || camera.fov !== fov0) { fov0 = fov; sx0 = sx; camera.fov = fov; camera.updateProjectionMatrix(); camera.projectionMatrix.elements[8] = sx * 2; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
    // the plane of focus stands square to the lens: depth along the axis, not distance
    const o = optics, z = 1000 / Math.max(.4, fd.x), k = clamp(fwd.set(0, 0, -1).applyQuaternion(Q0).dot(X.subVectors(f, P0)) * z1 / 1000, .5, 1); this.focus = o.zf = z * k; o.A = ap.to(this.A, dt); o.band = bd.to(this.band, dt); o.edge = ed.to(this.edge, dt);
  },
  /** laid over the shot just before it is drawn, always from the shot itself, so that nothing adds up. Three slow bands, turning far more than travelling, and measured against the angle of view so a long lens does not exaggerate it */
  hold(d, quiet) {
    camera.position.copy(P0); camera.quaternion.copy(Q0); t += d; { const r = rl.to(this.roll * Math.min(1, cfg.shake + .4), d); if (Math.abs(r) > 1e-4) camera.rotateZ(r); } const k = quiet ? 0 : still * Math.min(1, cfg.shake) * (.4 + .6 * cm.x); if (!k) return; const a = k * this.fov / 54 * .01745;
    const tr = Math.min(this.focus, 260) * .0024 * k; X.set(1, 0, 0).applyQuaternion(Q0); Y.set(0, 1, 0).applyQuaternion(Q0); camera.position.addScaledVector(X, tr * w(11, 1, .3, 0)).addScaledVector(Y, tr * (.6 * w(47, 1, .3, 0) + .3 * Math.sin(t * .23 * TAU)));
    camera.rotateY(a * w(83, .17, .075, .02)); camera.rotateX(a * w(131, .14, .065, .022)); camera.rotateZ(a * w(173, .1, .035, 0));
  },
};
