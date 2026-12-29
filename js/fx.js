// Smoke, sparks, tracers, debris, shock rings, blade trails and screen shake.
import { TUNE } from './tune.js';
import { THREE, casts, V, U, FOG_PARS, scene, camera, q, dyn, rand, clamp, sun, hemi, cfg, paint, partGeo, protos, flashSky, Spring3, Dyn, TAU, sat } from './core.js';
import { inp } from './input.js';
import { phys } from './phys.js';
import { prim } from './world.js';
import { ring, star, NOISE, solidStep, solidClear } from './solid.js';
// Every particle is written once, when it is born; the vertex shader then works out where it is from its age alone:
//   x(t) = x0 + v0 (1 - e^-dt) / d      y also falls by g (t - (1 - e^-dt) / d) / d
const N = 1600, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
const pool = new THREE.InstancedInterleavedBuffer(new Float32Array(N * 20), 20); pool.setUsage(THREE.DynamicDrawUsage); ['iP', 'iV', 'iC', 'iS', 'iX'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(pool, 4, i * 4)));
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, puff: { value: null }, uL: { value: new THREE.Color() }, uA: { value: new THREE.Color() } },
  vertexShader: `attribute vec4 iP,iV,iC,iS,iX;uniform float uT;varying vec2 v;varying vec4 c;varying vec3 vN;varying vec3 vx;varying vec3 vW;void main(){
   float t=uT-iP.w,h=t/iV.w;if(h<0.||h>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   float d=max(iS.z,.001),e=(1.-exp(-d*t))/d;vec3 o=iP.xyz+iV.xyz*e;o.y-=iS.w*(t-e)/d;float add=mod(iX.z,2.),em=floor(iX.z*.5);
   float sz=mix(iS.x,iS.y,1.-(1.-h)*(1.-h)),r=iX.x+iX.w*t,s=sin(r),k=cos(r);vec2 p=mat2(k,s,-s,k)*position.xy;if(iX.y>7.5)p.y*=sin(r*2.7+t*3.);
   v=(position.xy*.5+.5)*.5+vec2(mod(iX.y,2.),floor(mod(iX.y,4.)*.5))*.5;c=vec4(iC.rgb,iC.a*min(1.,h*8.)*pow(1.-h,add>.5?1.:1.3));vx=vec3(add,em,0.);
   vec4 m=viewMatrix*vec4(o,1.);m.xy+=p*sz;vN=normalize(mat3(transpose(viewMatrix))*vec3(p*.8,.7));vW=o;vx.z=smoothstep(.3,3.+sz*.6,-m.z);gl_Position=projectionMatrix*m;}`,
  fragmentShader: FOG_PARS + `uniform sampler2D puff;uniform vec3 uL,uA;varying vec2 v;varying vec4 c;varying vec3 vN,vx;void main(){float a=texture2D(puff,v).r;a=smoothstep(.02,.9,a)*c.a*vx.z;if(a<.004)discard;
   vec3 l=mix(uA+uL*clamp(dot(vN,uSunD)*.6+.4,0.,1.),vec3(1.),vx.y);vec3 k=c.rgb*l;k=mix(fogged(k,vW),k,vx.y);gl_FragColor=vec4(k*a,a*(1.-vx.x));}`,
});
const cloud = new THREE.Mesh(geo, mat); cloud.frustumCulled = false; cloud.renderOrder = 5; scene.add(cloud); let pn = 0, p0 = -1, wrap = false; geo.instanceCount = N; for (let i = 0; i < N; i++) pool.array[i * 20 + 3] = -1e4;
// motes: one draw call, never touched by the CPU. each lives in a box that wraps around the lens, so there is always some air between you and the thing you look at
const NM = 420, mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: NM * 3 }, Math.random), 3)); mg.setAttribute('aS', new THREE.BufferAttribute(Float32Array.from({ length: NM }, Math.random), 1));
export const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uBox: { value: 40 }, uPx: { value: 800 } },
  vertexShader: `attribute float aS;uniform float uT,uBox,uPx;uniform vec3 uSunD;varying float vA;void main(){vec3 q=position+vec3(uT*.006*(1.+aS),sin(uT*.11+aS*40.)*.018+uT*.0016,uT*.004)+vec3(sin(uT*.3+aS*60.),cos(uT*.23+aS*90.),sin(uT*.27+aS*30.))*.006;
   vec3 o=(fract(q-cameraPosition/uBox)-.5)*uBox;vec4 m=viewMatrix*vec4(cameraPosition+o,1.);float z=-m.z;gl_Position=projectionMatrix*m;float s=uBox*(.0007+.0011*aS*aS)*uPx/max(z,.01);gl_PointSize=clamp(s,1.2,9.);
   float c=dot(normalize(o),uSunD),e=1.-smoothstep(.36,.5,length(o)/uBox);vA=e*smoothstep(uBox*.03,uBox*.12,z)*min(1.,s*.8)*(.10+.9*pow(max(c,0.),4.))*(.55+.45*sin(uT*(.6+aS)+aS*70.));}`,
  fragmentShader: `uniform vec3 uFogSun;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d)*vA;if(a<.003)discard;gl_FragColor=vec4(uFogSun*a*.42,1.);}` })); motes.frustumCulled = false; motes.renderOrder = 6; scene.add(motes);
