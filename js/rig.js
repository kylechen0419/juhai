import { TUNE } from './tune.js';
import { lord, N as LN, AXIS, JOINT } from './stand.js';
import { GUISE, CARRY } from './guise.js';
import { CAST, bake } from './takes.js';
// Rigid-part figures (one skinned mesh) and the titans built on them: planted feet, two-bone legs, key-pose attacks.
import { THREE, casts, V, scene, paint, protos, clamp, lerp, angDiff, Spring3, Dyn, spring, TAU, noise1, sat, gust, cfg, U } from './core.js';
import { Body, partBVH, phys } from './phys.js';
import { Trail, feel } from './fx.js';
const X = V(1, 0, 0), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), QA = new THREE.Quaternion();
export class Rig {
  constructor(name, scale = 1) {
    const P = this.P = protos[name]; this.name = name; this.scale = scale; this.root = new THREE.Group(); this.root.scale.setScalar(scale); this.b = {}; const bones = [], inv = [];
    for (const n of P.order) { const p = P.parts[n], o = this.b[n] = new THREE.Bone(); o.name = n; const par = p.parent ? P.parts[p.parent] : null; o.position.copy(p.pivot); if (par) { o.position.sub(par.pivot); this.b[p.parent].add(o); } else this.root.add(o); o.rest = o.position.clone(); bones.push(o); inv.push(new THREE.Matrix4().makeTranslation(-p.pivot.x, -p.pivot.y, -p.pivot.z)); }
    for (const k of P.skirt || []) { const o = this.b[k.n] = new THREE.Bone(); o.name = k.n; o.position.copy(k.pivot).sub(P.parts.pelvis.pivot); o.rest = o.position.clone(); this.b.pelvis.add(o); bones.push(o); inv.push(new THREE.Matrix4().makeTranslation(-k.pivot.x, -k.pivot.y, -k.pivot.z)); }
    this.uHurt = { value: 0 }; /* light along the outline: what a hand may touch, what is about to strike, what is ready */ this.uAura = { value: new THREE.Vector4(1, .8, .5, 0) }; this.uHit = { value: 0 }; this.uHitC = { value: new THREE.Vector3(1, .8, .5) }; this.mat = paint(); { const u = this.uPh = { value: new THREE.Vector2(Math.random() * 40, .8 + Math.random() * .4) }, ob = this.mat.onBeforeCompile; this.mat.onBeforeCompile = s => { ob(s); s.uniforms.uPh = u; s.uniforms.uHurt = this.uHurt; s.uniforms.uAura = this.uAura; s.uniforms.uHit = this.uHit; s.uniforms.uHitC = this.uHitC; s.uniforms.uT2 = U.uT; }; } this.mat.defines = { ...this.mat.defines, RIM: 1 }; this.mesh = new THREE.SkinnedMesh(P.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.onBeforeShadow = () => this.light(); this.mesh.onAfterShadow = () => this.whole(); /* the lake's copy (layer 1 only) goes without the small ornament too */ this.mesh.onBeforeRender = (r, sc, cam) => { if (cam.layers.mask === 2) this.light(); }; this.mesh.onAfterRender = () => this.whole(); casts(this.mesh).receiveShadow = true; this.root.add(this.mesh); this.mesh.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); this.mesh.layers.enable(1); this.mesh.bindMode = 'detached'; this.mesh.bindMatrix.identity(); this.mesh.bindMatrixInverse.identity(); scene.add(this.root);
    // detached: bones already carry the world transform, so the mesh itself must not add another
    this.root.remove(this.mesh); scene.add(this.mesh);
  }
  get p() { return this.root.position; }
  show(v) { this.root.visible = this.mesh.visible = v; }
  /** shadows and the reflection make do with the big plates */
  light() { const G = this.mesh.geometry, P = this.P; if (G === P.lod) G.setDrawRange(0, P.castL); else G.setDrawRange(P.low[0], P.low[1]); }
  whole() { const G = this.mesh.geometry; G.setDrawRange(0, G === this.P.lod ? Infinity : this.P.full); }
  /** near: every rivet. Otherwise the light skin */
  near(v) { const G = v || !this.P.lod ? this.P.geo : this.P.lod; if (this.mesh.geometry !== G) this.mesh.geometry = G; }
  glow(k) { this.mat.emissive.setScalar(k); }
  kill() { scene.remove(this.root, this.mesh); this.mat.dispose(); this.mesh.skeleton.dispose(); }
  at(part, local, o = V()) { return o.copy(local).applyMatrix4(this.b[part].matrixWorld); }
}

