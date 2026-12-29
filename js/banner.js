// The studio the machine is shown in: a plain wall with a light of the machine's own colour behind it, and a lit ring under its feet. Nothing else, so that the eye has one place to go.
import { THREE, V, scene, camera } from './core.js';
import { LIV } from './livery.js';
import { hall } from './arena.js';
const GREY = new THREE.Color('#8f97a3'), dir = V(), U = { k: { value: 0 }, w: { value: 1 }, t: { value: 0 }, c: { value: new THREE.Color() }, o: { value: new THREE.Color() } }, vs = 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
/** 棚景: k 牆面亮度, ring 腳下光圈亮度 */
export const STUDIO = { k: 1, ring: 1 };
const wall = new THREE.Mesh(new THREE.PlaneGeometry(2200, 620), new THREE.ShaderMaterial({ uniforms: U, depthWrite: true, fog: false, vertexShader: vs,
  // two colours at once: the old one gives way to the new one from the middle outwards
  fragmentShader: `uniform vec3 c,o;uniform float k,w,t;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   void main(){vec2 p=v;p.y+=232.;float r=length((p-vec2(0.,74.))*vec2(1.,1.12)),e=smoothstep(-.06,.06,w*1.7-r/330.);vec3 m=mix(o,c,e);
   float g=exp(-r*r/8200.)*.34+exp(-r/150.)*.2;vec3 q=vec3(.010,.0115,.014)+m*g+vec3(1.,.93,.82)*exp(-r*r/4200.)*.11;
   /* tall panels, a hand of shadow in each joint, and one tube of light far to either side */
   float u=abs(p.x)/62.,f=fract(u),pn=smoothstep(0.,.02,f)*smoothstep(0.,.02,1.-f);q*=mix(.62,1.,pn)*(1.-.1*smoothstep(.5,1.,f));
   float tb=exp(-abs(abs(p.x)-186.)*.7)*.5+exp(-abs(abs(p.x)-186.)*.05)*.07;q+=mix(m*2.2,vec3(1.,.95,.88),.45)*tb*smoothstep(0.,16.,p.y)*smoothstep(210.,150.,p.y);
   float hz=exp(-max(p.y,0.)*.05);q+=m*hz*.16;q+=(h(gl_FragCoord.xy)-.5)*.006;gl_FragColor=vec4(q*k,1.);}` }));
const disc = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, vertexShader: vs,
  fragmentShader: `uniform vec3 c;uniform float k,t;varying vec2 v;float L(float r,float a,float s){float d=abs(r-a),p=fwidth(r);return (1.-smoothstep(s,s+p*1.4,d))*min(1.,s*2./p+.35);}
   void main(){float r=length(v),a=atan(v.y,v.x);vec3 g=mix(c*2.6,vec3(1.,.9,.72),.55);float s=L(r,56.,.55)+L(r,51.,.12)*.6;float n=abs(fract(a*11.459+t*.02)-.5);s+=step(.36,n)*L(r,61.,.9)*.35;
   float gl=exp(-abs(r-56.)*.16)*.16,pool=exp(-r*r/2600.)*.05;gl_FragColor=vec4(g*(s*.9+gl)*k+c*pool*k,1.);}` }));
disc.rotation.x = -Math.PI / 2; disc.position.y = 1.5; disc.renderOrder = 1; for (const m of [wall, disc]) { m.visible = false; m.frustumCulled = false; scene.add(m); } wall.renderOrder = -2;
let now = '', was = false; const lin = (o, n) => o.set(LIV[n].a).lerp(GREY, .4);
export const banner = {
  show(n) { if (now !== n) { U.o.value.copy(U.c.value); lin(U.c.value, n); now = n; U.w.value = 0; } if (!was) { was = true; } hall.visible = false; wall.visible = disc.visible = true; },
  hide() { wall.visible = disc.visible = false; if (was) hall.visible = true; was = false; },
  /** stands behind p as seen from the lens. up 0 asleep, 1 awake */
  step(dt, p, up) {
    if (!wall.visible) return; dir.copy(camera.position).sub(p).setY(0).normalize(); wall.position.copy(p).addScaledVector(dir, -165); wall.position.y = 232; wall.rotation.y = Math.atan2(dir.x, dir.z); disc.position.x = p.x; disc.position.z = p.z;
    U.t.value += dt; U.w.value = Math.min(1, U.w.value + dt * 1.5); U.k.value += ((.55 + .45 * Math.min(1.3, up)) - U.k.value) * (1 - Math.exp(-dt * 4));
  },
};
