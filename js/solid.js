// The solid half of the effects: needles of white light, cones of driven air, a low wall of shock that runs along the floor, and the body of every great stroke.
// All of it is real geometry standing in the ring, turned the way the blow went. Three draw calls for the blows; what moves is moved by the graphics chip from the moment of birth alone.
import { THREE, V, U, scene, clamp, rand, TAU } from './core.js';

export const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}`;
/** 打擊特效: needle 光刺滿幀數 / 收束幀數, cone 氣浪幀數, reach 整體大小 */
export const HITFX = { needle: 2, fade: 5, cone: 8, reach: .45 };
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

// ---------- 2. the air it drives ahead of itself: two open horns one inside the other, torn into threads along the way of the blow
const horn = (() => {
  const S = 40, H = 7, p = [], u = [], ix = []; for (let s = 0; s < 2; s++) for (let h = 0; h <= H; h++) for (let i = 0; i <= S; i++) { p.push(i / S * TAU, h / H, s); u.push(0, 0); } for (let s = 0; s < 2; s++) for (let h = 0; h < H; h++) for (let i = 0; i < S; i++) { const o = (s * (H + 1) + h) * (S + 1) + i; ix.push(o, o + 1, o + S + 1, o + 1, o + S + 2, o + S + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
})();
const cone = new Pool(8, horn, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uC },
  vertexShader: `${HEAD}varying vec3 vP,vN,vV;varying vec4 vK;void main(){float t=(uC-iP.w)/iC.w;if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}${AXES}
   float g=1.-pow(1.-t,3.4),h=position.y,s=position.z,a=position.x,L=mix(1.9,2.7,s)*g,R=mix(1.,.42,s)*(.3+.7*g);
   float r=R*(.1+.62*pow(h,.72)+.34*h*h*h*h),dr=R*(.45*pow(max(h,.04),-.28)+1.36*h*h*h);vec3 o=Y*cos(a)+Z*sin(a);
   vec3 w=iP.xyz+(X*(h*L-.12)+o*r)*iD.w;vN=normalize(o*L-X*dr);vV=cameraPosition-w;vP=vec3(a,h,s);vK=vec4(t,iX.x,iX.y,iX.z);vC=iC.rgb;${FRONT('20.')}}`,
  fragmentShader: `varying vec3 vP,vN,vV,vC;varying vec4 vK;${NOISE}
   void main(){float a=vP.x*.159155,h=vP.y,s=vP.z,t=vK.x;int S=int(vK.y+.5);float n=mix(34.,22.,s),id=floor(a*n),f=abs(fract(a*n)-.5)*2.,q=h1(vec2(id,vK.z+s*7.));
    /* every thread has a length and a speed of its own; behind it the horn is already open */
    float head=.55+.45*q,tail=t*1.5-.32+.3*h1(vec2(id,3.)),in0=smoothstep(tail,tail+.05,h)*smoothstep(head+.02,head-.01,h),w=.92-.62*abs(h-(tail+head)*.5)/max(.05,(head-tail)*.5);float m=in0*smoothstep(w,w-.14,f);
    if(S==4||S==10||S==8){float z=ns(vec2(a*18.,h*4.-t*9.)+vK.z)*.7+ns(vec2(a*42.,h*9.-t*14.))*.3;m=max(m*.55,smoothstep(.0,.16,z-.3-t*.75+h*.12)*smoothstep(1.,.86,h));}
    else if(S==5||S==6){float z=abs(fract(a*n*.5+(h1(vec2(floor(h*9.),id))-.5)*.55)-.5)*2.;m=max(m*.7,smoothstep(.2,.1,z)*in0);}
    float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.6),edge=smoothstep(.62,1.,h),k=(1.-t)*(1.-t)*vK.w;vec3 c=mix(vC*2.4,vec3(4.6,4.3,3.9),clamp(edge*.55+s*.4-t*.7+m*rim*.4,0.,1.));
    /* dark between the threads: against a bright hall it is the ink that shows the shape */
    float ink=in0*(1.-m)*.5*(1.-t)*(1.-s);gl_FragColor=vec4(c*m*(.35+1.5*rim)*k*1.5,clamp(m*.34*k+ink,0.,.85));}` }), 7);

// ---------- 3. a wall of shock low over the ground: a lip that rises, leans out and falls as it runs
const lip = (() => { const S = 72, H = 4, p = [], ix = []; for (let h = 0; h <= H; h++) for (let i = 0; i <= S; i++) p.push(i / S * TAU, h / H, 0); for (let h = 0; h < H; h++) for (let i = 0; i < S; i++) { const o = h * (S + 1) + i; ix.push(o, o + 1, o + S + 1, o + 1, o + S + 2, o + S + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
const wave = new Pool(14, lip, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.AdditiveBlending, uniforms: { uC },
  vertexShader: `${HEAD}varying vec2 vP;varying vec3 vN,vV;varying vec2 vK;void main(){float t=(uC-iP.w)/iC.w;if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}float g=1.-pow(1.-t,3.),a=position.x,h=position.y;vec3 o=vec3(cos(a),0.,sin(a));
   float hi=.2*sin(min(1.,t*4.)*1.5708)*(1.-t)*(.7+.6*fract(sin(floor(a*7.)*91.7+iX.y)*437.5)),r=g*(.93+.1*h*h);vec3 w=iP.xyz+(o*r+vec3(0.,h*hi,0.))*iD.w;vN=normalize(o*hi-vec3(0.,.2*h+.02,0.));vV=cameraPosition-w;vP=vec2(a,h);vK=vec2(t,iX.y);vC=iC.rgb;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: `varying vec2 vP,vK;varying vec3 vN,vV,vC;${NOISE}void main(){float t=vK.x,h=vP.y,n=ns(vec2(vP.x*9.,h*1.6-t*5.)+vK.y)*.65+ns(vec2(vP.x*27.,h*3.-t*8.))*.35,m=smoothstep(0.,.12,n-.18-h*.55-t*.45);float rim=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(mix(vC,vec3(max(vC.r,max(vC.g,vC.b))),.6*exp(-h*7.))*(m*(.35+1.1*rim*rim)+1.5*exp(-h*13.))*pow(1.-t,1.5),1.);}` }), 6);