/** short-hand poses: t torso, p pelvis, n head, u/f/h right arm, U/F/H left arm, d crouch, l forward lean of stance */
const Z3 = [0, 0, 0], KEYS = { t: 'torso', p: 'pelvis', n: 'head', u: 'uarmR', f: 'farmR', h: 'handR', U: 'uarmL', F: 'farmL', H: 'handL' };
export const POSE = {
  idle: { t: [.04, -.12, 0], n: [.02, .1, 0], u: [.12, 0, -.24], f: [-.62, 0, .1], h: [.5, 0, 0], U: [.05, 0, .26], F: [-.42, 0, -.1], H: [0, 0, 0], d: 1.6 },
  fight: { t: [.05, -.34, 0], n: [-.02, .3, 0], u: [-.35, 0, -.5], f: [-1.15, 0, .25], h: [.55, .5, 0], U: [-.5, 0, .4], F: [-1.25, 0, -.35], H: [0, 0, 0], d: 4 },
  guard: { t: [.1, .28, 0], n: [.05, -.2, 0], u: [-1.05, .7, -.1], f: [-1.35, 0, .3], h: [.05, 1.25, .35], U: [-1.2, -.3, .15], F: [-1.2, 0, -.6], H: [0, 0, 0], d: 11 },
  kneel: { t: [.55, .1, .05], n: [.35, .1, 0], u: [-.1, 0, -.35], f: [-.5, 0, 0], h: [.4, 0, 0], U: [-.7, 0, .3], F: [-.6, 0, 0], H: [0, 0, 0], d: 25, g: 0 },
  clinch: { t: [.24, -.1, 0], n: [.12, .1, 0], u: [-1.35, .3, -.35], f: [-.55, 0, .3], h: [-.6, .9, 0], U: [-1.5, -.2, .3], F: [-.35, 0, -.3], H: [0, 0, 0], d: 13, g: 0 },
  dead: { t: [.75, .15, .1], n: [.6, 0, .1], u: [-.25, 0, -.12], f: [-.1, 0, 0], h: [.7, 0, 0], U: [-.35, 0, .1], F: [-.15, 0, 0], H: [0, 0, 0], d: 30, g: 0 },
  roar: { t: [-.28, 0, 0], n: [-.42, 0, 0], u: [.15, 0, -1.05], f: [-.7, 0, 0], h: [.9, 0, 0], U: [.15, 0, 1.05], F: [-.7, 0, 0], H: [0, 0, 0], d: 7, g: 0 },
};
export const P0 = POSE.fight, mk = o => ({ ...P0, ...o });
// Every action is a sentence of the whole body: [time, pose, ease]. Beyond the joints a pose may say
//   b [side, forward] where the hips are carried    s a turn of the whole body (radians)    g how firmly the second hand keeps the shaft
//   L / R [side, forward] where that foot goes, counted from its place in the stance; [side, up, forward, tilt] = held in the air (a kick)
//   air [from, to, height] with hang = seconds spent at the top: a real leap, both feet gone
//   w [spread, raise, tail aside, tail up] what grows on it: wings, spare arms, drifting swords, a disc, a tail, tentacles
// hit = window in which the weapon cuts; push = how hard it closes in; near = fights at arm's length; hop [from, to, height]
export const seq = (len, o, ...k) => ({ len, ...o, k: k.map(q => [q[0], q[1], q[2] || 'io']) });
export const MOVES = {
  // --- the end of someone: run through, lifted, kicked off the blade
  impale: seq(3.1, { push: 60, fatal: 1 },
    [.4, mk({ t: [.1, -1.25, 0], n: [0, 1.1, 0], u: [.6, 0, -.4], f: [-1.95, 0, 0], h: [1.42, 0, 0], U: [-1.4, 0, .15], F: [-.35, 0, 0], d: 24, b: [-2, -13], R: [-3, -14] }), 'out'],
    [.62, mk({ t: [.45, .85, 0], n: [-.25, -.6, 0], u: [-1.5, .1, 0], f: [-.05, 0, 0], h: [1.5, 0, 0], U: [-1.3, -.2, 0], F: [-.5, 0, -.5], d: 27, b: [0, 21], R: [2, 34], L: [0, -12] }), 'in'],
    [1.1, mk({ t: [.4, .8, 0], n: [-.25, -.6, 0], u: [-1.5, .1, 0], f: [-.12, 0, 0], h: [1.5, 0, 0], U: [-1.3, -.2, 0], F: [-.6, 0, -.5], d: 27, b: [0, 19], R: [2, 34], L: [0, -12] }), 'io'],
    [1.75, mk({ t: [-.2, .55, .06], n: [-.15, -.45, 0], u: [-1.95, .1, 0], f: [-.2, 0, 0], h: [1.5, 0, 0], U: [-1.8, -.2, 0], F: [-.6, 0, -.5], d: 4, b: [0, 12], R: [2, 30], L: [0, -6] }), 'io'],
    [2.05, mk({ t: [.05, .2, .06], n: [0, -.1, 0], u: [-1.3, .1, 0], f: [-.9, 0, 0], h: [1.2, 0, 0], U: [-.8, 0, .7], d: 8, b: [3, 2], R: [3, 36, 16, .2], g: .4 }), 'out'],
    [2.25, mk({ t: [-.55, .3, .1], p: [-.18, 0, 0], n: [.35, -.2, 0], u: [.5, 0, -1.0], f: [-.8, 0, 0], U: [-.6, 0, 1.1], F: [-.9, 0, 0], d: 3, b: [2, 7], R: [4, 52, 48, -.9], g: 0 }), 'in'],
    [2.5, mk({ t: [-.45, .3, .1], p: [-.14, 0, 0], n: [.3, -.2, 0], u: [.4, 0, -1.0], f: [-.8, 0, 0], U: [-.5, 0, 1.1], F: [-.9, 0, 0], d: 4, b: [2, 8], R: [4, 48, 44, -.7], g: 0 }), 'out'], [2.8, mk({ d: 15, b: [0, 11], R: [2, 22], t: [.2, .2, 0] })], [3.1, P0]),
  // --- what a blow does to whoever receives it. A light one snaps the trunk, a heavy one drives the feet back, a great one takes them away
  recoil: seq(.6, {}, [.1, mk({ t: [-.36, -.3, .12], n: [-.4, .2, 0], u: [-.2, 0, -.95], U: [-.2, 0, .95], d: 13, b: [0, -9], R: [-2, -13], g: 0 }), 'out'], [.6, P0]),
  /* seen from the side: a high one throws the head and the arms back, one to the middle folds the body over it, a low one takes the leg away */
  hitH: seq(.72, {}, [.07, mk({ t: [-.5, .1, .14], p: [-.12, 0, 0], n: [-.72, .1, .1], u: [-.75, 0, -1.15], f: [-.45, 0, 0], U: [-.95, 0, 1.05], F: [-.4, 0, 0], d: 9, b: [0, -13], R: [-2, -20], g: 0 }), 'out'], [.24, mk({ t: [-.3, -.1, .06], n: [-.2, .1, 0], u: [-.2, 0, -1.0], f: [-.7, 0, 0], U: [-.3, 0, .95], F: [-.8, 0, 0], d: 14, b: [0, -15], R: [-2, -21], g: 0 })], [.44, mk({ t: [.28, -.3, 0], n: [.16, .2, 0], u: [-.3, 0, -.6], U: [-.6, 0, .5], d: 16, b: [0, -8], R: [-2, -13], g: 0 })], [.72, P0]),
  hitB: seq(.74, {}, [.07, mk({ t: [.72, -.12, .05], p: [.2, 0, 0], n: [.42, 0, .05], u: [-1.25, 0, -.35], f: [-.35, 0, 0], U: [-1.35, 0, .35], F: [-.35, 0, 0], d: 17, b: [0, -19], R: [-2, -14], g: 0 }), 'out'], [.26, mk({ t: [.62, -.2, .02], p: [.12, 0, 0], n: [.1, .1, 0], u: [-.7, 0, -.45], f: [-.8, 0, 0], U: [-1.0, 0, .3], F: [-1.0, 0, 0], d: 21, b: [0, -17], R: [-2, -18], g: 0 })], [.46, mk({ t: [.34, -.3, 0], n: [-.12, .25, 0], u: [-.4, 0, -.5], U: [-.6, 0, .4], d: 15, b: [0, -8], R: [-2, -10], g: 0 })], [.74, P0]),
  hitL: seq(.74, {}, [.07, mk({ t: [.4, -.4, -.3], p: [.1, 0, -.12], n: [.2, .25, -.2], u: [.35, 0, -1.2], f: [-.4, 0, 0], U: [-1.0, 0, .8], F: [-.5, 0, 0], d: 21, b: [5, -6], L: [2, -19], g: 0 }), 'out'], [.28, mk({ t: [.5, -.3, -.16], n: [-.1, .2, -.1], u: [.1, 0, -.9], U: [-.9, 0, .5], F: [-.8, 0, 0], d: 25, b: [4, -5], L: [2, -17], g: 0 })], [.74, P0]),
  hurtR: seq(.7, {}, [.1, mk({ t: [.1, .95, .34], n: [.1, .55, .3], u: [-.7, 0, -.8], f: [-.7, 0, 0], U: [.3, 0, 1.0], F: [-.6, 0, 0], d: 15, b: [7, -6], L: [9, -8], g: 0 }), 'out'], [.3, mk({ t: [.16, .7, .24], n: [.2, .2, .1], u: [-.4, 0, -.8], U: [.1, 0, .8], d: 17, b: [7, -7], L: [9, -8], g: 0 })], [.7, P0]),
  hurtL: seq(.7, {}, [.1, mk({ t: [.1, -1.0, -.34], n: [.1, -.55, -.3], u: [.2, 0, -1.1], f: [-.6, 0, 0], U: [-.8, 0, .7], F: [-.7, 0, 0], d: 15, b: [-7, -6], R: [-9, -8], g: 0 }), 'out'], [.3, mk({ t: [.16, -.75, -.24], n: [.2, -.1, -.1], u: [.1, 0, -.9], U: [-.6, 0, .6], d: 17, b: [-7, -7], R: [-9, -8], g: 0 })], [.7, P0]),
  reel: seq(1.35, {}, [.13, mk({ t: [-.6, .35, .2], p: [-.12, 0, 0], n: [-.55, .2, .1], u: [-.9, 0, -1.3], f: [-.5, 0, 0], U: [-1.0, 0, 1.3], F: [-.5, 0, 0], d: 10, b: [0, -15], R: [-3, -25], g: 0 }), 'out'], [.45, mk({ t: [.35, -.35, -.2], n: [.3, .1, 0], u: [-.5, 0, -1.0], U: [-.3, 0, 1.1], F: [-.7, 0, 0], d: 19, b: [0, -19], R: [-3, -25], L: [4, -27], g: 0 })], [.85, mk({ t: [.55, -.1, .1], n: [.2, 0, 0], u: [-.3, 0, -.6], U: [-.8, 0, .4], F: [-.8, 0, 0], d: 23, b: [0, -8], R: [-3, -14], L: [4, -6], g: 0 })], [1.35, P0]),
  down: seq(2.7, {}, [.16, mk({ t: [-.7, .3, .2], p: [-.35, 0, 0], n: [-.6, 0, .1], u: [-1.3, 0, -1.4], f: [-.4, 0, 0], U: [-1.4, 0, 1.3], F: [-.4, 0, 0], d: 8, b: [0, -8], g: 0 }), 'out'],
    [.5, mk({ t: [-.12, .12, .05], p: [-1.02, 0, 0], n: [.35, 0, 0], u: [.62, 0, -.75], f: [-.35, 0, 0], h: [.9, 0, 0], U: [.7, 0, .8], F: [-.35, 0, 0], d: 41, b: [0, -20], L: [5, 17], R: [-5, 8], g: 0 }), 'in'],
    [.62, mk({ t: [.02, .12, .05], p: [-.9, 0, 0], n: [.1, 0, 0], u: [.5, 0, -.8], f: [-.4, 0, 0], h: [.9, 0, 0], U: [.55, 0, .85], F: [-.4, 0, 0], d: 37, b: [0, -20], L: [5, 17], R: [-5, 8], g: 0 }), 'out'],
    [1.5, mk({ t: [.05, .08, 0], p: [-.98, 0, 0], n: [.5, .1, 0], u: [.65, 0, -.75], f: [-.35, 0, 0], h: [.9, 0, 0], U: [.7, 0, .8], F: [-.35, 0, 0], d: 41, b: [0, -20], L: [5, 17], R: [-5, 8], g: 0 })],
    [2.1, mk({ t: [.75, -.3, 0], p: [.05, 0, 0], n: [-.1, .2, 0], u: [-.5, 0, -.4], f: [-.6, 0, 0], h: [.9, 0, 0], U: [-1.0, 0, .2], F: [-.5, 0, 0], d: 29, b: [0, 2], R: [0, -10], L: [3, 14], g: 0 })], [2.7, P0]),
  held: seq(3.2, {}, [.62, POSE.kneel, 'io'], [.68, mk({ t: [.55, 0, 0], p: [-.1, 0, 0], n: [-.6, 0, .1], u: [-.9, 0, -1.0], f: [-.4, 0, 0], U: [-1.0, 0, 1.0], F: [-.4, 0, 0], d: 14, b: [0, -8], g: 0 }), 'out'], [1.1, mk({ t: [.5, 0, .05], n: [.5, .2, 0], u: [-.9, 0, -.5], f: [-.9, 0, 0], U: [-1.2, 0, .3], F: [-.9, 0, 0], d: 17, b: [0, -6], g: 0 })], [1.75, mk({ t: [.1, 0, .1], n: [-.4, .1, .2], u: [-.2, 0, -.9], f: [-.4, 0, 0], U: [-.3, 0, .9], F: [-.4, 0, 0], d: -3, b: [0, -2], g: 0 })], [2.2, mk({ t: [.2, 0, 0], n: [.2, 0, 0], u: [-.2, 0, -.7], U: [-.4, 0, .7], d: 6, b: [0, -4], g: 0 })], [3.2, P0]),
  block: seq(.4, {}, [.07, { ...POSE.guard, t: [-.14, .5, 0], d: 18, b: [0, -7], R: [-2, -9] }, 'out'], [.4, POSE.guard]),
  clash: seq(.55, {}, [.09, mk({ t: [-.32, -.7, -.08], n: [0, .6, 0], u: [-2.0, 0, -.9], f: [-.7, 0, 0], h: [.6, 0, 0], U: [-.6, 0, .9], d: 12, b: [-2, -9], R: [-3, -14], g: 0 }), 'out'], [.55, P0]),
  stagger: seq(3.4, {}, [.25, mk({ t: [-.6, .35, .2], n: [-.55, 0, 0], u: [-.8, 0, -1.2], U: [-.7, 0, 1.2], F: [-.5, 0, 0], d: 9, b: [0, -12], R: [-3, -20], g: 0 }), 'out'], [.8, { ...POSE.kneel, d: 33, b: [0, -5], L: [3, 9], R: [-2, -13] }, 'in'], [.95, { ...POSE.kneel, d: 30, t: [.42, .1, .05], b: [0, -5], L: [3, 9], R: [-2, -13] }, 'out'], [2.9, { ...POSE.kneel, d: 32, t: [.62, .1, .05], b: [0, -5], L: [3, 9], R: [-2, -13] }], [3.4, P0]),
  roar: seq(2.4, {}, [.5, { ...POSE.kneel, d: 18, t: [.5, 0, 0], b: [0, -3] }], [.95, { ...POSE.roar, t: [-.42, 0, 0], u: [-.2, 0, -1.25], U: [-.2, 0, 1.25], b: [0, 6], L: [5, 5], R: [-5, -4], g: 0 }, 'out'], [2, { ...POSE.roar, t: [-.36, 0, 0], u: [-.1, 0, -1.2], U: [-.1, 0, 1.2], b: [0, 6], L: [5, 5], R: [-5, -4], g: 0 }], [2.4, P0]),
};
const EASE = { lin: t => t, in: t => t * t * (.25 + .75 * t), out: t => 1 - (1 - t) ** 3, io: t => t * t * (3 - 2 * t) };
// poses are kept as 33 flat numbers (8 joints x 3 angles, crouch, hips aside, hips forward, turn, grip, four for whatever grows on it) so that a frame of animation allocates nothing
const FL = new Map(), JN = Object.keys(KEYS), NJ = 33, flat = p => { if (p.length === NJ) return p; let o = FL.get(p); if (o) return o; FL.set(p, o = new Float32Array(NJ)); JN.forEach((n, i) => { const q = p[n] || Z3; o[i * 3] = q[0]; o[i * 3 + 1] = q[1]; o[i * 3 + 2] = q[2]; }); o[24] = p.d ?? 6; o[25] = p.b?.[0] || 0; o[26] = p.b?.[1] || 0; o[27] = p.s || 0; o[28] = p.g ?? 1; for (let i = 0; i < 4; i++) o[29 + i] = p.w?.[i] || 0; o.L = p.L; o.R = p.R; return o; };
// spring groups: first number, how many, stiffness, damping
const GR = [0, 1, 2, 3, 4, 5, 6, 7].map(j => [j * 3, 3]).concat([[24, 1], [25, 2], [27, 1], [28, 1], [29, 4]]);
export { flat as flatPose }; Object.defineProperty(POSE, 'raw', { value: { ...POSE } }); const QUICK = { guard: 1.5, guardlow: 1.6, crouch: 1.7, air: 1.5 };
export const addMoves = o => { for (const k in o) { const h = o[k].hit; for (const f of o[k].k) { f[1] = flat(f[1]); if (h && f[1] !== POSE.fight && !o[k].stay && f[0] < h[1] + .32 && f !== o[k].k[o[k].k.length - 1]) { const L = f[1].L, R = f[1].R; f[1] = Float32Array.from(f[1]); f[1].L = L; f[1].R = R; const hit = f[0] > h[0]; f[1][26] += hit ? 6 : -5; f[1][24] += hit ? 1.5 : 1; } } MOVES[k] = o[k]; } }; for (const k in POSE) POSE[k] = flat(POSE[k]); addMoves(MOVES);
/** how each body carries itself. m weight (1 = Zhuyang), w stance width, z stagger of the feet, heel raised heel, toe turned-out feet, pace step time, lift knee lift,
    then what it adds to a fighting pose, in the short-hand of POSE */
