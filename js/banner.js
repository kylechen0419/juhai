// The wall behind the machine in the hall: a screen as wide as the ring, painted in the machine's own colours, with its name on it as tall as a house.
import { THREE, V, scene, camera } from './core.js';
import { LIV } from './livery.js';
import { KIT } from './kit.js';
const W = 1024, H = 640, cv = document.createElement('canvas'), dir = V(), ctx = (cv.width = W, cv.height = H, cv.getContext('2d')), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
const U = { t: { value: tex }, k: { value: 0 }, w: { value: 0 }, c: { value: new THREE.Vector2(.5, .5) } };
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, transparent: true, fog: false,
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  // k: how lit it is. w: the wipe, a blade's edge that crosses it when the machine changes. Each lamp of the screen is a round dot; far off they melt together
  fragmentShader: `uniform sampler2D t;uniform float k,w;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb;vec2 g=v*vec2(256.,160.),f=fract(g)-.5;float px=max(fwidth(g.x),fwidth(g.y));c*=mix(1.22-1.5*dot(f,f)*1.6,1.,smoothstep(.25,.7,px));
   vec2 pn=abs(fract(v*vec2(8.,5.))-.5);c*=1.-.45*smoothstep(.492,.4985,max(pn.x,pn.y));
   float e=w*1.5-(v.x+(.5-v.y)*.34);float on=smoothstep(0.,.004,e);c=c*on+vec3(1.,.95,.85)*2.2*exp(-abs(e)*70.)*step(w,.999);
   float a=smoothstep(0.,.02,v.x)*smoothstep(1.,.98,v.x)*smoothstep(0.,.02,v.y)*smoothstep(1.,.98,v.y);gl_FragColor=vec4(c*k,a);}` }));
mesh.renderOrder = -1; mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
let now = '';
/** speed lines, slabs and the name. Everything leans the way the letters lean */
function paint(n) {
  const c = LIV[n], g = ctx; g.save(); g.fillStyle = c.d; g.fillRect(0, 0, W, H);
  const q = g.createRadialGradient(W * .5, H * .46, 20, W * .5, H * .46, W * .56); q.addColorStop(0, c.a); q.addColorStop(.5, c.a + '90'); q.addColorStop(1, c.a + '00'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const slab = (x, w, f, a = 1) => { g.globalAlpha = a; g.fillStyle = f; g.beginPath(); g.moveTo(x + 210, 0); g.lineTo(x + w + 210, 0); g.lineTo(x + w - 210, H); g.lineTo(x - 210, H); g.fill(); g.globalAlpha = 1; };
  slab(40, 90, '#000', .26); slab(150, 26, c.b, .9); slab(850, 220, '#000', .3); slab(820, 12, c.b, .85);
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const x = r() * W * 1.2 - 100, y = r() * H, l = 60 + r() * 260, w = 2 + r() * 7; g.globalAlpha = .1 + r() * .2; g.fillStyle = r() < .5 ? c.l : '#000'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 2, y); g.lineTo(x + w - l * .66, y + l); g.fill(); } g.globalAlpha = 1;
  const t = [...KIT[n].n], z = t.length > 2 ? 372 : 500, st = t.length > 2 ? 318 : 455, x0 = W / 2 - st * (t.length - 1) / 2; g.font = `${z}px Blade,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.miterLimit = 2.5; t.forEach((k, i) => { g.save(); g.transform(1, -.05, -.19, 1, x0 + st * i, H * .5); g.globalAlpha = .34; g.fillStyle = '#000'; g.fillText(k, 12, 16); g.globalAlpha = .5; g.lineWidth = 9; g.strokeStyle = c.b; g.strokeText(k, 0, 0); g.globalAlpha = .82; g.fillStyle = c.d; g.fillText(k, 0, 0); g.restore(); });
  g.restore(); tex.needsUpdate = true;
}
export const banner = {
  show(n) { if (now !== n) { now = n; paint(n); U.w.value = 0; } mesh.visible = true; U.k.value = 0; }, hide() { mesh.visible = false; },
  /** stands behind p as seen from the lens, and wakes with the machine: up 0 asleep, 1 awake */
  step(dt, p, up) {
    if (!mesh.visible) return; dir.copy(camera.position).sub(p).setY(0).normalize(); mesh.position.copy(p).addScaledVector(dir, -120); mesh.position.y = 84; mesh.rotation.y = Math.atan2(dir.x, dir.z); mesh.scale.set(330, 206, 1);
    U.w.value = Math.min(1, U.w.value + dt * 1.7); U.k.value += ((.2 + .5 * up) - U.k.value) * (1 - Math.exp(-dt * 5));
  },
};
document.fonts?.load('100px Blade', '巨骸').then(() => { if (now) paint(now); }).catch(() => {});
