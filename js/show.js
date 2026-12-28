// The big pictures of a fight. Two things live here:
//  Sig    - the large shapes a skill draws in the air and on the floor, filled with the stuff of the machine that uses it
//  Domain - the place a machine takes the fight to while its last art runs. It stands in for the whole arena, which is not drawn meanwhile
import { THREE, V, scene, camera, renderer, U, warmTarget } from './core.js';
import { STYLE, NOISE, STUFF } from './fx.js';

// ------------------------------------------------------------------ shapes
export const ARC = 0, FLOOR = 1, PILLAR = 2, DASH = 3, BURST = 4;
const plane = new THREE.PlaneGeometry(2, 2), BOX = new THREE.Vector3(), RX = V(), UPV = V(), M = new THREE.Matrix4(), ROLL = new THREE.Quaternion(), ZA = V(0, 0, 1);
const VS = 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/* each shape only says where a point lies along the stroke (u), across it (y) and how much life is left there (A); the stuff itself is the one of the blade trail */
const FS = `varying vec2 v;uniform float k,sh,t,sd,gain;uniform vec3 c;${NOISE}
float ln(float x,float at,float w){float d=(x-at)/w;return exp(-d*d);}
void main(){float r=length(v),th=atan(v.y,v.x),g=1.-pow(1.-min(k*3.2,1.),3.),u=0.,y=0.,A=1.,L=0.,tip=1.,mk=1.,late=max(0.,k-.3)*1.55;
 if(sh<.5){float hd=mix(2.5,-1.45,g);u=(th-hd)/3.1;mk=step(0.,u)*step(u,1.)*step(r,1.);float in0=.5+.46*u*u;y=clamp((r-in0)/(.985-in0),0.,1.);mk*=step(in0,r);A=1.-u-late;L=u*9.;tip=smoothstep(1.,.985,y);}
 else if(sh<1.5||sh>3.5){float fr=max(g,.02);y=r/fr;mk=step(y,1.);A=1.-k*1.12;L=abs(th)*3.+sd;tip=smoothstep(1.,.985,y)*smoothstep(.0,.35,y);if(sh>3.5)tip*=mix(.12,1.,smoothstep(.45,.86,y));/* hollow: who stands inside stays in sight */y=clamp(y,0.,1.);}
 else if(sh<2.5){float h=v.y*.5+.5,w=.42+.5*pow(1.-h,3.);y=1.-abs(v.x)/w;mk=step(0.,y)*step(h,g);A=(1.-h*.45)-late;L=h*5.+sd+v.x*1.6;tip=smoothstep(0.,.06,g-h+.02)*smoothstep(0.,.25,y);u=h;}
 else{float h=v.x*.5+.5,w=.1+.72*h*(1.-smoothstep(.86,1.,h));y=1.-abs(v.y)/w;mk=step(0.,y)*step(1.-h,g);u=1.-h;A=1.-u*.7-late;L=u*7.+sd+v.y*1.4;tip=smoothstep(0.,.2,y);}
 if(mk<.5)discard;float a=0.;vec3 o=vec3(0.),W=vec3(3.2,3.,2.7),K=c*2.6;
{
${STUFF}
}
 float e=tip*gain*(1.-smoothstep(.85,1.,k));gl_FragColor=vec4(o*e,min(1.,a*tip*(1.-smoothstep(.85,1.,k))));}`;
const col = k => { const m = Math.max(k[0], k[1], k[2], .01); return V(k[0] / m, k[1] / m, k[2] / m); };
/* how strong each stuff burns: light ones would bleach the picture at this size */
const GAIN = { sun: .5, bone: 1.1, dragon: .7, king: .8, flame: .62, lion: .5, moth: .7, mount: .85, abyss: .42, sakura: .75, phoenix: .42, asura: .6 };
export class Sig {
  constructor(name, glow) {
    this.g = GAIN[name] ?? .7; this.L = []; this.n = 0; for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ defines: { ST: STYLE[name] ?? 0 }, transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { k: { value: 0 }, sh: { value: 0 }, sd: { value: 0 }, gain: { value: 1 }, t: U.uT, c: { value: col(glow) } }, vertexShader: VS, fragmentShader: FS }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); this.L.push({ m, t: 0, T: 1, f: null, up: 0, fw: 0 }); }
  }
  /** p middle, w and h half sizes, dir +1 or -1: which way along the picture it goes, roll: turned by so much; f: a body it stays with */
  fire(sh, p, w, h, T, dir = 1, roll = 0, gain = 1) {
    const o = this.L[this.n = (this.n + 1) % this.L.length], m = o.m, u = m.material.uniforms; o.t = 0; o.T = T; u.k.value = 0; u.sh.value = sh; u.sd.value = Math.random() * 20; u.gain.value = gain * this.g * (w > 100 ? .8 : 1); m.position.copy(p); m.visible = true; m.material.depthTest = sh === FLOOR || sh === PILLAR;
    if (sh === FLOOR) { m.quaternion.setFromAxisAngle(BOX.set(1, 0, 0), -Math.PI / 2); m.scale.set(h, w, 1); }
    else { /* stands in the plane of the picture, upright even when the lens tips */ RX.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize(); UPV.set(0, 1, 0); BOX.crossVectors(RX, UPV); M.makeBasis(RX, UPV, BOX); m.quaternion.setFromRotationMatrix(M); if (roll) m.quaternion.multiply(ROLL.setFromAxisAngle(ZA, roll * dir)); m.scale.set(w * dir, h, 1); if (sh === PILLAR) m.position.y += h; }
    return o;
  }
  update(dt) { for (const o of this.L) if (o.m.visible) { o.t += dt; if (o.t >= o.T) o.m.visible = false; else o.m.material.uniforms.k.value = o.t / o.T; } }
  clear() { for (const o of this.L) o.m.visible = false; }
  kill() { for (const o of this.L) { scene.remove(o.m); o.m.material.dispose(); } }
}
/* what every skill draws, and when: [second, shape, ahead, up, half width, half height, life, roll, at: 0 oneself 1 the other one, strength]
   The shapes follow what the body does: a turn is a crescent, a stamp opens the floor, something that rises is a pillar, a rush leaves a wake */
