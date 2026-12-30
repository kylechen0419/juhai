// Things that fly, grow and fall during a fight. Every kind is one instanced mesh made at boot; a frame only says where each one is, so nothing is ever created while fighting.
import { THREE, V, scene, paint, casts, FOG_PARS, U, TAU, clamp } from './core.js';
import { phys } from './phys.js';
const X = V(1, 0, 0), Z = V(0, 0, 1), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), s3 = V(), c3 = new THREE.Color();
// [texture layer, metal, glow, roughness, r, g, b]
const M = { orange: [2, .6, 0, .8, 1.25, .3, .03], yellow: [2, .6, 0, .85, 1.2, .72, .04], red: [2, .7, 0, .75, .95, .07, .03], emer: [0, .8, 0, .7, .03, .92, .5], violet: [0, .75, 0, .75, .36, .1, .78], white: [3, 0, 0, .8, 1, 1, 1.02], dark: [0, 1, 0, .95, .3, .32, .36], bronze: [1, 1, 0, 1, .31, .33, .3], gold: [0, 1, 0, .6, 1.25, .78, .3], stone: [5, 0, 0, .95, .5, .47, .43], ivory: [3, 0, 0, .8, .86, .8, .68], jade: [3, .15, .5, .45, .2, .75, .5], ink: [0, 1, 0, .8, .12, .11, .14], steel: [0, 1, 0, .5, .9, .95, 1], flesh: [5, 0, 0, .7, .05, .085, .09], glow: [-1, 0, 5, 1, 1, 1, 1], ember: [-1, 0, 3.4, 1, 1, .36, .07], ice: [5, .1, .35, .25, .5, .8, 1], black: [-1, 0, 0, 1, 0, 0, 0] };
/** several painted shapes welded into one geometry */
function fuse(...L) {
  const P = [], N = [], T = [], C = [], K = [], I = []; let o = 0;
  for (const [g0, m] of L) { const g = g0, n = g.attributes.position.count, k = M[m]; for (let i = 0; i < n * 3; i++) { P.push(g.attributes.position.array[i]); N.push(g.attributes.normal.array[i]); } for (let i = 0; i < n * 2; i++) T.push(g.attributes.uv.array[i] * 2); for (let i = 0; i < n; i++) { C.push(k[4], k[5], k[6]); K.push(k[0], k[1], k[2], k[3]); } if (g.index) for (const i of g.index.array) I.push(i + o); else for (let i = 0; i < n; i++) I.push(i + o); o += n; }
  const G = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['color', C, 3], ['pm', K, 4]]) G.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); G.setIndex(I); return G;
}
/** a flat blade: outline in (x, z), ridge lifted to t in the middle */
function blade(pts, t) {
  let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length; const a = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a.push(p[0], 0, p[1], cx, t, cz, q[0], 0, q[1], q[0], 0, q[1], cx, -t, cz, p[0], 0, p[1]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.flatMap((v, i) => i % 3 === 1 ? [] : [v * .1]), 2)); g.computeVertexNormals(); return g;
}
/** a sickle moon, open side towards -z */
function crescent(R, w, t, a0 = -2, a1 = 2, n = 26) { const a = [], idx = []; for (let i = 0; i <= n; i++) { const e = i / n, an = a0 + (a1 - a0) * e, k = Math.sin(Math.PI * e) ** .8 * w + .02, s = Math.sin(an), c = Math.cos(an); a.push(s * R, 0, c * R, s * (R - k * .55), t * k / w, c * (R - k * .55), s * (R - k), 0, c * (R - k), s * (R - k * .55), -t * k / w, c * (R - k * .55)); } for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const p = i * 4 + j, q = i * 4 + (j + 1) % 4; idx.push(p, q, p + 4, q, q + 4, p + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(a.flatMap((v, i) => i % 3 === 1 ? [] : [v * .1]), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
/** broken stone: an icosphere pushed in and out */
function lump(d, amp, sx = 1, sy = 1, sz = 1) { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * (Math.sin(x * 4.1 + y * 2.3) * Math.cos(z * 3.7 - x) + .5 * Math.sin(y * 9.3 + z * 7.7) * Math.cos(x * 8.1)); p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz); } g.computeVertexNormals(); return g; }
const torus = (R, r, a = 40, b = 8, arc = TAU) => new THREE.TorusGeometry(R, r, b, a, arc).rotateX(Math.PI / 2), box = (x, y, z, ...p) => new THREE.BoxGeometry(x, y, z).translate(...p), cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
const ringOf = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));
const KIND = {
  // a wheel of the sun, lying flat, one unit = one metre at scale 1
  disc: [6, () => fuse([torus(13, 1.6, 56), 'white'], [torus(14.6, .5, 56), 'orange'], [torus(11.2, .5, 56), 'dark'], [torus(13, .7, 56).scale(1, 2.7, 1), 'ember'], ...ringOf(8, (a, i) => [blade([[-1.8, 13], [1.8, 13], [1.3, 18], [.7, i % 2 ? 21 : 25], [-.7, i % 2 ? 21 : 25], [-1.3, 18]], 1.1).rotateY(a), i % 2 ? 'orange' : 'steel'])), 1],
  moon: [6, () => fuse([crescent(15, 7, 1.2), 'steel'], [crescent(15.6, 1.2, .8), 'glow']), 1],
  sword: [16, () => fuse([blade([[-2.6, -4], [2.6, -4], [3, 16], [0, 34], [-3, 16]], .9), 'steel'], [blade([[-.5, -3], [.5, -3], [.4, 22], [-.4, 22]], 1.1), 'glow'], [blade([[-6, -5], [0, -8], [6, -5], [0, -3]], 1.6), 'emer'], [box(4.4, 2.6, 9, 0, 0, -10), 'emer'], [new THREE.CylinderGeometry(1.2, 1.7, 4, 12).rotateX(Math.PI / 2).translate(0, 0, -16), 'dark']), 1],
  // one of the eight the king took from those it beat: black flats, ground edges, a red vein, a gold guard with its horns turned to the point
  kblade: [16, () => fuse([blade([[-2.9, 1], [2.9, 1], [2.3, 9], [3.1, 27], [0, 41], [-3.1, 27], [-2.3, 9]], 1), 'steel'], [blade([[-1.9, 1], [1.9, 1], [1.5, 10], [1.9, 26], [0, 34], [-1.9, 26], [-1.5, 10]], 1.45), 'ink'], [blade([[-.42, 2], [.42, 2], [.3, 31], [-.3, 31]], 1.75), 'ember'], [blade([[-8.6, 6.5], [-3, -.4], [0, -2.4], [3, -.4], [8.6, 6.5], [3.4, 3], [0, 4.4], [-3.4, 3]], 1.9), 'gold'], [new THREE.CylinderGeometry(.95, 1.05, 10, 10).rotateX(Math.PI / 2).translate(0, 0, -6), 'dark'], ...[-3.4, -6, -8.6].map(z => [new THREE.CylinderGeometry(1.3, 1.3, .6, 10).rotateX(Math.PI / 2).translate(0, 0, z), 'gold']), [new THREE.CylinderGeometry(.5, 1.9, 3.2, 8).rotateX(-Math.PI / 2).translate(0, 0, -12), 'gold']), 1],
  spike: [40, () => { const u = (r, h, ...m) => { const g = [[cone(r * .86, h * .34, 12).translate(0, h * .83, 0), 'steel'], [new THREE.CylinderGeometry(r * .62, r * .62, h * .7, 12).translate(0, h * .35, 0), 'steel'], [new THREE.CylinderGeometry(r, r, h * .1, 12).translate(0, h * .62, 0), 'red'], [new THREE.CylinderGeometry(r * 1.05, r * 1.15, h * .28, 12).translate(0, h * .14, 0), 'dark']]; for (const q of g) for (const f of m) f(q[0]); return g; }; return fuse(...u(3, 40), ...u(2.1, 27, g => g.rotateZ(-.42).translate(3, 0, 1)), ...u(2, 23, g => g.rotateZ(.5).translate(-3, 0, -1.4)), ...u(1.8, 18, g => g.rotateX(.5).translate(.6, 0, 3))); }, 1],
  rock: [14, () => fuse([lump(3, .2, 1.05, .9, 1), 'stone'], [cone(.34, .8, 6).translate(.1, 1.05, 0), 'stone'], [cone(.22, .55, 6).translate(-.45, .85, .25), 'stone']), 1],
  pillar: [6, () => fuse([new THREE.CylinderGeometry(12.5, 13.5, 20, 18).translate(0, 10, 0), 'dark'], [new THREE.CylinderGeometry(9.8, 9.8, 24, 18).translate(0, 31, 0), 'steel'], [new THREE.CylinderGeometry(7, 7, 18, 18).translate(0, 50, 0), 'steel'], [new THREE.CylinderGeometry(13.4, 13.4, 3.4, 18).translate(0, 20, 0), 'yellow'], [new THREE.CylinderGeometry(10.8, 10.8, 3, 18).translate(0, 42, 0), 'yellow'], [new THREE.CylinderGeometry(14, 11, 5, 8).translate(0, 60, 0), 'yellow'], [new THREE.CylinderGeometry(12, 14, 2, 8).translate(0, 63.5, 0), 'dark'], [new THREE.CylinderGeometry(7.2, 7.2, 1.4, 18).translate(0, 48, 0), 'ember'], ...ringOf(4, a => [box(2, 34, 2, 11.8, 28, 0).rotateY(a), 'dark'])), 1],
  feather: [24, () => fuse([blade([[-.6, -7], [.6, -7], [2.6, -1], [1.8, 7], [0, 13], [-1.8, 7], [-2.6, -1]], .7), 'red'], [blade([[-.35, -8], [.35, -8], [.2, 10], [-.2, 10]], .95), 'ember'], [new THREE.CylinderGeometry(.9, 1.3, 3, 10).rotateX(Math.PI / 2).translate(0, 0, -8), 'dark']), 0],
  axe: [4, () => fuse([new THREE.CylinderGeometry(.8, .8, 26, 10).rotateX(Math.PI / 2).translate(0, 0, -3), 'dark'], [new THREE.CylinderGeometry(10, 10, 1.4, 28).rotateZ(Math.PI / 2).translate(0, 0, 8), 'steel'], [new THREE.CylinderGeometry(7, 7, 2.4, 24).rotateZ(Math.PI / 2).translate(0, 0, 8), 'red'], [new THREE.CylinderGeometry(2.2, 2.2, 3.2, 16).rotateZ(Math.PI / 2).translate(0, 0, 8), 'ember'], ...ringOf(16, a => [cone(1.5, 3, 4).translate(0, 11, 0).rotateX(a).translate(0, 0, 8), 'steel'])), 1],
  link: [48, () => fuse([torus(1.5, .5, 12, 6).scale(.7, 1, 1.25), 'ink']), 1],
  bulb: [96, () => fuse([new THREE.SphereGeometry(1, 12, 9), 'flesh'], [torus(.86, .2, 14, 6).translate(0, -.1, 0), 'glow']), 1],
  hole: [3, () => fuse([new THREE.SphereGeometry(1, 28, 20), 'black']), 0],
  halo: [6, () => fuse([torus(1.5, .045, 60, 6), 'glow'], [torus(1.8, .02, 60, 6), 'glow'], [torus(1.24, .03, 60, 6), 'glow']), 0],
  ice: [30, () => fuse([cone(3, 30, 6).translate(0, 15, 0), 'ice'], [cone(2, 19, 6).rotateZ(-.45).translate(4, 8, 0), 'ice'], [cone(1.7, 15, 6).rotateZ(.55).translate(-3.6, 6, 1), 'ice']), 1],
  palm: [2, () => { const f = (x, z, h, r) => [[box(r * 1.8, r * 1.7, h * .62, x, 0, z - h * .16), 'violet'], [new THREE.CylinderGeometry(r * .95, r * .95, r * 1.95, 14).rotateZ(Math.PI / 2).translate(x, 0, z + h * .18), 'dark'], [box(r * 1.6, r * 1.5, h * .5, x, -.6, z + h * .48), 'violet'], [box(r * 1.1, r * .5, h * .3, x, -r * .8, z + h * .46), 'gold']]; return fuse([box(36, 10, 34, 0, 0, 0), 'violet'], [box(30, 13, 26, 0, .4, -1), 'dark'], ...f(-13.4, 30, 22, 4.2), ...f(-4.5, 34, 27, 4.2), ...f(4.5, 33, 25, 4.2), ...f(13.4, 28, 18, 4.2), [box(9, 8.6, 20, 0, 0, 0).rotateY(.9).translate(23, 0, 3), 'violet'], [box(7.6, 7.4, 12, 0, 0, 0).rotateY(.35).translate(30, 0, 17), 'violet'], [torus(9, 1.2, 40, 8).translate(0, -6.6, 0), 'glow'], [new THREE.CylinderGeometry(4.6, 4.6, 2, 20).translate(0, -6.4, 0), 'glow'], [new THREE.CylinderGeometry(15, 13, 8, 20).rotateX(Math.PI / 2).translate(0, 0, -20), 'dark'], [new THREE.TorusGeometry(15, 1.6, 8, 40).translate(0, 0, -23), 'gold']); }, 1],
  // half a micro drone; the other half is the same wing rolled over
  wing: [104, () => fuse([blade([[0, 1.5], [3.4, 6.6], [7.6, 8.4], [9, 6], [7.4, 1.6], [3, -.4], [0, 0]], .16), 'glow'], [blade([[0, 0], [3.2, -.6], [6.2, -2.4], [5.4, -6.2], [3, -7.6], [.8, -4]], .16), 'glow'], [blade([[0, .7], [7.8, 8.6], [8.4, 7.4], [.4, .1]], .3), 'ink'], [blade([[-.5, 4], [.5, 4], [.6, -4], [-.6, -4]], .5), 'ink']), 0],
  tooth: [6, () => fuse([blade([[-2.4, 0], [2.4, 0], [1.6, 9], [0, 17], [-1.2, 8]], 1.4), 'ice']), 0],
};
const P = {}; let ready = false;
export function initProps() { if (ready) return; ready = true; for (const k in KIND) { const [n, f, sh] = KIND[k], o = new THREE.InstancedMesh(f(), paint({ side: 2 }), n); o.count = 0; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, c3.setRGB(1, 1, 1)); o.instanceColor.setUsage(THREE.DynamicDrawUsage); if (sh) casts(o).receiveShadow = true; scene.add(o); P[k] = { o, n, c: 0 }; } }
/** one more of kind k this frame. q a quaternion, s a scale (x, y, z optional), c a tint */
export function prop(k, p, q, x, y = x, z = x, c) { const u = P[k]; if (!u || u.c >= u.n || !(x > 1e-4)) return; u.o.setMatrixAt(u.c, m4.compose(p, q, s3.set(x, y, z))); if (c) c3.setRGB(c[0], c[1], c[2]); else c3.setRGB(1, 1, 1); u.o.setColorAt(u.c++, c3); }
/** a quaternion that points +z along d (length does not matter), rolled by r */
export const along = (d, r = 0, o = q0) => { s3.copy(d); if (s3.lengthSq() < 1e-8) s3.set(0, 0, 1); s3.normalize(); const y = Math.atan2(s3.x, s3.z), x = -Math.asin(clamp(s3.y, -1, 1)); o.setFromAxisAngle(V.up, y); q1.setFromAxisAngle(X, x); o.multiply(q1); if (r) o.multiply(q1.setFromAxisAngle(Z, r)); return o; }; V.up = V(0, 1, 0);
export const spin = (y, o = q0) => o.setFromAxisAngle(V.up, y);
export function flushProps() { for (const k in P) { const u = P[k], o = u.o; if (!u.c && !o.count) continue; o.count = u.c; if (u.c) { o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, u.c * 16); o.instanceMatrix.needsUpdate = true; o.instanceColor.clearUpdateRanges(); o.instanceColor.addUpdateRange(0, u.c * 3); o.instanceColor.needsUpdate = true; } u.c = 0; } }
// ---------- water: one shader, three bodies. A wall that runs, a ring that turns, a column that stands up. All motion is in the vertex shader
const wmat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { ...U, uK: { value: 0 }, uM: { value: 0 }, uC: { value: new THREE.Color(.03, .34, .42) }, uF: { value: new THREE.Color(.8, 1, 1) } },
  vertexShader: `uniform float uT,uK,uM;varying vec2 v;varying vec3 vW,vN2;varying float vH;
   float n(vec2 p){return sin(p.x*3.1+p.y*1.7)*.5+sin(p.x*7.3-p.y*4.1)*.27+sin(p.x*13.+p.y*9.)*.14;}
   vec3 S(vec2 u){float e=u.x,h=u.y;vec3 p;
    if(uM<.5){float s=(e-.5)*2.,H=(58.-s*s*30.+n(vec2(e*5.,uT*1.9))*7.)*uK;p=vec3(s*88.,h*H,-s*s*30.+pow(h,2.4)*26.*uK-(1.-h)*10.+n(vec2(e*4.,h*3.-uT*3.))*2.6);}
    else if(uM<1.5){float a=e*6.28318,H=(44.+n(vec2(a*1.5,uT*2.3))*9.)*min(1.,uK*1.4),R=26.+uK*26.+h*h*9.+n(vec2(a*2.,h*4.-uT*4.))*2.2;a+=uT*2.6+h*.7;p=vec3(sin(a)*R,h*H,cos(a)*R);}
    else{float a=e*6.28318+uT*4.+h*2.2,R=(15.+pow(h,3.)*17.+(1.-h)*(1.-h)*7.+n(vec2(a*1.,h*5.-uT*7.))*2.4)*min(1.,uK*1.6);p=vec3(sin(a)*R,h*118.*uK,cos(a)*R);}
    return p;}
   void main(){v=uv;vec3 p=S(uv),a=S(uv+vec2(.01,0.)),b=S(uv+vec2(0.,.02));vN2=normalize(mat3(modelMatrix)*cross(a-p,b-p));vH=n(vec2(uv.x*9.,uv.y*5.-uT*4.));vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: FOG_PARS + `uniform float uK,uM;uniform vec3 uC,uF;varying vec2 v;varying vec3 vN2;varying float vH;
   float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
   /* noise that closes on itself round the ring (P cells), so the curtain has no seam */
   float vn(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,P),b=mod(i.x+1.,P);return mix(mix(h1(vec2(a,i.y)),h1(vec2(b,i.y)),f.x),mix(h1(vec2(a,i.y+1.)),h1(vec2(b,i.y+1.)),f.x),f.y);}
   void main(){float y=v.y,sp=uM<.5?2.6:uM<1.5?2.2:6.,x=fract(v.x+(uM<.5?0.:y*.10));
    float w=vn(vec2(x*8.,y*2.5-uT*sp*.5),8.)-.5,n1=vn(vec2(x*24.+w*3.,y*3.2-uT*sp),24.),n2=vn(vec2(x*64.+w*7.,y*7.-uT*sp*1.7),64.),n3=vn(vec2(x*160.,y*22.-uT*sp*3.),160.);
    float vein=pow(1.-abs(2.*n1-1.),5.),fine=pow(1.-abs(2.*n2-1.),4.);
    /* the lip tears: tongues, then threads, then drops */
    float lip=.52+.42*vn(vec2(x*12.,uT*1.7),12.)+(n2-.5)*.24,cut=1.-smoothstep(lip-.03,lip+.03,y+(n3-.5)*.12*smoothstep(.3,.9,y));
    vec3 N=normalize(vN2+vec3(n1-.5,(n2-.5)*.6,vH*.3)*.9),E=normalize(cameraPosition-vW);if(dot(N,E)<0.)N=-N;
    float fr=pow(1.-abs(dot(N,E)),3.),gl=pow(max(dot(reflect(-uSunD,N),E),0.),70.);
    float foam=clamp(vein*.55+fine*.4*smoothstep(.15,.7,y)+smoothstep(lip-.16,lip,y)*(.35+.65*n3)+smoothstep(.10,.0,y)*.6*n2,0.,1.);
    vec3 c=mix(uC*(.35+.8*y+.5*n1),vec3(.30,.74,.82),fr*.8);c=mix(c,uF*1.1,foam*foam*(3.-2.*foam));c+=gl*uFogSun*3.;
    float a=(mix(.30,.92,foam)+fr*.3)*cut*smoothstep(0.,.06,uK)*(uM<.5?smoothstep(0.,.08,v.x)*smoothstep(1.,.92,v.x):1.);if(a<.01)discard;gl_FragColor=vec4(fogged(c,vW),a);}` });
const sheet = (a, b) => { const g = new THREE.PlaneGeometry(1, 1, a, b); g.translate(.5, .5, 0); return g; }; let W = null;
export function initWater() { if (W) return; W = [0, 1, 2].map(i => { const m = new THREE.Mesh(sheet(i ? 72 : 60, 18), wmat()); m.material.uniforms.uM.value = i; m.frustumCulled = false; m.visible = false; m.renderOrder = 4; scene.add(m); return m; }); }
/** kind 0 wall, 1 ring, 2 column; k how far it has risen, 0..1 */
export function water(i, p, yaw, k, s = 1) { const m = W?.[i]; if (!m) return; m.visible = k > .01; if (!m.visible) return; m.position.copy(p); m.rotation.y = yaw; m.scale.setScalar(s); m.material.uniforms.uK.value = k; m.on = 2; }
export function calm() { if (W) for (const m of W) if (m.on > 0 && --m.on === 0) m.visible = false; }
export function clearProps() { for (const k in P) { P[k].c = 0; P[k].o.count = 0; } if (W) for (const m of W) m.visible = false; }
