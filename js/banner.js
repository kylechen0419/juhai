// The hangar the machine is kept in: gantries, arms, a crane, the blast door. The picture was rendered once in white by blender/hangar.py, a sheet for the lamps on the left, one for those on the right, one for what shines by itself;
// here every lamp gets its colour. The number of the machine is stencilled on the door, the machine stands on the turntable, and the lamps lie along its outline.
import { THREE, V, scene, camera, U as CU, EDGE2, renderer } from './core.js';
import { hall } from './arena.js';
import { LIV } from './livery.js';
const col = h => new THREE.Color(h), dir = V(), ax = V(), U = { a: { value: col('#fff') }, b: { value: col('#fff') }, a0: { value: col('#fff') }, b0: { value: col('#fff') }, k: { value: 0 }, w: { value: 1 }, t: { value: 0 }, L: { value: null }, R: { value: null }, G: { value: null }, N: { value: null }, n: { value: 0 }, c: { value: col('#e8361c') } }, vs = 'varying vec2 v,u;void main(){v=position.xy;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/** 格納庫燈光：[左燈, 右燈]，每台機甲一組，都接近白光，只帶一點顏色。k 整體亮度、glow 燈具自己的亮度、rim 機甲輪廓光強度、no 門上編號的濃度 */
export const STUDIO = { k: .5, glow: 1.8, rim: 1.25, no: 1 }, LAMPS = { sun: ['#fff0d8', '#9fd2ff'], bone: ['#ffe9dc', '#8fc8ff'], dragon: ['#e2fff0', '#8ad8ff'], king: ['#ffe6d6', '#86c4ff'], flame: ['#ffdcc0', '#7fc0ff'], lion: ['#dcefff', '#ffcf9a'], moth: ['#dfe6ff', '#ffd0a0'], mount: ['#fff2d0', '#8ac6ff'], abyss: ['#d8fff8', '#ffc890'], sakura: ['#ffe4ec', '#8cd0ff'], phoenix: ['#ffe0cc', '#7cc4ff'], asura: ['#eadcff', '#ffcc8a'] };
const ORDER = Object.keys(LAMPS);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(1600, 330), new THREE.ShaderMaterial({ uniforms: U, depthWrite: true, fog: false, vertexShader: vs,
  // two pairs of lamps at once: the old pair goes out, a flicker, the new one comes on
  fragmentShader: `uniform sampler2D L,R,G,N;uniform vec3 a,b,a0,b0,c;uniform float k,w,t,n;varying vec2 v,u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   void main(){vec3 l=texture2D(L,u).rgb,r=texture2D(R,u).rgb,g=texture2D(G,u).rgb;float fl=step(.5,fract(w*9.))*step(w,.55),s=smoothstep(.12,.5,w)*(1.-.75*fl);vec3 A=mix(a0,a,step(.12,w)),B=mix(b0,b,step(.12,w));float o=1.-smoothstep(0.,.12,w),e=max(o,s);
   /* the number on the door, one each side of whoever stands before it */
   vec2 q=vec2(abs(v.x)-118.,v.y+42.)/vec2(74.,74.)+.5;if(v.x<0.)q.x=1.-q.x;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float m=texture2D(N,(vec2(mod(n,4.),2.-floor(n/4.))+q)/vec2(4.,3.)).r*NOK;l=mix(l,c*dot(l,vec3(.5,.9,.6)),m);r=mix(r,c*dot(r,vec3(.5,.9,.6)),m);}
   float be=.55+.45*sin(t*3.2);vec3 gl=g*mix(vec3(1.),vec3(be),smoothstep(.12,.3,g.r-g.b*1.4));vec3 z=(l*A+r*B)*e+gl*GLOWK*max(e,.35)+(l+r)*vec3(.03,.035,.045);z*=mix(1.,.72,smoothstep(100.,190.,v.y+20.));z+=(h(gl_FragCoord.xy)-.5)*.004;gl_FragColor=vec4(z*k,1.);}`.replace('NOK', STUDIO.no.toFixed(2)).replace('GLOWK', STUDIO.glow.toFixed(2)) }));
wall.visible = false; wall.frustumCulled = false; wall.renderOrder = -2; wall.scale.setScalar(1.16); scene.add(wall);
// the turntable under its feet
const pad = new THREE.Mesh(new THREE.CircleGeometry(74, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .62, metalness: .1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); pad.position.y = 1.1; pad.renderOrder = 2; pad.receiveShadow = true; pad.visible = false; scene.add(pad);
/** the three sheets. Until they are there the wall stays dark */
export const loadHangar = () => { const T = new THREE.TextureLoader(); return Promise.all(['L', 'R', 'G'].map((n, i) => T.loadAsync(`assets/ui/hangar_${'lrg'[i]}.webp`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; U[n].value = t; })).concat(T.loadAsync('assets/ui/no.webp').then(t => { U.N.value = t; }), T.loadAsync('assets/ui/pad.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; pad.material.map = t; pad.material.needsUpdate = true; }))); };
const WHITE = col('#ffffff'); let now = '', was = false; const cA = V(), cB = V(), vec = (v, c) => v.set(c.r, c.g, c.b).multiplyScalar(STUDIO.rim).addScalar(.06);
export const banner = {
  show(n) { if (now !== n) { const [a, b] = LAMPS[n]; U.a0.value.copy(U.a.value); U.b0.value.copy(U.b.value); U.a.value.set(a); U.b.value.set(b); vec(cA, U.a.value); vec(cB, U.b.value); now = n; U.w.value = 0; U.n.value = ORDER.indexOf(n); U.c.value.set(LIV[n].a).lerp(WHITE, .06); } was = true; hall.visible = false; wall.visible = pad.visible = !!U.G.value; },
  hide() { wall.visible = pad.visible = false; if (was) { hall.visible = true; CU.uRimA.value.set(...EDGE2.cold); CU.uRimB.value.set(...EDGE2.hot); } was = false; },
  /** stands behind p as seen from the lens. up 0 asleep, 1 awake */
  step(dt, p, up) {
    if (!was) return; if (!wall.visible && U.G.value) wall.visible = pad.visible = true;  dir.copy(camera.position).sub(p).setY(0).normalize(); wall.position.copy(p).addScaledVector(dir, -170); wall.position.y = 165 * 1.16; { camera.getWorldDirection(ax); const p0 = Math.atan2(dir.x, dir.z), p1 = Math.atan2(-ax.x, -ax.z); wall.rotation.y = p0 + (p1 - p0 + 9.42478) % 6.28319 * .55 - 1.72788; } const e = 1 - Math.exp(-dt * 6); CU.uRimA.value.lerp(cA, e); CU.uRimB.value.lerp(cB, e);
    U.t.value += dt; U.w.value = Math.min(1, U.w.value + dt * 1.5); U.k.value += ((.7 + .3 * Math.min(1.3, up)) * STUDIO.k - U.k.value) * (1 - Math.exp(-dt * 4));
  },
};