export const SHOW = {
  sunQ: [[.4, ARC, 10, 74, 74, 62, .42, .5], [.46, DASH, 78, 74, 78, 20, .4, 0]],
  sunF: [[.1, BURST, 14, 74, 66, 66, .5], [.5, BURST, 14, 74, 78, 78, .5], [1.06, ARC, 16, 70, 118, 92, .5, .1], [1.12, FLOOR, 0, 2, 120, 70, .6]],
  sunR: [[.34, PILLAR, 0, 0, 34, 62, .4], [.7, ARC, 22, 78, 104, 104, .44, -.35], [.98, FLOOR, 34, 2, 118, 76, .75], [.98, PILLAR, 40, 0, 40, 88, .5]],
  sunE: [[.66, FLOOR, 0, 2, 100, 70, .7], [1.02, BURST, 26, 74, 96, 96, .5], [1.1, DASH, 150, 76, 170, 46, .75], [1.5, DASH, 150, 76, 170, 54, .7], [2.02, BURST, 0, 70, 150, 150, .6, 0, 1], [2.02, PILLAR, 0, 0, 66, 150, .8, 0, 1]],
  boneQ: [[.62, ARC, 24, 76, 96, 100, .4, -.4], [.74, FLOOR, 40, 2, 100, 60, .8], [.84, FLOOR, 104, 2, 90, 56, .8], [.8, PILLAR, 74, 0, 58, 58, .55]],
  boneF: [[.42, DASH, 14, 78, 74, 40, .3], [1.38, ARC, -6, 92, 124, 116, .5, .7], [1.46, FLOOR, 44, 2, 130, 84, .9], [1.46, PILLAR, 44, 0, 62, 96, .55]],
  boneR: [[.3, DASH, 0, 14, 90, 18, .6], [.9, ARC, 30, 84, 118, 126, .5, 2.2], [.94, PILLAR, 44, 0, 44, 116, .5]],
  boneE: [[.95, FLOOR, 0, 2, 150, 90, 1], [1.1, FLOOR, 110, 2, 150, 90, 1], [1.72, ARC, 20, 100, 150, 150, .5, -.4], [1.75, PILLAR, 0, 0, 90, 170, .8, 0, 1], [1.75, FLOOR, 0, 2, 190, 110, 1.1, 0, 1], [1.8, BURST, 0, 70, 130, 130, .5, 0, 1]],
  dragonQ: [[.2, BURST, 0, 78, 78, 78, .4], [.34, ARC, 0, 74, 80, 66, .34, .8, 1], [.5, ARC, 0, 74, 80, 66, .34, -.7, 1], [.8, ARC, 0, 74, 96, 80, .4, 2.2, 1]],
  dragonF: [[.34, ARC, 20, 40, 126, 44, .5, -.15], [.42, FLOOR, 10, 2, 120, 76, .55], [.44, DASH, 64, 26, 88, 24, .4]],
  dragonR: [[.14, DASH, 40, 60, 130, 34, .5], [.7, ARC, 18, 78, 112, 104, .46, .5], [.76, ARC, 18, 74, 100, 84, .4, 2.4]],
  dragonE: [[.32, BURST, 0, 90, 120, 120, .6], [.6, FLOOR, 0, 2, 120, 74, .9, 0, 1], [1.46, PILLAR, 0, 0, 74, 190, .9, 0, 1], [1.76, FLOOR, 0, 2, 210, 120, 1.1, 0, 1], [1.76, ARC, 0, 90, 160, 160, .5, .4, 1], [1.84, ARC, 0, 90, 160, 160, .5, 2.4, 1]],
  kingQ: [[.42, BURST, 30, 72, 60, 60, .5], [.54, DASH, 66, 72, 66, 26, .5]],
  kingF: [[.12, BURST, 0, 74, 88, 88, .5], [.4, PILLAR, 0, 0, 46, 104, .45]],
  kingR: [[.2, PILLAR, 0, 0, 48, 96, .5], [.54, PILLAR, 0, 0, 48, 96, .4], [.66, ARC, 20, 78, 124, 112, .5, .2], [.72, ARC, 20, 72, 104, 90, .45, 2.6]],
  kingE: [[.4, PILLAR, 0, 0, 80, 200, .9], [.5, BURST, 0, 150, 130, 130, .8], [1.8, FLOOR, 0, 2, 230, 130, 1.2, 0, 1], [1.8, BURST, 0, 66, 170, 170, .7, 0, 1], [1.86, PILLAR, 0, 0, 100, 190, .9, 0, 1]],
  flameQ: [[.4, ARC, 14, 82, 78, 84, .4, -.2], [.48, DASH, 80, 76, 92, 30, .5]],
  flameF: [[.12, PILLAR, 0, 0, 40, 90, .5], [.54, BURST, 0, 72, 124, 124, .55], [.54, FLOOR, 0, 2, 140, 86, .8], [.58, PILLAR, 0, 0, 84, 130, .7]],
  flameR: [[.36, PILLAR, 0, 0, 40, 72, .4], [.86, ARC, 22, 86, 116, 122, .5, -.4], [.9, ARC, 22, 80, 106, 106, .5, .3], [.98, FLOOR, 38, 2, 130, 84, .8], [1, PILLAR, 40, 0, 64, 112, .6]],
  flameE: [[.6, BURST, 0, 66, 120, 120, .5], [.8, DASH, 0, 60, 120, 52, .6], [1.3, DASH, 0, 60, 120, 52, .6], [1.8, DASH, 0, 60, 120, 52, .6], [2.76, ARC, 20, 96, 160, 160, .5, -.4], [2.78, PILLAR, 44, 0, 110, 190, .9], [2.78, FLOOR, 44, 2, 220, 130, 1.1]],
  lionQ: [[.24, DASH, 20, 70, 130, 46, .45], [.32, ARC, 22, 74, 112, 92, .42, .2], [.46, ARC, 22, 74, 108, 92, .42, 2.3]],
  lionF: [[.46, DASH, 10, 70, 100, 44, .4], [.84, ARC, 0, 60, 84, 84, .36, .4, 1], [1.08, ARC, 0, 60, 84, 84, .36, 2.4, 1], [1.35, BURST, 0, 60, 104, 104, .45, 0, 1], [1.35, FLOOR, 0, 2, 120, 76, .7, 0, 1]],
  lionR: [[.22, ARC, 24, 84, 104, 130, .5, 2.2], [.26, PILLAR, 36, 0, 44, 116, .5]],
  lionE: [[.8, BURST, 20, 80, 130, 130, .6], [.86, DASH, 140, 74, 165, 66, .8], [1.3, DASH, 140, 74, 165, 70, .8], [1.74, DASH, 140, 74, 165, 74, .8], [2.16, PILLAR, 0, 0, 80, 160, .9, 0, 1], [2.16, FLOOR, 0, 2, 200, 120, 1, 0, 1]],
  mothQ: [[.36, ARC, 16, 80, 90, 78, .4, .3], [.44, DASH, 76, 76, 82, 28, .45]],
  mothF: [[.18, BURST, 0, 78, 88, 88, .4], [.54, BURST, 0, 78, 70, 70, .35], [.64, ARC, 18, 78, 112, 104, .46, .1], [.72, ARC, 18, 74, 96, 86, .4, 2.5]],
  mothR: [[.22, PILLAR, 0, 0, 50, 110, .5], [.92, DASH, 6, 88, 96, 44, .4, -.9], [1.1, FLOOR, 24, 2, 120, 76, .6], [1.1, PILLAR, 26, 0, 44, 130, .5]],
  mothE: [[.7, BURST, 0, 96, 150, 150, .7], [1.1, PILLAR, 0, 0, 40, 170, .4, 0, 1], [1.5, PILLAR, 0, 0, 40, 170, .4, 0, 1], [1.9, PILLAR, 0, 0, 40, 170, .4, 0, 1], [2.3, BURST, 0, 74, 170, 170, .7, 0, 1], [2.3, FLOOR, 0, 2, 200, 120, .9, 0, 1]],
  mountQ: [[.4, FLOOR, 26, 2, 104, 66, .7], [.42, PILLAR, 26, 0, 46, 76, .5], [1.02, DASH, 56, 92, 74, 34, .4, .3]],
  mountF: [[.5, FLOOR, 22, 2, 90, 60, .6], [.88, FLOOR, 0, 2, 120, 76, .8, 0, 1], [.88, PILLAR, 0, 0, 56, 130, .6, 0, 1]],
  mountR: [[.5, FLOOR, 0, 2, 100, 66, .6], [1.14, FLOOR, 10, 2, 180, 110, 1], [1.14, PILLAR, 14, 0, 96, 106, .6], [1.16, BURST, 14, 56, 120, 90, .45]],
  mountE: [[.78, ARC, 26, 90, 130, 130, .45, -.4], [.8, FLOOR, 44, 2, 150, 90, .8], [1.53, ARC, 26, 90, 145, 145, .45, -.4], [1.55, FLOOR, 44, 2, 190, 115, .9], [2.56, ARC, 26, 96, 175, 175, .5, -.4], [2.58, FLOOR, 44, 2, 250, 150, 1.2], [2.58, PILLAR, 54, 0, 120, 180, .9]],
  abyssQ: [[.6, FLOOR, 22, 2, 90, 60, .6], [.96, PILLAR, 0, 0, 58, 150, .8, 0, 1], [.96, FLOOR, 0, 2, 120, 76, .8, 0, 1]],
  abyssF: [[.54, DASH, 60, 40, 80, 26, .5], [.72, FLOOR, 0, 2, 100, 66, .8, 0, 1], [.8, BURST, 0, 60, 84, 84, .6, 0, 1]],
  abyssR: [[.4, FLOOR, 0, 2, 120, 76, .8], [.42, BURST, 0, 74, 112, 112, .7], [.5, PILLAR, 0, 0, 80, 112, .7]],
  abyssE: [[.5, FLOOR, 0, 2, 150, 90, 1.2], [.9, PILLAR, -30, 0, 110, 170, 1.1], [1.9, DASH, 120, 66, 170, 74, 1], [2.3, BURST, 0, 66, 160, 160, .7, 0, 1], [2.3, PILLAR, 0, 0, 90, 170, .9, 0, 1]],
  sakuraQ: [[.44, DASH, -10, 72, 160, 20, .55], [.5, ARC, 10, 74, 120, 66, .5, .1], [.56, BURST, 0, 70, 78, 78, .5, 0, 1]],
  sakuraF: [[.1, BURST, 0, 74, 92, 92, .8], [.12, FLOOR, 0, 2, 110, 70, .8]],
  sakuraR: [[.24, ARC, 24, 76, 112, 70, .5, .2], [.34, DASH, 70, 72, 90, 26, .5]],
  sakuraE: [[.3, BURST, 0, 78, 130, 130, 1], [1.5, DASH, -60, 72, 240, 26, .7], [1.6, ARC, 0, 72, 130, 110, .4, .3, 1], [1.74, ARC, 0, 72, 130, 110, .4, 2.4, 1], [1.88, ARC, 0, 72, 140, 120, .4, 1.2, 1], [2.14, BURST, 0, 72, 180, 180, .8, 0, 1], [2.14, DASH, 0, 72, 260, 30, .7, .5, 1]],
  phoenixQ: [[.4, ARC, 12, 84, 100, 88, .45, .1], [.48, DASH, 80, 78, 96, 54, .5]],
  phoenixF: [[.5, DASH, 84, 72, 110, 56, .45], [.88, DASH, 84, 72, 120, 66, .5], [.5, FLOOR, 0, 2, 90, 60, .5]],
  phoenixR: [[.3, PILLAR, 0, 0, 48, 96, .5], [.66, DASH, 10, 84, 104, 46, .4, -.8], [.92, FLOOR, 24, 2, 120, 76, .7], [.92, PILLAR, 28, 0, 56, 112, .6]],
  phoenixE: [[.5, BURST, 0, 90, 150, 150, .8], [.6, PILLAR, 0, 0, 80, 180, .8], [1.1, FLOOR, 0, 2, 200, 120, 1.2, 0, 1], [1.1, PILLAR, 0, 0, 90, 180, .8, 0, 1], [1.6, PILLAR, 0, 0, 100, 190, .8, 0, 1], [2.1, PILLAR, 0, 0, 120, 210, .9, 0, 1], [2.1, BURST, 0, 80, 170, 170, .6, 0, 1]],
  asuraQ: [[.3, BURST, 0, 80, 92, 92, .7], [.42, DASH, 56, 88, 60, 22, .3], [.7, DASH, 56, 64, 60, 22, .3], [1, DASH, 56, 82, 60, 24, .3], [1.3, DASH, 60, 72, 80, 40, .4]],
  asuraF: [[.06, BURST, 0, 78, 100, 100, .6], [.06, FLOOR, 0, 2, 120, 76, .7], [.1, PILLAR, 0, 0, 44, 110, .45]],
  asuraR: [[.3, DASH, 14, 74, 78, 44, .35], [1.16, ARC, -8, 92, 124, 116, .5, .7], [1.24, FLOOR, -40, 2, 130, 84, .8], [1.24, BURST, -40, 50, 90, 90, .45]],
  asuraE: [[.5, BURST, 0, 90, 150, 150, 1.1], [.9, FLOOR, 0, 2, 150, 92, 1.1, 0, 1], [2.08, PILLAR, 0, 0, 120, 220, .9, 0, 1], [2.1, FLOOR, 0, 2, 240, 140, 1.2, 0, 1], [2.1, BURST, 0, 70, 180, 180, .8, 0, 1]],
};

