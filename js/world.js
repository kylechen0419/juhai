// Terrain, the ruined city and the mesas.
import { THREE, casts, lowGeo, V, U, scene, paint, patch, partGeo, protos, setBiome, biome, clamp, lerp, smooth, rand, camera, BIOME, PHONE } from './core.js';
import { Body, partBVH, phys } from './phys.js';
import { dust, debris, setWeather, shake } from './fx.js';
import { play, HULL } from './audio.js';
export const CITY = 570, RING = 262, EDGE = 730;
let seed = 1; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const n2 = (x, z) => Math.sin(x * .011 + 1.3) * Math.cos(z * .013 - .7) + .5 * Math.sin(x * .027 - z * .019 + 2) + .25 * Math.sin(x * .05 + z * .061);
export const landH = (x, z) => { const r = Math.hypot(x, z), k = smooth(CITY - 10, CITY + 330, r); return n2(x, z) * lerp(.62, 13, k) + k * k * 34 + smooth(1150, 1900, r) * 120; };
const gn = (h) => (x, z, o) => o.set(h(x - .5, z) - h(x + .5, z), 1, h(x, z - .5) - h(x, z + .5)).normalize();

const G = { uG1: { value: new THREE.Color() }, uG2: { value: new THREE.Color() }, uCity: { value: 1 } };
// what the paving looks up only for itself on a big screen; a phone gets by with the looks it has already taken
const FULL = '#define NW texture2D(uNoise,w*.0045).r\n#define NB texture2D(uNoise,vec2(dot(w,wd)*.012+n*.3,dot(w,wd.yx*vec2(-1.,1.))*.0025)).r\n#define NE texture2D(uNoise,w*.06).g\n#define NRO texture2D(uNoise,vW.xz*.035).g\n#define DETK .01\n#define RT 2', LITE = '#define NW n\n#define NB n\n#define NE k2.g\n#define NRO gQ.g\n#define DETK 2.\n#define RT 1';
const groundMat = patch(new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }), s => {
  Object.assign(s.uniforms, G); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PHONE ? LITE : FULL}\nuniform highp sampler2DArray uCol,uNor,uDet;uniform sampler2D uNoise;vec4 gD,gQ;uniform vec3 uG1,uG2;uniform float uCity;float gS,gW,gK,gH;vec2 gR;uniform sampler2D uRef;uniform mat4 uRefM;uniform vec4 uRip[4],uFeet[4];uniform float uWet;`)
    .replace('#include <map_fragment>', `vec2 w=vW.xz;float dd=length(vViewPosition),f1=smoothstep(12.,120.,dd);vec3 c=mix(texture(uCol,vec3(w*.16,5.)).rgb,texture(uCol,vec3(w*.021,5.)).rgb,f1*.8);float L=dot(c,vec3(.33));
     float n=texture2D(uNoise,w*.0021).r,n1=texture2D(uNoise,w*.017).r;vec3 g=mix(uG2,uG1,smoothstep(.3,.62,n*.6+n1*.4));
     float r=length(w),cy=(1.-smoothstep(560.,640.,r+n1*90.))*uCity;vec2 q=abs(fract(w/46.)-.5)*46.;float rd=max(smoothstep(16.6,17.2,q.x),smoothstep(16.6,17.2,q.y));float ln=max(step(22.75,q.x)*step(.45,fract(w.y/7.)),step(22.75,q.y)*step(.45,fract(w.x/7.)));
     float sandy=smoothstep(.42,.6,n1*.55+texture2D(uNoise,w*.006+.3).r*.45);float row=floor(w.y/5.);vec2 fl=vec2(fract(w.x/7.+row*.5),fract(w.y/5.));vec2 id=vec2(floor(w.x/7.+row*.5),row);float hs=fract(sin(dot(id,vec2(12.9,78.2)))*437.5);float jt=smoothstep(.0,.03,min(fl.x,1.-fl.x))*smoothstep(0.,.045,min(fl.y,1.-fl.y));
     vec3 st=mix(uG1*.62,uG1*.86,hs)*mix(vec3(1.),vec3(.93,.98,1.),hs);st=mix(st,uG1*.5,rd*.55);st*=mix(1.,.45+.55*jt,1.-smoothstep(60.,260.,dd));
     // thin inlaid circles around the middle of the arena
     float cr=min(abs(r-58.),min(abs(r-61.),abs(r-120.)));st=mix(st,vec3(.74,.55,.25),(1.-smoothstep(.35,.7,cr))*.8);
     // years of fighting: cracks run across the slabs, dust lies in the joints, feet have polished some slabs and chipped others
     vec4 k1=texture2D(uNoise,w*.0135+hs*.021),k2=texture2D(uNoise,w*.052);gQ=k2;float kf=1.-smoothstep(90.,240.,dd);gK=(1.-smoothstep(.0,.011,abs(k1.g-.5+(k2.r-.5)*.05)))*smoothstep(.46,.6,texture2D(uNoise,w*.0031+.6).g)*kf*cy;
     float worn=smoothstep(.38,.66,k1.r*.5+k2.g*.3+hs*.22);st*=mix(.7,1.16,worn);st=mix(st,uG2*1.15,(1.-jt)*.45*kf);st*=1.-gK*.78;gH=hs*.6+worn*.4;
     gS=1.-cy*(1.-sandy*.85);
     // wind combs loose ground into ripples; long soft bands carry the colour instead of speckle
     vec2 wd=vec2(.82,.57);float wn=NW*26.+n1*5.,ph=dot(w,wd)*1.15+wn,rf=1.-smoothstep(25.,110.,dd);float rp=sin(ph)+.35*sin(ph*2.+.6);gR=wd*(cos(ph)+.7*cos(ph*2.+.6))*rf*gS*(.45+n);
     float band=NB;
     vec3 sd=mix(uG2,uG1,smoothstep(.25,.7,band*.65+n*.35))*(.86+.13*rp*rf);g=mix(g,sd,gS*.8);
     g=mix(g,st,cy*(1.-sandy*.85));diffuseColor.rgb=g*mix(.35+L*1.35,.72+L*.42,gS);
     {float nr=1.-smoothstep(10.,90.,dd);gD=nr>DETK?mix(vec4(.5),texture(uDet,vec3(w*.31,2.)),nr):vec4(.5);diffuseColor.rgb*=.7+.6*gD.a;}
     float oc=1.;for(int i=0;i<4;i++){vec2 d=w-uFeet[i].xy;float R=uFeet[i].z*uFeet[i].z;oc*=1.-uFeet[i].w*R/(R+dot(d,d));}diffuseColor.rgb*=oc;
     float ed=(n1-.5)*.9+(NE-.5)*.3;gW=smoothstep(.34,-.02,vW.y+ed*.55)*(1.-smoothstep(700.,1000.,r))*uWet;float shore=smoothstep(.75,.2,vW.y+ed*.55)*uWet;diffuseColor.rgb*=1.-.45*shore;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.3,.42,.44),gW);
     // rain that never drained: shallow pools in the hollows of the paving, a damp rim round each
     {float ho=texture2D(uNoise,w*.0058+.17).r*.72+n1*.2+hs*.07+(1.-jt)*.05,pd=cy*(1.-sandy*.85)*step(vW.y,6.)*uWet;float da=smoothstep(.5,.6,ho)*pd,pu=smoothstep(.585,.615,ho)*pd;diffuseColor.rgb*=1.-.42*da;gH=mix(gH,1.,da);gW=max(gW,pu*.92);}`)
    .replace('gl_FragColor.rgb=fogged(gl_FragColor.rgb,vW);', `if(gW>.001){vec2 w=vW.xz;vec2 rn=(texture2D(uNoise,w*.02+uT*.006).rg+texture2D(uNoise,w*.047-uT*.009).gr-1.)*vec2(.5,.5);float rr=0.;for(int i=0;i<4;i++){float t=uT-uRip[i].z;if(t<4.&&t>0.){vec2 d=w-uRip[i].xy;float l=length(d),k=l-t*26.;float e=exp(-k*k*.012)*exp(-t*1.1)*uRip[i].w;rn+=d/max(l,1.)*cos(k*.7)*e*2.4;rr+=e*smoothstep(.6,1.,cos(k*.7));}}
      vec4 rc=uRefM*vec4(vW.x,0.,vW.z,1.);vec3 vd=normalize(cameraPosition-vW);float far=1./(1.+length(cameraPosition-vW)*.006);vec2 ru=rc.xy/rc.w+rn*vec2(.018,.034)*far;vec3 rf=vec3(0.);for(int i=-RT;i<=RT;i++)rf+=texture2D(uRef,clamp(ru+vec2(0.,float(i)*.0035*2./float(RT)),.001,.999)).rgb;rf=min(rf/float(2*RT+1),vec3(6.));
      float fr=.42+.58*pow(1.-clamp(vd.y,0.,1.),2.5);gl_FragColor.rgb=mix(gl_FragColor.rgb,rf*vec3(.9,.97,.98),gW*fr)+vec3(.5)*rr*gW*.35;}
      gl_FragColor.rgb=fogged(gl_FragColor.rgb,vW);`)
    // paving is worn smooth, sand is dry, the water's edge is wet
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(.78-gH*.34,.93,gS)+gK*.3+(gD.b-.5)*.7+(NRO-.5)*.3,.3,1.);roughnessFactor=mix(roughnessFactor,.2,smoothstep(.0,.8,gW)*.8);')
    .replace('#include <normal_fragment_maps>', `{vec2 a=texture(uNor,vec3(vW.xz*.16,5.)).xy*2.-1.,b=texture(uNor,vec3(vW.xz*.021,5.)).xy*2.-1.;vec2 k=a*(1.-smoothstep(12.,140.,length(vViewPosition)))+b*1.1;k*=1.-gS*.72;k+=(gD.xy*2.-1.)*.9;k*=1.-gW*.95;normal=normalize(normal+(viewMatrix*vec4(k.x,0.,-k.y,0.)).xyz*.7+(viewMatrix*vec4(-gR.x,0.,-gR.y,0.)).xyz*.3);}`);
});
function terrain() {
  const n = PHONE ? 96 : 156, S = 2300, g = new THREE.PlaneGeometry(1, 1, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = u => Math.sign(u) * Math.abs(u * 2) ** 1.45 * S, x = f(p.getX(i)), z = f(p.getZ(i)); p.setXYZ(i, x, landH(x, z), z); } g.computeVertexNormals(); const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; return m;
}
const solid = paint(), cutaway = solid; const TYPES = ['b0', 'b1', 'b2', 'b3', 'b4'], DIM = [[16, 44], [22, 31], [16, 62], [23, 28], [18, 44]];
export const world = { group: new THREE.Group(), buildings: [], falling: [], kind: '' };
scene.add(world.group); const M4 = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Eu = new THREE.Euler(), one = V(1, 1, 1), hide = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -999, 0);
let inst, rub, nr, statics = [];
/** many copies of one shape: only those the lens or the sun can see are sent to the GPU */
const banks = [], fr = new THREE.Frustum(), sph = new THREE.Sphere(), sd3 = V(), tg3 = V();
const LOD = 150, put16 = (O, n, A, j) => { n *= 16; for (let q = 0; q < 16; q++) O[n + q] = A[j + q]; }, send = (m, n) => { m.count = n; if (!n) return; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; };
// three draws per shape: full detail near the lens, a light copy beyond 150 m (back to full at 140, so nothing flickers on the line), and in duels the light copy alone throws the shadows
class Bank {
  constructor(geo, mat, n) {
    this.geometry = geo; this.all = new Float32Array(n * 16); this.count = 0; this.instanceMatrix = {}; this.lit = new Uint8Array(n); geo.computeBoundingSphere(); const cell = clamp(geo.boundingSphere.radius * .036, .05, 1.05), low = lowGeo(geo, cell), drop = lowGeo(geo, cell * 1.35, true), mk = g => { const m = new THREE.InstancedMesh(g, mat, n); casts(m).receiveShadow = true; m.frustumCulled = false; m.count = 0; world.group.add(m); return m; };
    const m = this.mesh = mk(geo), sh = this.sh = mk(drop); this.lo = mk(low); this.lo.castShadow = false; this.near = this.seen = this.cast = 0; banks.push(this);
    m.onBeforeShadow = () => { m.count = this.near; }; m.onAfterShadow = () => { m.count = this.seen; }; sh.onBeforeShadow = () => { sh.count = this.cast; }; sh.onAfterShadow = () => { sh.count = 0; };
  }
  setMatrixAt(i, M) { M.toArray(this.all, i * 16); dirty = true; }
  cull(half) {
    if (ringOn.on && !this.ring) { this.near = this.seen = this.cast = this.mesh.count = this.lo.count = this.sh.count = 0; return; } /* behind the wall nothing small is drawn: it was a third of a million triangles for one pixel in a hundred */
    const A = this.all, O = this.mesh.instanceMatrix.array, L = this.lo.instanceMatrix.array, S = this.sh.instanceMatrix.array, bs = this.geometry.boundingSphere, cx = camera.position.x, cz = camera.position.z, duel = half > 120; let n = 0, nf = 0, nl = 0, ns = 0;
    for (let i = 0; i < this.count; i++) {
      const j = i * 16, k = Math.sqrt(A[j] * A[j] + A[j + 1] * A[j + 1] + A[j + 2] * A[j + 2]); if (k < .01) continue; const u = A[j + 12] - cx, v = A[j + 14] - cz, dd = u * u + v * v; if (this.far && dd > this.far * this.far) continue;
      const c = sph.center.set(A[j + 12] + A[j + 4] * bs.center.y, A[j + 13] + A[j + 5] * bs.center.y, A[j + 14] + A[j + 6] * bs.center.y); sph.radius = bs.radius * k * 1.05 + 9; const see = fr.intersectsSphere(sph), light = this.lit[i] = dd > (this.lit[i] ? LOD * LOD * .87 : LOD * LOD) ? 1 : 0; c.sub(tg3); const t = c.dot(sd3), d2 = c.lengthSq() - t * t, R = half * 1.42 + sph.radius, cast = d2 < R * R && !(ringOn.on && sph.radius < 34 && A[j + 12] * A[j + 12] + A[j + 14] * A[j + 14] > 63000); /* what is small and stands outside the wall throws its shadow where nobody can see it */
      if (cast && duel) put16(S, ns++, A, j); if (cast && !duel) { put16(O, n++, A, j); continue; } if (see) { if (light) put16(L, nl++, A, j); else FAR[nf++] = j; }
    }
    this.near = n; for (let i = 0; i < nf; i++) put16(O, n++, A, FAR[i]); this.seen = n; this.cast = ns; send(this.mesh, n); send(this.lo, nl); send(this.sh, ns); this.sh.count = 0;
  }
}
// the lists are rebuilt (and sent to the GPU) only after the lens has moved 4 m or turned 2.5 degrees, or something changed
const FAR = new Int32Array(1024), lp = V(1e9), ld = V(), cd = V(); let dirty = true, lh = 0, lf = 0;
export function cullWorld(cam, sun, half) {
  if (!world.group.visible) return; cam.getWorldDirection(cd); if (!dirty && lh === half && Math.abs(lf - cam.fov) < 1.5 && lp.distanceToSquared(cam.position) < 16 && cd.dot(ld) > .99905) return; dirty = false; lh = half; lf = cam.fov; lp.copy(cam.position); ld.copy(cd);
  const t = Math.tan(cam.fov * .00873 + .05); M5.makePerspective(-t * cam.aspect * .5, t * cam.aspect * .5, t * .5, -t * .5, .5, 6000); M5.elements[8] = cam.projectionMatrix.elements[8]; fr.setFromProjectionMatrix(M4.multiplyMatrices(M5, cam.matrixWorldInverse)); tg3.copy(sun.target.position); sd3.copy(sun.position).sub(tg3).normalize(); for (const b of banks) b.cull(half);
}
const M5 = new THREE.Matrix4();
export function buildWorld() {
  world.group.add(terrain()); const mk = (part, n, cast = true) => { if (part[0] === 'b' || part === 'rubble') return new Bank(partGeo(protos.city, part), part[0] === 'b' ? cutaway : solid, n); const m = new THREE.InstancedMesh(partGeo(protos.city, part), part[0] === 'b' ? cutaway : solid, n); m.count = 0; casts(m).castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; world.group.add(m); return m; };
  inst = TYPES.map(t => mk(t, 130)); ring(false); rub = mk('rubble', 420); world.rocks = mk('rock', 80, false); buildVista(); world.camp = mk('camp', 6, false);
}
const setI = (m, i, p, q, s) => m.setMatrixAt(i, M4.compose(p, q, s));
// ---------- the ring: thirty-six lengths of bound stone and twelve pillars. A body driven into one leaves it broken
export const WALL = 226, IN = 204; let bay = null, posts; const BAYS = 36, st = new Uint8Array(BAYS), ringOn = { on: false }; export { ringOn as ringed };
function bayAt(i, s) { for (let k = 0; k < 4; k++) { const id = i, B = bay[k]; if (k !== s) { B.setMatrixAt(id, hide); continue; } const a = i / BAYS * Math.PI * 2, x = Math.sin(a) * WALL, z = Math.cos(a) * WALL; Qt.setFromEuler(Eu.set(0, a + Math.PI, 0)); B.setMatrixAt(id, M4.compose(rp.set(x, landH(x, z) - 1.4, z), Qt, one)); } }
const rp = V();
function ring(on) {
  ringOn.on = on; if (world.rocks) world.rocks.visible = !on; if (!bay) { bay = ['w0', 'w1', 'w2', 'w3'].map(k => new Bank(partGeo(protos.wall, k), cutaway, BAYS)); posts = new Bank(partGeo(protos.wall, 'post'), cutaway, 12); for (const b of [...bay, posts]) b.ring = true; } for (const b of bay) b.count = on ? BAYS : 0; posts.count = on ? 12 : 0; if (!on) return; for (let i = 0; i < BAYS; i++) { st[i] = R() < .4 ? 1 : 0; bayAt(i, st[i]); }
  for (let i = 0; i < 12; i++) { const a = (i * 30 + 5) * Math.PI / 180, x = Math.sin(a) * WALL, z = Math.cos(a) * WALL; Qt.setFromEuler(Eu.set(0, a + Math.PI, 0)); posts.setMatrixAt(i, M4.compose(rp.set(x, landH(x, z) - 1.4, z), Qt, one)); }
}
/** is there a wall here, and what becomes of it when k of a blow goes into it. Returns what it was: 0 1 whole, 2 cracked, 3 already down */
export function breach(x, z, k) { if (!ringOn.on) return -1; const i = (Math.round(Math.atan2(x, z) / (Math.PI * 2) * BAYS) + BAYS) % BAYS, was = st[i]; if (was < 3) { st[i] = was < 2 ? k > 1.6 ? 3 : 2 : 3; bayAt(i, st[i]); } return was; }
export function resetWorld(kind, sd = 7, clear = 80, walled = false) {
  seed = sd * 7919 + 13; world.kind = kind; setBiome(kind); setWeather(biome); G.uG1.value.setRGB(...biome.ground); G.uG2.value.setRGB(...biome.g2); phys.ground = landH; phys.groundN = gn(landH); statics = []; world.buildings = []; world.falling = []; nr = 0; inst.forEach(m => m.count = 0);
  const C = 46, p = V(), s = V();
  for (let i = -13; i <= 13; i++) for (let j = -13; j <= 13; j++) {
    const x = i * C + (R() - .5) * 5, z = j * C + (R() - .5) * 5, r = Math.hypot(x, z); if (r < clear || Math.abs(r - RING) < (walled ? 66 : 50) || r > CITY || R() > lerp(.62, .4, smooth(330, CITY, r)) || Math.abs(x) < 30 && z > 400) { R(); continue; }
    let t = R() * 5 | 0; if (r > 480 && t === 2) t = 3; const k = lerp(.85, 1.25, R()) * (r < 220 ? 1.1 : 1), m = inst[t], id = m.count++; const lean = R() < .16 ? .13 : .012; Qt.setFromEuler(Eu.set((R() - .5) * lean * 2, (R() * 4 | 0) * Math.PI / 2 + (R() - .5) * .06, (R() - .5) * lean * 2));
    p.set(x, landH(x, z) - 1.2, z); M4.compose(p, Qt, s.setScalar(k)); m.setMatrixAt(id, M4); const b = new Body(partBVH(protos.city, TYPES[t]), { kind: 'building' }); b.set(M4, 1); b.b = { x, z, r: DIM[t][0] * .62 * k, h: DIM[t][1] * k, k, m, id, body: b, q: Qt.clone(), p: p.clone(), up: true }; statics.push(b); world.buildings.push(b.b);
  }
  world.rocks.count = 0; const rk = (x, z, k, sink = .06) => { Qt.setFromEuler(Eu.set(0, R() * 6.3, 0)); p.set(x, landH(x, z) - k * sink, z); setI(world.rocks, world.rocks.count++, p, Qt, s.setScalar(k)); const b = new Body(partBVH(protos.city, 'rock'), { kind: 'rock' }); b.set(M4, 1); statics.push(b); };
   for (let i = 0; i < 34; i++) { const a = R() * 6.283, r = lerp(590, 760, R()), x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) > 24 || z < 0) rk(x, z, lerp(2.5, 9, R())); }
  world.camp.count = 0; for (const [x, z, a] of [[17, 582, .4], [-21, 600, 2], [4, 626, 4]]) { Qt.setFromEuler(Eu.set(0, a, 0)); setI(world.camp, world.camp.count++, p.set(x, landH(x, z), z), Qt, one); }
  for (let i = 0; i < 70; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * CITY; if (Math.abs(r - RING) > 30) addRubble(Math.sin(a) * r, Math.cos(a) * r, lerp(.3, .8, R())); }
  ring(walled); vista(clear, kind); dress(clear); inst.forEach(m => m.instanceMatrix.needsUpdate = true); world.rocks.instanceMatrix.needsUpdate = world.camp.instanceMatrix.needsUpdate = true; phys.bodies = [...statics];
}
// ---------- what stands on the horizon: karst peaks in the mist, a gate for giants, the ribs of something older
let vs = {}; const range = [];
/** a chain of steep old mountains all the way round, raised once from ridged noise: sharp crests, gullies that run down from them, walls too steep for anything to grow on */
function massif() {
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(h2(i, j), h2(i + 1, j), a), lerp(h2(i, j + 1), h2(i + 1, j + 1), a), b); };
  const rid = (x, y) => { let s = 0, a = .5, w = 1; for (let o = 0; o < 6; o++) { let q = 1 - Math.abs(vn(x, y) * 2 - 1); q *= q * w; w = clamp(q * 1.9); s += q * a; a *= .5; const t = x; x = x * 1.62 + y * 1.18 + 7.3; y = y * 1.62 - t * 1.18 + 3.1; } return s; };
  const NA = 560, NR = 26, SEC = 8, P = new Float32Array((NA + 1) * NR * 3), at = (i, j) => (j * (NA + 1) + i) * 3;
  for (let j = 0; j < NR; j++) for (let i = 0; i <= NA; i++) {
    const a = i / NA * Math.PI * 2, k = j / (NR - 1), r = lerp(820, 2350, k ** 1.25), wx = Math.sin(a) * r, wz = Math.cos(a) * r, e = smooth(0, .3, k) * (1 - smooth(.86, 1, k) * .6), big = vn(wx / 640 + 31, wz / 640 + 17), q = rid(wx / 430 + 11, wz / 430 + 5), h = e * (q ** 1.35 * 620 * (.35 + 1.05 * big) + 26 * vn(wx / 60, wz / 60)), o = at(i, j);
    P[o] = wx; P[o + 1] = h - 14 + 60 * k * k; P[o + 2] = wz;
  }
  const full = new THREE.BufferGeometry(), I = []; full.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NA; i++) { const a = at(i, j) / 3, b = a + 1, c = a + NA + 1, d = c + 1; I.push(a, b, c, b, d, c); } full.setIndex(I); full.computeVertexNormals(); const N = full.attributes.normal.array;
  for (let j = 0; j < NR; j++) for (let c = 0; c < 3; c++) { const a = at(0, j) + c, b = at(NA, j) + c; N[a] = N[b] = (N[a] + N[b]) / 2; }
  for (let s = 0; s < 2; s++) range[s] = new THREE.Group();
  const G = range[0]; range.length = 1; world.group.add(G); const W = NA / SEC;
  for (let s = 0; s < SEC; s++) {
    const n = (W + 1) * NR, p = new Float32Array(n * 3), no = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 4), pm = new Float32Array(n * 4), ix = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i <= W; i++) {
      const o = at(s * W + i, j), v = j * (W + 1) + i, up = N[o + 1], y = P[o + 1], l = clamp(1.25 - up * .55), grow = smooth(.62, .82, up) * (1 - smooth(210, 330, y)), hol = clamp(.55 + y / 420, .5, 1);
      for (let c = 0; c < 3; c++) { p[v * 3 + c] = P[o + c]; no[v * 3 + c] = N[o + c]; } uv[v * 2] = (P[o] * .7 + P[o + 2] * .71) / 95; uv[v * 2 + 1] = y / 95;
      col[v * 4] = lerp(.50, .16, grow) * l; col[v * 4 + 1] = lerp(.46, .21, grow) * l; col[v * 4 + 2] = lerp(.44, .11, grow) * l; col[v * 4 + 3] = hol; pm[v * 4] = 3; pm[v * 4 + 3] = 1; if (i < W && j < NR - 1) { const b = v + 1, c = v + W + 1, d = c + 1; ix.push(v, b, c, b, d, c); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setAttribute('pm', new THREE.BufferAttribute(pm, 4)); g.setIndex(ix); g.computeBoundingSphere(); const m = new THREE.Mesh(g, solid); m.layers.enable(1); G.add(m);
  }
}
function buildVista() { massif(); for (const [k, n] of [['arch', 3], ['ribs', 2], ['t0', 90], ['t1', 90], ['t2', 60], ['t3', 60]]) { const tree = k[0] === 't', G = partGeo(protos.vista, k), m = tree ? new Bank(G, cutaway, n) : new THREE.InstancedMesh(G, solid, n); m.count = 0; vs[k] = m; if (!tree) { m.frustumCulled = false; m.receiveShadow = false; m.layers.enable(1); world.group.add(m); } else m.far = 700; } }
function vista(clear, kind) {
  for (const k in vs) vs[k].count = 0; const p = V(), s = V(), put = (k, x, y, z, yaw, sc, sy = sc) => { Qt.setFromEuler(Eu.set(0, yaw, 0)); const m = vs[k]; if (m.count < m.instanceMatrix.count || m.all && m.count < m.all.length / 16) setI(m, m.count++, p.set(x, y, z), Qt, s.set(sc, sy, sc)); };
  for (const m of range) m.rotation.y = R() * 6.283;
  put('arch', 0, -2, -470, 0, 1.25); put('arch', 640, -4, 160, 1.35, 1.35); put('arch', -600, -4, 330, -1.05, 1.2); put('ribs', -430, -4, -520, .7, 1.7); put('ribs', 560, -6, -470, -.6, 1.4);
  const T = (x, z, sc) => { const r = Math.hypot(x, z); if (r < Math.min(clear, 260) || Math.abs(r - RING) < 26 || ringOn.on && Math.abs(r - WALL) < 18 || Math.abs(x) < 12 && z > 430 || world.buildings.some(b => Math.hypot(b.x - x, b.z - z) < b.r + 5)) return; put(R() < (kind === 'dusk' ? .45 : .2) ? (R() < .5 ? 't2' : 't3') : (R() < .5 ? 't0' : 't1'), x, landH(x, z) - .3, z, R() * 6.28, sc); };
  for (let i = 0; i < 330; i++) { const a = R() * 6.283, r = 90 + Math.sqrt(R()) * 520; T(Math.sin(a) * r, Math.cos(a) * r, lerp(.8, 1.7, R())); }
  for (const k in vs) if (!vs[k].all) vs[k].instanceMatrix.needsUpdate = true;
}
// street furniture: something to read scale by, hide behind and hook on to
const KIND = { lantern: [300, .9], gate: [30, 9], tram: [80, 6], bell: [30, 3], beast: [120, 2.4], pole: [190, .6], scree: [260, 0] }; let prop = null; const PL = [];
function dress(clear) {
  prop ||= Object.fromEntries(Object.entries(KIND).map(([k, [n]]) => [k, new Bank(partGeo(protos.street, k), solid, n)])); for (const k in prop) prop[k].far = { gate: 900, tram: 380, bell: 420, lantern: 300, pole: 300 }[k] || 200; for (const k in prop) prop[k].count = 0; PL.length = 0; const C = 46, p = V(), s = V();
  const put = (k, x, z, yaw, sc = 1, tilt = 0) => { const B = prop[k], r = Math.hypot(x, z); if (B.count >= KIND[k][0] || r < Math.min(clear, 200) * .55 || r > CITY + 60 || ringOn.on && Math.abs(r - WALL) < 16 || Math.abs(x) < 7 && z > 540) return; const R0 = KIND[k][1] * sc; if (R0 && world.buildings.some(b => Math.hypot(b.x - x, b.z - z) < b.r + R0)) return;
    Qt.setFromEuler(Eu.set(tilt * (R() - .5), yaw, tilt * (R() - .5))); M4.compose(p.set(x, landH(x, z) - .12, z), Qt, s.setScalar(sc)); const id = B.count++; B.setMatrixAt(id, M4); let body = null; if (R0) { body = new Body(partBVH(protos.street, k), { kind: 'prop' }); body.set(M4, 1); statics.push(body); } PL.push({ x, z, h: sc * 3, B, id, body, on: true }); };
  // the way in from the camp is lined on purpose
  put('gate', 0, 536, 0, 1.35); for (let k = 0; k < 5; k++) for (const e of [-1, 1]) put(k % 2 ? 'beast' : 'lantern', e * 9.5, 520 - k * 13, e > 0 ? -Math.PI / 2 : Math.PI / 2, 1.2); put('bell', 17, 505, 1, 1.6); put('beast', -16, 488, .5, 1.1);
  for (let i = -13; i <= 12; i++) for (let j = -13; j <= 13; j++) { // avenues run north-south between the blocks
    const x = (i + .5) * C, z = j * C; for (const e of [-1, 1]) { const q = R() * 1.45; if (q < 1) put(q < .5 ? 'lantern' : q < .8 ? 'lantern' : 'beast', x + e * 8.5, z + (R() - .5) * 18, e > 0 ? -Math.PI / 2 : Math.PI / 2, lerp(.9, 1.25, R()), .16); }
    if (R() < 0) put('tram', x + (R() - .5) * 7, z + (R() - .5) * 20, (R() - .5) * .9, 1.1, .1); if (R() < .05) put('gate', x, z + 23, 0, lerp(1, 1.3, R()), .05); if (R() < .05) put('bell', x + (R() - .5) * 10, z + 12, R() * 6, lerp(1, 1.9, R())); if (R() < .4) put('scree', x + (R() - .5) * 16, z + (R() - .5) * 40, R() * 6, lerp(.8, 1.7, R()));
  }
}
/** a colossus puts its foot down */
export function crush(p, r, loud) { for (const o of PL) if (o.on && Math.abs(o.x - p.x) < r && Math.abs(o.z - p.z) < r) { o.on = false; if (o.body) o.body.on = false; o.B.setMatrixAt(o.id, hide); const c = V(o.x, landH(o.x, o.z) + 1.5, o.z); debris(c, 2, 12, loud ? 2 : 1); dust(c, 5, 2, biome.dust, .4); play('impact', c, .7, .85, o.body ? 'stone' : 'wood'); } }
function addRubble(x, z, k) { Qt.setFromEuler(Eu.set(0, R() * 6.3, 0)); const id = nr++ % 420; setI(rub, id, V(x, landH(x, z) - .4, z), Qt, V(k, k, k)); rub.count = Math.max(rub.count, id + 1); rub.instanceMatrix.needsUpdate = true; }
export function topple(b, dir, quiet) {
  if (!b.up) return false; b.up = false; b.body.on = false; world.falling.push({ b, t: 0, d: dir.clone().setY(0).normalize() }); const c = V(b.x, b.p.y + b.h * .4, b.z); debris(c, 7, 24, b.h * .28); dust(c, b.h * .7, 9, biome.dust, .5); if (!quiet) { play('crash', c, 1, clamp(b.h / 60)); shake(.12); } return true;
}
const w1 = V(), w2 = V(), ax = V(), tq = new THREE.Quaternion();
export function updateWorld(dt) {
  for (let i = world.falling.length - 1; i >= 0; i--) { const f = world.falling[i], b = f.b; f.t += dt; const k = clamp(f.t / 2.1), e = k * k * k * (1.35 - .35 * k); if (k >= 1) { b.m.setMatrixAt(b.id, hide); addRubble(b.x, b.z, b.k * 1.05); dust(V(b.x, b.p.y + 3, b.z), b.h * .8, 10, biome.dust, .5); world.falling.splice(i, 1); } else { tq.setFromAxisAngle(ax.set(f.d.z, 0, -f.d.x), e * .5).multiply(b.q); setI(b.m, b.id, w1.set(b.p.x + f.d.x * e * 6, b.p.y - e * b.h * .96, b.p.z + f.d.z * e * 6), tq, w2.setScalar(b.k)); if (Math.random() < dt * 14) dust(V(b.x + rand(-9, 9), b.p.y + 4, b.z + rand(-9, 9)), b.h * .42, 1, biome.dust); } b.m.instanceMatrix.needsUpdate = true; }
}
/** what a foot meets here: the same height that floods the shader's pools */
export const floorAt = world.floorAt = (x, z) => { const h = landH(x, z), r = Math.hypot(x, z); return h < .16 && r < 900 ? 'water' : world.kind === 'snow' ? 'snow' : r < CITY + 20 && h < .42 ? 'stone' : 'soil'; };
export const matAt = (b, x, z) => !b ? floorAt(x, z) : b.kind === 'titan' ? HULL[b.owner.name] || 'bronze' : b.kind === 'building' ? 'wood' : 'stone';
/** buildings standing within r of a point */
const NR = Array.from({ length: 12 }, () => []); let ni = 0; // answers rotate through twelve kept arrays
export const near = (x, z, r) => { const o = NR[ni = (ni + 1) % 12]; o.length = 0; for (const b of world.buildings) if (b.up) { const u = b.x - x, v = b.z - z, k = r + b.r; if (u * u + v * v < k * k) o.push(b); } return o; };

// ---------- simple shapes painted with the shared material
const PM = { bronze: [1, 1, 0, 1, 1, 1, 1], stone: [3, 0, 0, .95, .42, .4, .44], ivory: [3, 0, 0, .8, .8, .78, .72], gold: [0, 1, 0, .7, 1.25, .78, .3], ink: [0, 1, 0, .9, .14, .13, .16], glow: [-1, 0, 5, 1, 1, .4, .1], cyan: [-1, 0, 4, 1, .15, .8, 1] };
export function prim(g, m, uv = 1, tint) { const n = g.attributes.position.count, k = PM[m], c = tint || k.slice(4); g.setAttribute('pm', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => k[i % 4]), 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * uv, u.getY(i) * uv); const o = new THREE.Mesh(g, solid); o.castShadow = o.receiveShadow = true; return o; }
export const statik = () => statics;
