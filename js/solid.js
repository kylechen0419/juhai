// The solid half of the effects: needles of white light, torn steel, and a low wall of shock that runs along the floor.
// All of it is real geometry standing in the ring, turned the way the blow went. Three draw calls for the blows; what moves is moved by the graphics chip from the moment of birth alone.
import { THREE, V, U, scene, clamp, rand, TAU } from './core.js';
import { LIV } from './livery.js';

export const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}`;
/** 打擊特效: needle 光刺滿幀數 / 收束幀數, reach 整體大小 */
export const HITFX = { needle: 1.5, fade: 3, reach: .30 };
const uC = { value: 0 }, FR = 1 / 60;

// ---------- one small pool: every instance is four numbers four times over: place + birth, way + size, colour + life, kind + seed + strength
class Pool {
  constructor(n, geo, mat, order) {
    const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index); this.n = n; this.i = 0; this.end = -1; this.A = new Float32Array(n * 16).fill(-99); this.B = new THREE.InstancedInterleavedBuffer(this.A, 16); this.B.setUsage(THREE.DynamicDrawUsage);
    ['iP', 'iD', 'iC', 'iX'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.B, 4, i * 4))); g.instanceCount = n; this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.m.renderOrder = order; this.m.visible = false; scene.add(this.m);
  }
  put(p, d, s, r, g, b, T, st, k) {
    const A = this.A, o = this.i * 16, l = 1 / Math.max(1e-4, Math.hypot(d.x, d.y, d.z)); this.i = (this.i + 1) % this.n; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = uC.value; A[o + 4] = d.x * l; A[o + 5] = d.y * l; A[o + 6] = d.z * l; A[o + 7] = s; A[o + 8] = r; A[o + 9] = g; A[o + 10] = b; A[o + 11] = T; A[o + 12] = st; A[o + 13] = Math.random() * 20; A[o + 14] = k; A[o + 15] = 0; this.B.needsUpdate = true; this.end = Math.max(this.end, uC.value + T); this.m.visible = true;
  }
  tick() { if (this.m.visible && uC.value > this.end) this.m.visible = false; }
  clear() { this.A.fill(-99); this.B.needsUpdate = true; this.end = -1; this.m.visible = false; }
}
const HEAD = 'attribute vec4 iP,iD,iC,iX;uniform float uC;varying vec3 vC;';
/* the blow's own axes: X the way it went, Y as near upright as that allows */
const AXES = 'vec3 X=iD.xyz,Y=normalize(abs(X.y)>.97?vec3(0.,X.z,-X.y):vec3(0.,1.,0.)-X*X.y),Z=cross(X,Y);';
/* slid towards the lens along the line of sight: it stays where it is in the picture, and stands in front of the armour it burst from */
const FRONT = m => `vec4 m=viewMatrix*vec4(w,1.);float l=length(m.xyz);m.xyz*=max(.3,1.-${m}/l);gl_Position=projectionMatrix*m;`;

// ---------- 1. the heart of a blow: four long needles in a cross, eight short ones between them
const needles = (() => {
  const p = [], t = [], ix = [], add = (x, y, z, L, w) => { const d = V(x, y, z).normalize(), u = V(-d.y, d.x, .13).cross(d).normalize(), v = V().crossVectors(d, u), o = p.length / 3, id = t.length; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; p.push(d.x * L * .085 + (u.x * Math.cos(a) + v.x * Math.sin(a)) * w, d.y * L * .085 + (u.y * Math.cos(a) + v.y * Math.sin(a)) * w, d.z * L * .085 + (u.z * Math.cos(a) + v.z * Math.sin(a)) * w); t.push(.1, id); } p.push(d.x * L, d.y * L, d.z * L, 0, 0, 0); t.push(1, id, 0, id); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; ix.push(o + i, o + j, o + 4, o + j, o + i, o + 5); } };
  add(1, 0, 0, 1.5, .062); add(-1, 0, 0, .95, .056); add(0, 1, 0, 1.18, .058); add(0, -1, 0, 1.02, .056); add(0, .1, 1, .7, .05); add(0, .1, -1, .7, .05); for (const [x, y, z] of [[1, .85, .3], [1, -.8, -.3], [-1, .9, -.4], [-1, -.75, .4], [.6, .4, 1], [.5, -.5, -1]]) add(x, y, z, .5, .034);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g;
})();
const needle = new Pool(12, needles, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.AdditiveBlending, uniforms: { uC },
  vertexShader: `${HEAD}attribute vec2 aT;varying float vT;void main(){float t=(uC-iP.w)/iC.w;if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}${AXES}
   float full=iX.z,e=clamp((t-full)/(1.-full),0.,1.),j=.72+.5*fract(sin(aT.y*12.9+iX.y)*437.5),pop=.62+.38*min(1.,t/full*1.6);
   /* it does not fade: it is there, whole, and then every needle thins to a wire and is gone */
   vec3 q=position;float ax=length(q);vec3 d=q/max(ax,1e-4);q*=j*pop*(1.+.35*e);float thin=1.-e*e;if(aT.x<.5&&aT.x>.01)q=mix(d*ax*j,q,thin);
   vT=aT.x;vC=iC.rgb*(1.-e*.8);vec3 w=iP.xyz+(X*q.x+Y*q.y+Z*q.z)*iD.w;${FRONT('46.')}}`,
  fragmentShader: 'varying vec3 vC;varying float vT;void main(){float k=smoothstep(.12,.9,vT);gl_FragColor=vec4(mix(mix(vC,vec3(1.),.22)*1.7,vC*2.3,k)*(1.-.45*k),1.);}' }), 9);

// ---------- 3. a wall of shock low over the ground: a lip that rises, leans out and falls as it runs
const lip = (() => { const S = 72, H = 4, p = [], ix = []; for (let h = 0; h <= H; h++) for (let i = 0; i <= S; i++) p.push(i / S * TAU, h / H, 0); for (let h = 0; h < H; h++) for (let i = 0; i < S; i++) { const o = h * (S + 1) + i; ix.push(o, o + 1, o + S + 1, o + 1, o + S + 2, o + S + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
const wave = new Pool(14, lip, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.AdditiveBlending, uniforms: { uC },
  vertexShader: `${HEAD}varying vec2 vP;varying vec3 vN,vV;varying vec2 vK;void main(){float t=(uC-iP.w)/iC.w;if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}float g=1.-pow(1.-t,3.),a=position.x,h=position.y;vec3 o=vec3(cos(a),0.,sin(a));
   float hi=.2*sin(min(1.,t*4.)*1.5708)*(1.-t)*(.7+.6*fract(sin(floor(a*7.)*91.7+iX.y)*437.5)),r=g*(.93+.1*h*h);vec3 w=iP.xyz+(o*r+vec3(0.,h*hi,0.))*iD.w;vN=normalize(o*hi-vec3(0.,.2*h+.02,0.));vV=cameraPosition-w;vP=vec2(a,h);vK=vec2(t,iX.y);vC=iC.rgb;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: `varying vec2 vP,vK;varying vec3 vN,vV,vC;${NOISE}void main(){float t=vK.x,h=vP.y,n=ns(vec2(vP.x*9.,h*1.6-t*5.)+vK.y)*.65+ns(vec2(vP.x*27.,h*3.-t*8.))*.35,m=smoothstep(0.,.12,n-.18-h*.55-t*.45);float rim=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),.6*exp(-h*7.))*(m*(.35+1.1*rim*rim)+1.5*exp(-h*13.))*pow(1.-t,1.5),1.);}` }), 6);