const o0 = { m: 1, w: 1, z: 5, heel: 0, toe: .12, pace: 1, lift: 1 };
export const FRAME = {
  sun: { ...o0, add: { t: [-.05, .06, 0], n: [.02, -.04, 0], U: [.35, 0, .12], F: [.45, 0, 0], d: -1.5 } },
  bone: { ...o0, m: 1.22, w: 1.16, z: 4, toe: .26, pace: 1.14, lift: .8, add: { t: [.05, .1, 0], n: [-.06, -.06, 0], u: [.12, 0, -.2], f: [.4, 0, 0], U: [.2, 0, .24], F: [.5, 0, 0], d: 1.5 } },
  dragon: { ...o0, m: .88, w: .84, z: 9, heel: .16, toe: .05, pace: .9, lift: 1.15, add: { t: [.05, -.3, .03], n: [-.04, .28, 0], u: [.1, 0, -.12], U: [-.2, 0, .12], F: [.25, 0, 0], d: 2.5 } },
  king: { ...o0, m: 1.05, w: .76, z: 3, toe: .08, pace: 1.12, lift: .85, add: { t: [-.14, .16, 0], n: [.02, -.14, 0], u: [.34, 0, .18], f: [.65, 0, -.1], U: [.62, 0, -.12], F: [.8, 0, .2], d: -4.5 } },
  flame: { ...o0, m: 1.14, w: 1.26, z: 6, toe: .22, pace: .96, lift: 1.1, add: { t: [.08, .14, -.06], n: [-.07, -.1, .04], u: [.42, 0, -.12], f: [.62, 0, 0], U: [.1, 0, .2], F: [-.15, 0, 0], d: 1.5 } },
  lion: { ...o0, m: 1.04, w: 1.22, z: 9, heel: .3, toe: .2, pace: .84, lift: 1.3, add: { t: [.17, .08, 0], n: [-.18, -.06, 0], u: [.1, 0, -.42], f: [.15, 0, 0], U: [-.05, 0, .5], F: [.1, 0, 0], d: 4 } },
  moth: { ...o0, m: .7, w: .72, z: 4, heel: .26, toe: .04, pace: .82, lift: 1.25, add: { t: [-.12, .1, 0], n: [.1, -.08, 0], u: [.05, 0, -.34], f: [.55, 0, 0], U: [.1, 0, .5], F: [.7, 0, 0], d: -5 } },
  mount: { ...o0, m: 1.6, w: 1.24, z: 3, toe: .3, pace: 1.26, lift: .7, add: { t: [.08, .2, 0], n: [-.06, -.18, 0], u: [.3, 0, -.16], f: [.5, 0, 0], U: [.3, 0, .3], F: [.55, 0, 0], d: -1 } },
  abyss: { ...o0, m: 1.2, w: 1.16, z: 6, toe: .28, pace: 1.1, lift: .85, add: { t: [.1, -.08, .03], n: [-.12, .08, 0], u: [.25, 0, -.18], f: [.45, 0, 0], U: [.3, 0, .26], F: [.35, 0, 0], d: 1.5 } },
  sakura: { ...o0, m: .9, w: .94, z: 10, toe: .16, pace: .94, lift: .9, add: { t: [.08, -.5, 0], n: [-.08, .5, 0], u: [.42, 0, .1], f: [.35, 0, 0], U: [.15, 0, .02], F: [.2, 0, 0], d: 4 } },
  phoenix: { ...o0, m: .86, w: .78, z: 7, heel: .22, toe: .06, pace: .88, lift: 1.25, add: { t: [-.06, .42, 0], n: [.06, -.38, 0], u: [.05, 0, -.3], f: [.3, 0, 0], U: [-.1, 0, .62], F: [.6, 0, 0], d: -1 } },
  asura: { ...o0, m: 1.12, w: 1.22, z: 4, toe: .24, pace: 1.02, add: { t: [-.02, .32, 0], n: [0, -.28, 0], u: [.1, 0, -.2], U: [.1, 0, .24], d: 1.5 } },
};
for (const k in FRAME) { const a = FRAME[k].add; a.d ??= 0; a.g = 0; FRAME[k].f = flat(a); FRAME[k].c = CARRY[k]; FRAME[k].w = CARRY[k].w; FRAME[k].z = CARRY[k].z; FRAME[k].lift = CARRY[k].lift; FRAME[k].pace = CARRY[k].pace; }
const PLAIN = { w: 1, z: 5, open: 1, hz: 1, deep: 1, rock: 1, lift: 1, bob: 1, arm: 1, pace: 1, size: 1 };
/** of the ways to write one turn as three angles, the one closest to a: springs run through the numbers, so they must not take the long way round */
const TW = 2 * Math.PI, turnNear = (x, a) => x - TW * Math.round((x - a) / TW), triple = (e, A, i, o) => { let best = 1e9; for (let k = 0; k < 2; k++) { const x = turnNear(k ? e.x + Math.PI : e.x, A[i]), y = turnNear(k ? Math.PI - e.y : e.y, A[i + 1]), z = turnNear(k ? e.z + Math.PI : e.z, A[i + 2]), c = (x - A[i]) ** 2 + (y - A[i + 1]) ** 2 + (z - A[i + 2]) ** 2; if (c < best) { best = c; o[i] = x; o[i + 1] = y; o[i + 2] = z; } } };
/** where along the shaft the second hand holds: ahead of the first on a pole, behind it on a long hilt */
const GRIP = { sun: 17, moth: 16, abyss: 18, mount: 17, bone: -8, sakura: -8 };
const breath = p => { p -= Math.floor(p); return p < .4 ? -Math.cos(p / .4 * Math.PI) : Math.cos((p - .4) / .6 * Math.PI); }; /* in quickly, out slowly */
// stiffness (rad/s) and damping per joint: trunk leads, hands and head arrive last and swing a little past
const SW = [13, 15, 10, 12.5, 11, 9, 12.5, 11, 13, 13, 15, 9, 12], SZ = [.86, .9, .72, .74, .68, .62, .74, .68, .9, .86, .95, 1, .6];
const ZERO3 = V(), eul = new THREE.Euler(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), v6 = V(), v7 = V(), v8 = V(), v9 = V(), v10 = V(), vA = V();
const basis = (d, pole, m) => { v4.copy(d).normalize(); v5.crossVectors(v4, pole).normalize(); v6.crossVectors(v5, v4); return m.makeBasis(v4, v5, v6); };