// ------------------------------------------------------------------ the twelve places
const FBM = 'float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.7)*.3+ns(p*4.3+9.1)*.15;}float ln(float x,float w){x/=w;return exp(-x*x);}mat2 ro(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}';
/* s: across and up the picture, the horizon is 0 ; p: the floor in body lengths, the owner stands at 0,0 ; w: seconds since it opened. sk is the air, fl the ground */
const PLACE = {
  sun: `vec3 sk(vec2 s){vec2 q=s-vec2(0.,.3);float r=length(q),a=atan(q.y,q.x),d=smoothstep(.335,.325,r),ry=pow(.5+.5*sin(a*16.+w*.5),6.)*(.6+.4*sin(a*5.-w));vec3 c=mix(vec3(.42,.09,.01),vec3(.05,.006,.01),smoothstep(0.,1.1,r));c+=vec3(1.1,.38,.05)*ry*exp(-r*1.5)*.7+vec3(1.4,.55,.1)*exp(-abs(r-.33)*13.);float n=fb(q*9.+vec2(w*.3,-w*.2));return mix(c,mix(vec3(1.1,.3,.03),vec3(1.7,.95,.3),n)*(1.05-r),d);}
   vec3 fl(vec2 p){float r=length(p),n=fb(p*3.-w*.15);return mix(vec3(.05,.012,.004),vec3(.9,.3,.03),smoothstep(.52,.74,n))*exp(-r*.24)+vec3(1.2,.5,.08)*ln(fract(r*.5-w*.45)-.5,.04)*exp(-r*.35);}`,
  bone: `vec3 sk(vec2 s){float n=fb(s*vec2(2.,5.)+vec2(w*.05,0.));vec3 c=mix(vec3(.32,.02,.015),vec3(.03,.004,.006),smoothstep(-.05,.75,s.y+n*.25));c+=vec3(.9,.12,.05)*smoothstep(.16,.14,length(s-vec2(.38,.45)))*.8;for(int i=0;i<3;i++){float f=float(i),z=5.-f*1.3,x=s.x*z+f*3.3,id=floor(x),u=fract(x)-.5,h=(.22+.5*h1(vec2(id,f)))*(1.15-f*.16)*min(1.,w*2.2-f*.3-h1(vec2(id,f+4.))*.3),b=u+.12*sin(s.y*7.+id);float e=(1.-s.y/max(.01,h))*.3-abs(b);if(s.y>-.1&&e>0.)c=mix(vec3(.16,.02,.018),vec3(.012,.004,.005),f*.4)+vec3(.8,.16,.07)*smoothstep(.05,0.,e)*(b>0.?1.:.25);}return c;}
   vec3 fl(vec2 p){vec2 g=p*1.3+fb(p*2.)*.9;vec2 f=abs(fract(g)-.5);float k=smoothstep(.44,.5,max(f.x,f.y));return vec3(.035,.012,.011)*(.6+fb(p*6.))+vec3(1.5,.12,.03)*k*exp(-length(p)*.3)*(.7+.3*sin(w*5.));}`,
  dragon: `vec3 sk(vec2 s){float c1=fb(s*vec2(1.6,4.)+vec2(w*.12,0.)),c2=fb(s*vec2(3.,8.)-vec2(w*.2,0.));vec3 c=mix(vec3(.0,.09,.07),vec3(.003,.012,.022),smoothstep(0.,.8,s.y))+vec3(.03,.42,.28)*smoothstep(.45,.85,c1)*.6*exp(-s.y*2.);float x=s.x*1.7-w*.35,y=.44+.17*sin(x*2.6)+.05*sin(x*6.+w),d=abs(s.y-y),bw=.055*(.6+.4*sin(s.x*1.3+1.)),b=smoothstep(bw,bw-.012,d),sc=.5+.5*cos(x*46.+cos((s.y-y)*60.)*2.);c=mix(c,vec3(.01,.16,.11)+vec3(.05,.7,.45)*sc*(1.-d/bw),b);c+=vec3(.1,1.3,.8)*ln(d-bw,.006)+vec3(.1,1.1,.7)*ln(fract(s.x*7.+floor(s.y*2.)*.37)-.5,.01)*step(.72,h1(vec2(floor(s.x*7.),2.)))*smoothstep(.12,0.,abs(fract(s.y*.7+w*1.1+h1(vec2(floor(s.x*7.),1.)))-.5));return c;}
   vec3 fl(vec2 p){float n=fb(p*1.6+vec2(w*.25,0.));float r=length(p);return vec3(.0,.05,.04)+vec3(.03,.4,.27)*smoothstep(.45,.8,n)*exp(-r*.2)+vec3(.1,1.2,.75)*(ln(r-1.7,.03)+ln(r-1.45,.015)+ln(fract(atan(p.y,p.x)*2.546)-.5,.02)*step(r,1.7)*step(1.45,r)*3.);}`,
  king: `vec3 sk(vec2 s){vec2 q=s-vec2(0.,.34);float r=length(q),b=.21;vec2 l=q*(1.-b*b*.8/(r*r+.01));float st=step(.985,h1(floor(l*70.)))*step(b,r);vec3 c=vec3(.012,.004,.016)+vec3(.8,.6,.7)*st*.7+vec3(.22,.01,.03)*fb(l*3.+w*.05)*exp(-r*1.4);vec2 e=ro(.16)*q;e.y*=4.2;float rr=length(e),a=atan(e.y,e.x),di=smoothstep(.24,.31,rr)*smoothstep(.95,.34,rr)*(.35+.9*ns(vec2(a*3.+rr*9.-w*2.6,rr*16.)));vec3 dc=mix(vec3(1.7,.16,.06),vec3(1.9,.85,.4),smoothstep(.55,.25,rr));float fr=step(e.y,0.);c=mix(c,vec3(0.),smoothstep(b,b-.012,r));c+=dc*di*max(fr,step(b,r))*.85+vec3(1.9,.6,.3)*ln(r-b-.012,.011);return c;}
   vec3 fl(vec2 p){float r=length(p)+.001;vec2 g=ro(1.6/(r+.4)+w*.2)*p*1.4,f=abs(fract(g)-.5);float k=smoothstep(.47,.5,max(f.x,f.y));return vec3(.008,.002,.01)+vec3(1.1,.08,.1)*k*exp(-r*.32);}`,
  flame: `vec3 sk(vec2 s){float n=fb(vec2(s.x*3.5,s.y*2.6-w*1.7)),n2=fb(vec2(s.x*8.,s.y*5.-w*3.1)+n),h=1.05-s.y*1.35+(n-.5)*1.5+(n2-.5)*.5;vec3 c=vec3(.03,.006,.006);c=mix(c,vec3(.32,.03,.008),smoothstep(.1,.45,h));c=mix(c,vec3(.95,.24,.02),smoothstep(.55,.85,h));c=mix(c,vec3(1.35,.72,.16),smoothstep(.95,1.3,h));float br=max(step(.47,abs(fract(s.x*2.2)-.5)),step(.93,fract(s.y*3.)));return c*(1.-br*.75*smoothstep(.95,.3,h));}
   vec3 fl(vec2 p){float n=fb(p*2.4+vec2(0.,w*.12)),k=ln(n-.5,.045);return vec3(.028,.012,.01)*(.6+n)+vec3(1.7,.46,.05)*k*exp(-length(p)*.2)+vec3(.35,.05,.01)*exp(-length(p)*.5);}`,
  lion: `vec3 sk(vec2 s){vec3 c=mix(vec3(.08,.2,.34),vec3(.008,.02,.06),smoothstep(0.,.8,s.y));for(int i=0;i<3;i++){float f=float(i),y=.55+.11*f+.12*sin(s.x*(2.1+f)+w*.5+f*2.);c+=mix(vec3(.08,.7,.62),vec3(.3,.3,.95),f*.5)*smoothstep(-.02,.0,s.y-y)*exp(-(s.y-y)*7.)*(.35+.5*ns(vec2(s.x*22.+w,f)))*.75;}for(int i=0;i<2;i++){float f=float(i),x=s.x*(3.4-f*1.3)+f*4.7,id=floor(x),u=fract(x)-.5,h=.16+.4*h1(vec2(id,f+7.))*(1.+f*.35);h*=min(1.,w*3.);float t=(1.-s.y/h)*.42-abs(u+(s.y)*.35*(h1(vec2(id,3.))-.5));if(t>0.&&s.y>-.1)c=mix(vec3(.1,.3,.5),vec3(.03,.1,.2),f)*(u>0.?1.35:.6)+vec3(.7,1.1,1.3)*(smoothstep(.03,0.,t)+ln(u,.012))*.6;}for(int i=0;i<3;i++){float f=float(i)+1.;vec2 g=ro(.35)*s*(7.+f*5.)+vec2(w*(7.+f*3.),w*2.),q=fract(g)-.5;c+=vec3(.7,.9,1.)*smoothstep(.09,.0,length(q*vec2(.35,1.)))*step(.72,h1(floor(g)+f))*.6;}return c;}
   vec3 fl(vec2 p){vec2 i=floor(p*1.5),f=fract(p*1.5);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y)),q=g+vec2(h1(i+g),h1(i+g+31.))-f;float d=dot(q,q);if(d<a){b=a;a=d;}else b=min(b,d);}float k=smoothstep(.09,0.,sqrt(b)-sqrt(a));return vec3(.03,.1,.17)*(.7+.5*a)+vec3(.45,.95,1.2)*k*exp(-length(p)*.24);}`,
  moth: `vec3 sk(vec2 s){vec2 q=vec2(abs(s.x),s.y-.33);float r=length(s-vec2(0.,.36));vec3 c=mix(vec3(.03,.05,.17),vec3(.006,.006,.03),smoothstep(0.,.9,s.y))+vec3(.35,.45,.7)*smoothstep(.27,.26,r)*(.45+.5*fb(s*7.));float op=min(1.,w*1.8);q.x/=max(.05,op);float a=atan(q.y,q.x),R=length(q),wg=.5+.42*cos(a*2.-.95)+.1*cos(a*6.),in1=smoothstep(wg,wg-.02,R)*step(-1.35,a);float vn=smoothstep(.93,1.,abs(cos(a*9.)))+smoothstep(.9,1.,cos(R*26.));c=mix(c,vec3(.015,.04,.13)+vec3(.05,.3,.6)*vn*.55,in1*.9);c+=vec3(.25,.95,1.5)*ln(R-wg,.012)*step(-1.35,a);vec2 e=q-vec2(.5,.16);float er=length(e*vec2(1.,1.2));c+=(vec3(.3,1.,1.5)*ln(er-.1,.012)+vec3(1.1,.5,.1)*smoothstep(.06,.05,er)*.7)*in1;return c;}
   vec3 fl(vec2 p){float k=floor(w*14.),r=length(p),a=atan(p.y,p.x)+(ns(vec2(r*4.,k))-.5)*1.1,b=abs(fract(a*1.114)-.5)*r;return vec3(.012,.02,.06)+vec3(.3,.85,1.5)*smoothstep(.05,0.,b)*exp(-r*.55)+vec3(.15,.45,.8)*ln(fract(r*.7-w*.6)-.5,.03)*exp(-r*.3);}`,
  mount: `vec3 sk(vec2 s){float up=min(1.,w*1.7);vec3 c=mix(vec3(.62,.34,.09),vec3(.1,.045,.03),smoothstep(0.,.8,s.y+.1*fb(s*4.)));for(int i=0;i<4;i++){float f=float(i),x=s.x*(1.+f*.45)+f*5.1,m=(.62-f*.13)*(.55+.7*fb(vec2(x*1.7,f)))*clamp(up*1.6-f*.18,0.,1.),st=floor(m*13.)/13.;float h=mix(m,st,.65);if(s.y<h){float n=fb(vec2(x*6.,s.y*10.));c=mix(vec3(.34,.19,.07),vec3(.03,.018,.014),f*.3)*(.5+.9*n)+vec3(1.1,.62,.16)*smoothstep(.02,0.,h-s.y)*.6;c*=.8+.35*step(.5,fract(s.y*13.));}}return c;}
   vec3 fl(vec2 p){vec2 g=p*.9;g.x+=.5*floor(mod(floor(g.y),2.));vec2 f=abs(fract(g)-.5);float r=length(p),k=smoothstep(.45,.49,max(f.x,f.y));return vec3(.1,.06,.028)*(.5+.9*fb(p*5.))*(1.-.75*k)+vec3(1.3,.72,.14)*ln(fract(r*.33-w*.8)-.5,.05)*exp(-r*.22);}`,
  abyss: `vec3 sk(vec2 s){vec3 c=mix(vec3(.004,.05,.075),vec3(.03,.26,.3),smoothstep(-.1,1.1,s.y));float a=s.x/(1.7-s.y)*9.;c+=vec3(.1,.5,.5)*pow(ns(vec2(a+w*.15,w*.12)),3.)*smoothstep(-.1,1.,s.y);vec2 q=(s-vec2(0.,.36))*vec2(1.,1.6);float r=length(q),op=min(1.,w*1.5)*.36,lid=op-abs(s.y-.36)*1.05-s.x*s.x*.75;float ir=smoothstep(.2,.185,r),pu=smoothstep(.028,.018,abs(s.x)+r*.06);vec3 e=mix(vec3(.02,.16,.15),vec3(.12,1.1,.85)*(.45+.6*ns(vec2(atan(q.y,q.x)*9.,r*7.))),ir);e=mix(e,vec3(0.),pu*ir);c=mix(c,e,smoothstep(0.,.02,lid));c+=vec3(.1,.95,.8)*ln(lid,.014);for(int i=0;i<2;i++){float f=float(i);vec2 g=s*(6.+f*5.)+vec2(sin(w+f)*.3,-w*(1.3+f)),b=fract(g)-.5;c+=vec3(.3,.9,.9)*ln(length(b)-.13,.03)*step(.8,h1(floor(g)+f))*.6;}return c;}
   vec3 fl(vec2 p){vec2 q=p*1.7;float n=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.7+w),cos(q.x*1.5-w*.8))*.45;n+=1./max(.12,abs(sin(q.x+q.y)));}n=pow(n/9.,2.);return vec3(.004,.045,.055)+vec3(.05,.5,.45)*n*exp(-length(p)*.2);}`,
  sakura: `vec3 sk(vec2 s){float r=length(s-vec2(.12,.42)),n=fb(s*vec2(3.,9.)+1.);vec3 c=mix(vec3(.2,.012,.035),vec3(.02,.003,.014),smoothstep(-.1,.85,s.y+n*.2));c+=vec3(1.15,.75,.72)*smoothstep(.31,.3,r)*(.62+.3*n)+vec3(.8,.1,.2)*exp(-abs(r-.3)*9.)*.5;float br=s.y-(.72-.2*abs(s.x+.7)+.05*sin(s.x*9.)+.03*sin(s.x*23.)),b=smoothstep(.022,.012,abs(br))*step(s.x,.35);c=mix(c,vec3(.012,.002,.006),b);float bl=smoothstep(.52,.72,fb(s*8.+3.))*smoothstep(.17,.02,abs(br))*step(s.x,.4);c=mix(c,vec3(.95,.3,.42)*(.6+.6*ns(s*40.)),bl*.85);for(int i=0;i<3;i++){float f=float(i);vec2 g=s*(4.5+f*3.)+vec2(w*(1.+f*.4)+sin(w*1.3+s.y*4.)*.3,w*(.9+f*.3)),q=ro(h1(floor(g)+f)*6.+w*1.5)*(fract(g)-.5);c=mix(c,vec3(1.3,.5,.62),smoothstep(.13,.1,length(q*vec2(1.,2.1)))*step(.68,h1(floor(g)+f*7.)));}return c;}
   vec3 fl(vec2 p){float r=length(p),n=fb(p*vec2(1.,3.)+vec2(0.,w*.2));vec3 c=vec3(.03,.004,.01)+vec3(.4,.05,.09)*smoothstep(.5,.9,n)*.6+vec3(1.1,.3,.4)*ln(fract(r*.6-w*.35)-.5,.02)*exp(-r*.35);vec2 g=p*3.,q=ro(h1(floor(g))*6.)*(fract(g)-.5);return mix(c,vec3(.85,.25,.36),smoothstep(.17,.13,length(q*vec2(1.,2.)))*step(.7,h1(floor(g)+5.)));}`,
  phoenix: `vec3 sk(vec2 s){vec3 c=mix(vec3(.4,.07,.02),vec3(.05,.006,.02),smoothstep(-.05,.9,s.y));vec2 q=vec2(abs(s.x),s.y-.2);float op=mix(-.5,.42,1.-exp(-w*3.)),a=atan(q.y,q.x)-op-.25*sin(w*1.6)*.2,R=length(q);for(int i=0;i<3;i++){float f=float(i),N=9.-f*1.5,t=(a+.6)*N/1.9,id=floor(t),u=fract(t)-.5,len=(1.25-f*.3)*(.62+.38*sin(clamp((id+.5)/N,0.,1.)*2.6+.35)),in0=step(0.,id)*step(id,N-1.),wd=.48*sqrt(clamp((len-R)/len*2.2,0.,1.)),m=smoothstep(0.,.05,wd-abs(u))*step(R,len)*in0;c=mix(c,mix(mix(vec3(.4,.02,.015),vec3(1.2,.3,.03),R/len),vec3(1.6,.9,.25),f*.3)*(.55+.45*smoothstep(.5,.1,abs(u)))+vec3(1.4,.7,.2)*ln(u,.035)*.5,m*.95);}c+=vec3(1.5,.7,.18)*exp(-R*6.);for(int i=0;i<2;i++){float f=float(i);vec2 g=s*(9.+f*6.)+vec2(sin(w*2.+s.y*5.)*.4,-w*(2.5+f)),b=fract(g)-.5;c+=vec3(1.6,.6,.1)*smoothstep(.1,0.,length(b))*step(.86,h1(floor(g)+f));}return c;}
   vec3 fl(vec2 p){float r=length(p),a=atan(p.y,p.x),n=fb(vec2(a*3.,r*1.6-w*1.4));return vec3(.05,.01,.008)+vec3(1.3,.36,.04)*smoothstep(.42,.85,n)*exp(-r*.3)+vec3(1.4,.7,.15)*ln(r-1.6-.2*n,.05);}`,
  asura: `vec3 sk(vec2 s){vec2 q=s-vec2(0.,.34);float r=length(q),a=atan(q.y,q.x);vec3 c=mix(vec3(.11,.025,.2),vec3(.012,.004,.03),smoothstep(0.,1.1,r)),K=vec3(.75,.32,1.4),G=vec3(1.3,.75,.2);float g=min(1.,w*1.6);for(int i=0;i<4;i++){float f=float(i),R=(.2+.17*f)*g,N=12.+f*8.,t=(a+w*(mod(f,2.)*2.-1.)*.22/(1.+f*.4))*N/6.28318,u=abs(fract(t)-.5)*2.,d=r-R;c+=mix(K,G,mod(f,2.))*(ln(d,.005)+ln(d-.085*g,.004)+smoothstep(.09,.0,abs(d-.042-.032*(1.-u*u)))*smoothstep(.02,.0,abs(abs(d-.042)-.032*sqrt(max(0.,1.-u*u))))*.7+.55*smoothstep(.34,.2,length(vec2(u,(d-.042)*26.))))*.62;}float hb=pow(.5+.5*cos(a*8.+3.14159),10.)*smoothstep(.95,.2,r)*smoothstep(.06,.12,r);c+=K*hb*.35;return c;}
   vec3 fl(vec2 p){float r=length(p),a=atan(p.y,p.x)+w*.15,k=0.;for(int i=1;i<5;i++)k+=ln(r-float(i)*.62,.022);float pe=abs(fract(a*1.909)-.5)*2.,d=abs(r-1.24-.5*(1.-pe*pe));k+=ln(d,.03)*step(r,2.);return vec3(.018,.006,.04)+vec3(.8,.35,1.5)*k*exp(-r*.24)+vec3(1.2,.7,.2)*ln(r-.62,.03);}`,
};
const cast = new Map(), DV = `varying vec3 d;void main(){vec4 q=inverse(projectionMatrix)*vec4(position.xy,1.,1.);d=mat3(inverse(viewMatrix))*(q.xyz/q.w);gl_Position=vec4(position.xy,.999999,1.);}`;
const DF = n => `varying vec3 d;uniform float w,op,dim,up;uniform vec3 at,fw;uniform vec4 uFeet[4];${NOISE}${FBM}${PLACE[n]}
void main(){vec3 r=normalize(d),R=vec3(-fw.z,0.,fw.x);float z=max(.05,dot(r,fw));vec2 s=vec2(dot(r,R)/z,r.y/z-up)*1.55;vec3 c;float hz=0.;
 if(r.y<-.004){float t=(at.y-cameraPosition.y)/r.y;vec3 P=cameraPosition+r*t;vec2 p=vec2(dot(P-at,R),dot(P-at,fw))/62.;float far=smoothstep(4.,11.,length(p));c=mix(fl(p),sk(vec2(s.x,.01))*.55,far);float sd=1.;for(int i=0;i<4;i++){vec2 q=P.xz-uFeet[i].xy;sd*=1.-.85*uFeet[i].w*exp(-dot(q,q)/420.);}c*=sd;}
 else c=sk(s)*mix(.55,1.,smoothstep(0.,.16,s.y+up*1.55));
 /* it opens from the middle, behind a burning edge; and stays quieter than the bodies in front of it */
 float e=length(s-vec2(0.,.3)),f=op*2.6;c*=smoothstep(f,f-.35,e);c+=vec3(1.5,1.3,1.1)*ln(e-f+.1,.06)*step(op,.97);gl_FragColor=vec4(max(c,0.)*.8*dim,1.);}`;