const lin = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`; }, tab = k => `vec3[12](${Object.values(LIV).map(c => lin(c[k])).join(',')})`;
// ---------- 5. what a blow breaks off: torn steel that tumbles, falls and bounces, and wires of hot metal among it. Solid, lit, and hidden by whatever stands in front of it.
// Where each piece is follows from its age alone, so the processor never touches it again
const NS = 46, NW = 54, shards = (() => {
  let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, p = [], n = [], a = [], b = [], v = [V(), V(), V()], e = V(), f = V(), way = o => { do o.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (o.lengthSq() > 1 || o.lengthSq() < .01); return o.normalize(); }, d = V(), ax = V();
  const tri = (A, B, C, s, r) => { e.subVectors(B, A); f.subVectors(C, A); e.cross(f).normalize(); for (const c of [A, B, C]) { p.push(c.x, c.y, c.z); n.push(e.x, e.y, e.z); a.push(...s); b.push(...r); } };
  for (let i = 0; i < NS; i++) { // a splinter: a crooked spindle of four sides, or a bent flake
    const s = [...way(d).toArray(), .35 + .65 * R()], big = R() ** 3, r = [...way(ax).toArray(), (i + .5) / NS], L = .5 + 1.3 * big, w = (.22 + .3 * R()) * L, h = (.08 + .16 * R()) * L, T = [V(L, 0, 0), V(-L * (.5 + .5 * R()), 0, 0)], M = [[1, 0], [0, 1], [-.8, .1], [.1, -1]].map(([y, z]) => V((R() - .5) * L * .7, y * w, z * h)); for (let k = 0; k < 4; k++) { tri(T[0], M[k], M[(k + 1) % 4], s, r); tri(T[1], M[(k + 1) % 4], M[k], s, r); } }
  for (let i = 0; i < NW; i++) { const s = [...way(d).toArray(), .3 + .7 * R() ** .6], r = [R(), R(), 0, 1 + (i + .5) / NW]; for (const [A, B] of [[V(0, 1, 0), V(0, -.5, .87)], [V(0, -.5, .87), V(0, -.5, -.87)], [V(0, -.5, -.87), V(0, 1, 0)]]) tri(V(1, 0, 0), A, B, s, r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aR', new THREE.Float32BufferAttribute(b, 4)); return g;
})();
const shard = new Pool(7, shards, new THREE.ShaderMaterial({ side: 2, forceSinglePass: true, uniforms: { uC },
  vertexShader: `${HEAD}attribute vec3 aN;attribute vec4 aS,aR;varying vec3 vN,vV,vP;varying vec2 vH;
   float fly(float v,float d,float t){return v*(1.-exp(-d*t))/d;}
   /* thrown from a height h with speed v: down, up again with a third of it, down, and then it lies there */
   float fall(float h,float v,float G,float t,out float rest){float t1=(v+sqrt(v*v+2.*G*h))/G,u=.34*(G*t1-v),t2=t1+2.*u/G;rest=step(t2,t);return t<t1?h+v*t-.5*G*t*t:t<t2?u*(t-t1)-.5*G*(t-t1)*(t-t1):0.;}
   void main(){float t=uC-iP.w,L=iC.w,wire=step(1.,aR.w),id=aR.w-wire,q=fract(sin(id*91.7+iX.y)*437.5);gl_Position=vec4(2.,2.,2.,1.);vN=vV=vC=vP=vec3(0.);vH=vec2(0.);if(t<0.||t>=L||id>iX.z)return;${AXES}
    /* most of it goes on the way the blow went, a little is spat back */
    vec3 e=normalize(vec3(aS.x*.8+.55,aS.y*.85+.22,aS.z*.8)),d=X*e.x+Y*e.y+Z*e.z;float hh=max(iP.y-.4,1.),rest;vec3 w;
    if(wire<.5){float sp=aS.w*(26.+iD.w*2.6),life=L*(.55+.45*q);if(t>life)return;vec3 v=d*sp;float y=fall(hh,v.y+16.,118.,t,rest);w=vec3(iP.x+fly(v.x,1.1,t),y+.4,iP.z+fly(v.z,1.1,t));
     float an=(6.+15.*q)*(1.-exp(-2.2*t))/2.2*1.4,c=cos(an),s=sin(an);vec3 k=aR.xyz,o=position*(.75+iD.w*.072)*(1.-smoothstep(life*.75,life,t));o=o*c+cross(k,o)*s+k*dot(k,o)*(1.-c);vN=aN*c+cross(k,aN)*s+k*dot(k,aN)*(1.-c);w+=o;vH=vec2(0.,exp(-t*(4.5+6.*q)));vP=vec3(floor(iX.w+.5),q,length(position));}
    else{float sp=aS.w*(95.+iD.w*6.2),life=.2+.6*q*L;if(t>life)return;vec3 v=d*sp;float len=.011+.02*q,b=max(0.,t-len),k;vec3 A=vec3(iP.x+fly(v.x,3.2,t),fall(hh,v.y*.62+10.,105.,t,rest)+.4,iP.z+fly(v.z,3.2,t)),B=vec3(iP.x+fly(v.x,3.2,b),fall(hh,v.y*.62+10.,105.,b,k)+.4,iP.z+fly(v.z,3.2,b));
     vec3 D=A-B;float l=max(length(D),.4);D/=l;vec3 u=normalize(cross(D,cameraPosition-A)),n=cross(D,u);float wd=(.2+.34*aR.y)*(1.-t/life)+.05;w=mix(B,A,position.x)+(u*position.y+n*position.z)*wd;vH=vec2(1.,(1.-t/life)*(.55+.45*q));}
    vV=cameraPosition-w;vC=iC.rgb;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: `varying vec3 vN,vV,vC,vP;varying vec2 vH;const vec3 PA[12]=${tab('a')};
   /* the colour of iron by its heat: white, yellow, orange, cherry, black */
   vec3 heat(float h){return vec3(5.,4.3,3.2)*smoothstep(.62,.95,h)+vec3(3.6,1.35,.2)*smoothstep(.22,.62,h)+vec3(1.3,.12,.015)*smoothstep(.04,.4,h);}
   void main(){if(vH.x>.5){gl_FragColor=vec4(mix(heat(vH.y),vC*2.6*vH.y,.22),1.);}else{vec3 V=normalize(vV),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);int S=int(vP.x);
    vec3 base=vP.y>.45?PA[S]*.55:vec3(.16,.165,.18);float k=max(dot(N,normalize(vec3(-.35,.86,.4))),0.),up=R.y*.5+.5,strip=smoothstep(.86,.93,R.y)+.6*smoothstep(.1,.0,abs(R.y-.28))*step(0.,R.x);
    vec3 c=base*(.18+1.1*k)+mix(vec3(.05),base+.1,.6)*(strip*2.6+.35*up*up)+vC*.25*pow(1.-max(dot(N,V),0.),3.);gl_FragColor=vec4(c*(1.-.6*vH.y)+heat(vH.y*(.72+.4*vP.y)),1.);}
    }` }), 3);