export const air = (box, h) => { motes.material.uniforms.uBox.value = box; motes.material.uniforms.uPx.value = h; mg.setDrawRange(0, NM * q().part * dyn.part | 0); };
const GREY = [1, 1, 1], NOTE = {};
export const ZERO = V(); export const puff = (p, v, o = NOTE) => {
  const D = pool.array, i = pn * 20, c = o.c || GREY; if (p0 < 0) p0 = pn; pn++; if (pn >= N) { pn = 0; wrap = true; }
  D[i] = p.x; D[i + 1] = p.y; D[i + 2] = p.z; D[i + 3] = U.uT.value; D[i + 4] = v.x; D[i + 5] = v.y; D[i + 6] = v.z; D[i + 7] = o.life || 1; D[i + 8] = c[0]; D[i + 9] = c[1]; D[i + 10] = c[2]; D[i + 11] = o.a ?? .6; D[i + 12] = o.s0 || 1; D[i + 13] = o.s1 || 3; D[i + 14] = o.d ?? 1; D[i + 15] = o.g || 0; D[i + 16] = rand(6.28); D[i + 17] = (Math.random() * 4 | 0) + (o.leaf ? 8 : 0); D[i + 18] = (o.add > .5 ? 1 : 0) + (o.em > .3 ? 2 : 0); D[i + 19] = rand(-.4, .4) * (o.leaf ? 6 : 1);
};
function sendPuffs() { if (p0 < 0) return; pool.clearUpdateRanges(); if (wrap) pool.addUpdateRange(0, N * 20); else pool.addUpdateRange(p0 * 20, (pn - p0) * 20); pool.needsUpdate = true; p0 = -1; wrap = false; }
const rc = [0, 0, 0], tint = (c, k) => { rc[0] = c[0] * k; rc[1] = c[1] * k; rc[2] = c[2] * k; return rc; }, SMOKE = [.12, .1, .09], O1 = { life: 1, s0: 1, s1: 1, c: rc, a: 1, add: 0, em: 0, d: 1, g: 0 }, set = (life, s0, s1, c, a, add, em, d, g) => { O1.life = life; O1.s0 = s0; O1.s1 = s1; O1.c = c; O1.a = a; O1.add = add; O1.em = em; O1.d = d; O1.g = g; return O1; };
const r3 = (s, o) => o.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(s * Math.cbrt(Math.random())), tv = V(), tp = V();
export const cnt = n => Math.max(1, Math.round(n * q().part * dyn.part));
export const dust = (p, size, n, col, up = .4) => { for (let i = 0; i < cnt(n); i++) { const a = rand(6.28), k = rand(.3, 1) * size; tv.set(Math.cos(a) * k, rand(.1, up) * size, Math.sin(a) * k); tp.copy(p).addScaledVector(tv, .25); puff(tp, tv, set(rand(1.4, 3.2), size * .2, size * rand(.6, 1.1), col, rand(.16, .36), 0, 0, 1.8, -.02 * size)); } };
export const spark = (p, n, sp, col = [1, .55, .15], n0) => { for (let i = 0; i < cnt(n); i++) { r3(sp, tv); if (n0) tv.addScaledVector(n0, sp * .7); streak(p, tv, null, rand(.2, .7), col, .02 + sp * .0012); } };
export const boom = (p, s, col = [1, .42, .1]) => {
  const nr = clamp(camera.position.distanceTo(p) / (s * 4), .12, 1); // right in front of the lens a blast must not white out the screen
  for (let i = 0; i < cnt(12); i++) puff(tp.copy(p).add(r3(s * .3, tv)), r3(s * 1.7, tv), set(rand(.16, .42), s * .16, s * rand(.26, .46), tint(col, 2.3 * nr), .6 * Math.sqrt(nr), 1, 1, 3, 0));
  for (let i = 0; i < cnt(8); i++) { tp.copy(p).add(r3(s * .4, tv)); r3(s * .9, tv).y += s * .3; puff(tp, tv, set(rand(1, 2.6), s * .4, s * rand(1, 1.7), SMOKE, .5, 0, 0, 1.6, 0)); }
  spark(p, 14, s * 5, col); light(p, col, s * 60 * nr * nr, s * 9); shake(clamp(s * 14 / Math.max(6, camera.position.distanceTo(p)), 0, 1.2));
};
export const muzzle = (p, d, s = .5, col = [1, .6, .2]) => { for (let i = 0; i < 3; i++) puff(tp.copy(p).addScaledVector(d, i * s * .4), tv.copy(d).multiplyScalar(4), set(.06, s * (1 - i * .25), s * .6, tint(col, 6), .9, 1, 1, 1, 0)); };
// tracers, bolts, rope: stretched glowing bars
export const streaks = []; const spare = []; const streak = (p, v, e, t, c, w) => { const o = spare.pop() || { p: V(), v: V(), e: V() }; o.p.copy(p); o.fly = !!v; if (v) o.v.copy(v); if (e) o.e.copy(e); o.t = o.T = t; o.c0 = c[0]; o.c1 = c[1]; o.c2 = c[2]; o.w = w; streaks.push(o); }; const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 700); bars.frustumCulled = false; bars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2100), 3); scene.add(bars); let nb = 0;
const m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), zz = V(0, 0, 1), sc = V(), mid = V(), dir = V(), col = new THREE.Color();
export function bar(p, e, w, c, k = 5) { if (nb >= 700) return; dir.subVectors(e, p); const l = dir.length() || .001; qa.setFromUnitVectors(zz, dir.divideScalar(l)); mid.addVectors(p, e).multiplyScalar(.5); bars.setMatrixAt(nb, m4.compose(mid, qa, sc.set(w, w, l))); bars.setColorAt(nb++, col.setRGB(c[0] * k, c[1] * k, c[2] * k)); } const bc = [0, 0, 0];
export const trace = (a, b, w = .05, c = [1, .7, .3], t = .07) => streak(a, null, b, t, c, w);
// ---------- ink and weld: the two hands every great moment is painted with. Both live in the pools above, so they cost no draw call and no memory of their own
export const INK = { black: [.011, .009, .012], red: [6.4, .62, .16], gold: [6.4, 3.3, .7], jade: [.3, 4, 2.1], jade1: [.12, .95, .55], white: [4.6, 5, 5.4], white1: [.9, 1, 1], par: [1.5, 3.5, 6.2], navy: [.16, .5, 2.7], punish: [6.6, 1.7, .3] };
const THEME = { impact: [INK.red, INK.gold], rush: [INK.jade, INK.white], parry: [INK.par, INK.navy], punish: [INK.punish, INK.gold], ca: [INK.red, INK.gold] }, SL = [0, 0, 0], sn = (c, k) => { SL[0] = c[0] * k; SL[1] = c[1] * k; SL[2] = c[2] * k; return SL; };
/** a wet stroke thrown off the point of contact. dir: which way it flies; theme: which two colours it carries besides black; k: how much of it */
export function inkSplash(p, dir, theme, k = 1) {
  const T = THEME[theme] || THEME.impact, l = 1 / Math.max(.001, dir.length());
  for (let i = 0; i < cnt(9 * k + 3); i++) { r3(38 * k + 14, tv).addScaledVector(dir, l * rand(20, 120) * (.6 + .5 * k)); puff(tp.copy(p).addScaledVector(tv, .03), tv, set(rand(.34, .72), 3, rand(8, 21) * (.6 + .4 * k), INK.black, .92, 0, 1, 4.4, 26)); }
  for (let i = 0; i < cnt(13 * k + 5); i++) { r3(90, tv).addScaledVector(dir, l * rand(60, 230) * (.6 + .4 * k)); const n = i % 3; streak(tp.copy(p).addScaledVector(tv, .02), tv, null, rand(.2, .5), n ? n > 1 ? sn(T[1], .22) : sn(T[0], .24) : INK.black, rand(.25, .8) * (n ? .7 : 1.5)); }
  for (let i = 0; i < 3; i++) puff(tp.copy(p), r3(8, tv), set(.1 + i * .02, 5 * k, (11 + i * 6) * k, i ? T[0] : T[1], .22 - i * .04, 1, 1, 2, 0));
  if (theme === 'punish') for (let i = 0; i < 7; i++) { /* a crack in the picture: black forks out of a white heart */ r3(1, tv); tv.normalize(); const a0 = rand(26, 58) * k; tp.copy(p).addScaledVector(tv, a0 * .5).add(r3(7, dr0)); trace(p, tp, 1.5, INK.black, .2); dr1.copy(tp).addScaledVector(tv, a0 * .5).add(r3(9, dr0)); trace(tp, dr1, .9, i & 1 ? INK.black : sn(INK.punish, .3), .22); }
}
const dr0 = V(), dr1 = V();
/** a welder's rain and the arc that made it: long hot wires of orange metal, and for a twentieth of a second a hard white ring */
export function weld(p, n, k = 1, col) {
  const l = 1 / Math.max(.001, n.length()), N0 = Math.min(cnt(34 * k + 8), 78); for (let i = 0; i < N0; i++) { r3(150 + 60 * k, tv).addScaledVector(n, l * rand(40, 170) * (.7 + .3 * k)); tv.y += rand(0, 60); const h = Math.random(); if (col && i % 3 === 0) { const w = h ** 3; SL[0] = 1.5 * (col[0] + (1 - col[0]) * w); SL[1] = 1.5 * (col[1] + (1 - col[1]) * w); SL[2] = 1.5 * (col[2] + (1 - col[2]) * w); } else { SL[0] = 1.5; SL[1] = .42 + .62 * h * h; SL[2] = .05 + .5 * h ** 4; } streak(tp.copy(p).add(r3(4, dr0)), tv, null, rand(.35, 1.05), SL, rand(.16, .42)); }
  puff(p, ZERO, set(.05, 3 * k + 2, 6 * k + 3, INK.gold, .3, 1, 1, 1, 0)); for (let i = 0; i < 2; i++) { r3(1, tv).normalize(); arc(p, tp.copy(p).addScaledVector(tv, rand(16, 34) * k), 1); }
}
/** what flies out of the one that was hit is what the one who hit is made of. l wires, s soft lumps, f leaves, b current, r rubble: [how many, colour, speed, size, how it falls] */
const SPILL = [
  [['l', 12, [1.6, .7, .15], 150, .4], ['s', 4, [1.4, .5, .08], 40, 9, 0, 1]], [['l', 14, [.75, .78, .85], 170, .7], ['r', 4, .9, 60, 14]], [['l', 16, [.25, 1.5, .8], 230, .3], ['l', 5, [1.4, 1.2, .4], 150, .4]],
  [['s', 9, [.012, .004, .012], 60, 15, 0, 0], ['l', 10, [1.6, .08, .08], 130, .4]], [['s', 9, [1.7, .42, .04], 70, 13, 40, 1], ['s', 4, [.05, .03, .025], 34, 18, 26, 0]], [['l', 12, [1, 1.45, 1.9], 190, .5], ['s', 6, [.75, .9, 1], 46, 13, -8, 0]],
  [['b', 4, 0, 0, 34], ['l', 8, [.7, .95, 1.9], 200, .25]], [['r', 9, 0, 62, 20], ['s', 6, [.42, .34, .22], 46, 17, -10, 0]], [['s', 12, [.35, .95, 1], 95, 5, -120, 0], ['s', 4, [.2, .55, .6], 36, 15, -30, 0]],
  [['f', 16, [1.25, .42, .62], 95, 2.6, -16], ['l', 5, [1.8, .3, .5], 210, .3]], [['f', 13, [1.7, .42, .07], 110, 3.6, -10], ['s', 4, [1.6, .5, .06], 46, 9, 30, 1]], [['l', 12, [1, .4, 1.9], 140, .4], ['f', 8, [1.5, 1, .3], 80, 2, -20]],
];
export function spill(p, n, st, k = 1) {
  const l = 1 / Math.max(.001, n.length()); for (const [t, c, col, sp, z, g = 0, add = 0] of SPILL[st] || SPILL[0]) {
    if (t === 'r') { debris(p, c * k, sp, z, col); continue; } if (t === 'b') { for (let i = 0; i < c; i++) { r3(1, tv).normalize(); arc(p, tp.copy(p).addScaledVector(tv, z * rand(.6, 1.2) * (.6 + .5 * k)), 1.2); } continue; }
    for (let i = 0; i < cnt(c * (.4 + .7 * k)); i++) { r3(sp, tv).addScaledVector(n, l * sp * rand(.2, .95)); if (t === 'l') streak(p, tv, null, rand(.18, .46), col, z * rand(.6, 1.2)); else { tp.copy(p).addScaledVector(tv, .03); const o = set(t === 'f' ? rand(.7, 1.5) : rand(.3, .62), z * .45, z * rand(.7, 1.3), col, add ? .55 : t === 'f' ? 1 : .8, add, add, t === 'f' ? 2.6 : 3.2, g); if (t === 'f') { o.leaf = 1; o.s0 = z; o.s1 = z * .8; } puff(tp, tv, o); o.leaf = 0; } }
  }
}
/** current that has lost its wire: four bent lengths, gone in three frames */
export function arc(p, q, k = 1) { const L = p.distanceTo(q), n = 4; dr0.copy(p); for (let i = 1; i <= n; i++) { dr1.lerpVectors(p, q, i / n); if (i < n) { dr1.x += rand(-.22, .22) * L; dr1.y += rand(-.22, .22) * L; dr1.z += rand(-.22, .22) * L; } trace(dr0, dr1, .55 * k, ARC, rand(.05, .11)); dr0.copy(dr1); } } const ARC = [.62, .85, 1.25];
// flying masonry
/** broken stone: a lump knocked out of round, every face flat */
const lump = () => { const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position, h = new Map(); for (let i = 0; i < P.count; i++) { const k = P.getX(i).toFixed(2) + P.getY(i).toFixed(2) + P.getZ(i).toFixed(2); if (!h.has(k)) h.set(k, .55 + .6 * Math.random()); const q = h.get(k); P.setXYZ(i, P.getX(i) * q, P.getY(i) * q * .8, P.getZ(i) * q); } g.computeVertexNormals(); return g; };
/** a torn plate of armour: a ragged outline, thin, still holding the curve of the limb it came from */
const plate = () => { const R = [1, .62, .95, .5, .88, .74, 1.05], n = R.length, v = [], uv = [], at = (i, y) => { const t = (i % n) / n * TAU, x = Math.cos(t) * R[i % n], z = Math.sin(t) * R[i % n] * .7; return [x, y + .42 * (1 - x * x) - .1 * z, z]; }, tri = (...q) => { for (const p of q) { v.push(...p); uv.push(p[0] * .5 + .5, p[2] * .5 + .5); } }, T = [0, .47, 0], B = [0, .35, 0]; for (let i = 0; i < n; i++) { const a = at(i, .06), b = at(i + 1, .06), c = at(i, -.06), d = at(i + 1, -.06); tri(T, b, a); tri(B, c, d); tri(a, b, d); tri(a, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
let chunks, plates, dn = 0; const deb = [], lost = []; const ND = 160;
export function initFx(tex) { mat.uniforms.puff.value = tex.puff; const mk = (g, m, uv) => { const o = new THREE.InstancedMesh(prim(g, m, uv).geometry, paint(), ND); o.count = 0; o.frustumCulled = false; casts(o); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; }; chunks = mk(lump(), 'stone', 1); plates = mk(plate(), 'bronze', .6); }
/** pl: how much of it is torn armour, the rest is masonry. Many crumbs, few big pieces */
export const debris = (p, n, sp, size, pl = 0) => { for (let i = 0; i < cnt(n); i++) { r3(sp, tv); tv.y = Math.abs(tv.y) * 1.2; const o = deb.length >= ND ? deb[dn = (dn + 1) % ND] : lost.pop() || { p: V(), v: V(), q: new THREE.Quaternion(), w: V(), k: V() }; o.p.copy(p).add(r3(size * 1.5, tp)); o.v.copy(tv).multiplyScalar(1.25); o.v.y += 14; o.q.random(); o.pl = Math.random() < pl; const q = Math.random(); o.w.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(o.pl ? 9 - 4 * q : 6 - 3 * q); o.s = size * (.05 + .2 * q * q * q) * (o.pl ? 1.35 : 1); o.k.set(rand(.7, 1.3), rand(.6, 1.1), rand(.7, 1.5)); o.t = rand(2.4, 4.4); if (deb.length < ND && !deb.includes(o)) deb.push(o); } };
// the solid effects (needles, horns of air, shock walls) live in solid.js and are handed on from here
export { ring, star };
// blade trails. Each machine swings a stuff of its own: the ribbon is the same, what fills it is not
export const STYLE = { sun: 0, bone: 1, dragon: 2, king: 3, flame: 4, lion: 5, moth: 6, mount: 7, abyss: 8, sakura: 9, phoenix: 10, asura: 11 };
/** what fills a stroke, by machine: from u, y, A (life left), L (length along it), t and the colour K it makes o (light) and a (what it hides) */
export const STUFF = `#if ST==0
float n=ns(vec2(L*1.6-t*7.,y*7.)),m=smoothstep(0.,.3,A+(n-.55)*.8)*smoothstep(.3,.95,y);o=K*m+W*m*ln(y,.93,.07)+vec3(3.,1.2,.2)*step(.93,h1(floor(vec2(L*9.-t*9.,y*16.))))*smoothstep(0.,.2,A)*y;
#elif ST==1
float q=fract(L*1.9-t*2.6),up=q<.72?q/.72:(1.-q)/.28,top=.66+.34*up,s=smoothstep(0.,.3,A),d=top-y,w=.012+.02*(1.-s),m=smoothstep(0.,w,d)*smoothstep(.5,.6,y)*s,f=q<.72?1.:.18;/* the teeth of the saw, going by: ground steel on the long flank, dark on the short one, and only the very edge is hot */o=mix(vec3(.05,.053,.062),vec3(.5,.53,.6),f*(.35+.65*smoothstep(.55,1.,y)))*m*(.75+.25*ns(vec2(L*7.,y*40.)))+(vec3(4.4,1.5,.35)*ln(d,.012,.017)+vec3(2.6,.4,.06)*ln(y,.54,.05)*.45)*s*(1.-.9*step(1.5,SHP)*step(SHP,3.5));float sp=h1(vec2(floor(y*46.),floor(L*2.4-t*3.)));o+=vec3(5.,2.4,.7)*step(.9,sp)*smoothstep(.55,.25,y)*smoothstep(0.,.25,A+.1)*step(.25,fract(L*2.4-t*3.));a=.92*m;if(SHP>1.5&&SHP<3.5){o*=.55;a*=.5;}
#elif ST==2
float s=smoothstep(0.,.25,A);o=(K*1.3+W*.3)*s*(ln(y,.97,.018)+ln(y,.84,.013)*step(.12,fract(L*1.7))+ln(y,.7,.012)*step(.3,fract(L*2.3+.4))+ln(y,.54,.01)*step(.5,fract(L*1.3)))+W*ln(y,.97,.01)*s+K*.13*s*y;
#elif ST==3
float n=ns(vec2(L*.7-t*2.,y*34.))*.7+ns(vec2(L*2.1-t*3.,y*80.))*.3,s=smoothstep(0.,.25,A),th=smoothstep(.02,.1,n-.34-(1.-y)*.75-(1.-s)*.4)*smoothstep(.2,.5,y);/* a hundred wires drawn off one edge */a=.55*th*s;o=(mix(vec3(.5,.01,.02),vec3(3.2,.35,.22),smoothstep(.55,.95,y))*th+vec3(5.,3.6,2.8)*ln(y,.965,.014))*s;
#elif ST==4
float n=ns(vec2(L*1.1-t*5.,y*4.-t*3.))*.65+ns(vec2(L*2.7,y*9.-t*8.))*.35,q=A*1.15+(n-.5)*1.25-(1.-y)*.45,m=smoothstep(.0,.2,q);o=mix(vec3(.75,.05,.01),mix(vec3(1.5,.42,.03),vec3(2.3,1.35,.35),smoothstep(.7,1.35,q)),smoothstep(.1,.5,q))*m;a=.55*smoothstep(-.28,.02,q)*(1.-m);
#elif ST==5
float s=smoothstep(0.,.35,A),w=.03*s+.004;o=(vec3(1.5,2.3,3.)+W*.4)*s*(ln(y,.95,w)+ln(y,.77,w)+ln(y,.59,w)+ln(y,.41,w))+vec3(1.8,2.6,3.2)*step(.955,h1(floor(vec2(L*8.,y*13.))+floor(t*12.)))*s;
#elif ST==6
float k=floor(t*22.),z=.72+.36*(ns(vec2(L*2.6,k))-.5)+.12*(ns(vec2(L*9.,k+7.))-.5),z2=.86+.3*(ns(vec2(L*3.1,k+31.))-.5),s=smoothstep(0.,.2,A);o=(W+K)*s*(ln(y,z,.02)+ln(y,z2,.014))+K*s*(ln(y,z,.09)*.5+ln(y,.97,.02));
#elif ST==7
float r=ln(fract(L*.9+.2)-.5,0.,.16),s=smoothstep(-.1,.5,A);o=vec3(1.9,1.5,.7)*s*(.25*smoothstep(.2,.9,y)+.8*r*smoothstep(.3,1.,y));a=.5*s*smoothstep(.35,.8,y)*ns(vec2(L*2.,y*5.));o+=vec3(.42,.34,.22)*a;
#elif ST==8
float n=ns(vec2(L*2.2-t*4.,y*6.)),s=smoothstep(0.,.25,A+(n-.5)*.35),f=smoothstep(.5,.62,n+(y-.86)*2.6),cu=ln(ns(vec2(L*1.5+t*2.,y*3.)),.5,.035);a=.5*s*smoothstep(.2,.5,y);o=vec3(.02,.34,.42)*a*2.+vec3(.5,1.7,1.7)*cu*s*y+vec3(2.1,2.5,2.6)*f*s*smoothstep(.45,.8,y);
#elif ST==9
float s=smoothstep(0.,.12,A+.25);vec2 g=vec2(L*2.4,y*5.),i=floor(g),f=fract(g)-.5;float r=h1(i),pt=1.-smoothstep(.2,.26,length(f*vec2(1.,1.9)+.12*sin(r*9.)));o=W*1.4*ln(y,.965,.012)*s+vec3(3.,.35,.75)*(ln(y,.95,.05)*s*.8+smoothstep(.55,1.,y)*.22*smoothstep(0.,.5,A))+vec3(2.6,1.1,1.5)*pt*step(.72,r)*smoothstep(.0,.15,A+.12)*step(.3,y);
#elif ST==10
float q=fract(L*1.5+y*1.1),b=smoothstep(0.,.12,q)*smoothstep(1.,.55,q),ed=.55+.42*sin(q*3.14),m=b*(1.-smoothstep(ed-.03,ed,y))*smoothstep(.18,.4,y)*smoothstep(0.,.25,A);o=mix(vec3(2.8,.28,.06),vec3(3.6,2.1,.5),smoothstep(ed-.3,ed,y))*m+W*ln(q,.4,.05)*m*.6+vec3(3.,1.1,.2)*ln(y,.97,.015)*smoothstep(0.,.3,A);
#else
vec2 g=vec2(L*2.,y*5.),f=fract(g)-.5;float s=smoothstep(0.,.3,A),d=length(f*vec2(1.,1.)),row=floor(g.y);o=(W*.8*(1.-smoothstep(.2,.27,d))+K*ln(d,.34,.06))*step(4.,row)*s+K*1.2*s*(ln(y,.76,.012)+ln(y,.58,.01)+ln(y,.985,.012))+K*.22*s*step(.58,y);
#endif`;
/* 雙層刀光: from the outside in - an edge of cold steel and ink, a white-hot line right behind it, then the machine's own stuff in its full colour.
   sp: how fast the edge is going this moment (width and light follow it), hv: a heavy blow. The end is combed out into threads, each cut off clean at a length of its own */
const RIB = `#define SHP 0.
varying vec2 v;uniform float age,t,sp,hv;uniform vec3 c;${NOISE}
float ln(float x,float at,float w){float d=(x-at)/w;return exp(-d*d);}
void main(){float u=v.x,wd=clamp(mix(.34,.86,sp)+.14*hv,.2,1.),y=(v.y-(1.-wd))/wd;if(y<0.)discard;
float th=floor(y*mix(20.,30.,hv)),own=.5+.5*h1(vec2(th,3.)),left=own*(1.06-age*1.2)-u-.18*(1.-y),px=fwidth(left)*1.4+.004,cut=smoothstep(0.,px,left);if(cut<.01)discard;
float A=1.-u-age*1.25,L=v.x*9.,a=0.;vec3 o=vec3(0.),W=vec3(3.2,3.,2.7),K=c*2.6;
{
${STUFF}
}
 float pw=fwidth(y),lay=smoothstep(.06,.55,y),pow1=mix(.5,.95,sp)*(1.+.2*hv),thin=mix(1.,.45,smoothstep(.15,.9,u));
 o=min(o,vec3(2.6))*lay*.42+c*c*(.35+1.5*y*y)*lay*(1.-.5*u);a=max(a*lay,(.4+.3*y)*lay);/* the colour is a body, not a haze */
 float w0=.875-.075*thin*(.5+.5*sp),hot=smoothstep(w0-pw-.02,w0+.02,y)*(1.-smoothstep(.875,.875+pw,y));o=mix(o,vec3(5.6,5.3,4.7),hot);a=mix(a,1.,hot);
 float ink=smoothstep(.875,.875+pw,y),steel=smoothstep(.972-pw,.972,y);o=mix(o,vec3(.008,.009,.014),ink);o=mix(o,vec3(.62,.74,.9)+c*.25,steel*.8);a=mix(a,.94,ink);
float nr=smoothstep(14.,60.,1./gl_FragCoord.w);gl_FragColor=vec4(o*pow1,a)*cut*nr;}`; // never a pane of light in front of the lens
const ta = V(), tb = V(), tc = V(), td = V(), te = V(), tf = V(), ax = V();
/** from one arm's length to another round the joint: the turn and the reach each go evenly */
const swingAt = (p, q, k, o) => { const l = p.length(), m = q.length(), g = p.angleTo(q); ax.crossVectors(p, q); if (ax.lengthSq() < 1e-4 || g > 3) return o.copy(p).lerp(q, k); return o.copy(p).applyAxisAngle(ax.normalize(), g * k).multiplyScalar((l + (m - l) * k) / (l || 1)); };
/** 刀光: at this speed of the edge (metres a second) the arc is at its widest and brightest */
export const TRAIL = { fast: 900 };
export class Trail {
  constructor(c, n = 18, name = 'sun') {
    this.n = n; this.on = false; this.age = 1; this.h = Array.from({ length: n + 1 }, () => [V(), V()]); this.L = 0; this.S = 3; const R = this.R = (n - 1) * this.S + 1, g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(R * 4), 2).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < R - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    const m = this.mat = new THREE.ShaderMaterial({ defines: { ST: STYLE[name] ?? 0 }, transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { age: { value: 1 }, sp: { value: 0 }, hv: { value: 0 }, t: U.uT, c: { value: V(c[0], c[1], c[2]).divideScalar(Math.max(c[0], c[1], c[2], .01)) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: RIB });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  /** while the edge cuts, its path is laid down; afterwards the path stays where it was drawn and is eaten from the tail. A frozen moment changes nothing */
  add(a, b, on, dt, o, heavy) {
    if (dt > 0) { const u = this.mat.uniforms, now = Math.min(1, this.pb ? this.pb.distanceTo(b) / dt / TRAIL.fast : 0); (this.pb ||= V()).copy(b); u.sp.value = Math.max(now, u.sp.value * Math.exp(-5 * dt)); if (on) u.hv.value += ((heavy ? 1 : 0) - u.hv.value) * Math.min(1, dt * 20); }
    /* between two frames a fast edge covers a quarter of a circle: walk it round the shoulder, not straight across */
    if (on && this.on && dt > 0) { const z = this.h[0]; ta.copy(z[0]).sub(o); tb.copy(z[1]).sub(o); tc.copy(a).sub(o); td.copy(b).sub(o); const n = Math.min(7, Math.ceil(tb.angleTo(td) / .22)); for (let i = 1; i < n; i++) { const k = i / n; this.push(swingAt(ta, tc, k, te).add(o), swingAt(tb, td, k, tf).add(o)); } }
    this.lay(a, b, on, dt);
  }
  push(a, b) { const H = this.h, N = this.n, z = H[N]; for (let i = N; i > 0; i--) H[i] = H[i - 1]; H[0] = z; z[0].copy(a); z[1].copy(b); this.L = Math.min(N, this.L + 1); }
  lay(a, b, on, dt) {
    if (!(dt > 0)) return; const H = this.h, N = this.n;
    if (on) { if (!this.on) this.L = 0; this.age = 0; this.push(a, b); } else if (this.age < 1) this.age += dt / .26;
    this.on = on; const L = this.L, vis = this.m.visible = L > 1 && this.age < 1; if (!vis) return; this.mat.uniforms.age.value = this.age; if (!on) return;
    /* a smooth curve through the places the edge has been, so that a fast swing is round and not a fan of flat panes */
    const P = this.g.attributes.position.array, T = this.g.attributes.uv.array, S = this.S, R = (L - 1) * S + 1; let o = 0, q = 0;
    for (let r = 0; r < R; r++) { const i = Math.min(L - 2, r / S | 0), t = r / S - i, A = H[Math.max(0, i - 1)], B = H[i], C = H[i + 1], D = H[Math.min(L - 1, i + 2)], t2 = t * t, t3 = t2 * t, w0 = -.5 * t3 + t2 - .5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + .5 * t, w3 = .5 * t3 - .5 * t2, u = r / (R - 1);
      for (let e = 0; e < 2; e++) { P[o++] = A[e].x * w0 + B[e].x * w1 + C[e].x * w2 + D[e].x * w3; P[o++] = A[e].y * w0 + B[e].y * w1 + C[e].y * w2 + D[e].y * w3; P[o++] = A[e].z * w0 + B[e].z * w1 + C[e].z * w2 + D[e].z * w3; T[q++] = u; T[q++] = e; } }
    this.g.setDrawRange(0, (R - 1) * 6); this.g.attributes.position.needsUpdate = this.g.attributes.uv.needsUpdate = true;
  }
  kill() { scene.remove(this.m); this.g.dispose(); this.mat.dispose(); }
}
// a few real lights, reused
const lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 60, 1.6); l.layers.enable(1); scene.add(l); return l; });
export const light = (p, c, i, r) => { const l = lights[0].intensity < lights[1].intensity ? lights[0] : lights[1]; l.position.copy(p); l.color.setRGB(c[0], c[1], c[2]); l.intensity = i * .42; l.distance = r; };
// shake + slow motion + weather
export const feel = { art: false, slow: 1, slowT: 0, stop: 0 };
/** 畫面震動: one at a time and never on top of another; gone within TUNE.shake.T. Heavy blows, broken moves and arts only */
const TR = { k: 0, t: 9 };
export const rumble = k => { const S = TUNE.shake; if (!cfg.shake || TR.t < S.T && k <= TR.k || TR.t >= S.T && TR.t < S.gap) return; TR.k = Math.min(1, k); TR.t = 0; };
/** the small ones that belong to an art; outside an art the lens stands still */
export const shake = k => { if (feel.art) rumble(k); };
/** how far the lens is thrown this frame, in radians */
export const tremor = dt => { const S = TUNE.shake, q = 1 - TR.t / S.T; TR.t += dt; return q > 0 ? S.amp * TR.k * q * q : 0; };
/** a tap in the hand, where the device has one (Android; iPhones give web pages none) */
export const buzz = ms => { if (inp.touch) try { navigator.vibrate?.(Math.round(ms)); } catch {} };
/** time is only bent briefly and never brought near a stop, except for the blow that ends it */
export const slowmo = (k, t) => { if (t < 1) { k = Math.min(.8, k + .25); t *= .55; } feel.slow = k; feel.slowT = t; }; export const hitstop = t => feel.stop = Math.max(feel.stop, t);
export let weather = {}; export const setWeather = w => weather = w; let boltT = 4; const GOLD = [1.5, 1.1, .55];
export function clearFx() { for (let i = 0; i < N; i++) pool.array[i * 20 + 3] = -1e4; p0 = 0; wrap = true; streaks.length = deb.length = 0; solidClear(); }
export function updateFx(dt, onBolt) {
  const cp = camera.position; nb = 0;
  if (weather.dust) {
    const w = weather, n = (w.snow ? 4 : w.petal ? 1 : 1.4) * q().part * dyn.part * dt * 60; for (let i = 0; i < n; i++) if (Math.random() < n - i) {
      tp.set(cp.x + rand(-44, 44), cp.y + rand(-14, 26), cp.z + rand(-44, 44)); tv.set(w.wind * 7, w.snow ? -4 : w.petal ? -1.6 : .6, w.wind * 3.4);
      if (w.petal) { set(5, .16, .2, w.petal, .95, 0, 0, .001, 0).leaf = 1; puff(tp, tv, O1); O1.leaf = 0; } else puff(tp, tv, set(3.5, w.snow ? .09 : .05, w.snow ? .1 : .06, w.ash ? GOLD : w.dust, .85, 0, 1, .001, 0));
    }
  }
  if (weather.bolt && (boltT -= dt) < 0) { boltT = rand(4, 11) / weather.bolt; flashSky(rand(.8, 1.6)); onBolt?.(); }
  sendPuffs(); mat.uniforms.uL.value.copy(sun.color).multiplyScalar(sun.intensity * .3); mat.uniforms.uA.value.copy(hemi.color).multiplyScalar(hemi.intensity * .55);
  for (let i = streaks.length - 1; i >= 0; i--) { const s = streaks[i]; s.t -= dt; if (s.t <= 0) { spare.push(s); streaks[i] = streaks[streaks.length - 1]; streaks.pop(); continue; } bc[0] = s.c0; bc[1] = s.c1; bc[2] = s.c2; if (s.fly) { s.v.y -= 95 * dt; const dg = Math.exp(-1.5 * dt); s.v.x *= dg; s.v.z *= dg; s.p.addScaledVector(s.v, dt); if (s.p.y < .6 && s.v.y < 0) { s.p.y = .6; s.v.y *= -.42; s.v.x *= .7; s.v.z *= .7; } /* white while young, then orange, then red */ const y0 = s.t / s.T; if (y0 < .45) { bc[1] *= .45 + y0; bc[2] *= .2 + y0; } bar(s.p, tp.copy(s.p).addScaledVector(s.v, -.042), s.w, bc, 7 * Math.min(1, s.t * 5)); } else bar(s.p, s.e, s.w * s.t / s.T, bc, 8); }
  if (chunks && (deb.length || chunks.count || plates.count)) { let nc = 0, np = 0; for (let i = deb.length - 1; i >= 0; i--) { const d = deb[i]; d.t -= dt; if (d.t < 0) { lost.push(d); deb[i] = deb[deb.length - 1]; deb.pop(); continue; } d.v.y -= 88 * dt; d.p.addScaledVector(d.v, dt); const g = phys.ground(d.p.x, d.p.z) + d.s * (d.pl ? .3 : .6); if (d.p.y < g) { d.p.y = g; if (d.v.y < -14 && Math.random() < .5) dust(d.p, d.s * 14, 2, weather.dust || [.6, .5, .4]); d.v.multiplyScalar(.5); d.v.y = Math.abs(d.v.y); if (d.v.y < 3) d.v.y = 0; d.w.multiplyScalar(.5); } const a = d.w.length() * dt; if (a > 1e-4) d.q.premultiply(qa.setFromAxisAngle(tp.copy(d.w).normalize(), a)); } for (let i = 0; i < deb.length; i++) { const d = deb[i]; m4.compose(d.p, d.q, sc.copy(d.k).multiplyScalar(d.s * Math.min(1, d.t * 1.6))); d.pl ? plates.setMatrixAt(np++, m4) : chunks.setMatrixAt(nc++, m4); } chunks.count = nc; plates.count = np; if (nc) chunks.instanceMatrix.needsUpdate = true; if (np) plates.instanceMatrix.needsUpdate = true; }
  solidStep(dt);
  for (const l of lights) l.intensity *= Math.exp(-9 * dt); 
}
export function flushBars() { if (!nb && !bars.count) return; bars.count = nb; if (!nb) return; bars.instanceMatrix.clearUpdateRanges(); bars.instanceMatrix.addUpdateRange(0, nb * 16); bars.instanceColor.clearUpdateRanges(); bars.instanceColor.addUpdateRange(0, nb * 3); bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = true; }
