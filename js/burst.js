// Real fire and real smoke: photographed-quality simulations (Unity Labs image sequences, CC0), played on cards that face the lens. One draw call for all of it.
// A card is written once, when it is born; the graphics chip works out where it is and which picture of the sequence it shows from its age alone.
import { THREE, V, U, scene, rand, sun, hemi } from './core.js';
import { RAMP, PAL, elem } from './gale.js';
/** what a card shows. HOT: a heavy fireball, the big one. POP: a smaller, faster one. DUST: a burst of pale dust. WISP: thin smoke that hangs */
export const HOT = 0, POP = 1, DUST = 2, WISP = 3;
const N = 96, S = 20, A = new Float32Array(N * S), uC = { value: 0 }, buf = new THREE.InstancedInterleavedBuffer(A, S); buf.setUsage(THREE.DynamicDrawUsage);
const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); ['iP', 'iV', 'iC', 'iS', 'iX'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); geo.instanceCount = N;
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uC, tA: { value: null }, tB: { value: null }, uL: { value: new THREE.Color() } },
  /* iP place, birth  iV way, life  iC colour of the smoke, heat of the fire  iS size at birth, size at the end, drag, opacity  iX kind, turn, first picture, mirrored */
  vertexShader: `attribute vec4 iP,iV,iC,iS,iX;uniform float uC;varying vec2 v;varying vec4 c;varying vec4 k;varying float y,el;${PAL}void main(){float t=uC-iP.w,h=t/iV.w;if(h<0.||h>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   float d=max(iS.z,.01);vec3 o=iP.xyz+iV.xyz*(1.-exp(-d*t))/d;float z=mix(iS.x,iS.y,1.-(1.-h)*(1.-h)*(1.-h)),s=sin(iX.y),e=cos(iX.y);vec2 q=mat2(e,s,-s,e)*position.xy*z;
   v=position.xy*.5+.5;el=floor(iX.w*.5);pal(int(max(0.,el-.5)));if(mod(iX.w,2.)>.5)v.x=1.-v.x;c=vec4(iC.rgb,iS.w*(iX.x>1.5?smoothstep(0.,.08,h)*pow(1.-h,1.2):1.-smoothstep(.55,1.,h)));k=vec4(iX.x,h,iX.z,iC.w);
   vec4 m=viewMatrix*vec4(o,1.);m.xy+=q;y=(o.y+q.x*viewMatrix[1][0]+q.y*viewMatrix[1][1])/max(z*.3,.1);/* it stands a little in front of the armour it came out of */float l=length(m.xyz);m.xyz*=max(.5,1.-min(22.,z*.5)/l);gl_Position=projectionMatrix*m;}`,
  fragmentShader: `uniform sampler2D tA,tB;uniform vec3 uL;varying vec2 v;varying vec4 c,k;varying float y,el;${RAMP}
   vec4 pic(float f,float n,vec2 dx,vec2 dy){vec2 g=(vec2(mod(f,n),n-1.-floor(f/n))+clamp(v,.006,.994))/n;if(k.x<.5)return textureGrad(tA,g,dx/n,dy/n);vec2 o=k.x<1.5?vec2(0.,.5):k.x<2.5?vec2(.5):vec2(0.);if(k.x>2.5&&k.z>31.5)o.x=.5;return textureGrad(tB,o+g*.5,dx/n*.5,dy/n*.5);}
   void main(){vec2 dx=dFdx(v),dy=dFdy(v);float n=k.x>2.5?8.:5.,f=k.x>2.5?k.z+k.y*26.:min(23.99,k.z+pow(k.y,.8)*(23.9-k.z)),i=floor(f);vec4 a=pic(i,n,dx,dy),b=pic(i+1.,n,dx,dy),p=mix(a,b,f-i);p.a*=c.a*smoothstep(0.,1.,y);if(p.a<.004)discard;
    /* where the picture is coloured it burns, where it is grey it is smoke and takes the light of the hall */
    vec3 q=pow(p.rgb,vec3(2.2));float w=smoothstep(.10,.45,p.r-p.b*.9)+smoothstep(.75,.95,p.b)*step(k.x,1.5);w=clamp(w,0.,1.);vec3 fire=q*(.95+1.5*q.r*q.g)*k.w,sm=(k.x>1.5?q*2.4:q*2.6+.05)*c.rgb*uL;if(el>.5&&k.x<1.5){/* the same fire, burning something else */float L=clamp(max(q.r,max(q.g,q.b))*.62+q.g*.42,0.,1.);fire=ramp(L)*(.25+.75*L)*k.w;sm=eS*(.4+q.r*3.)*uL;}float o=mix(k.x>1.5?1.:.62,.6,w);gl_FragColor=vec4(mix(sm*o,fire,w)*p.a,p.a*o);}`,
});
const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; scene.add(mesh); let at = 0, end = -1;
A.fill(-99);
export const setBurst = (a, b) => { mat.uniforms.tA.value = a; mat.uniforms.tB.value = b; };
const GREY = [1, 1, 1], NO = V(), /* these three burn real fire, in the colours it was photographed in */ FIRE = new Set(['sun', 'flame', 'phoenix']);
/** p: where, kind, s0 > s1: how big (half the width of the card, metres), T: seconds. c: colour of its smoke, heat: how bright it burns, a: opacity, f: which picture it starts on */
export function card(p, kind, s0, s1, T, { v = NO, c = GREY, heat = 1, a = 1, d = 2.5, f = 0, r = rand(-.5, .5), n = 0 } = {}) {
  const o = at * S; at = (at + 1) % N; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = uC.value; A[o + 4] = v.x; A[o + 5] = v.y; A[o + 6] = v.z; A[o + 7] = T; A[o + 8] = c[0]; A[o + 9] = c[1]; A[o + 10] = c[2]; A[o + 11] = heat;
  A[o + 12] = s0; A[o + 13] = s1; A[o + 14] = d; A[o + 15] = a; A[o + 16] = kind; A[o + 17] = r; A[o + 18] = kind === WISP ? (Math.random() * 2 | 0) * 32 + (Math.random() * 5 | 0) : f; A[o + 19] = (Math.random() < .5 ? 1 : 0) + (n && !FIRE.has(n) ? 2 * (elem(n) + 1) : 0); buf.needsUpdate = true; mesh.visible = true; end = Math.max(end, uC.value + T);
}
export const burstStep = dt => { uC.value += dt; if (mesh.visible && uC.value > end) mesh.visible = false; if (!mesh.visible) return; const u = mat.uniforms.uL.value; u.copy(hemi.color).multiplyScalar(hemi.intensity * .5); u.r += sun.color.r * .34; u.g += sun.color.g * .33; u.b += sun.color.b * .32; };
export const burstClear = () => { A.fill(-99); buf.needsUpdate = true; end = -1; mesh.visible = false; };