/** the place of one machine. The programs are few: one for each machine that is in the fight */
const place = n => { let m = cast.get(n); if (!m) { m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ depthWrite: false, vertexShader: DV, fragmentShader: DF(n), uniforms: { dim: { value: 1 }, up: { value: 0 }, w: { value: 0 }, op: { value: 0 }, at: { value: V() }, fw: { value: V(-1, 0, 0) }, uFeet: U.uFeet } })); m.frustumCulled = false; m.visible = false; m.renderOrder = -20; scene.add(m); cast.set(n, m); } return m; };
export const domain = {
  on: false, m: null, /* what it is centred on, when that is not the middle of the picture */ at: null, hid: [],
  open(n, at) { this.close(); this.m = place(n); const u = this.m.material.uniforms; u.w.value = u.op.value = 0; u.dim.value = 1; u.up.value = 0; u.at.value.copy(at); this.m.visible = this.on = true; },
  dim(k, up = 0) { const u = this.m.material.uniforms; u.up.value = up; u.dim.value = k; u.w.value = 1.4; u.op.value = 1; },
  /** the arena itself is left out while the place stands: this is the biggest picture of the fight and also its cheapest */
  hide(list) { for (const o of list) if (o.visible) { o.visible = false; this.hid.push(o); } },
  update(dt) { if (!this.on) return; const u = this.m.material.uniforms; u.w.value += dt; if (u.op.value < 1) u.op.value = 1 - Math.exp(-u.w.value * 7); if (u.op.value > .985) u.op.value = 1; const f = u.fw.value; if (this.at) f.subVectors(this.at, camera.position).setY(0).normalize(); else camera.getWorldDirection(f).setY(0).normalize(); },
  close() { this.at = null; if (this.m) this.m.visible = false; for (const o of this.hid) o.visible = true; this.hid.length = 0; this.on = false; this.m = null; },
};
/** everything the two that fight may ever draw is drawn once behind the curtain, so that no blow has to wait for its program */
export const prime = names => { names.forEach(place); const L = scene.children.filter(m => m.isMesh && !m.visible); for (const m of L) m.visible = true; warmTarget(); for (const m of L) m.visible = false; };
