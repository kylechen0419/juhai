// A flock around the walking giant: nothing says "mountain" like birds that treat it as one. All flight is worked out in the vertex shader.
import { THREE, V, scene, U } from './core.js';
const N = 64, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .55, 0, 0, -.5, 1.25, 0, -.15, 0, 0, .55, -1.25, 0, -.15, 0, 0, -.5], 3)); geo.instanceCount = N;
geo.setAttribute('bd', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N * 4 }, (_, i) => i % 4 === 0 ? Math.random() * 6.28 : i % 4 === 1 ? 26 + Math.random() * 34 : i % 4 === 2 ? 46 + Math.random() * 46 : (.22 + Math.random() * .16) * ((i >> 2) % 7 ? 1 : -1)), 4));
const at = V(), F = { uAt: { value: at }, uK: { value: 0 }, uA: { value: 0 } };
const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, ...F }, vertexShader: `attribute vec4 bd;varying vec3 vW;uniform float uT,uK,uA;uniform vec3 uAt;
  vec3 path(float a,float i){float r=bd.y*(1.+uK*1.5)+sin(uT*.31+i)*7.;return uAt+vec3(sin(a)*r,bd.z+uK*26.+sin(uT*.47+i*1.7)*6.,cos(a)*r);}
  void main(){float i=float(gl_InstanceID),ph=i*1.93,sg=sign(bd.w),a=bd.x+bd.w*uA;vec3 o=path(a,i),f=normalize(path(a+sg*.05,i)-o),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r);float bk=-sg*.45;vec3 r2=r*cos(bk)+u*sin(bk),u2=u*cos(bk)-r*sin(bk);
   vec3 p=position*(.8+.5*fract(ph));p.y+=abs(p.x)*sin(uT*9.+ph)*.75*(.35+.65*smoothstep(-.2,.2,sin(uT*.7+ph*3.)));vW=o+r2*p.x+u2*p.y+f*p.z;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fragmentShader: 'varying vec3 vW;uniform vec3 uFog;uniform float uDens;void main(){float d=length(vW-cameraPosition);vec3 c=mix(vec3(.05,.05,.06),uFog,1.-exp(-d*uDens*.6));gl_FragColor=vec4(c,1.);}' });
const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); let scare = 0;
export const startle = () => { scare = 1; };
export function flock(c, dt) { mesh.visible = !!c; if (!c) { at.set(0, -999, 0); return; } if (at.y < -900) at.copy(c); at.lerp(c, 1 - Math.exp(-.8 * dt)); scare = Math.max(0, scare - dt * .16); F.uK.value = scare * scare; F.uA.value += (1 + F.uK.value * 3) * dt; }