/** one group of joints a step nearer its pose: an implicit spring. Kept apart from the rest because it runs a few hundred times a frame */
/** a body does not jump into a new movement: for the first tenth of a second it is led there softly */
const EASE_IN = t => { const u = Math.min(1, t / .11); return u * u * (3 - 2 * u); };
function chase(C, W, A, E, F, r, k, f, q, h, inv, dt, moving, own) {
  for (let i = r[0], e = i + r[1]; i < e; i++) {
    const x = C[i]; let g = A[i] + (E[i] - A[i]) * k; if (own !== 0) g += F[i] * own;
    if (dt) { C[i] = (f * x + dt * W[i] + q * g) * inv; W[i] = (W[i] + h * (g - x)) * inv; } else if (!moving) { C[i] = g; W[i] = 0; }
  }
}
/** how the extras stir by themselves: sweep, lift, beats (rad/s) */
const LIVE = { sun: [0, 0, 1], king: [0, 0, 1], moth: [.2, .1, 2.4], phoenix: [.12, .09, 1.7], asura: [.05, .05, 1.1], dragon: [.05, 0, .9], lion: [0, 0, 1], abyss: [.05, 0, .8] };
const P0f = POSE.fight, dead = s => s === 'dead' || s === 'kneel' || s === 'clinch';
/** 揮擊過衝: how far past its mark a blow swings (speed added per radian travelled, and the most any joint gets) */
export const SNAP = { k: 9, max: 15 };
/** 對峙站姿: a machine this heavy stands like a tower. beats a second, how deep the knees give, how far the weight rocks */
/** 選角待機: breath 呼吸起伏, wing 翅膀與浮游件擺動幾成, shift 重心左右換腳（公尺） */
export const IDLE = { shift: 1.3, breath: .42, wing: .8 };
export const SPRINGY = { hz: .26, deep: .45, rock: .12 };
const TAKEN = {}; export const forget = () => { for (const k in TAKEN) delete TAKEN[k]; };
export class Titan extends Rig {
  /** stand like a statue that has motors: see stand.js. drop: begin on one knee, switched off, and rise after `wait` */
  rule(drop, wait = 0) { const L = lord(this.name); this.stance = 'lord'; this.reign = { L, i: 0, x: Float32Array.from(drop ? L.drop : L.beats[0].to), v: new Float32Array(LN), wait, t: 0, held: 0, on: !drop, g: L.beats[0].g ? 1 : 0, w: drop ? 1 : 0 }; return this; }
  /** one step of the motors. Full speed, hard brake, dead stop: the same every time */
  motors(dt) {
    const R = this.reign, B = R.L.beats[R.i], to = B.to, x = R.x, v = R.v, q = Math.sqrt(this.wm), C = this.cur; if (R.wait > 0) R.wait -= dt; else {
      R.t += dt; let run = false; for (let i = 0; i < LN; i++) {
        const A = AXIS[i], e = to[i] - x[i]; if (R.t < A[0] / q) { if (Math.abs(e) > 1e-4) run = true; continue; } if (e === 0) continue; const ae = Math.abs(e), top = Math.min(A[1] * q, Math.sqrt(2 * A[2] * q * q * ae)), h = A[2] * q * q * dt; v[i] = clamp(e > 0 ? top : -top, v[i] - h, v[i] + h);
        if (Math.abs(v[i] * dt) >= ae || ae < 1e-4) { x[i] = to[i]; v[i] = 0; } else { x[i] += v[i] * dt; run = true; } }
      R.g += clamp((B.g ? 1 : 0) - R.g, -3 * dt, 3 * dt); if (!run && !R.on) { R.on = true; R.held = 0; this.shiver = B.snd === 'slam' || B.snd === 'clash' ? .7 : .22; this.onLock?.(B.snd || 'latch', this); } if (R.on && (R.held += dt) > B.hold) { R.i = (R.i + 1) % R.L.beats.length; R.t = 0; R.on = false; } }
    for (let i = 0; i < 16; i++) { C[JOINT[i]] = x[i]; this.cv[JOINT[i]] = 0; }
  }
  /** both arms go where the motors have put the fists */
  arms(w) {
    const R = this.reign, x = R.x, K = this.scale, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), k = this.armK / 48.2, W = (o, i) => o.set(this.p.x + (cs * x[i] * k + sn * x[i + 2] * k) * K, this.p.y + x[i + 1] * K, this.p.z + (cs * x[i + 2] * k - sn * x[i] * k) * K), D = (o, i) => o.set(cs * x[i] + sn * x[i + 2], x[i + 1], cs * x[i + 2] - sn * x[i]).normalize();
    this.fist('R', W(v1, 16), D(vA, 19), w); if (R.g < 1) this.fist('L', W(v1, 22), D(vA, 25), w); if (R.g > 0) { const g = this.grip; this.grip = R.L.beats[R.i].g || R.gl || g; R.gl = this.grip; this.hold2(R.g * w); this.grip = g; }
  }
  constructor(name, scale = 1, solid = true) {
    super(name, scale); const P = this.P, S = scale; this.yaw = 0; this.v = V(); this.cur = Float32Array.from(POSE.idle); this.cv = new Float32Array(NJ); this.hs = { x: 0, v: 0 }; this.sway = new Spring3(); const F = this.F = FRAME[name] || o0; this.mass = F.m; const q = this.wm = 1 / Math.sqrt(F.m); this.ph = Math.random() * 200; this.bp = Math.random(); this.effort = 0; 
    this.shift = new Dyn(.4 * q, .72, -.5); this.gx = new Dyn(1.7 * q, .6, .4); this.gy2 = new Dyn(1.5 * q, .66, .4); this.bx = new Dyn(.62 * q, .8, 0); this.wT = Math.random() * 5; this.gT = Math.random() * 3; this.fT = 3 + Math.random() * 8; this.wx = this.ax = this.ay = 0;
    this.face = 0; this.open = new Dyn(4.2, 1, .4); this.vs = new Spring3(); this.tl = new Spring3(); this.fx = new Spring3(); this.gd = new Dyn(1, .9, 0); this.ln = new Dyn(.75 * q, .55, 0); this.yv = 0; this.turned = false; this.vy = 0; this.tv = 0; this.shiver = 0; this.flip = 1; this.uSway = { value: new THREE.Vector4() }; this.uEx = { value: new THREE.Vector4() }; this.uHide = { value: new THREE.Vector4(1, 1, 1, 1) }; this.flutter = 0; this.frozen = false; const ob = this.mat.onBeforeCompile; this.mat.onBeforeCompile = s => { ob(s); s.uniforms.uSway = this.uSway; s.uniforms.uEx = this.uEx; s.uniforms.uHide = this.uHide; s.uniforms.uExC = { value: P.disc }; }; this.stance = 'idle'; this.move = null; this.y = 0; this.hop = 0; this.extra = V(); this.time = Math.random() * 9; this.speed = 1; this.lookYaw = 0; this.lookPitch = 0;
    const L = n => P.parts[n].pivot; this.legs = ['L', 'R'].map((s, i) => { const h = L('thigh' + s), k = L('shin' + s), f = L('foot' + s), x = i ? -1 : 1; return { s, nt: 'thigh' + s, ns: 'shin' + s, nf: 'foot' + s, x, h: h.clone(), a: k.clone().sub(h), b: f.clone().sub(k), la: k.distanceTo(h), lb: f.distanceTo(k), ank: f.y, p: V(), k: V(), from: V(), to: V(), t: 1, T: 1, home: x * (Math.abs(h.x) + 3) * F.w, z: x * F.z, pitch: 0, sp: 0, yaw: 0, y0: 0, ph: new Dyn(2.4, .6, 0), ox: 0, oz: 0, up: null }; }); this.next = 0; this.legK = (this.legs[0].la + this.legs[0].lb) / 51; this.armK = L('uarmR').distanceTo(L('handR'));
    let tip = V(0, 0, 10); const A = P.geo.attributes.position.array, I = P.geo.index.array, hp = L('handR'); for (const [st, n] of P.ranges.handR) for (let i = st; i < st + n; i++) { const j = I[i] * 3; if (A[j + 2] - hp.z > tip.z) tip.set(A[j] - hp.x, A[j + 1] - hp.y, A[j + 2] - hp.z); } this.tip = tip; this.hilt = V(tip.x * .3 + .6, -5, tip.z * .3); this.reach = (this.armK + tip.z) * S;
    this.hipY = P.parts.pelvis.pivot.y; this.grip = GRIP[name] || 0; this.dual = name === 'flame' || name === 'lion'; this.edge = 'handR'; this.fresh = 0; this.hurt = 0; this.pts = {}; for (const q of P.data.pts) (this.pts[q.k] ||= []).push({ part: q.p, c: V(...q.c) }); this.bodies = P.order.map(n => { const bv = partBVH(P, n); const b = new Body(bv, { kind: 'titan', owner: this, part: n }); b.ghost = !solid; b.on = bv.n > 0; return b; });
    this.skirt = P.skirt && P.skirt.filter(k => k.m).map(k => ({ n: k.n, x: k.x, f: k.f, L: k.pivot.y - k.low, o: this.b[k.n].rest, a: new Dyn(3.4, .5, 0), w: new Dyn(3, .55, 0) }));
    this.wa = V(); this.wb = V(); this.pa = V(); this.pb = V(); this.C = F.c || PLAIN; this.rk = 0; this.hov = 0; this.FF = new Float32Array(NJ); if (GUISE[name]) this.learn(); this.takes = {};
  }
  /** the recording behind a move, worked out the first time this kind of machine needs it */
  take(name) { const c = (CAST[this.name] || {})[name] || CAST.all?.[name]; if (!c) return null; const B = TAKEN[this.name] ||= {}; return B[name] ||= bake(MOVES[name], this, c, POSE.fight, NJ, EASE); }
  /** the stances of guise.js say where the fists are; the angles that put them there are worked out once for each body and kept */
  learn() {
    const F = this.F, L = GUISE[this.name](), B = this.b, A = POSE.fight, S = this.scale, h = this.hipY / 63, e = new THREE.Euler(); if (!F.S) { F.S = {}; for (const k in L) {
      const o = L[k], f = flat({ ...P0, t: o.t, n: [o.n[0] - o.t[0] * .55, o.n[1] - o.t[1], o.n[2]], d: o.d, b: o.b, w: o.e, g: o.g }).slice(); B.pelvis.quaternion.identity(); B.pelvis.position.copy(B.pelvis.rest); B.pelvis.position.y -= (o.d + 1.7) * this.legK; B.pelvis.position.x = o.b[0]; B.pelvis.position.z = B.pelvis.rest.z + o.b[1]; B.torso.quaternion.setFromEuler(e.set(o.t[0], o.t[1], o.t[2], 'YXZ')); this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.updateMatrixWorld(true);
      const T = new THREE.Vector3(), Z = new THREE.Vector3(), q = this.armK / 48.2, put = (s, c, a) => { this.fist(s, T.set(c[0] * q, c[1] * h, c[2] * q).multiplyScalar(S), Z.set(a[0], a[1], a[2]).normalize(), 1); }; put('R', o.r, o.ra); put('L', o.l, o.la); const v = [B.uarmR, B.farmR, B.handR, B.uarmL, B.farmL, B.handL]; for (let i = 0; i < 6; i++) triple(e.setFromQuaternion(v[i].quaternion, 'XYZ'), A, 9 + i * 3, f);
      const D = F.S[k] = new Float32Array(NJ); for (let i = 0; i < NJ; i++) D[i] = f[i] - (k === 'gd' ? POSE.guard : A)[i]; } }
    this.FF.set(F.S.st);
  }
  /** the skirt armour: heavy plates on hinges. The thigh pushes them up, the floor pushes the long ones out, and what lets go of them lets them fall back and knock */
  plates(dt, air, off) {
    const B = this.b, sp = air ? 0 : Math.hypot(this.v.x, this.v.z), fwd = air ? -clamp((this.vy || 0) / 90, -1, 1) * .5 : 0;
    for (const k of this.skirt) {
      const l = this.legs[k.x > 0 ? 0 : 1], q = B[l.nt].quaternion, d = v1.copy(l.a).normalize(), y0 = Math.asin(clamp(d.x * k.x, -1, 1)); d.applyQuaternion(q); let ph = Math.atan2(d.z, -d.y); if (ph < -2.4) ph += TAU; const out = Math.asin(clamp(d.x * k.x, -1, 1)) - y0;
      /* how far the leg has it open, and never less than that */ let need = k.f ? clamp(ph * 1.02 - .05, 0, 2.3) : clamp(-ph * .95 - .04, 0, 1.5), wide = Math.max(0, out - .04);
      if (!air) { const c = Math.max(8, B.pelvis.position.y + k.o.y - 3) / k.L; if (c < 1) { const t = Math.acos(c); need = Math.max(need, t * .9); wide = Math.max(wide, t * .4); } }
      const flow = k.f ? fwd * .3 : clamp(sp / 90) * .34 + Math.max(0, fwd) * .6;
      if (!dt) { k.a.set(need); k.w.set(wide); } else { k.a.to(need + flow, dt); k.w.to(wide + flow * .3, dt); if (k.a.x < need) { k.a.x = need; k.a.v = Math.max(0, k.a.v); } if (k.w.x < wide) { k.w.x = wide; k.w.v = Math.max(0, k.w.v); } }
      B[k.n].quaternion.setFromEuler(eul.set(k.f ? -k.a.x : k.a.x, 0, k.x * k.w.x, 'ZXY'));
    }
  }
  addBodies() { phys.bodies.push(...this.bodies); return this; }
  dropBodies() { phys.bodies = phys.bodies.filter(b => b.owner !== this); }
  kill() { this.dropBodies(); this.trail?.kill(); super.kill(); }
  place(x, z, yaw) { this.p.set(x, phys.ground(x, z), z); this.yaw = yaw; this.v.set(0, 0, 0); this.gy = undefined; this.yv = 0; this.lastYaw = undefined; this.vs.on = false; for (const l of this.legs) { this.foot(l, v1); l.p.copy(v1); l.to.copy(v1); l.t = 1; l.yaw = yaw; } this.update(0); this.update(0); return this; }
  /** the frame a blow lands: the body is already part of the way to where it is being knocked, so that the freeze shows the blow and not the moment before it */
  jolt(k) { const m = this.move, C = this.cur, W = this.cv; if (!m) return; const E = m.take ? m.take[Math.min(m.take.length - 1, 2)] : m.m.k[0][1], r = k / Math.max(m.m.k[0][0] / m.sp, .05) * .35; for (let i = 0; i < 27; i++) { const d = E[i] - C[i]; C[i] += d * k; W[i] += d * r; } m.from.set(C); /* the move goes on from here, not from where the body stood before */ }
  /** the same for whoever strikes: arm, trunk and hips are thrown out to the full length of the blow, and that is the picture the freeze holds */
  strike(k) { const m = this.move, C = this.cur; if (!m || !m.m.hit) return; const K = m.m.k, H = m.m.hits; let e = m.m.hit[1]; if (H) for (const h of H) if (m.t < h[1] + .03) { e = h[1]; break; } let i = 0; while (i < K.length - 1 && K[i][0] < e - .06) i++; const E = m.take ? m.take[Math.min(m.take.length - 1, Math.round((m.m.hits ? e : (m.m.hit[0] + e) / 2) * 30))] : K[i][1]; for (let j = 0; j < 27; j++) if (Math.abs(E[j] - C[j]) < 2.6 || j > 23) C[j] += (E[j] - C[j]) * k; }
  /** how fast a move runs through its own score just now. Yours: a short wind-up, a blow, a breath in which it stays stretched out, and home.
      Theirs: quickly up into the wind-up, held there so that it can be read, then let go all at once; in all it takes as long as it always did */
  rate(m) {
    const t = m.t; if (m.rec && t >= m.m.hit[1]) return m.rec; if (m.up) { if (t < m.ct) { /* drawn back, held for a beat, let go */ const a = Math.min(m.m.k[0][0], m.ct * .6), h = a + (m.ct - a) * .3, c = m.ct * TUNE.tempo.shape[t < a ? 0 : t < h ? 1 : 2]; return m.up * (t < a ? a : t < h ? h - a : m.ct - h) / c; } return t < m.m.hit[1] ? m.mid : t < m.m.hit[1] + .08 ? .85 : 1.45; }
    if (m.ct) { const a = Math.min(m.m.k[0][0], m.ct * .6), h = a + (m.ct - a) * .3; return t < a ? a / (m.ct * .36) : t < h ? (h - a) / (m.ct * .42) : t < m.ct ? (m.ct - h) / (m.ct * .22) : 1.1; } return 1;
  }
  /** moved in an instant: the feet are already where they belong, the pose stays */
  snap() { this.v.set(0, 0, 0); this.gy = undefined; this.vs.on = false; for (const l of this.legs) { this.foot(l, v1); l.p.copy(v1); l.to.copy(v1); l.t = 1; l.yaw = this.yaw; } return this; }
  dir(o = V()) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  foot(l, o) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), S = this.scale, k = this.stance === 'idle' ? .25 : 1, z = l.z * k + l.oz, h = l.home + l.ox; o.set(this.p.x + (c * h + s * z) * S, 0, this.p.z + (-s * h + c * z) * S); o.y = phys.ground(o.x, o.z); return o; }
  act(name, sp = 1, cb) { const m = MOVES[name]; this.cur[27] -= TAU * Math.round(this.cur[27] / TAU); this.cur[16] -= TAU * Math.round(this.cur[16] / TAU); this.move = { m, name, t: 0, sp, cb, from: Float32Array.from(this.cur), hit: new Set(), done: {}, take: this.take(name) }; return this.move; }
  get busy() { return !!this.move; }
  /** turn towards a heading like something heavy: it builds up, is capped, and carries on a little past */
  turnTo(want, rate, dt, f = 1.5) { this.turned = true; const w = f * TAU * this.wm, h = dt * w * w, e = angDiff(this.yaw, want); this.yv = clamp((this.yv + h * e) / (1 + 2 * dt * .74 * w + dt * h), -rate, rate); this.yaw += this.yv * dt; }
  /** a blow arriving along world direction (x, z) with force k; hi: struck above (+1) or below (-1) the chest. Rises with force, never past a ceiling */
  flinch(x, z, k, hi = 0) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), fw = x * s + z * c, sd = x * c - z * s, q = k / this.mass, v = this.fx.v; v.x += fw * q * (1 + hi * .5); v.z -= sd * q * .9; v.y += (sd > 0 ? 1 : -1) * q * .55 * (.4 + Math.abs(sd)); this.hv = (this.hv || 0) - Math.min(26, q * 5); this.cv[6] += fw * q * 1.6; this.cv[9] += fw * q * .8; this.cv[18] += fw * q * .8; this.cv[11] -= q * .5; this.cv[20] += q * .5; this.shiver = Math.min(1.4, k * .42); this.effort = Math.min(1, this.effort + k * .06); }
  /** the feet follow the same score as the arms: when the next key asks for a new footing, that foot leaves the ground so as to land with it */
  steps(dt) {
    const m = this.move; let E = null, left = .3; const R = !m && this.stance === 'lord' && this.reign; if (m) { const K = m.m.k; let i = 0; while (i < K.length - 1 && m.t > K[i][0]) i++; E = K[i][1]; left = (K[i][0] - m.t) / m.sp; if (m.take) E = m.take[Math.min(m.take.length - 1, Math.round(m.t * 30) + 2)]; }
    for (const l of this.legs) { const w = E && E[l.s], up = w && w.length > 2 ? w : null; if (up) { if (!l.up) { l.up = up; l.k.x = l.p.x - this.p.x; l.k.y = l.p.y - this.p.y; l.k.z = l.p.z - this.p.z; l.t = 1; } l.up = up; continue; }
      if (l.up) { l.up = null; l.ox = l.oz = 0; l.t = 0; l.T = .3; l.y0 = l.yaw; l.from.copy(l.p); this.next = l === this.legs[0] ? 0 : 1; }
      const ox = R ? l.x * R.L.beats[0].w : w ? w[0] : 0, oz = R ? l.x * R.L.beats[0].z : w ? w[1] : 0; if (ox === l.ox && oz === l.oz) continue; const far = Math.abs(ox - l.ox) + Math.abs(oz - l.oz); l.ox = ox; l.oz = oz; if (far > 5 && this.y <= .2 * this.scale && m) { l.y0 = l.yaw; l.from.copy(l.p); l.t = 0; l.T = clamp((w?.land !== undefined ? (w.land - m.t) / m.sp + .05 : left) * .92, .12, .55) * Math.max(1, Math.sqrt(this.scale)); l.hard = far > 18; } }
  }
  /** a foot carried through the air towards a place given from the hip: the kick */
  lift(l, dt) {
    const S = this.scale, s = Math.sin(this.yaw), c = Math.cos(this.yaw), u = l.up, x = l.h.x + u[0], tx = (c * x + s * u[2]) * S, tz = (-s * x + c * u[2]) * S, ty = u[1] * S, k = dt ? 1 - Math.exp(-24 * dt * (this.move?.sp || 1)) : 1;
    l.k.x += (tx - l.k.x) * k; l.k.y += (ty - l.k.y) * k; l.k.z += (tz - l.k.z) * k; l.p.set(this.p.x + l.k.x, this.p.y + l.k.y, this.p.z + l.k.z); l.pitch += ((u[3] || 0) - l.pitch) * k; l.yaw = this.yaw; l.t = 1;
  }
  cutting() { const m = this.move; if (!m || !m.m.hit) return false; const H = m.m.hits; if (!H) return m.t >= m.m.hit[0] && m.t <= m.m.hit[1] + .05; for (let i = 0; i < H.length; i++) if (m.t >= H[i][0] && m.t <= H[i][1] + .05) return true; return false; }
  update(dt) {
    const S = this.scale, sp = Math.hypot(this.v.x, this.v.z) / S; this.time += dt; this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; { const h = this.move?.m.hop, q = h ? (this.move.t - h[0]) / (h[1] - h[0]) : 0; this.hop = q > 0 && q < 1 ? 4 * h[2] * q * (1 - q) * S : 0; const a = this.move?.m.air; if (a && this.move.t > a[0] && this.move.t < a[1]) { /* up fast, hang, down faster: a plateau of `hang` seconds between two unequal arcs */ const H = this.move.m.hang || 0, D = a[1] - a[0] - H, u = this.move.t - a[0], r = D * .56, d = D - r; this.hop = a[2] * S * (u < r ? 1 - (1 - u / r) ** 2 : u < r + H ? 1 + .03 * Math.sin((u - r) / H * Math.PI) : 1 - ((u - r - H) / d) ** 2.2); } } const Y = this.y + this.hop, air = Y > .2 * S;
    // feet: one swings while the other stays planted in the world
    const Ts = clamp(36 / (sp + 8) * lerp(1, .6, clamp((sp - 16) / 24)), .27, 2.2) * this.F.pace * Math.sqrt(S) * (S < .6 ? 1.5 : 1), g = this.gy ?? phys.ground(this.p.x, this.p.z);
    if (this.uHurt.value !== this.hurt) this.uHurt.value += (this.hurt - this.uHurt.value) * Math.min(1, dt * 5);
    this.steps(dt);
    /* 急停: a run that ends plants the hind foot hard and sinks into the knees, nobody glides to a halt */
    if (dt && !this.move && !air && this.stance !== 'idle') { if (sp > 20) this.ran = .16; else if (this.ran > 0 && (this.ran -= dt) && sp < 11) { this.ran = 0; const l = this.legs[this.next]; if (!l.up) { l.t = 0; l.T = .15; l.y0 = l.yaw; l.from.copy(l.p); l.hard = true; } this.hv = (this.hv || 0) - 15; this.cv[0] += 1.3; } }
    /* some never touch the floor: the feet hang under them and trail */
    { const c = this.C, on = c.float && !air && !this.move && this.stance === 'fight'; this.hov += ((on ? c.idle ? 1 : clamp((sp - 8) / 16) : 0) - this.hov) * (1 - Math.exp(-(on ? 5 : 16) * dt)); }
    const hov = this.hov > .06 ? this.hov : 0;
    for (let i = 0; i < 2; i++) { const l = this.legs[i];
      if (hov && !l.up) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), back = clamp((this.v.x * s + this.v.z * c) / S / 40, -1, 1) * 15; this.foot(l, v1); v1.x -= s * back * S; v1.z -= c * back * S; v1.y += hov * (this.C.float + (i ? 5 : 0) + 1.2 * Math.sin(this.time * 2.1 + i)) * S; l.p.lerp(v1, dt ? 1 - Math.exp(-18 * dt) : 1); l.t = 1; l.pitch = l.ph.to(.5 * hov, dt); l.yaw = this.yaw; l.hv = true; continue; }
      if (l.hv) { l.hv = false; this.foot(l, l.p); l.pitch = 0; l.ph.set(0); if (this.y < 1) this.onStep?.(l.p, 6); }
      if (l.up) { this.lift(l, dt); if (air) l.air = true; continue; }
      if (air) { this.foot(l, l.p); l.p.y = g + Y + (i ? 5 : 1) * S; l.t = 1; l.pitch = l.ph.to(.55, dt); l.yaw = this.yaw; l.air = true; continue; }
      if (l.air) { l.air = false; this.foot(l, l.p); l.pitch = 0; l.ph.set(0); }
      if (l.t < 1) { l.t = Math.min(1, l.t + dt / l.T); this.foot(l, l.to).addScaledVector(this.v, l.T * (1 - l.t) + l.T * .5); l.to.y = phys.ground(l.to.x, l.to.z); /* a minimum-jerk swing: peels off, flies, then drops the last metre faster than it rose */ const t = l.t, k = t * t * t * (t * (t * 6 - 15) + 10); l.p.copy(l.from).addScaledVector(v3.subVectors(l.to, l.from), k); l.p.y += Math.sin(Math.PI * t ** .72) * lerp(4, 11, clamp(sp / 20)) * this.F.lift * S; l.pitch = (Math.sin(t * Math.PI * 2) * .42 + (t < .3 ? .25 * Math.sin(t / .3 * Math.PI) : 0)) * clamp(.25 + sp / 9); l.yaw = l.y0 + angDiff(l.y0, this.yaw) * k; if (l.t >= 1) { l.p.copy(l.to); l.pitch = 0; { const q = clamp(sp, 3, 24) * Math.sqrt(this.mass) * this.C.bob; this.hv = (this.hv || 0) - q; this.cv[0] += .013 * q; this.cv[6] += .024 * q; this.cv[9] += .012 * q; this.cv[18] += .012 * q; this.cv[8] += l.x * .012 * q; } this.onStep?.(l.p, l.hard ? Math.max(sp, 22) : sp); l.hard = false; this.next = 1 - i; } }
    }
    if (!air && !hov) { const n = this.legs[this.next], o = this.legs[1 - this.next]; if (n.t >= 1 && o.t >= 1 && !n.up && !o.up) { const e = this.foot(n, v1).distanceTo(n.p) / S, e2 = this.foot(o, v2).distanceTo(o.p) / S, l = e2 > e + 3 ? o : n; if (Math.max(e, e2) > (sp > 2 ? 4 : 7) || Math.abs(angDiff(n.yaw, this.yaw)) > .5) { l.t = 0; l.T = this.move ? Math.min(Ts, .34 * Math.sqrt(S < .6 ? 1 : S)) : Ts; l.y0 = l.yaw; l.from.copy(l.p); this.next = l === this.legs[0] ? 0 : 1; } } }
    /* no splits: past four fifths of the leg a planted foot loses its grip and is dragged along */
    if (!air) for (const l of this.legs) { if (l.up) continue; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), hx = this.p.x + c * l.h.x * S, hz = this.p.z - s * l.h.x * S, x = l.p.x - hx, z = l.p.z - hz, d = Math.sqrt(x * x + z * z), M = (l.la + l.lb) * .78 * S; if (d > M) { l.p.x = hx + x / d * M; l.p.z = hz + z / d * M; if (l.t >= 1) l.p.y = phys.ground(l.p.x, l.p.z); } }
    // key poses are only targets: each joint chases its own with a spring. The target is read slightly ahead (the lag of that spring is 2z/w),
    // so the blade still arrives inside the window in which it cuts, while hands and head keep a little of their delay
    const m = this.move, C = this.cur, W = this.cv, B = this.b; let K, mt = 0;
    let msp = m ? m.sp : 1; if (m) { msp *= this.rate(m); m.t += dt * msp; mt = m.t; K = m.m.k; m.cb?.(m, this);
      /* the blow does not stop at its mark: every joint is let go with some of its speed left, swings past and is pulled back by its own spring */
      if (m.m.hit && !m.ov && m.t >= m.m.hit[1] && !m.sk) { m.ov = 1; let i = 0; while (i < K.length - 1 && K[i][0] < m.m.hit[1] - .06) i++; const E = K[i][1], A = i ? K[i - 1][1] : m.from; if (!m.take) for (let j = 0; j < 24; j++) W[j] += clamp((E[j] - A[j]) * SNAP.k, -SNAP.max, SNAP.max); }
      if (m.t >= m.m.len && this.move === m) { this.move = null; m.end?.(); } }
    if (!this.move) { if (Math.abs(C[27]) > 3.2) C[27] -= TAU * Math.round(C[27] / TAU); if (Math.abs(C[16]) > 3.2) C[16] -= TAU * Math.round(C[16] / TAU); if (Math.abs(C[29]) > 3.2 && this.P.disc !== 100) C[29] -= TAU * Math.round(C[29] / TAU); } const st = this.stance, rest = POSE[st] || POSE.idle, fast = m ? (m.take ? 1.25 + 1.75 * EASE_IN(m.age = (m.age || 0) + dt) : 2.1) * Math.max(1, msp) : (QUICK[st] || .62) * this.wm, my = this.F.S, gd = my && (m ? m.name === 'block' : st === 'guard'), own = this.F.f && !dead(st) ? my && (gd || m || st === 'fight') ? 1 : st === 'fight' ? 1 : st === 'idle' ? .45 : .3 : 0;
    /* standing it holds its own stance; the faster it walks in, the more it goes over into its own way of coming at somebody */ if (my) { const fw = (this.v.x * Math.sin(this.yaw) + this.v.z * Math.cos(this.yaw)) / S, to = m || air || st !== 'fight' ? 0 : clamp((fw - 14) / 26); this.rk += (to - this.rk) * (1 - Math.exp(-7 * dt)); const q = this.rk, A0 = my.st, A1 = my.go, o = this.FF; for (let i = 0; i < NJ; i++) o[i] = A0[i] + (A1[i] - A0[i]) * q; }
    const FF = gd ? my.gd : my && (m || st === 'fight') ? this.FF : this.F.f;
    const reign = st === 'lord' && this.reign && !m; if (reign) { const u = Math.exp(-3.2 * dt); C[27] *= u; C[16] *= u; W[27] *= u; W[16] *= u; if (dt) this.motors(dt); else for (let i = 0; i < 16; i++) C[JOINT[i]] = this.reign.x[i]; }
    for (let j = 0; j < 13; j++) {
      if (reign && (j < 3 || j > 8)) continue; const w = SW[j] * fast, z = SZ[j], f = 1 + 2 * dt * z * w, h = dt * w * w, q = dt * h, inv = 1 / (f + q); let A = rest, E = rest, k = 1;
      if (m && m.take) { const L = m.take, t = Math.min(L.length - 1.001, (mt + 2 * z / w * msp * .9) * 30), i = Math.floor(t); A = L[i]; E = L[i + 1]; k = t - i; } else if (m) { const t = mt + 2 * z / w * msp * (j < 3 ? .9 : .72); let i = 0; while (i < K.length - 1 && t > K[i][0]) i++; const t0 = i ? K[i - 1][0] : 0; A = i ? K[i - 1][1] : m.from; E = K[i][1]; k = EASE[K[i][2]](clamp((t - t0) / (K[i][0] - t0))); }
      chase(C, W, A, E, FF, GR[j], k, f, q, h, inv, dt, !!m, m?.take ? 0 : own ? m && !gd ? (A === P0f ? 1 - k : 0) + (E === P0f ? k : 0) : own : 0);
    }
    // nothing here shares a clock: breath, weight, gaze and grip each run on their own irregular time
    const w = m ? .25 : clamp(sp / 14), a = clamp((this.legs[0].p.x - this.legs[1].p.x) * Math.sin(this.yaw) / S / 26 + (this.legs[0].p.z - this.legs[1].p.z) * Math.cos(this.yaw) / S / 26, -1, 1), alive = st !== 'dead', still = !m && sp < 3 && alive, N = this.time + this.ph;
    this.effort = clamp(this.effort + dt * (m ? .22 : sp > 12 ? .05 : -.09)); this.bp += dt * (.2 * this.wm / Math.sqrt(S)) * (1 + .3 * noise1(N * .17) + this.effort * .9); const amp = alive ? reign ? IDLE.breath : .3 * (1 + this.effort) : 0, br = breath(this.bp) * amp, br2 = breath(this.bp - .13) * amp, br3 = breath(this.bp - .24) * amp;
    if (dt) {
      if ((this.wT -= dt) < 0) { this.wT = 3.4 + Math.random() * 6; const q = .45 + Math.random() * .55; this.wx = this.wx > 0 ? -q : q; } this.shift.to(reign ? this.wx * IDLE.shift : 0, dt);
      if ((this.gT -= dt) < 0) { const calm = st === 'idle'; this.gT = Math.random() < .35 ? .5 + Math.random() * .7 : 1.6 + Math.random() * 4; const away = Math.random() < (calm ? .3 : 0); this.ax = away ? (Math.random() - .5) * .3 : 0; this.ay = 0; } this.gx.to(m || !alive || reign ? 0 : this.ax, dt); this.gy2.to(m || !alive ? 0 : this.ay, dt); this.bx.to(m || !alive || reign ? 0 : this.ax, dt);
      
    }
    // inertia: the trunk leans into a start, is thrown on by a stop, and is dragged behind a turn while the head already looks ahead
    if (dt) {
      const Y = this.lastYaw === undefined ? 0 : clamp(angDiff(this.lastYaw, this.yaw) / dt, -4, 4); this.lastYaw = this.yaw; if (!this.turned) { this.yv *= Math.exp(-9 * dt); this.yaw += this.yv * dt; } this.turned = false;
      const L = this.vs.to(this.v, .8 * TAU * this.wm, .8, dt), s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = (this.v.x - L.x) / S, dz = (this.v.z - L.z) / S, fw = dx * s + dz * c, sd = dx * c - dz * s, run = (this.v.x * s + this.v.z * c) / S;
      v1.set(clamp(fw > 0 === run >= 0 ? Math.abs(fw) * .0045 : Math.abs(fw) * .009, 0, .3) * (run < -4 ? -.6 : 1), -Y * .085, clamp(-sd * .0055 - Y * run * .0012, -.22, .22)); this.tl.to(v1, 1.15 * TAU * this.wm, .46, dt, -.25);
      this.fx.to(ZERO3, 1.55 * TAU * this.wm, .3, dt);
      v1.copy(this.v).multiplyScalar(-.34); v1.x -= c * Y * 9; v1.z += s * Y * 9; v1.y = Math.min(16, this.v.length() * .1); { const q = gust(U.uT.value, this.p.x + this.p.z) * 5; v1.x += q * .9; v1.z += q * .45; this.uSway.value.w = q * .3 + Math.min(3, this.v.length() * .03); } v1.clampLength(0, 34); const q = this.sway.to(v1, .57 * TAU, .36, dt, .3); this.uSway.value.x = q.x; this.uSway.value.y = q.y; this.uSway.value.z = q.z;
    }
    // on guard nobody stands still: the weight goes down and up on the knees, hands and shoulders a little behind. Heavy ones slowly, light ones quickly
    this.bob = clamp((this.bob || 0) + (st === 'fight' && !m && !air && alive ? dt * 3.5 : -dt * 8)); const Y9 = this.C; this.bt = (this.bt || 0) + dt * TAU * SPRINGY.hz * Y9.hz * this.wm; const bk = this.bob * (1 - w * .7), b1 = Math.sin(this.bt + .55 * Math.sin(this.bt)) * bk, b2 = Math.sin(this.bt - .7) * bk, b3 = Math.sin(this.bt - 1.3) * bk;
    const fx = sat(this.fx.p.x, .36), fy = sat(this.fx.p.y, .3), fz = sat(this.fx.p.z, .3), T0 = this.tl.p, sh = this.shift.x;
    for (let j = 0; j < 8; j++) {
      const n = JN[j]; let x = C[j * 3], y = C[j * 3 + 1], z = C[j * 3 + 2];
      if (n === 't') { x += b2 * .012 + br * .024 + w * .06 + this.extra.x + T0.x + fx; y += -a * .16 * w + this.extra.y + T0.y + fy + this.bx.x * .28; z += a * .02 + this.extra.z + T0.z + fz - sh * .05; }
      else if (n === 'p') { y += a * .12 * w + T0.y * .3; x += T0.x * .25 + fx * .22; z += sh * .045 + T0.z * .3; }
      else if (n === 'u') { x += b3 * .015 + a * .42 * w * Y9.arm + br3 * .012; z -= br2 * .02 - T0.z * .5; } else if (n === 'U') { x -= b3 * .013 + a * .42 * w * Y9.arm - br2 * .01; z += br3 * .02 + T0.z * .5; }
      else if (n === 'F') x -= Math.max(0, a) * .25 * w; else if (n === 'f') x -= br3 * .012;
      else if (n === 'n') { y += this.lookYaw - this.open.x * .7 + this.gx.x - T0.y * 1.7 - this.bx.x * .28; x += this.lookPitch + this.gy2.x - br2 * .032 - T0.x * .5 - fx * .5; z += -T0.z * .6; } else if (n === 'h') x += br3 * .035;
      eul.set(x, y, z, j < 3 ? 'YXZ' : 'XYZ'); B[KEYS[n]].quaternion.setFromEuler(eul);
    }
    { const q = LIVE[this.name], U4 = this.uEx.value; if (q) { this.flutter = Math.max(0, this.flutter - dt * 1.6); const fl = reign ? q[2] * IDLE.wing : q[2] + this.flutter * 9 + w * 3; this.fph = (this.fph || 0) + dt * fl; const s = Math.sin(this.fph) * (reign ? IDLE.wing : 1), g = q[0] * (1 + this.flutter * 2.4); U4.x = C[29] + s * g + this.effort * .05; U4.y = C[30] + Math.sin(this.fph - .9) * (reign ? IDLE.wing : 1) * q[1] * (1 + this.flutter * 2.4); U4.z = C[31] - T0.y * 2.6 - this.tl.p.z * 1.4; U4.w = C[32] + br * .03 - w * .1; } }
    // body height: never further from a planted foot than the leg is long
    const heel = this.F.heel * (st === 'fight' || QUICK[st] ? 1 : st === 'idle' ? .5 : 0), rise = 12 * Math.sin(heel), base = this.legs[0].h.y, off = B.pelvis.rest.y - base, gy = this.gy = this.gy === undefined || !dt ? this.gd.set(g) : this.gd.to(g, dt); this.p.y = gy + Y; { const o = dt ? this.open.to(!m && st === 'fight' && !air ? this.face * (1 - w * .5) : m && this.face && Math.abs(C[27]) < 1 ? Math.sign(this.face) * clamp(-Math.sign(this.face) * (C[JN.indexOf('t') * 3 + 1] + C[JN.indexOf('p') * 3 + 1]) + .2, 0, 1.2) : 0, dt) : this.open.x; this.root.rotation.y = this.yaw + C[27] + o; } const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); let hy = base - (C[24] + 1.7 + b1 * SPRINGY.deep * this.C.deep - 1.7 * (1 - bk)) * this.legK - w * 2.5 + Math.abs(a) * -1.5 * w + br * .16 - Math.abs(sh) * .9 + heel * 5 + hov * (this.C.float || 0) * .85;
    if (!air) for (const l of this.legs) { if (l.up) continue; const qx = l.h.x + C[25], hx = this.p.x + (cs * qx + sn * C[26]) * S, hz = this.p.z + (cs * C[26] - sn * qx) * S, d2 = ((l.p.x - hx) ** 2 + (l.p.z - hz) ** 2) / S / S, R = (l.la + l.lb) * .992; hy = Math.min(hy, (l.p.y - this.p.y) / S + l.ank + rise + Math.sqrt(Math.max(90, R * R - d2))); }
    if (this.hy === undefined || !dt) { this.hy = hy; this.hv = 0; } else { this.hs.x = this.hy; this.hs.v = this.hv; this.hy = spring(this.hs, hy, 15 * this.wm, .62, dt); this.hv = this.hs.v; } this.ln.to((this.legs[0].t < 1 ? -1 : this.legs[1].t < 1 ? 1 : 0) * 2.2 * w, dt);
    this.shiver = this.frozen ? this.shiver : this.shiver * Math.exp(-20 * dt); this.flip = -this.flip; this.rattle = this.rattle > .02 ? this.rattle * Math.exp(-dt * (this.frozen ? 0 : 16)) : 0; { const cq = Math.cos(C[27]), sq = Math.sin(C[27]); v1.set(cq * C[25] - sq * C[26], 0, sq * C[25] + cq * C[26]); } B.pelvis.position.set(v1.x + this.ln.x + sh * 2.1 + (this.frozen ? this.flip * this.shiver * .6 : 0) + this.flip * TUNE.look.rattle * (this.rattle || 0), Math.max(9, this.hy) + off, B.pelvis.rest.z + v1.z + b2 * SPRINGY.rock * this.C.rock);
    // legs
    this.root.updateMatrixWorld(true); const pq = B.pelvis.quaternion; M3.copy(this.root.matrixWorld).invert();
    for (const l of this.legs) {
      const bt = B[l.nt], bs = B[l.ns], bf = B[l.nf], H = v1.copy(bt.rest).applyQuaternion(pq).add(B.pelvis.position); const T = v2.copy(l.p).applyMatrix4(M3); T.y += l.ank + rise; const D = v7.copy(T).sub(H), d = clamp(D.length(), 8, (l.la + l.lb) * .999); D.normalize(); const fw = v3.set(Math.sin(angDiff(this.yaw, l.yaw)) * .6 + l.x * (this.F.toe * .6 + .05), 0, 1).normalize(); const pole = v8.copy(fw).addScaledVector(D, -fw.dot(D)).normalize();
      const ca = clamp((l.la * l.la + d * d - l.lb * l.lb) / (2 * l.la * d), -1, 1), sa = Math.sqrt(1 - ca * ca), kn = v9.copy(D).multiplyScalar(ca * l.la).addScaledVector(pole, sa * l.la), sh = v10.copy(D).multiplyScalar(d).sub(kn);
      const zf = v3.set(0, 0, 1); basis(kn, pole, M1); basis(l.a, zf, M2); const qw = Q1.setFromRotationMatrix(M1.multiply(M2.transpose())); bt.quaternion.copy(pq).invert().multiply(qw); basis(sh, pole, M1); basis(l.b, zf, M2); const qs = Q2.setFromRotationMatrix(M1.multiply(M2.transpose())); bs.quaternion.copy(qw).invert().multiply(qs);
      const qf = Q3.setFromEuler(eul.set(l.pitch + heel, angDiff(this.yaw, l.yaw) + l.x * this.F.toe, 0, 'YXZ')); bf.quaternion.copy(qs).invert().multiply(qf);
    }
    if (this.skirt) this.plates(dt, air, off);
    this.root.updateMatrixWorld(true); if (!air) { this.keepUp('uarmR', B.handR, ZERO3, 7 * S, .8); this.keepUp('uarmL', B.handL, ZERO3, 7 * S, .8); this.keepUp('handR', B.handR, this.tip, .6 * S, 1.5); }
    if (this.reign) { const R = this.reign; R.w = dt ? clamp(R.w + (reign ? dt * 4 : -dt * 6)) : reign ? 1 : R.w; if (R.w > 0) this.arms(R.w * R.w * (3 - 2 * R.w)); else if (st !== 'lord') this.reign = null; }
    if (this.grip && C[28] > .02 && !dead(st) && !reign) this.hold2(C[28]);
    for (const b of this.bodies) b.set(this.b[b.part].matrixWorld, b.s === 1 && !b.r);
    this.pa.copy(this.wa); this.pb.copy(this.wb); { const lf = this.move?.m.left ? 'handL' : 'handR'; if (lf !== this.edge) { this.edge = lf; this.fresh = 2; } this.at(lf, this.hilt, this.wa); this.at(lf, this.tip, this.wb); } if (this.fresh > 0 && this.fresh--) { this.pa.copy(this.wa); this.pb.copy(this.wb); } if (dt > 1e-4) this.tv = v1.subVectors(this.wb, this.pb).length() / dt; this.trail?.add(v1.copy(this.wa).lerp(this.wb, .35), this.wb, dt > 0 && this.cutting() && (!this.move.m.blunt || this.move.m.left && this.dual || this.name === 'mount'), dt, v2.setFromMatrixPosition(B[this.move?.m.left ? 'uarmL' : 'uarmR'].matrixWorld), !!this.move && (this.move.m.slam || this.move.m.brk || this.move.sk > 0 || this.move.full));
  }
  /** the second hand closes on the shaft */
  hold2(w) { v1.set(0, -4, this.grip).applyMatrix4(this.b.handR.matrixWorld); vA.set(0, 0, 1).transformDirection(this.b.handR.matrixWorld); this.fist('L', v1, vA, w, 9); }
  /** a two-bone reach: the fist of side s goes to T, what it holds lies along Z; blended in by w and let go when T is out of reach */
  fist(s, T, Z, w, far = 1e3) {
    const B = this.b, S = this.scale, R = s === 'R', u = R ? B.uarmR : B.uarmL, f = R ? B.farmR : B.farmL, h = R ? B.handR : B.handL, H = v2.setFromMatrixPosition(u.matrixWorld), D = v7.subVectors(T, H).divideScalar(S), la = f.rest.length(), lb = h.rest.length(), L = (la + lb) * .995, d0 = D.length(); w *= clamp(1 - (d0 - L) / far); if (w <= .01) return; const d = clamp(d0, 9, L); D.normalize();
    const tq = B.torso.getWorldQuaternion(Q3), pole = v8.set(R ? -.62 : .62, -.7, -.35).applyQuaternion(tq); pole.addScaledVector(D, -pole.dot(D)).normalize(); const ca = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sa = Math.sqrt(1 - ca * ca), kn = v9.copy(D).multiplyScalar(ca * la).addScaledVector(pole, sa * la), sh = v10.copy(D).multiplyScalar(d).sub(kn), back = v3.set(0, 0, -1);
    basis(kn, pole, M1); basis(f.rest, back, M2); const qu = Q1.setFromRotationMatrix(M1.multiply(M2.transpose())); QA.copy(tq).invert().multiply(qu); u.quaternion.slerp(QA, w); basis(sh, pole, M1); basis(h.rest, back, M2); const qf = Q2.setFromRotationMatrix(M1.multiply(M2.transpose())); QA.copy(qu).invert().multiply(qf); f.quaternion.slerp(QA, w);
    // the fist turns until its hollow lies along the shaft
    const y = v6.copy(sh).normalize().negate(); y.addScaledVector(Z, -y.dot(Z)); if (y.lengthSq() > .02) { y.normalize(); v4.crossVectors(y, Z); M1.makeBasis(v4, y, Z); QA.setFromRotationMatrix(M1).premultiply(Q3.copy(qf).invert()); h.quaternion.slerp(QA, w); } u.updateMatrixWorld(true);
  }
  /** nothing it holds goes through the ground: if point l of bone o would sink below the surface, joint n turns (up to lim) until it rests on it */
  keepUp(n, o, l, gap, lim) {
    const T = v1.copy(l).applyMatrix4(o.matrixWorld), y = phys.ground(T.x, T.z) + gap; if (T.y >= y) return; const J = this.b[n], P = v2.setFromMatrixPosition(J.matrixWorld), D = v3.subVectors(T, P), L = D.length(); if (L < 1e-3) return;
    const an = Math.min(lim, Math.asin(clamp((y - P.y) / L, -1, 1)) - Math.asin(clamp(D.y / L, -1, 1))); if (!(an > 0)) return; const ax = v5.set(-D.z, 0, D.x); if (ax.lengthSq() < 1e-6) ax.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); ax.normalize();
    J.parent.getWorldQuaternion(Q2); Q1.setFromAxisAngle(ax, an).multiply(Q2); J.quaternion.premultiply(Q2.invert().multiply(Q1)); J.updateMatrixWorld(true);
  }
  makeTrail(c) { this.trail = new Trail(c, 26, this.name); return this; }
}