const FLATD = V(0, 1, 0);
export const ring = (p, r, T = .7, c = [1, .6, .3], k = 2) => wave.put(p, FLATD, r, c[0] * k * .8, c[1] * k * .8, c[2] * k * .8, T, 0, 1);

const norm = [0, 0, 0], full = c => { const q = 1 / Math.max(c[0], c[1], c[2], .01); norm[0] = .05 + c[0] * q; norm[1] = .05 + c[1] * q; norm[2] = .05 + c[2] * q; return norm; };
/** the mark of a blow. s: how big in metres, d: which way it went, st: whose stuff it is made of, air: how much of a horn it drives ahead (0 none) */
export const star = (p, s, col, d, T = .2, st = 0, air = clamp((s - 11) / 22)) => {
  const c = full(col), n = HITFX.needle * (s > 30 ? 1.35 : 1), L = clamp((n + HITFX.fade) * FR * Math.min(1.15, T / .2), .1, .14), z = s * HITFX.reach; needle.put(p, d, z * 1.18, c[0], c[1], c[2], L, st, n * FR / L); if (air > 0) cone.put(p, d, z * (1.15 + .35 * air), c[0], c[1], c[2], HITFX.cone * FR * (.8 + .7 * air) * Math.min(1, T / .16), st, .55 + .75 * air);
};
export const solidStep = dt => { uC.value += dt; needle.tick(); cone.tick(); wave.tick(); };
export const solidClear = () => { needle.clear(); cone.clear(); wave.clear(); };

