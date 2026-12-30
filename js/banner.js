// The garage the machine is shown in: painted shutters, drums, ladders. The picture was rendered once in white by blender/garage.py, a sheet for the lamp on the left, one for the lamp on the right, one for the tubes;
// here every lamp gets its colour, so each machine stands in light of its own. The same two colours lie along the outline of the machine.
import { THREE, V, scene, camera, U as CU, EDGE2, renderer } from './core.js';
import { hall } from './arena.js';
const col = h => new THREE.Color(h), dir = V(), ax = V(), U = { a: { value: col('#ff1f7a') }, b: { value: col('#12d8d0') }, a0: { value: col('#ff1f7a') }, b0: { value: col('#12d8d0') }, k: { value: 0 }, w: { value: 1 }, t: { value: 0 }, L: { value: null }, R: { value: null }, G: { value: null } }, vs = 'varying vec2 v,u;void main(){v=position.xy;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/** 車庫燈光：[左燈, 右燈]，每台機甲一組。k 整體亮度、paint 塗鴉保留多少原色、rim 機甲輪廓光強度 */
export const STUDIO = { k: .37, paint: .4, rim: 1.5 }, LAMPS = { sun: ['#ff2f62', '#14b4ff'], bone: ['#ff1a48', '#14d8ff'], dragon: ['#ff2a9c', '#0fe08a'], king: ['#ff1f7a', '#12d8d0'], flame: ['#6a3bff', '#12c8ff'], lion: ['#9a35ff', '#14c4ff'], moth: ['#c42bff', '#22dcd8'], mount: ['#ff2684', '#ffae00'], abyss: ['#ff3592', '#00dcc4'], sakura: ['#5a45ff', '#12d8e8'], phoenix: ['#7a35ff', '#ffa800'], asura: ['#a634ff', '#14d0ff'] };
const wall = new THREE.Mesh(new THREE.PlaneGeometry(1600, 330), new THREE.ShaderMaterial({ uniforms: U, depthWrite: true, fog: false, vertexShader: vs,
  // two pairs of lamps at once: the old pair goes out, a flicker, the new one comes on
  fragmentShader: `uniform sampler2D L,R,G;uniform vec3 a,b,a0,b0;uniform float k,w,t;varying vec2 v,u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   vec3 lamp(vec3 q,vec3 c){float y=dot(q,vec3(.3,.59,.11));return (mix(vec3(y),q,.72)*(c*2.5+PAINT));}
   void main(){vec3 l=texture2D(L,u).rgb,r=texture2D(R,u).rgb,g=texture2D(G,u).rgb;float fl=step(.5,fract(w*9.))*step(w,.55),s=smoothstep(.12,.5,w)*(1.-.75*fl);vec3 A=mix(a0,a,step(.12,w)),B=mix(b0,b,step(.12,w));float o=1.-smoothstep(0.,.12,w),e=max(o,s);
   vec3 q=(lamp(l,A)+lamp(r,B))*e+g*mix(A,B,smoothstep(-40.,40.,v.x))*(1.9+.12*sin(t*2.1))*e+(l+r)*.03;q*=mix(1.,.55,smoothstep(80.,190.,v.y+20.));q+=(h(gl_FragCoord.xy)-.5)*.004;gl_FragColor=vec4(q*k,1.);}`.replace('PAINT', STUDIO.paint.toFixed(3)) }));
wall.visible = false; wall.frustumCulled = false; wall.renderOrder = -2; wall.scale.setScalar(1.16); scene.add(wall);
/** the three sheets. Until they are there the wall stays dark */
export const loadGarage = () => { const T = new THREE.TextureLoader(); return Promise.all(['L', 'R', 'G'].map((n, i) => T.loadAsync(`assets/ui/garage_${'lrg'[i]}.webp`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; U[n].value = t; }))); };
let now = '', was = false; const cA = V(), cB = V(), vec = (v, c) => v.set(c.r, c.g, c.b).multiplyScalar(STUDIO.rim).addScalar(.06);
export const banner = {
  show(n) { if (now !== n) { const [a, b] = LAMPS[n]; U.a0.value.copy(U.a.value); U.b0.value.copy(U.b.value); U.a.value.set(a); U.b.value.set(b); vec(cA, U.a.value); vec(cB, U.b.value); now = n; U.w.value = 0; } was = true; hall.visible = false; wall.visible = !!U.G.value; },
  hide() { wall.visible = false; if (was) { hall.visible = true; CU.uRimA.value.set(...EDGE2.cold); CU.uRimB.value.set(...EDGE2.hot); } was = false; },
  /** stands behind p as seen from the lens. up 0 asleep, 1 awake */
  step(dt, p, up) {
    if (!was) return; if (!wall.visible && U.G.value) wall.visible = true; dir.copy(camera.position).sub(p).setY(0).normalize(); wall.position.copy(p).addScaledVector(dir, -170); wall.position.y = 165 * 1.16; { camera.getWorldDirection(ax); const p0 = Math.atan2(dir.x, dir.z), p1 = Math.atan2(-ax.x, -ax.z); wall.rotation.y = p0 + (p1 - p0 + 9.42478) % 6.28319 * .55 - 1.72788; } const e = 1 - Math.exp(-dt * 6); CU.uRimA.value.lerp(cA, e); CU.uRimB.value.lerp(cB, e);
    U.t.value += dt; U.w.value = Math.min(1, U.w.value + dt * 1.5); U.k.value += ((.7 + .3 * Math.min(1.3, up)) * STUDIO.k - U.k.value) * (1 - Math.exp(-dt * 4));
  },
};