const FLATD = V(0, 1, 0);
export const ring = (p, r, T = .7, c = [1, .6, .3], k = 2) => wave.put(p, FLATD, r, c[0] * k * .8, c[1] * k * .8, c[2] * k * .8, T, 0, 1);

const norm = [0, 0, 0], full = c => { const q = 1 / Math.max(c[0], c[1], c[2], .01); norm[0] = .05 + c[0] * q; norm[1] = .05 + c[1] * q; norm[2] = .05 + c[2] * q; return norm; };
/** the mark of a blow: a pinprick of white light and what the blade tore off. s: how big in metres, d: which way it went, st: whose stuff it is made of, mark: 0 light only */
export const star = (p, s, col, d, T = .2, st = 0, air = 0, mark = 1, who = st) => {
  const c = full(col), n = HITFX.needle * (s > 30 ? 1.35 : 1), L = clamp((n + HITFX.fade) * FR * Math.min(1.15, T / .2), .06, .1), z = s * HITFX.reach; needle.put(p, d, z * 1.18, .6 + .4 * c[0], .55 + .4 * c[1], .45 + .4 * c[2], L, st, n * FR / L); if (!mark || s < 8) return;
  const k = clamp((s - 8) / 34); shard.put(p, d, s, c[0], c[1], c[2], .7 + .9 * k, st, .22 + .78 * k); shard.A[(shard.i + shard.n - 1) % shard.n * 16 + 15] = who;
};
export const solidStep = dt => { uC.value += dt; needle.tick(); wave.tick(); shard.tick(); };
export const solidClear = () => { needle.clear(); wave.clear(); shard.clear(); };