// ================================================================== the bodies of the great strokes
export const ARC = 0, FLOOR = 1, PILLAR = 2, DASH = 3, BURST = 4;
/* u along, y across, s which skin. The vertex shader gives each grid its body: a sickle with a spine, a crown of standing teeth, a turning column, a bow wave, a shell */
const grid = (U0, V0, sides) => { const p = [], ix = []; for (let s = 0; s < sides; s++) { const b = p.length / 3; for (let j = 0; j <= V0; j++) for (let i = 0; i <= U0; i++) p.push(i / U0, j / V0, s ? -1 : 1); for (let j = 0; j < V0; j++) for (let i = 0; i < U0; i++) { const o = b + j * (U0 + 1) + i; ix.push(o, o + 1, o + U0 + 1, o + 1, o + U0 + 2, o + U0 + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
const GEO = [grid(44, 4, 2), grid(72, 5, 1), grid(40, 14, 1), grid(36, 14, 1), grid(40, 18, 1)];
const VS = `uniform float k,sh,sd;varying vec3 v,vN,vV;varying float vR;void main(){float g=1.-pow(1.-min(k*3.2,1.),3.),u=position.x,y=position.y,s=position.z,a;vec3 p,n;vR=0.;
 if(sh<.5){float hd=mix(2.5,-1.45,g);a=min(hd+u*3.1,2.62);float in0=.5+.46*u*u,r=mix(in0,1.,y),b=sin(y*3.14159);/* thick along its spine, drawn out to nothing at the tail, dished like a blade of a turbine */p=vec3(cos(a)*r,sin(a)*r,s*b*.085*(1.-u)*(1.-u*.4)+.34*(1.-r*r));n=normalize(vec3(cos(a)*(.5+(y-.5)*1.6),sin(a)*(.5+(y-.5)*1.6),s*.9));vR=step(2.6,a);}
 else if(sh<1.5){a=u*6.28318;float q=fract(u*26.),i=floor(u*26.),j=fract(sin(i*91.7+sd)*437.5),tooth=(1.-abs(q-.5)*1.7)*(.35+.65*j),up=min(1.,k*7.)*pow(1.-k,1.4),r=g*(.86+.2*y);p=vec3(cos(a)*r,y*tooth*up*.62,sin(a)*r);n=normalize(vec3(cos(a),-.35,sin(a)));}
 else if(sh<2.5){a=u*6.28318+y*1.5+k*2.2;float r=(.4+.5*pow(1.-y,3.))*(1.+.12*sin(y*9.-k*14.));p=vec3(cos(a)*r,y*2.*g-1.,sin(a)*r);n=vec3(cos(a),.12,sin(a));}
 else if(sh<3.5){a=u*6.28318;float r=(.1+.76*y*(1.-smoothstep(.8,1.,y)))*(.8+.2*g);p=vec3(y*2.-1.,cos(a)*r,sin(a)*r);n=normalize(vec3(.45,cos(a),sin(a)));}
 else{a=u*6.28318;float e=(y-.5)*3.14159;n=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));p=n*max(g,.02);}
 vec4 w=modelMatrix*vec4(p,1.);v=vec3(u,y,s);vN=normalize(mat3(modelMatrix)*n);vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = stuff => `#define SHP sh
varying vec3 v,vN,vV;varying float vR;uniform float k,sh,t,sd,gain;uniform vec3 c;${NOISE}
float ln(float x,float at,float w){float d=(x-at)/w;return exp(-d*d);}
void main(){float g=1.-pow(1.-min(k*3.2,1.),3.),u=v.x,y=v.y,A=1.,L=0.,tip=1.,late=max(0.,k-.3)*1.55,rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.5),lit=.5+1.1*rim;
 if(sh<.5){if(vR>.02)discard;A=1.-u-late;L=u*9.;tip=smoothstep(1.,.97,y);}
 else if(sh<1.5){float h=y;A=1.-k*1.15-h*.35;L=u*19.+sd;y=.96-h*.8;tip=smoothstep(1.,.8,h);}
 else if(sh<2.5){float h=y;y=1.-abs(fract(u*3.)-.5)*2.1;if(y<0.||h>g)discard;A=(1.-h*.45)-late;L=h*5.+sd;tip=smoothstep(0.,.06,g-h+.02)*smoothstep(0.,.25,y)*smoothstep(1.,.7,h);u=h;}
 else if(sh<3.5){float h=y;y=1.-abs(fract(u*5.+h*.35)-.5)*2.1;if(y<0.||1.-h>g)discard;u=1.-h;A=1.-u*.7-late;L=u*7.+sd+floor(v.x*5.+h*.35)*3.1;tip=smoothstep(0.,.2,y)*smoothstep(0.,.12,h);}
 else{y=clamp(.38+rim*.75,0.,1.);A=1.-k*1.12;L=u*18.8+sd;tip=smoothstep(.5,.86,y)*smoothstep(0.,.07,ns(vec2(u*30.,v.y*3.5-k*1.4)+sd)*.7+ns(vec2(u*74.,v.y*8.)+sd)*.3-.3-k*.55);/* a shell that is torn to splinters as it opens, never a bubble */lit=1.;}
 float a=0.;vec3 o=vec3(0.),W=vec3(3.2,3.,2.7),K=c*2.6;
{
${stuff}
}
 float end=1.-smoothstep(.85,1.,k),e=tip*gain*lit*end;/* its far side and its flanks are darker than its edge: that is what makes it a body */gl_FragColor=vec4(o*e,min(1.,a*tip*end+.3*tip*end*clamp(max(o.r,max(o.g,o.b)),0.,1.)*(1.-rim)));}`;
const RX = V(), UP1 = V(0, 1, 0), BX = V(), M = new THREE.Matrix4(), RQ = new THREE.Quaternion(), ZA = V(0, 0, 1), XA = V(1, 0, 0), dd = V();
const col = k => { const m = Math.max(k[0], k[1], k[2], .01); return V(k[0] / m, k[1] / m, k[2] / m); };
export class Body {
  constructor(stuff, st, glow, gain) {
    this.g = gain; this.c = glow; this.st = st; this.L = []; this.n = 0; const fs = FS(stuff); for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(GEO[i % 5], new THREE.ShaderMaterial({ defines: { ST: st }, transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { k: { value: 0 }, sh: { value: 0 }, sd: { value: 0 }, gain: { value: 1 }, t: U.uT, c: { value: col(glow) } }, vertexShader: VS, fragmentShader: fs }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); this.L.push({ m, t: 0, T: 1 }); }
  }
  /** p middle, w and h half sizes. way: along the line of the fight towards the other one (+1 or -1 on z), roll: turned by so much about the line of sight */
  fire(sh, p, w, h, T, way = 1, roll = 0, gain = 1) {
    const o = this.L[this.n = (this.n + 1) % this.L.length], m = o.m, u = m.material.uniforms, D = (w + h) * .5; o.t = 0; o.T = T; u.k.value = 0; u.sh.value = sh; u.sd.value = Math.random() * 20; u.gain.value = gain * this.g * (w > 100 ? .8 : 1); m.geometry = GEO[sh]; m.position.copy(p); m.visible = true;
    if (sh === FLOOR) { m.quaternion.identity(); m.scale.set(h, D * .62, w); ring(p, D * 1.05, T * .8, this.c, 2.2); }
    else { RX.set(0, 0, way); BX.crossVectors(RX, UP1); M.makeBasis(RX, UP1, BX); m.quaternion.setFromRotationMatrix(M); if (roll) m.quaternion.multiply(RQ.setFromAxisAngle(ZA, roll)); /* a swing goes round the body, not across a pane of glass: the near side comes out at the lens */ if (sh === ARC) m.quaternion.multiply(RQ.setFromAxisAngle(XA, BX.x > 0 ? -.52 : .52)); m.scale.set(w, h, sh === PILLAR ? w : sh === DASH ? h : D * .8); if (sh === PILLAR) m.position.y += h; if (sh === BURST) { m.scale.setScalar(D * .7); star(p, D * .42, this.c, dd.set(rand(-.2, .2), rand(.2, .7), way), .2, this.st, 0); } }
    return o;
  }
  update(dt) { for (const o of this.L) if (o.m.visible) { o.t += dt; if (o.t >= o.T) o.m.visible = false; else o.m.material.uniforms.k.value = o.t / o.T; } }
  clear() { for (const o of this.L) o.m.visible = false; }
  kill() { for (const o of this.L) { scene.remove(o.m); o.m.material.dispose(); } }
}
