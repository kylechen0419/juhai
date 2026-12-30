// Renderer, shared material, sky, fog and the final image pipeline.
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
/** Second-order dynamics: y + k1 y' + k2 y'' = x + k3 x', with k1 = 2z/w, k2 = 1/w^2, k3 = r z/w and w = 2 pi f.
    f: how fast it answers, in Hz. z: damping, below 1 it overshoots. r: first response, 0 eases in, 1 leaves at once, below 0 winds up backwards first.
    Solved implicitly, so a dropped frame can never make it explode. o keeps x, v and the last target u. */
export const TAU = Math.PI * 2;
export function spring(o, target, w, z, dt, r = 0) { let g = target; if (r && dt > 0) { if (o.u !== undefined) g += r * z / w * (target - o.u) / dt; o.u = target; } const f = 1 + 2 * dt * z * w, h = dt * w * w, q = dt * h, i = 1 / (f + q), x = (f * o.x + dt * o.v + q * g) * i; o.v = (o.v + h * (g - o.x)) * i; return o.x = x; }
export class Dyn {
  constructor(f = 1, z = 1, r = 0, x = 0) { this.f = f; this.z = z; this.r = r; this.x = x; this.v = 0; this.u = x; }
  set(x) { this.x = this.u = x; this.v = 0; return x; }
  to(x, dt) { return spring(this, x, this.f * TAU, this.z, dt, this.r); }
  /** the same for a heading: always the short way round */
  turn(x, dt) { const g = this.x + angDiff(this.x, x); if (this.r) this.u = g - angDiff(this.u, x); return spring(this, g, this.f * TAU, this.z, dt, this.r); }
}
export class Spring3 {
  constructor() { this.p = V(); this.v = V(); this.u = V(); this.on = false; }
  set(q) { this.p.copy(q); this.u.copy(q); this.v.set(0, 0, 0); this.on = true; }
  to(t, w, z, dt, r = 0) { const f = 1 + 2 * dt * z * w, h = dt * w * w, q = dt * h, i = 1 / (f + q), P = this.p, S = this.v, U = this.u, e = r && dt > 0 && this.on ? r * z / w / dt : 0; { const x = P.x, g = t.x + (t.x - U.x) * e; P.x = (f * x + dt * S.x + q * g) * i; S.x = (S.x + h * (g - x)) * i; } { const x = P.y, g = t.y + (t.y - U.y) * e; P.y = (f * x + dt * S.y + q * g) * i; S.y = (S.y + h * (g - x)) * i; } { const x = P.z, g = t.z + (t.z - U.z) * e; P.z = (f * x + dt * S.z + q * g) * i; S.z = (S.z + h * (g - x)) * i; } U.copy(t); this.on = true; return P; }
}
/** smooth value noise in -1..1 that never repeats in step with anything else */
const NT = Float32Array.from({ length: 257 }, () => Math.random() * 2 - 1); NT[256] = NT[0];
export const noise1 = t => { const i = Math.floor(t), f = t - i, k = i & 255; return NT[k] + (NT[k + 1] - NT[k]) * f * f * f * (f * (f * 6 - 15) + 10); };
/** a response that rises with force but can never pass its ceiling */
export const sat = (x, max) => max * Math.tanh(x / max);
export const gust = (t, x = 0) => clamp(.45 + .55 * noise1(t * .31 + x * .004) + .3 * noise1(t * .93 + 40 + x * .01), 0, 1.3);
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------- settings kept between visits
export const cfg = Object.assign({ quality: 1, v: 4, sens: 1, vol: .8, music: .7, shake: 1, flash: matchMedia('(prefers-reduced-motion:reduce)').matches ? .15 : .35, invert: false },
  (() => { try { const s = JSON.parse(localStorage.getItem('juhai.cfg')) || {}; if (s.v !== 4) { if (s.v !== 2 && s.v !== 3) delete s.quality; if (s.v !== 3) delete s.flash; delete s.shake; delete s.easy; s.v = 4; } if (s.shake !== undefined) s.shake = +s.shake > 0 ? 1 : 0; return s; } catch { return {}; } })());
export const PHONE = matchMedia('(pointer:coarse)').matches;
/** the picture is always wide. A phone held upright gets the whole page turned a quarter, so everything measures itself by this and not by the window */
export const view = { w: 1, h: 1, turn: false }; const LP = [0, 0], FS = () => document.fullscreenElement || document.webkitFullscreenElement;
/** the browser's own full screen, where there is one */
/* a telephone whose browser keeps the full screen for films alone: there the page explains the way round it */
export const full = { ask: () => PHONE && !full.can() && !navigator.standalone && !matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches, can: () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), on: () => !!FS(), async flip() { const d = document, e = d.documentElement; try { if (FS()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { await (e.requestFullscreen || e.webkitRequestFullscreen).call(e); await screen.orientation?.lock?.('landscape'); } } catch {} } };
const fitView = () => { const W = innerWidth, H = innerHeight, t = PHONE && H > W, r = document.documentElement, c = r.classList; view.turn = t; view.w = t ? H : W; view.h = t ? W : H; c.toggle('turn', t); /* the picture goes under the app's own bar; its buttons still float there, so nothing to read or press may */ r.style.setProperty('--bar', t && H > Math.max(screen.height, screen.width) * .95 && !FS() && !navigator.standalone ? '112px' : '0px'); c.toggle('short', view.h <= 480); c.toggle('slim', view.w <= 820); c.toggle('upright', view.w <= view.h); for (const [k, v] of [['--vw', view.w / 100], ['--vh', view.h / 100], ['--sw', W]]) r.style.setProperty(k, v + 'px'); };
fitView(); for (const e of ['resize', 'load', 'fullscreenchange', 'webkitfullscreenchange']) addEventListener(e, fitView);
/** where a finger is on the page as it is drawn; the answer is shared, read it at once */
export const local = e => { if (view.turn) { LP[0] = e.clientY; LP[1] = innerWidth - e.clientX; } else { LP[0] = e.clientX; LP[1] = e.clientY; } return LP; };
export const saveCfg = () => { try { localStorage.setItem('juhai.cfg', JSON.stringify(cfg)); } catch {} };
// px: picture pixels per CSS pixel (sharp screens, plain screens); cap: never more than this many million pixels
const Q = [{ hi: PHONE ? 1.8 : 1.35, lo: .85, cap: PHONE ? 1.2 : .9, sh: 1024, msaa: PHONE ? 4 : 2, tex: 1024, part: .6 }, { hi: PHONE ? 2.4 : 2, lo: 1, cap: PHONE ? 2.05 : 2.4, sh: PHONE ? 1536 : 2048, msaa: 4, tex: 1024, part: 1 }, { hi: PHONE ? 3 : 2.5, lo: 1.5, cap: PHONE ? 3.2 : 5, sh: PHONE ? 2048 : 4096, msaa: 4, tex: 1024, part: 1.3 }];
export const q = () => Q[cfg.quality];
/** the light copies (a third of the triangles) are only for the saving mode and for machines known to be weak. Apple's telephones never tell how many cores they have (the browser says four or fewer to everybody), so they are judged by what they do: whoever ends on the lowest rung gets the light copies next time */
const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, SLOW = 'juhai.lite';
export const slow = v => { try { if (v === undefined) return localStorage.getItem(SLOW) === '1'; if (v) localStorage.setItem(SLOW, '1'); else localStorage.removeItem(SLOW); } catch {} return false; };
let lite = null; const LITE = () => lite ??= cfg.quality === 0 || cfg.quality === 1 && (slow() || PHONE && !APPLE && (navigator.hardwareConcurrency || 8) <= 4);

/* Safari can hide a piece of a page for good (「隱藏干擾項目」), and it finds that piece again by its name and place. One slip of the thumb and the whole fight was gone on every visit. So the picture lives inside a box with a new name each time;
   the old canvas stays where it was, empty, and is what such a memory finds */
export const canvas = document.createElement('canvas'), host = document.createElement('j-' + Math.random().toString(36).slice(2, 9)); { const o = document.getElementById('view'), r = host.attachShadow({ mode: 'open' }); host.style.cssText = 'position:fixed;inset:0;display:block'; canvas.style.cssText = 'width:100%;height:100%;display:block'; r.append(canvas); o.after(host); }
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: PHONE ? 'default' : 'high-performance' }); // iPhones run skinned scenes slower when asked for 'high-performance' (WebKit 276959)
/** eleven bits a channel instead of sixteen, no alpha: half the memory traffic, and on a phone that is where the time goes */
const SLIM = PHONE && (() => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false }), gl = renderer.getContext(); renderer.setRenderTarget(t); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; renderer.setRenderTarget(null); t.dispose(); while (gl.getError()); return ok; })();
const HDR = SLIM ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };
renderer.shadowMap.enabled = true; renderer.shadowMap.type = PHONE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(65, 1, .8, 6000);
export const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; scene.add(sun, sun.target);
export const hemi = new THREE.HemisphereLight(0xffffff, 0x554433, .4); scene.add(hemi);
// one depth material per kind of mesh: three's shared one is re-keyed each time the shadow pass goes from an instanced to a skinned mesh
const depthMat = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), DI = depthMat(), DS = depthMat();
export const casts = m => { m.castShadow = true; m.customDepthMaterial = m.isSkinnedMesh ? DS : m.isInstancedMesh ? DI : undefined; return m; };
// a soft key light that always comes over the lens' left shoulder, so a face is never lost in its own shadow
export const key = new THREE.DirectionalLight(0xfff1dc, 1); scene.add(key, key.target);
// both passes must see the same lights, or every material is re-keyed twice a frame
sun.layers.enable(1); hemi.layers.enable(1); key.layers.enable(1);

// ---------- uniforms shared by every material
/** 機甲輪廓光: cold 左側冷電青, hot 右側熾橘, k 邊緣有多窄(越大越細), box 頂部柔光箱在裝甲上的高光強度, gloss 金屬粗糙度倍率(越小高光越銳) */
export const EDGE2 = { key: 1.15, cold: [.18, .85, 1.55], hot: [1.9, .62, .13], k: 2.6, box: 3.4, gloss: .84, grain: .35 /* 漆底鑄造顆粒 */, trim: 1.25 /* 板縫、螺絲的深淺 */ };
export const U = {
  uT: { value: 0 }, uFog: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() }, uSunD: { value: V(0, 1, 0) }, uDens: { value: .0011 }, uFogH: { value: 90 }, uFog0: { value: 170 },
  uCol: { value: null }, uNor: { value: null }, uNoise: { value: null }, uDet: { value: null }, uTrim: { value: null }, uNight: { value: 0 }, uRim: { value: 1 }, uRimC: { value: V(1, 1, 1) }, uRimA: { value: V(...EDGE2.cold) }, uRimB: { value: V(...EDGE2.hot) }, uBox: { value: new THREE.Vector4(-75, 0, 138, 0) }, uSunC: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() },
  uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRip: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0)) }, uWet: { value: 1 }, uFeet: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 1, 0)) },
};
const FOG_PARS = `uniform vec3 uFog,uFogSun,uFogC,uSunD;uniform float uDens,uFogH,uFog0,uT;varying vec3 vW;
vec3 fogged(vec3 c,vec3 w){vec3 r=w-cameraPosition;float d=length(r);r/=max(d,.001);float u=max(0.,d-uFog0);
 float a=max(cameraPosition.y,-20.),b=r.y;a+=b*(d-u);float k=u*exp(-a/uFogH)*(abs(b*u/uFogH)<.01?1.:(1.-exp(-b*u/uFogH))/(b*u/uFogH));
 float f=1.-exp(-uDens*k);float g=.62,s=(1.-g)*(1.-g)/(1.+g*g-2.*g*dot(r,uSunD));s*=sqrt(s);vec3 air=mix(uFogC,uFog,smoothstep(90.,900.,d));return mix(c,mix(air,uFogSun,s),clamp(f,0.,1.));}`;
export function patch(m, extra) {       // add height fog (and optional hooks) to a built-in material
  m.onBeforeCompile = s => {
    for (const k in U) s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
       { vec4 w=vec4(transformed,1.);
       #ifdef USE_INSTANCING
        w=instanceMatrix*w;
       #endif
       vW=(modelMatrix*w).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FOG_PARS)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=fogged(gl_FragColor.rgb,vW);');
    extra?.(s);
  };
  m.customProgramCacheKey = () => 'fog' + (extra ? extra.toString() : ''); return m;
}
export { FOG_PARS };

// ---------- one material paints everything: the texture layer, metalness, glow and roughness ride on the vertices
const LAYER = { metal: 0, bronze: 1, patina: 2, bone: 3, facade: 4, sand: 5 };
// .1 timber, .25 cloth (this one also sways), .4 leaf: kept in the fraction of the layer number
const KIND = { wood: .1, cape: .25, silk: .25, cloth: .1 + .08, leaf: .4, bloom: .4, moss: .4 };
const M = (layer, tint, metal = 0, rough = 1, glow = 0) => ({ layer: layer ? LAYER[layer] : -1, tint, metal, rough, glow });
const PAINT = {
  bronze: M('bronze', [0.307, 0.417, 0.248], 1), patina: M('patina', [0.19, 0.239, 0.114], 1), verd: M('patina', [0.148, 0.287, 0.131], 1), ink: M('metal', [.13, .125, .15], 1, .9), ivory: M('bone', [0.713, 0.55, 0.367], 0, .9), tile: M('facade', [1.15, 1.2, 1.2], .2, .9), leaf: M('sand', [.2, .36, .2]), plum: M('sand', [1.537, 0.54, 0.371]), karst: M('sand', [0.381, 0.324, 0.194]), fossil: M('sand', [0.622, 0.421, 0.216]),
  crimson: M('metal', [.62, .06, .05], .4, .9), jade: M('patina', [0.076, 0.323, 0.153], .4, .7), rust: M('metal', [.4, .21, .13], .8), armor: M('metal', [.42, .16, .09], 1), suit: M('metal', [.2, .22, .25], .4),
  wood: M('sand', [.3, .21, .14]), cloth: M('sand', [.5, .12, .08]), cape: M('sand', [.15, .008, .010]), moss: M('sand', [.17, .25, .06]), rock: M('sand', [0.454, 0.27, 0.136]), concrete: M('sand', [.5, .47, .43]), facade: M('facade', [.95, .92, .88]),
  lapis: M('patina', [0.066, 0.148, 0.289], 1, .8), white: M('metal', [.95, .96, 1], .2, .8), stone: M('sand', [0.454, 0.346, 0.2]), bloom: M('sand', [1.976, 0.875, 0.694]), coral: M('sand', [1.098, 0.194, 0.077]), iron: M('metal', [.3, .25, .24], 1, .9), ochre: M('bronze', [0.401, 0.407, 0.156], 1, .9),
  silk: M(null, [.16, .5, .85], 0, .7, .55), ember: M(null, [1, .2, .03], 0, .7, 1.1),
  glow: M(null, [1, .4, .08], 0, 1, 3.4), fire: M(null, [1, .32, .05], 0, 1, 4), lamp: M(null, [1, .55, .22], 0, 1, 2), visor: M(null, [.15, .8, 1], 0, 1, 4),
  /* painted steel: a smooth coat of its own, worn through to primer and bare metal along the edges. rough = 10 + wear, filled in per vertex */
  paintI: M(null, [.5, .44, .34], 0, 10), paintE: M(null, [.008, .145, .075], .3, 10), paintJ: M(null, [.012, .105, .125], .2, 10), paintU: M(null, [.17, .02, .01], .1, 10), paintV: M(null, [.075, .022, .19], .3, 10), paintM: M(null, [.02, .026, .095], .4, 10), paintC: M(null, [.34, .46, .57], .1, 10), paintF: M(null, [.44, .026, .008], .1, 10), paintP: M(null, [.52, .14, .19], 0, 10), paintH: M(null, [.62, .31, .012], 0, 10), paintZ: M(null, [.42, .44, .48], 1., 10), paintD: M(null, [.34, .185, .06], 1., 10), paintL: M(null, [.045, .052, .062], .2, 10), paintQ: M(null, [.012, .05, .17], .2, 10),
  paintO: M(null, [.026, .027, .034], .86, 10), paintX: M(null, [.27, .006, .008], .84, 10), paintT: M(null, [.60, .31, .075], 1, 10), // forged steel, lacquered steel, old gold
  blade: M('metal', [.17, .27, .42], 1, .8), paintS: M(null, [.30, .33, .39], .55, 10), paintW: M(null, [.43, .435, .44], 0, 10), paintN: M(null, [.010, .016, .034], .3, 10), paintY: M(null, [.60, .33, .095], 1, 10), paintR: M(null, [.30, .010, .010], .1, 10), paintG: M(null, [.021, .026, .034], .3, 10), paintA: M(null, [.62, .115, .006], 0, 10), paintB: M(null, [.27, .25, .215], 0, 10), paintK: M(null, [.012, .012, .013], 0, 10), cast: M('metal', [.5, .51, .53], 1, .85), hosered: M('sand', [.3, .02, .015], 0, .6),
  // race liveries: the same table as LIV in blender/hero.py
  steel: M('metal', [0.86, 0.88, 0.92], 1, 0.9), gunm: M('metal', [0.3, 0.32, 0.36], 1, 0.95), chrome: M('metal', [1.25, 1.27, 1.32], 1, 0.55), frame: M('metal', [0.15, 0.155, 0.17], 1, 1), mirror: M('metal', [0.05, 0.05, 0.06], 1, 0.35),
  gold: M('metal', [1.25, 0.78, 0.3], 1, 0.8), dgold: M('metal', [0.8, 0.5, 0.19], 1, 0.8), tread: M('bronze', [0.9, 0.92, 0.98], 1, 1), brass: M('metal', [0.86, 0.52, 0.24], 1, 0.85), cwhite: M('bone', [1.0, 1.0, 1.02], 0, 0.8),
  pearl: M('bone', [0.98, 0.94, 0.95], 0, 0.62), bwhite: M('bone', [0.8, 0.78, 0.74], 0, 1), ice: M('bone', [0.86, 0.97, 1.08], 0, 0.7), carbon: M('patina', [0.075, 0.08, 0.092], 1, 1), black: M('patina', [0.035, 0.036, 0.04], 1, 0.72),
  orange: M('patina', [1.25, 0.3, 0.03], 0.6, 0.8), yellow: M('patina', [1.2, 0.72, 0.04], 0.6, 0.85), emer: M('metal', [0.03, 0.92, 0.5], 0.8, 0.7), crim: M('patina', [0.78, 0.035, 0.04], 0.6, 0.75), dred: M('patina', [0.3, 0.025, 0.025], 0.7, 1),
  night: M('patina', [0.05, 0.1, 0.3], 1.4, 0.75), sea: M('patina', [0.03, 0.22, 0.42], 1, 0.85), tgrey: M('patina', [0.36, 0.41, 0.45], 1, 1), violet: M('metal', [0.36, 0.1, 0.78], 0.75, 0.75), olive: M('patina', [0.42, 0.44, 0.38], 0.6, 1),
  pink: M('bone', [1.06, 0.42, 0.56], 0, 0.72), lgrey: M('bone', [0.46, 0.5, 0.56], 0, 0.9), dteal: M('patina', [0.03, 0.11, 0.15], 0.8, 0.9),
  igrey: M('patina', [0.17, 0.18, 0.2], 1, 1), fred: M('patina', [0.95, 0.07, 0.03], 0.7, 0.75), rubber: M('sand', [0.05, 0.05, 0.055], 0, 0.9), hose: M('sand', [0.05, 0.085, 0.09], 0, 0.75), hosefit: M('metal', [0.86, 0.88, 0.92], 1, 1),
  plasma: M(null, [.3, .75, 1], 0, 1, 2.2),
};
/** the living extras, bent on the graphics chip: one weight per vertex, one small set of angles per machine */
const EXO = `#include <skinning_pars_vertex>
#ifdef USE_SKINNING
      vec3 xP;void exo(inout vec3 p,inout vec3 n){int g=int(skinIndex.y+.5);if(g==0)return;float w=skinIndex.z/255.,t1=uT*uPh.y+uPh.x;
       if(g==1){float a=uEx.x+t1*.12,c=cos(a),s=sin(a),k=uHide.x;vec2 q=p.xy-vec2(0.,uExC);if(uHide.y>1.5&&length(q)>33.5){/* a blade that has left the wheel */float b=mod(floor(atan(q.y,q.x)*1.2732+.5)+8.,8.);if(mod(floor((uHide.y-1.)/exp2(b)+.01),2.)>.5){q=normalize(q)*30.;p.z=-14.;}}p.xy=vec2(0.,uExC)+mat2(c,s,-s,c)*q*(.25+.75*k);n.xy=mat2(c,s,-s,c)*n.xy;if(k<.03)p=vec3(0.,uExC,-6.);}
       else if(g<4){float sd=g==2?1.:-1.,W=w*w*(3.-2.*w);vec3 o=vec3(sd*8.,uExC,-11.);float a=(uEx.y)*W*sd,b=(uEx.x)*W*sd,c=cos(a),s=sin(a);vec3 q=p-o;q.xy=mat2(c,s,-s,c)*q.xy;n.xy=mat2(c,s,-s,c)*n.xy;c=cos(b);s=sin(b);q.xz=mat2(c,s,-s,c)*q.xz;n.xz=mat2(c,s,-s,c)*n.xz;p=o+q;}
       else if(g<8){float k=g==4?uHide.x:g==5?uHide.y:g==6?uHide.z:uHide.w,sd=g==4||g==6?1.:-1.,a=uEx.x*sd*(g<6?.55:1.),c=cos(a),s=sin(a);vec3 o=vec3(sd*14.,108.,-12.),q=(p-o)*k;q.xy=mat2(c,s,-s,c)*q.xy;n.xy=mat2(c,s,-s,c)*n.xy;p=o+q+vec3(0.,sin(t1*1.3+float(g)*1.7)*1.1*k,-1.5*uEx.y);if(k<.03)p=vec3(0.,90.,-4.);}
       else if(g==8){vec3 o=vec3(0.,56.,-9.);float a=(uEx.z+.16*sin(t1*1.1-w*3.))*w*(.55+.45*w),b=(uEx.w+.07*sin(t1*.8-w*2.4))*w,c=cos(a),s=sin(a);vec3 q=p-o;q.xz=mat2(c,s,-s,c)*q.xz;n.xz=mat2(c,s,-s,c)*n.xz;c=cos(b);s=sin(b);q.yz=mat2(c,s,-s,c)*q.yz;n.yz=mat2(c,s,-s,c)*n.yz;p=o+q;}
       else{vec3 o=vec3(0.,90.,-10.);float h=p.x*.16,a=(uEx.x*sign(p.x)*min(1.,abs(p.x)/14.)+.1*sin(t1*1.4+h*.9-w*2.6))*w,b=(uEx.w+.09*sin(t1*1.1+h*1.1-w*3.))*w,c=cos(a),s=sin(a);vec3 q=p-o;q.xy=mat2(c,s,-s,c)*q.xy;c=cos(b);s=sin(b);q.yz=mat2(c,s,-s,c)*q.yz;n.yz=mat2(c,s,-s,c)*n.yz;p=o+q;}}
#endif`;
const paintHook = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pm;varying vec4 vP;varying vec2 vTx;\n#ifdef RIM\nattribute vec2 tuv;varying vec2 vTr;varying vec3 vRp;\n#endif\n#ifdef USE_SKINNING\nuniform vec4 uSway,uEx,uHide;uniform vec2 uPh;uniform float uT,uExC;\n#endif').replace('#include <skinning_pars_vertex>', EXO).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_SKINNING\nxP=position;exo(xP,objectNormal);\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\ntransformed=xP;\n#endif\nvP=pm;vTx=uv;\n#ifdef RIM\nvTr=tuv;vRp=position;\n#endif')
    // cloth hangs from the shoulders: the lower it is, the later it follows (uSway is a spring in world space)
    .replace('#include <skinning_vertex>', `#include <skinning_vertex>
      #ifdef USE_SKINNING
      if(abs(fract(pm.x+1.)-.25)<.03){float q=clamp((78.-position.y)/62.,0.,1.);q*=q;float t1=uT*uPh.y+uPh.x,rp=.6*sin(t1*.37+position.x*.13);transformed+=uSway.xyz*q+vec3(sin(t1*1.7+position.y*.09+position.x*.05+rp),.25*sin(t1*2.3+position.x*.2),cos(t1*1.3+position.y*.08+position.x*.11-rp))*q*(.35+uSway.w);}
      #endif
`).replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef RIM\nif(tuv.x+tuv.y>.0001)gl_Position=projectionMatrix*vec4(mvPosition.xyz*.9988,1.);/* a fitted part lies on its host: always a hair nearer */\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
   #define GLOSS ${EDGE2.gloss.toFixed(3)}
   #define EDGEK ${EDGE2.k.toFixed(2)}
   #define PKEY ${EDGE2.key.toFixed(2)}
   #define CASTG ${EDGE2.grain.toFixed(2)}
   #define TRIMN ${EDGE2.trim.toFixed(2)}
   uniform highp sampler2DArray uCol,uNor,uDet;uniform sampler2D uNoise;uniform vec3 uSunC;float aoV,wrV,knd,nV,chV,rV;vec3 dN;uniform float uRim,uHurt,uT2,uHit;uniform vec4 uAura;uniform vec3 uRimC,uHitC,uRimA,uRimB;uniform vec4 uBox;varying vec4 vP;varying vec2 vTx;vec4 gC,gN;
   #ifdef RIM
   varying vec3 vRp;varying vec2 vTr;uniform sampler2D uTrim;vec3 tr;float bare;
   #endif`)
    .replace('#include <map_fragment>', `bool coat=vP.w>9.5;chV=0.;rV=vP.w;float ly=floor(vP.x+.5);if(ly>-.5){gC=texture(uCol,vec3(vTx,ly));gN=texture(uNor,vec3(vTx,ly));
      float far=smoothstep(40.,260.,length(vViewPosition));if(ly<4.){vec4 g2=texture(uCol,vec3(vTx*.31,ly));gC=mix(gC,g2,far*.6);gN.xy=mix(gN.xy,texture(uNor,vec3(vTx*.31,ly)).xy,far*.6);}
      }else{gC=vec4(1.,1.,1.,.6);gN=vec4(.5,.5,0.,1.);}diffuseColor.rgb*=gC.rgb;
      #ifdef USE_COLOR_ALPHA
      aoV=vColor.a;
      #else
      aoV=1.;
      #endif
      // three scales of wear: broad weathering, streaks, fine grain. raised metal is rubbed bright, hollows keep dust
      {vec4 z=texture2D(uNoise,vTx*.23),y=texture2D(uNoise,vTx*vec2(3.1,1.3));wrV=z.r*.55+y.g*.45;float dust=(1.-aoV)*smoothstep(.3,.7,z.g)*(1.-step(.001,vP.z));diffuseColor.rgb*=mix(.82,1.16,wrV)*mix(.72,1.,aoV);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.22),dust*.42);wrV=mix(wrV,1.,dust);}
      // up close a second, finer surface: scratches, pits, grain, weave
      knd=fract(vP.x+1.02)-.02;/* interpolation may turn 3 into 2.9999 */dN=vec3(0.,0.,.5);if(ly>-.5){float nr=1.-smoothstep(14.,120.,length(vViewPosition));float di=knd>.35?2.:knd>.15?4.:knd>.05?3.:ly<.5?0.:ly<2.5?1.:ly<3.5?2.:ly<4.5?1.:2.;if(nr>.01){vec4 dt=texture(uDet,vec3(vTx*(di>3.5?5.:2.7),di));dN=vec3((dt.xy*2.-1.)*nr,mix(.5,dt.b,nr));diffuseColor.rgb*=mix(1.,.62+.68*dt.a,nr*.75);}}
      // painted steel: chips along the edges down to primer, then to metal; soot runs down from the seams
      if(coat){float ed=clamp(vP.w-10.,0.,1.);vec3 n1=texture2D(uNoise,vTx*1.13).rgb,n2=texture2D(uNoise,vTx*4.7+.37).rgb,n3=texture2D(uNoise,vTx*vec2(2.3,.21)).rgb;float n=n1.r*.55+n2.g*.45,k=ed*.46+n-.905+.10*(1.-aoV),pr=smoothstep(-.075,-.03,k);chV=smoothstep(0.,.045,k);
       float sc=(1.-smoothstep(.30,.44,texture(uDet,vec3(vTx*1.9,0.)).a))*smoothstep(.45,.62,n1.g+ed*.2),so=clamp((1.-aoV)*1.15*smoothstep(.25,.75,n3.g)+.5*smoothstep(.5,.78,n1.g)*(1.-aoV*.45),0.,.85)*(1.-.62*smoothstep(.1,.35,diffuseColor.g));diffuseColor.rgb*=mix(1.,.93+.14*n2.r,.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.024,.02),so*.8);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.04,.036),max(pr,sc*.55));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.49,.47)*(.7+.5*n2.b),chV);rV=mix(mix(.52+.30*(n1.b-.5),1.35,max(so,pr*.8)),.62,chV);
       /* cast armour under the coat: the paint lies over a grain, never over a mirror */float nr=1.-smoothstep(30.,190.,length(vViewPosition));if(nr>.01){vec4 dt=texture(uDet,vec3(vTx*3.1,1.));dN=vec3((dt.xy*2.-1.)*nr*CASTG,.5);}}
      #ifdef RIM
      /* fitted parts from the detail sheet: hollows and stencils darken, bolts and rims are bare metal */tr=texture2D(uTrim,vTr).rgb;if(vTr.x+vTr.y<.0001)tr=vec3(.5,.5,.7);{float dk=1.-min(tr.b/.7,1.);bare=smoothstep(.735,.93,tr.b);diffuseColor.rgb*=1.-.86*dk;aoV*=1.-.6*dk;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.43,.45),bare*.85);rV=mix(rV,coat?.55:rV,bare);chV=max(chV,bare);}
      #endif`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gC.a*rV*mix(.62,1.3,wrV)+(dN.z-.5)*.62,.14,1.);\n#ifdef RIM\nroughnessFactor=max(roughnessFactor*mix(1.,GLOSS,step(ly,2.5)),.12);\n#endif').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(clamp(gN.b*vP.y,0.,1.),chV);')
    .replace('#include <normal_fragment_maps>', `{vec3 dp1=dFdx(vViewPosition),dp2=dFdy(vViewPosition);vec2 d1=dFdx(vTx),d2=dFdy(vTx);vec3 a=cross(dp2,normal),b=cross(normal,dp1);vec3 T=a*d1.x+b*d2.x,B=a*d1.y+b*d2.y;
      float iv=max(dot(T,T),dot(B,B));vec3 n0=normal;if(iv>0.){iv=inversesqrt(iv);vec2 n=(gN.xy*2.-1.)*1.15+dN.xy*.85;normal=normalize(normal+(-T*n.x-B*n.y)*iv*faceDirection);}
      #ifdef RIM
      d1=dFdx(vTr);d2=dFdy(vTr);T=a*d1.x+b*d2.x;B=a*d1.y+b*d2.y;iv=max(dot(T,T),dot(B,B));if(iv>0.&&vTr.x+vTr.y>.0001){iv=inversesqrt(iv);vec2 n=(tr.xy-.502)*2.*TRIMN;normal=normalize(normal+(B*n.y-T*n.x)*iv*faceDirection);}
      #endif
      // whatever the normals do inside one pixel becomes roughness instead of glitter
      vec3 nx=dFdx(normal),ny=dFdy(normal);nV=dot(nx,nx)+dot(ny,ny);float kr=min(.5*(dot(nx,nx)+dot(ny,ny)),.18),a2=roughnessFactor*roughnessFactor;roughnessFactor=sqrt(sqrt(min(a2*a2+kr,1.)));}`)
    .replace('#include <aomap_fragment>', `{reflectedLight.indirectDiffuse*=aoV;float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.);reflectedLight.indirectSpecular*=clamp(pow(nv+aoV,exp2(-16.*roughnessFactor-1.))-1.+aoV,0.,1.);
      // cloth and leaves let the sun through from behind
      if(knd>.15){vec3 V=normalize(vViewPosition),L=normalize((viewMatrix*vec4(uSunD,0.)).xyz);float bk=pow(clamp(dot(-V,normalize(L+normal*.35)),0.,1.),3.),th=clamp(.5-.5*dot(normal,L),0.,1.);reflectedLight.directDiffuse+=diffuseColor.rgb*uSunC*(bk*.55+th*.10)*aoV;}}
      // satin paint: a lamp caught flat on one facet stays a sheen, never a white hole
      if(coat&&vP.z<=0.&&vP.y<.8){vec3 sp=reflectedLight.directSpecular+reflectedLight.indirectSpecular;float sl=max(sp.r,max(sp.g,sp.b)),sk=sl>.12?(.12+(sl-.12)*.5/(.5+sl-.12))/sl:1.;reflectedLight.directSpecular*=sk;reflectedLight.indirectSpecular*=sk;}`)
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=vColor.rgb*vP.z*emissive;if(vP.z>0.)diffuseColor.rgb*=.1;\n#ifdef RIM\nif(uHit>.01){float he=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),hr=smoothstep(.35,.95,he);diffuseColor.rgb*=1.-.6*min(1.,uHit);totalEmissiveRadiance+=(mix(uHitC,vec3(1.,.95,.85),.35)*.5*(.16+.84*pow(clamp(normal.y*.5+.5+normal.z*.12,0.,1.),1.6))*(.55+.45*vColor.g)+uHitC*2.6*hr)*uHit;}\nif(uHurt>.02){vec2 hp=vRp.xy*vec2(.0125,.0095)+vRp.zz*vec2(.0083,.0047);float h1=texture2D(uNoise,hp,2.2).b,h2=texture2D(uNoise,hp*.47+.31,2.).b,hz=smoothstep(.66-uHurt*.36,.78-uHurt*.36,h2+(h1-.5)*.25),fw=fwidth(h1)+1e-4,lw=.011+.009*uHurt,dl=abs(h1-.5),ck=(1.-smoothstep(lw*.35,max(lw,fw*1.3),dl))*min(1.,lw/fw)*hz,so=(1.-smoothstep(0.,.085,dl))*hz;diffuseColor.rgb*=1.-(.3*hz+.55*so)*min(1.,uHurt*1.5);roughnessFactor=mix(roughnessFactor,.95,so*.8);totalEmissiveRadiance+=vec3(1.9,.46,.07)*ck*(.4+1.*uHurt)*(.78+.22*sin(uT2*2.4+h2*30.));}\n{/* portrait light: a large warm soft box up beside the lens and a cool one low on the other side. Paint takes it as body colour, bare metal as a broad sheen, so black armour still has a shape */vec3 pv=normalize(vViewPosition),k1=vec3(-.42,.60,.68),k2=vec3(.72,-.08,.69);/* what is white already needs less of it */float pk=PKEY*(coat?.5:1.)*(1.-.7*dot(diffuseColor.rgb,vec3(.3,.59,.11)));float w1=clamp(dot(normal,k1)*.72+.28,0.,1.),w2=clamp(dot(normal,k2)*.7+.3,0.,1.),gl=mix(90.,9.,roughnessFactor),s1=pow(clamp(dot(normal,normalize(k1+pv)),0.,1.),gl),s2=pow(clamp(dot(normal,normalize(k2+pv)),0.,1.),gl);vec3 dc=diffuseColor.rgb*(1.-.45*metalnessFactor)+.006,sc=mix(vec3(.045),diffuseColor.rgb*1.2+.02,metalnessFactor);totalEmissiveRadiance+=(1.-step(.001,vP.z))*aoV*uRim*(vec3(1.,.92,.80)*(dc*w1*w1*pk+sc*s1*pk*1.5)+vec3(.42,.62,1.)*(dc*w2*w2*pk*.42+sc*s2*pk*.8));}\n{float nve=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),rm=pow(1.-nve,EDGEK),sd=normal.x/max(length(normal.xy),.001);vec3 two=uRimA*smoothstep(.25,-.45,sd)+uRimB*smoothstep(-.05,.6,sd);totalEmissiveRadiance+=(two*.95+uRimC*.12+.05)*rm*(coat?(vP.y>.8?.42:.5):1.)*(.45+.55*clamp(normal.y*.6+.5,0.,1.))*uRim*float(RIM)/(1.+nV*14.);\nif(uBox.w>.01){vec3 Nw=inverseTransformDirection(normal,viewMatrix),Rw=reflect(normalize(vW-cameraPosition),Nw);if(Rw.y>.05){vec2 bh=abs(vW.xz+Rw.xz*((uBox.z-vW.y)/Rw.y)-uBox.xy);float bl=3.+170.*roughnessFactor*roughnessFactor,sb=smoothstep(15.+bl,15.-min(bl,14.)*.5,abs(bh.x-40.))*smoothstep(84.+bl,84.,bh.y)*24./(24.+bl);totalEmissiveRadiance+=mix(vec3(.05),diffuseColor.rgb,metalnessFactor)*sb*uBox.w*(coat?.3:1.)*aoV/(1.+nV*8.);}}if(uAura.a>.003){float ra=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);totalEmissiveRadiance+=uAura.rgb*uAura.a*(ra*ra*ra*ra*2.4+.012)*(.8+.2*sin(vRp.y*.11-uT2*7.));}\n#ifdef HERO\ntotalEmissiveRadiance+=vec3(1.5,.58,.18)*(.02+.5*pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.));\n#endif\n}\n#endif');
};
export const paint = (o = {}) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, emissive: 0xffffff, envMapIntensity: 1, ...o }), paintHook);

const fsq = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); fsq.frustumCulled = false;
const ps = new THREE.Scene(), pc = new THREE.Camera(); ps.add(fsq);
const pass = (fs, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + fs });
// ---------- micro surface: five tiling layers worked out once on the GPU from periodic gradient noise and Voronoi cells
// r,g: normal   b: roughness around .5   a: cavity (1 = high spot)      0 brushed metal  1 pitted bronze  2 stone  3 timber  4 woven cloth
const DETAIL = 512, detailMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uL: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `precision highp float;varying vec2 v;uniform float uL;
  vec2 h2(vec2 p,vec2 n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+uL*.137);q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
  float gn(vec2 p,vec2 n){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);vec2 e=vec2(0.,1.);
   float a=dot(h2(i,n)*2.-1.,f),b=dot(h2(i+e.yx,n)*2.-1.,f-e.yx),c=dot(h2(i+e.xy,n)*2.-1.,f-e.xy),d=dot(h2(i+e.yy,n)*2.-1.,f-e.yy);return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);}
  float fb(vec2 p,vec2 n){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*gn(p*n,n);n*=2.;a*=.5;}return s;}
  vec3 vo(vec2 p,vec2 n){p*=n;vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g,n),r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
  float scratch(vec2 p,vec2 n,float th){float k=gn(p*n,n),m=smoothstep(.02,.22,gn(p*vec2(5.,3.)+uL,vec2(5.,3.)));return (1.-smoothstep(0.,th,abs(k)))*m;}
  vec2 H(vec2 p){ // height, roughness
   if(uL<.5){float s=scratch(p,vec2(5.,90.),.035)+scratch(p+.37,vec2(70.,7.),.03)*.7,b=gn(p*vec2(4.,256.),vec2(4.,256.)),d=fb(p,vec2(6.));return vec2(.55+b*.10+d*.30-s*.30,.5+d*.55+s*.32+b*.12);}
   if(uL<1.5){vec3 c=vo(p+fb(p,vec2(5.))*.05,vec2(22.));float d=fb(p,vec2(7.)),q=smoothstep(.02,.2,d)*(1.-smoothstep(.12,.5,c.x));return vec2(.6+d*.4-q*.42,.5+q*.42+d*.4);}
   if(uL<2.5){vec2 w=p+vec2(fb(p,vec2(4.)),fb(p+.5,vec2(4.)))*.09;vec3 c=vo(w,vec2(9.)),g=vo(p,vec2(64.));float cr=1.-smoothstep(0.,.07,c.y-c.x),d=fb(p,vec2(8.));return vec2(.55+d*.6+(c.z-.5)*.16-cr*.34*smoothstep(-.1,.2,d+.05)-(1.-smoothstep(.1,.45,g.x))*.13,.55+d*.4+cr*.25+(g.z-.5)*.18);}
   if(uL<3.5){float w=fb(p,vec2(3.))*.12;float r=gn(vec2(p.x*28.+w*28.,p.y*2.),vec2(28.,2.)),f=gn(p*vec2(180.,6.),vec2(180.,6.)),k=smoothstep(.10,.34,gn(p*vec2(90.,3.)+w,vec2(90.,3.)));return vec2(.55+r*.5+f*.24-k*.38,.55+f*.38+k*.28-r*.25);}
   vec2 t=p*48.,i=floor(t),f=fract(t)-.5;float o=mod(i.x+i.y,2.),a=o>.5?f.x:f.y,b=o>.5?f.y:f.x,n=fb(p,vec2(6.));float y=sqrt(max(0.,1.-a*a*3.6))*(.72+.28*cos(b*3.14159));return vec2(y*.62+n*.3+gn(p*256.,vec2(256.))*.1,.72-y*.2+n*.35);}
  void main(){float e=1./512.;vec2 c=H(v);float a=H(v+vec2(e,0.)).x-H(v-vec2(e,0.)).x,b=H(v+vec2(0.,e)).x-H(v-vec2(0.,e)).x;float k=uL>3.5?1.6:uL<.5?2.6:3.2;vec2 n=clamp(vec2(-a,-b)*k,-1.,1.);gl_FragColor=vec4(n*.5+.5,clamp(c.y,0.,1.),clamp(c.x,0.,1.));}` });
let detailRT;
function makeDetail() {
  detailRT?.dispose(); detailRT = new THREE.WebGLArrayRenderTarget(DETAIL, DETAIL, 5, { depthBuffer: false }); const t = detailRT.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.generateMipmaps = false;
  for (let i = 0; i < 5; i++) { t.generateMipmaps = i === 4; detailMat.uniforms.uL.value = i; fsq.material = detailMat; renderer.setRenderTarget(detailRT, i); renderer.render(ps, pc); }
  renderer.setRenderTarget(null); U.uDet.value = t;
}

const imgs = {}; export const loadImg = src => imgs[src] ||= (async () => { const i = new Image(); i.src = src; await i.decode(); return i; })();
export async function loadTextures(tick) {
  const n = q().tex, names = ['metal', 'bronze', 'patina', 'bone', 'facade', 'sand'], L = names.length; for (const k of names) for (const s of k === 'bone' || k === 'sand' ? ['c', 'n'] : ['c', 'n', 'r']) loadImg(`assets/${k}_${s}.jpg`).catch(() => {}); for (const k of ['noise', 'puff']) loadImg(`assets/${k}.jpg`).catch(() => {}); // ask for everything at once
  const A = new Uint8Array(n * n * 4 * L), B = new Uint8Array(n * n * 4 * L), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true });
  const px = async f => { const i = await loadImg(`assets/${f}.jpg`); tick(); g.translate(0, n); g.scale(1, -1); g.drawImage(i, 0, 0, n, n); g.setTransform(1, 0, 0, 1, 0, 0); return g.getImageData(0, 0, n, n).data; };
  for (let l = 0; l < L; l++) {
    const o = l * n * n * 4, k = names[l], C = await px(k + '_c'), N = await px(k + '_n'), R = k === 'bone' || k === 'sand' ? null : await px(k + '_r');
    for (let i = 0; i < n * n * 4; i += 4) {
      A[o + i] = C[i]; A[o + i + 1] = C[i + 1]; A[o + i + 2] = C[i + 2]; A[o + i + 3] = R ? R[i + 1] : 150 + (255 - (C[i] * .3 + C[i + 1] * .59 + C[i + 2] * .11)) * .34 + (255 - N[i + 2]) * .5; // hollows and steep grain scatter more
      B[o + i] = N[i]; B[o + i + 1] = N[i + 1]; B[o + i + 2] = R ? R[i + 2] : 0; B[o + i + 3] = 255;
    }
  }
  const mk = (d, s) => { const t = new THREE.DataArrayTexture(d, n, n, L); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = PHONE ? 4 : 8; if (s) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  U.uCol.value = mk(A, 1); U.uNor.value = mk(B); makeDetail(); { const i = new Image(); i.src = 'assets/trim.webp'; await i.decode(); tick(); const t = new THREE.Texture(i); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = PHONE ? 4 : 8; t.needsUpdate = true; U.uTrim.value = t; }
  const tx = async (f, s) => { const t = new THREE.Texture(await loadImg(`assets/${f}.jpg`)); tick(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (s) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  U.uNoise.value = await tx('noise'); const pic = async f => { const i = new Image(); i.src = `assets/${f}.webp`; await i.decode(); tick(); const t = new THREE.Texture(i); t.anisotropy = 2; t.needsUpdate = true; return t; }, jpg = async f => { const i = new Image(); i.src = `assets/${f}.jpg`; await i.decode(); tick(); const t = new THREE.Texture(i); t.anisotropy = 2; t.needsUpdate = true; return t; }, [ba, bb, arc, gust, matter] = await Promise.all([pic('blast_a'), pic('blast_b'), jpg('gale_arc'), jpg('gale_gust'), jpg('gale_matter')]); const out = { puff: await tx('puff'), ba, bb, arc, gust, matter }; for (const k in imgs) delete imgs[k]; return out;
}

// ---------- models: every part of a machine is merged into one rigidly skinned mesh (one draw call per machine)
export const protos = {}; const SWAY = new Set(['cape', 'silk']);
/** what grows on a machine besides its limbs. Returns group * 1000 + weight (0..255) for one vertex; the shader bends each group by itself.
    1 a disc on the back   2, 3 left and right wing or spare arms   4-7 the four drifting swords   8 a tail   9 a cloak of tentacles */
const w255 = (a, b, x) => Math.round(clamp((x - a) / (b - a)) * 255), DISC = { king: 109.7 };
const EXTRA = {
  king: (p, m, x, y, z) => p === 'torso' && m !== 'cape' && z < -9 && z > -18 && Math.hypot(x, y - 109.7) > 24.5 ? 1255 : 0,
  moth: (p, m, x, y, z) => p === 'torso' && z < -8.5 && Math.abs(x) > 7 ? (x > 0 ? 2000 : 3000) + w255(7, 13, Math.abs(x)) : 0,
  phoenix: (p, m, x, y, z) => p === 'torso' && z < -9 && Math.abs(x) > 11.5 ? (x > 0 ? 2000 : 3000) + w255(11.5, 20, Math.abs(x)) : p === 'pelvis' && z < -10 && Math.abs(x) < 7 - (z + 10) * .6 ? 8000 + w255(-10, -44, z) : 0,
  asura: (p, m, x, y, z) => { const r = Math.hypot(x, y - 98); return p !== 'torso' || z > -4.5 || r < 14 || y < 84 || (m === 'glow' || m === 'night' || m === 'gold') && r < 21.8 ? 0 : (x > 0 ? 2000 : 3000) + w255(14, 27, r); },
  dragon: (p, m, x, y, z) => { const u = Math.abs(x) - (104 - y) * .32; return p === 'pelvis' && z < -9 && Math.abs(x) < 6 ? 8000 + w255(-9, -70, z) : p === 'torso' && z < -10.5 && u > 14 ? ((u > 21.5 && y < 112 ? 2 : 0) + (x > 0 ? 0 : 1) + 4) * 1000 + 255 : 0; },
  lion: (p, m, x, y, z) => p === 'pelvis' && z < -11 && Math.abs(x) < 5 - (z + 12) * .5 ? 8000 + w255(-11, -46, z) : 0, abyss: (p, m, x, y, z) => p === 'torso' && z < -9 && y < 90 && (m === 'hose' || m === 'hosefit' || m === 'plasma') ? 9000 + w255(90, 14, y) : 0,
};
const bin = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
/** the skirt armour hangs on hinges of its own: every plate of the pelvis that lies wholly to one side and below the belt is given to one of four bones, two in front of the hips, two beside and behind them */
function hinges(P, pos, si, idx) {
  const L = P.ranges.pelvis; if (!L || P.parts.pelvis.pivot.y < 30 || !P.parts.thighL) return; const h = P.parts.pelvis.pivot.y, up = new Map(), at = new Map(), root = i => { while (up.get(i) !== i) { up.set(i, up.get(up.get(i))); i = up.get(i); } return i; };
  const add = i => { if (up.has(i)) return; up.set(i, i); const k = Math.round(pos[i * 3] * 24) * 73856093 ^ Math.round(pos[i * 3 + 1] * 24) * 19349663 ^ Math.round(pos[i * 3 + 2] * 24) * 83492791, j = at.get(k); if (j === undefined) at.set(k, i); else up.set(i, root(j)); };
  for (const [a, n] of L) for (let i = a; i < a + n; i += 3) { const A = idx[i], B = idx[i + 1], C = idx[i + 2]; add(A); add(B); add(C); up.set(root(A), root(B)); up.set(root(B), root(C)); }
  const box = new Map(); for (const i of up.keys()) { const g = root(i); let b = box.get(g); if (!b) box.set(g, b = { x0: 1e3, x1: -1e3, y0: 1e3, y1: -1e3, z0: 1e3, z1: -1e3, z: 0, n: 0 }); const x = pos[i * 3], y = pos[i * 3 + 1]; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); const z = pos[i * 3 + 2]; b.z += z; b.n++; b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); }
  const K = P.skirt = ['LF', 'LB', 'RF', 'RB'].map((n, i) => ({ n: 'sk' + n, i: P.order.length + i, x: i < 2 ? 1 : -1, f: !(i & 1), low: h, z: 0, m: 0, pivot: V((i < 2 ? 1 : -1) * h * .14, h * 1.045, i & 1 ? 0 : h * .07) }));
  for (const b of box.values()) { b.k = -1; const x = b.x0 > h * .012 ? 0 : b.x1 < -h * .012 ? 2 : -1; if (x < 0 || b.y1 > h * 1.13 || Math.abs(b.z / b.n) > h * .36 || (b.y0 + b.y1) / 2 > h * .985) continue; const k = b.k = x + (b.z / b.n > h * .055 ? 0 : 1); K[k].low = Math.min(K[k].low, b.y0); K[k].m += b.n; }
  // a bolt, a rim or a cord goes with the plate it sits on, whatever its own place says
  const B = [...box.values()].filter(b => b.x0 > h * .012 || b.x1 < -h * .012); for (const b of B) b.v = (b.x1 - b.x0 + .5) * (b.y1 - b.y0 + .5) * (b.z1 - b.z0 + .5); B.sort((a, b) => b.v - a.v);
  for (let i = 1; i < B.length; i++) { const b = B[i], x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, z = (b.z0 + b.z1) / 2; for (let j = 0; j < i; j++) { const q = B[j]; if (q.v > b.v * 3 && x > q.x0 - .9 && x < q.x1 + .9 && y > q.y0 - .9 && y < q.y1 + .9 && z > q.z0 - .9 && z < q.z1 + .9) { b.k = q.k; break; } } }
  for (const i of up.keys()) { const b = box.get(root(i)); if (b.k >= 0) si[i * 4] = K[b.k].i; }
}
export async function loadModel(name, glow) {
  if (protos[name]) return protos[name];
  const r = await fetch(`assets/${LITE() ? 'm/' : ''}${name}.json`); if (!r.ok) throw new Error(`${name} ${r.status}`); const D = await r.json(), P = { name, parts: {}, order: [], data: { col: D.col, pts: D.pts }, ranges: {}, fits: {} };
  for (const [n, parent, p] of D.parts) { P.parts[n] = { i: P.order.length, pivot: V(...p), parent }; P.order.push(n); }
  const ps = bin(D.pos, Int16Array), ns = bin(D.nor, Int8Array), us = bin(D.uv, Int16Array), ao = bin(D.ao, Uint8Array), wr = D.wr ? bin(D.wr, Uint8Array) : null, K0 = D.trim ? D.sets.length - D.trim.host.length : 1e9, tu = new Uint16Array(ao.length * 2), ix = bin(D.idx, Uint16Array), lx = D.low ? bin(D.low, Uint16Array) : null, n = ao.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), uv = new Float32Array(n * 2), pm = new Float32Array(n * 4), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), idx = new Uint32Array(ix.length + (lx ? lx.length : 0));
  for (let i = 0; i < n * 3; i++) { pos[i] = ps[i] * D.s; nor[i] = ns[i] / 127; } for (let i = 0; i < n * 2; i += 2) { uv[i] = us[i] * D.u; uv[i + 1] = 1 - us[i + 1] * D.u; }
  // small ornament goes last in the index, so the shadow pass can stop early
  const tiny = m => /moss|gold|glow|plasma|lamp|fire|frame|rust|chrome|hosefit/.test(m); let v = 0, r0 = 0, l0 = ix.length; if (lx) for (let i = 0, q = 0, b = 0; i < D.sets.length; b += D.sets[i++][2]) for (const e = q + D.sets[i][4]; q < e; q++) idx[l0 + q] = lx[q] + b; const sets = D.sets.map(([part, raw, nv, ni], i) => { const mat = raw.replace('~', ''), o = { part, mat, x: raw !== mat, nv, ni, v, r: r0, k: i < K0 ? 0 : 2 }; v += nv; r0 += ni; return o; }), all = sets.slice(); sets.sort((a, b) => (a.k || tiny(a.mat)) - (b.k || tiny(b.mat))); P.cast = 0;
  let e = 0; for (const { part, mat, x: extra, nv, ni, v, r, k: fit } of sets) { if (!tiny(mat) && !fit) P.cast = e + ni;
    const k = PAINT[mat] || PAINT.frame, t = k.glow && glow && (mat === 'glow' || mat === 'plasma') ? glow : k.tint, b = P.parts[part].i;
    for (let i = v; i < v + nv; i++) { col[i * 4] = t[0]; col[i * 4 + 1] = t[1]; col[i * 4 + 2] = t[2]; col[i * 4 + 3] = k.glow ? 1 : ao[i] / 255; pm[i * 4] = k.layer + (KIND[mat] || 0); pm[i * 4 + 1] = k.metal; pm[i * 4 + 2] = k.glow; pm[i * 4 + 3] = k.rough + (k.rough > 9 && wr ? Math.max(0, wr[i] - 1) / 254 : 0); si[i * 4] = b; sw[i * 4] = 1; if (extra && EXTRA[name]) { const e = EXTRA[name](part, mat, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); si[i * 4 + 1] = e / 1000 | 0; si[i * 4 + 2] = e % 1000; } }
    for (let i = 0; i < ni; i++) idx[e + i] = ix[r + i] + v; ((fit ? P.fits : P.ranges)[part] ||= []).push([e, ni, mat]); e += ni;
  }
  hinges(P, pos, si, idx); if (D.trim) { /* a fitted part follows the bone and the bend of what it is fitted to */ const hv = bin(D.trim.hv, Uint16Array), q = bin(D.trim.uv, Uint16Array); let j = 0; D.trim.host.forEach((h, n) => { const a = all[h].v, b = all[K0 + n]; for (let i = b.v; i < b.v + b.nv; i++, j++) { const f = a + hv[j]; si[i * 4] = si[f * 4]; if (si[f * 4 + 1] && !si[i * 4 + 1]) { si[i * 4 + 1] = si[f * 4 + 1]; si[i * 4 + 2] = si[f * 4 + 2]; } tu[i * 2] = q[j * 2]; tu[i * 2 + 1] = q[j * 2 + 1]; } }); } P.full = ix.length; P.low = lx ? [ix.length, lx.length] : [0, P.cast]; const G = P.geo = new THREE.BufferGeometry(), f = (k, a, s) => G.setAttribute(k, new THREE.BufferAttribute(a, s));
  f('position', pos, 3); f('normal', nor, 3); f('color', col, 4); f('uv', uv, 2); f('pm', pm, 4); f('skinIndex', si, 4); G.setAttribute('tuv', new THREE.BufferAttribute(tu, 2, true)); f('skinWeight', sw, 4); G.setIndex(new THREE.BufferAttribute(idx, 1)); G.setDrawRange(0, P.full); G.computeBoundingSphere(); P.disc = DISC[name] || 100;
  if (D.lod) { // the same skin with a third of the triangles, for the distance a fight is seen from
    const li = bin(D.lod, Uint16Array), at = []; let o = 0; for (const c of D.lodn) { at.push(o); o += c; } const J = new Uint32Array(li.length); let q = 0; P.castL = 0; const first = D.sets.map((_, i) => i).sort((a, b) => tiny(D.sets[a][1]) - tiny(D.sets[b][1])), vs = []; { let v = 0; for (const [, , nv] of D.sets) { vs.push(v); v += nv; } }
    for (const i of first) { for (let k = 0; k < D.lodn[i]; k++) J[q++] = li[at[i] + k] + vs[i]; if (!tiny(D.sets[i][1])) P.castL = q; }
    const L = P.lod = new THREE.BufferGeometry(); for (const k in G.attributes) L.setAttribute(k, G.attributes[k]); L.setIndex(new THREE.BufferAttribute(J, 1)); L.boundingSphere = G.boundingSphere; L.boundingBox = G.boundingBox;
  } P.live = !!EXTRA[name]; return protos[name] = P;
}
/** static geometry of one part, moved to its own origin (for instancing) */
export function partGeo(P, part) {
  const G = new THREE.BufferGeometry(), s = P.geo, p = P.parts[part].pivot, map = new Map(), idx = [], src = [];
  for (const [a, n] of P.ranges[part]) for (let i = a; i < a + n; i++) { const v = s.index.getX(i); if (!map.has(v)) { map.set(v, src.length); src.push(v); } idx.push(map.get(v)); }
  for (const k of ['position', 'normal', 'color', 'uv', 'pm']) { const A = s.attributes[k], z = A.itemSize, o = new Float32Array(src.length * z); src.forEach((v, i) => { for (let j = 0; j < z; j++) o[i * z + j] = A.array[v * z + j]; }); G.setAttribute(k, new THREE.BufferAttribute(o, z)); }
  G.setIndex(idx); G.translate(-p.x, -p.y, -p.z); return G;
}

/** a lighter copy for the distance: hard surfaces are welded on a coarse grid, foliage keeps a third of its leaves, each one larger */
export function lowGeo(G, cell, flat) {
  const P = G.attributes.position.array, N = G.attributes.normal.array, M = G.attributes.pm.array, I = G.index.array, n = P.length / 3, rep = new Int32Array(n), seen = new Map(), up = new Int32Array(n).map((_, i) => i), leaf = i => { const f = M[i * 4] + 1; return Math.abs(f - Math.floor(f) - .4) < .03; }, root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < I.length; t += 3) if (leaf(I[t])) { up[root(I[t])] = root(I[t + 1]); up[root(I[t + 1])] = root(I[t + 2]); }
  const size = new Map(); for (let t = 0; t < I.length; t += 3) if (leaf(I[t])) { const r = root(I[t]); size.set(r, (size.get(r) || 0) + 1); }
  for (let i = 0; i < n; i++) { if (leaf(i)) { rep[i] = i; continue; } const a = Math.abs(N[i * 3]), b = Math.abs(N[i * 3 + 1]), c = Math.abs(N[i * 3 + 2]), ax = a > b && a > c ? 0 : b > c ? 1 : 2, k = `${Math.round(P[i * 3] / cell)},${Math.round(P[i * 3 + 1] / cell)},${Math.round(P[i * 3 + 2] / cell)},${flat ? '' : ax + (N[i * 3 + ax] > 0 ? '+' : '-') + M[i * 4] + ',' + M[i * 4 + 2]}`; if (!seen.has(k)) seen.set(k, i); rep[i] = seen.get(k); }
  const area = (a, b, c) => { a *= 3; b *= 3; c *= 3; const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2]; return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2; };
  const idx = [], pos = P.slice(), big = new Map(); let q = 0; const pick = r => { if (!big.has(r)) big.set(r, q++ % 3 === 0); return big.get(r); };
  for (let t = 0; t < I.length; t += 3) { const a = rep[I[t]], b = rep[I[t + 1]], c = rep[I[t + 2]]; if (a === b || b === c || a === c || !leaf(a) && area(a, b, c) < cell * cell * .34) continue; if (leaf(I[t]) && size.get(root(I[t])) <= 2 && !pick(root(I[t]))) continue; idx.push(a, b, c); }
  const mid = new Map(); for (let i = 0; i < n; i++) if (leaf(i)) { const r = root(i); if (!(size.get(r) <= 2)) continue; const m = mid.get(r) || mid.set(r, [0, 0, 0, 0]).get(r); for (let j = 0; j < 3; j++) m[j] += P[i * 3 + j]; m[3]++; }
  for (let i = 0; i < n; i++) if (leaf(i)) { const m = mid.get(root(i)); if (m) for (let j = 0; j < 3; j++) { const c = m[j] / m[3]; pos[i * 3 + j] = c + (P[i * 3 + j] - c) * 1.65; } }
  const at = new Map(), src = [], ni = idx.map(v => { if (!at.has(v)) { at.set(v, src.length); src.push(v); } return at.get(v); }), O = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color', 'uv', 'pm']) { const A = k === 'position' ? pos : G.attributes[k].array, z = G.attributes[k].itemSize, o = new Float32Array(src.length * z); src.forEach((v, i) => { for (let j = 0; j < z; j++) o[i * z + j] = A[v * z + j]; }); O.setAttribute(k, new THREE.BufferAttribute(o, z)); }
  O.setIndex(ni); return O;
}

// ---------- sky dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uCl: { value: new THREE.Color() }, uAur: { value: 0 }, uStar: { value: 0 }, uFlash: { value: 0 }, uCover: { value: .5 }, uCa: { value: .5 }, uDisc: { value: 1 } },
  vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 vD;uniform vec3 uFog,uFogSun,uSunD,uTop,uMid,uCl;uniform float uT,uAur,uStar,uFlash,uCover,uDisc,uCa;uniform sampler2D uNoise;
  float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  void main(){vec3 d=normalize(vD);float y=max(d.y,0.),s=max(dot(d,uSunD),0.);vec3 c=mix(uFog,uMid,smoothstep(0.,.22,y));c=mix(c,uTop,smoothstep(.12,.75,y));
   c=mix(c,uFogSun,pow(s,6.)*(1.-smoothstep(0.,.6,y))*.85);c+=uFogSun*(pow(s,60.)*.6+smoothstep(.9994,.9998,s)*18.*uDisc);
   vec3 g=floor(d*220.);c+=uStar*step(.9965,h(g))*h(g+3.)*smoothstep(.05,.4,y)*1.6;
   vec2 u=d.xz/(d.y+.22),wp=(texture2D(uNoise,u*.013+uT*.0003).rg-.5)*.5;vec2 cu=u*.03+wp*.012+uT*.0005;float n=texture2D(uNoise,cu).r*.58+texture2D(uNoise,cu*2.7-uT*.0004).g*.27+texture2D(uNoise,cu*6.1+uT*.0007).r*.15;
   vec2 cs=cu+uSunD.xz*.02;float n2=texture2D(uNoise,cs).r*.58+texture2D(uNoise,cs*2.7-uT*.0004).g*.27+.075;float k=smoothstep(uCover,uCover+.3,n)*smoothstep(0.06,.36,d.y);
   vec3 cl=mix(uCl,uFogSun*1.2,clamp((n-n2)*3.2+.45+pow(s,4.)*.6,0.,1.));cl+=uFlash*vec3(.6,.7,1.)*smoothstep(.45,.75,texture2D(uNoise,u*.02+3.).r)*1.9;c=mix(c,cl,k*uCa);
   float a=texture2D(uNoise,vec2(d.x*.7+uT*.004,d.z*.22)).r;float r=smoothstep(.09,0.,abs(a-.5))*smoothstep(.12,.35,y)*(1.-smoothstep(.45,.85,y));c+=uAur*r*mix(vec3(.05,.9,.5),vec3(.4,.15,.9),smoothstep(.2,.6,y))*(.6+.4*sin(d.x*40.+uT));
   if(d.y<0.)c=mix(uFog,uFogSun,pow(s,6.));gl_FragColor=vec4(c,1.);}`,
});
export const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; sky.layers.enable(1); scene.add(sky);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT;
const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
/** 場館裡的光霧：只在兩台機甲後面（uFog0 之外）。d 幾倍濃, k 幾倍亮, s 逆光那一側幾倍亮。深色機甲靠它跟背景分開 */
export const HAZE = { d: 4, k: 11, s: 3 };
export const BIOME = {
  // 地下鐵籠: rust and tar, sodium lamps that bite, and one cold steel edge from behind
  dusk: { sun: [-.34, .86, .38], sc: 0xffe6cc, si: 6.8, fog: C(0x15151a, .5), fs: C(0x5a4638, .3), mid: C(0x0e0f14, .5), top: C(0x06070b, .6), cl: C(0x3a2216, .5), ca: .55, dens: .0006, fh: 150, hemi: [0x7f9cc8, 0x4a3326, 1.0], key: 1.65, air: C(0x1a1b20, .5), sh: [.80, .93, 1.24], hi: [1.07, 1, .9], con: 1.26, rim: [.5, .82, 1.3], ground: [.235, .23, .225], g2: [.13, .128, .125], cover: .42, night: .9, dust: [.62, .5, .4], wind: .4, exp: 1.12, lamps: [[1, .45, .13], [.42, .72, 1]] },
  // 冠軍巨蛋: indigo steel overhead, white lamps with an electric edge, a floor polished until it mirrors
  snow: { sun: [.3, .87, -.38], sc: 0xffe9cf, si: 7.0, fog: C(0x10141c, .5), fs: C(0x3a4a60, .3), mid: C(0x0c0f16, .5), top: C(0x05070b, .6), cl: C(0x1a2a55, .4), ca: .2, dens: .0005, fh: 170, hemi: [0x86a8ff, 0x232c55, 1.05], key: 1.65, air: C(0x151a22, .5), sh: [.78, .90, 1.28], hi: [1.02, 1, .97], con: 1.24, rim: [.42, 1.0, 1.5], ground: [.205, .22, .24], g2: [.115, .125, .14], cover: .6, night: .9, dust: [.7, .8, 1], wind: .2, exp: 1.1, lamps: [[.86, .94, 1], [.34, .76, 1]] },
  // 暴雨鐵場: ink and thunder, cold cyan against burning orange, the whole floor under water
  storm: { sun: [.32, .84, .42], sc: 0xffe0bd, si: 6.6, fog: C(0x10151a, .55), fs: C(0x34424c, .3), mid: C(0x101a24, .55), top: C(0x05080e, .7), cl: C(0x2a3a4a, .55), ca: .9, dens: .0007, fh: 150, hemi: [0x7fb0d8, 0x5a3420, 1.0], key: 1.65, air: C(0x151b20, .55), sh: [.76, .94, 1.26], hi: [1.08, 1, .9], con: 1.25, rim: [.36, 1.05, 1.45], ground: [.2, .215, .22], g2: [.12, .135, .14], cover: .36, night: .9, bolt: 2.4, dust: [.5, .6, .66], ash: 0, wind: 1.6, exp: 1.12, lamps: [[1, .42, .12], [.14, .82, 1]] },
  // night over the steel yards, for the last picture: ink blue, one warm lamp and no mist
  dawn: { sun: [-.58, .5, .5], sc: 0xffd2a0, si: 5.2, fog: C(0x101722, .55), fs: C(0x3a4658, .3), mid: C(0x0e1520, .55), top: C(0x05080e, .65), cl: C(0x1c2634, .5), ca: .5, dens: .0006, fh: 110, hemi: [0x7f9cc8, 0x3a3034, 1.0], key: 1.5, air: C(0x131a24, .5), sh: [.78, .92, 1.25], hi: [1.06, 1, .92], con: 1.25, rim: [.4, .95, 1.4], ground: [.2, .215, .23], g2: [.12, .13, .145], cover: .4, night: .9, dust: [.55, .55, .55], wind: .5, exp: 1.1 },
};
// the lesson is given in the same dark steel hall as every other fight
BIOME.dream = { ...BIOME.dusk, fog: C(0x10161f, .5), mid: C(0x0c121b, .5), dens: .0005, cl: C(0x18263a, .45) };
BIOME.soul = { sun: [.2, .9, .3], sc: 0xffa060, si: 4.6, fog: C(0x14202e, .75), fs: C(0x1c3c66, .7), mid: C(0x0c2036, .8), top: C(0x12283e, .7), cl: C(0x0e2438, .7), ca: .8, dens: .006, fh: 400, hemi: [0x7f9fd0, 0x8a4030, 2.3], key: .8, air: C(0x14202e, .75), sh: [.88, .95, 1.14], hi: [1.05, 1, .94], con: 1.04, rim: [.45, .8, 1.35], ground: [.3, .2, .2], g2: [.2, .1, .1], cover: .3, night: 1, dust: [1, .5, .3], wind: .1, exp: 1.5 };
export let biome = BIOME.dusk;
export function setBiome(k) {
  const b = biome = BIOME[k], u = skyMat.uniforms; U.uSunD.value.set(...b.sun).normalize(); U.uFog.value.copy(b.fog).multiplyScalar(HAZE.k); U.uFogSun.value.copy(b.fs).multiplyScalar(HAZE.s); U.uDens.value = b.dens * HAZE.d; U.uFogH.value = b.fh; U.uNight.value = b.night; U.uRimC.value.set(...(b.rim || [1, .7, .45]));
  u.uTop.value.copy(b.top); u.uMid.value.copy(b.mid); u.uCl.value.copy(b.cl); u.uAur.value = b.aur || 0; u.uStar.value = b.star || 0; u.uCover.value = b.cover; u.uCa.value = b.ca; key.intensity = b.key * 1.25; sun.color.set(b.sc); sun.intensity = b.si; hemi.color.set(b.hemi[0]); hemi.groundColor.set(b.hemi[1]); hemi.intensity = b.hemi[2];
  key.color.setRGB(...(b.keyC || [1, .95, .86])); U.uFogC.value.copy(b.air).multiplyScalar(HAZE.k); U.uSunC.value.set(b.sc).multiplyScalar(b.si); pFin.uniforms.shT.value.set(...b.sh); pFin.uniforms.hiT.value.set(...b.hi); pFin.uniforms.con.value = b.con; u.uDisc.value = 0; const s = new THREE.Scene(), m = sky.clone(); s.add(m); if (b.lamps) rigEnv(s, b); envRT?.dispose(); envRT = pmrem.fromScene(s, 0, .1, 200); scene.environment = envRT.texture; scene.environmentIntensity = 1.05; u.uDisc.value = 1;
}
/** what polished metal sees indoors: a dark hall and a few long soft lamps, warm on one side, cold on the other. Those are the edges the armour is drawn with */
let lampBox;
function rigEnv(s, b) {
  const g = lampBox ||= new THREE.BoxGeometry(1, 1, 1), put = (a, y, w, h, c, k) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k) })), e = Math.cos(y); m.position.set(Math.sin(a) * e * 60, Math.sin(y) * 60, Math.cos(a) * e * 60); m.scale.set(w, h, .5); m.lookAt(0, 0, 0); s.add(m); }, [A, B] = b.lamps, a0 = Math.atan2(b.sun[0], b.sun[2]);
  put(a0, .72, 34, 13, A, 13); put(a0 + 2.7, .5, 40, 9, B, 15); put(a0 + 1.5, .28, 8, 34, B, 7); put(a0 - 1.45, .26, 8, 30, A, 7); put(a0 + .8, 1.1, 22, 6, [1, 1, 1], 7); for (let i = 0; i < 8; i++) put(i * .785 + .4, -.02, 34, 2.2, i & 1 ? B : A, 2.2); put(0, -1.5, 90, 90, b.ground, .16);
}
export function aimSun(at, half) {
  const res = q().sh * dyn.sh;      // shadow frustum follows the action, snapped to texels
  const c = sun.shadow.camera; if (c.right !== half || sun.shadow.mapSize.x !== res) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 1600; c.updateProjectionMatrix(); sun.shadow.mapSize.set(res, res); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.bias = -.0004; sun.shadow.normalBias = half * .0016; sun.shadow.radius = 2; }
  const s = half * 2 / res; sun.target.position.set(Math.round(at.x / s) * s, Math.round(at.y / s) * s, Math.round(at.z / s) * s); sun.position.copy(U.uSunD.value).multiplyScalar(700).add(sun.target.position);
}

// ---------- final image: bloom, light shafts, grade
// ---------- contact shade: half-size occlusion read from the depth buffer, normals rebuilt from the nearer neighbours
const FAR_AO = 'uniform highp sampler2D dep;uniform vec2 nf;float lz(vec2 p){float z=texture2D(dep,p).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}';
const pAO = pass(`${FAR_AO}uniform vec2 px,pj;uniform float taps;vec3 P(vec2 u){float z=lz(u);return vec3((u*2.-1.)*pj*z,-z);}
 void main(){vec3 p=P(v);float z=-p.z;if(z>1400.){gl_FragColor=vec4(1.,1.,1.,1.);return;}
  vec3 r=P(v+vec2(px.x,0.)),l=P(v-vec2(px.x,0.)),u=P(v+vec2(0.,px.y)),d=P(v-vec2(0.,px.y));vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(u.z-p.z)<abs(p.z-d.z)?u-p:p-d;vec3 n=normalize(cross(dx,dy));
  // the reach grows with distance, so a pilot's boot and a giant's heel both sit on the ground
  float R=clamp(z*.055,.12,9.),a=6.2832*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),o=0.;vec2 s=R/(z*pj)*.5;
  for(int i=0;i<12;i++){if(float(i)>=taps)break;float k=(float(i)+.5)/taps,b=a+float(i)*2.39996;vec3 w=P(v+vec2(cos(b),sin(b))*sqrt(k)*s)-p;float q=dot(w,w),h=dot(w,n)-z*.0022;o+=max(h,0.)/(q+R*R*.012)*max(0.,1.-q/(R*R))*R;}
  gl_FragColor=vec4(clamp(1.-o*1.15/taps,0.,1.),0.,0.,1.);}`, { dep: { value: null }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, pj: { value: new THREE.Vector2() }, taps: { value: 10 } });
const pAOb = pass(`${FAR_AO}uniform sampler2D t;uniform vec2 px;void main(){float z=lz(v),s=0.,w=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 u=v+(vec2(i,j)-.5)*px;float k=exp(-abs(lz(u)-z)/(z*.012+.02));s+=texture2D(t,u).r*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4),0.,0.,1.);}`, { dep: pAO.uniforms.dep, nf: pAO.uniforms.nf, t: { value: null }, px: pAO.uniforms.px });
const pDown = pass(`uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 s=texture2D(t,v+vec2(i,j)*px).rgb;s=min(s,vec3(30.));float l=max(s.r,max(s.g,s.b));float k=(i==0?2.:1.)*(j==0?2.:1.);if(first>.5)s*=smoothstep(1.9,4.6,l);k/=(1.+l*.15);c+=s*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
const pUp = pass(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=texture2D(t,v+vec2(i,j)*px).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*.8,1.);}`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
// ---------- depth of field: a thin lens. Blur grows with |z - focus| / z, so it can never pass A however far the hills are. Half size; the disc is walked on a golden spiral
const COC = 'uniform vec4 foc;uniform float edg;float coc(float z,vec2 p){float d=z-foc.x,e=dot(p-.5,p-.5);return sign(d)*(foc.z*max(0.,abs(d)-foc.y)/z)+(d>0.?edg*smoothstep(.12,.42,e):0.);}'; // foc: focus, band, A in pixels of the half picture, 1 / largest
const FOC = { value: new THREE.Vector4(100, 40, 0, 1) }, EDG = { value: 0 };
const pCoc = pass(`${FAR_AO}${COC}uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);float w=0.,f=0.,m=0.;for(int i=0;i<4;i++){vec2 u=v+(vec2(i==1||i==3?1.:0.,i>1?1.:0.)-.5)*px;vec3 s=min(texture2D(t,u).rgb,vec3(12.));float k=1./(1.+max(s.r,max(s.g,s.b))),q=coc(lz(u),v);c+=s*k;w+=k;if(i==0||q<m)m=q;}gl_FragColor=vec4(c/w,clamp(m*foc.w,-1.,1.));}`, { dep: pAO.uniforms.dep, nf: pAO.uniforms.nf, foc: FOC, edg: EDG, t: { value: null }, px: { value: new THREE.Vector2() } });
const pDof = pass(`uniform sampler2D t;uniform vec2 px;uniform float R,taps;void main(){vec4 o=texture2D(t,v);float ca=o.a*R,a0=6.2832*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));vec3 c=o.rgb;float w=1.,nr=max(0.,-o.a);
  for(int i=0;i<20;i++){if(float(i)>=taps)break;float r=sqrt((float(i)+.5)/taps)*R,a=a0+float(i)*2.39996;vec4 s=texture2D(t,v+vec2(cos(a),sin(a))*r*px);float q=s.a*R;
    // what is behind may only spread as far as this point is itself blurred; what is sharp never spreads at all; what is in front spreads over everything
    float b=q>0.?min(q,max(ca,0.)):-q,k=smoothstep(r-.7,r+.7,b);c+=s.rgb*k;w+=k;if(q<0.)nr+=k*2./taps;}
  gl_FragColor=vec4(c/w,clamp(nr,0.,1.));}`, { t: { value: null }, px: { value: new THREE.Vector2() }, R: { value: 1 }, taps: { value: 16 } });
export const optics = { zf: 100, A: 0, band: 40, edge: 0, on: true };
/** 奧義/KO 時強光的壓制: 0 不壓(會白成一片), 越大越收斂 */
export const HOLD = { knee: .55 };
const pFin = pass(`\n#define KNEE ${HOLD.knee.toFixed(2)}\n${FAR_AO}${COC}uniform sampler2D dof;uniform float dofK;uniform sampler2D t,b,ao;uniform vec3 shT,hiT;uniform float aoK,con,fx;uniform vec2 sp;uniform vec2 px;uniform float taps,sv,T,hurt,speed,expo,fade,sat,asp,box,flash;uniform float uImpact,uChroma,uDim,uZf;uniform vec4 uW[3];uniform vec3 uInkC;uniform vec3 fc,mist;uniform sampler2D nz;
 float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 mat3 mI=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),mO=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
 // a shoulder before the film curve: the brightest channel is rolled off, its colour eased towards white, so nothing burns out flat
 vec3 roll(vec3 x){float m=max(x.r,max(x.g,x.b));if(m<=1.6)return x;float k=1.6+(m-1.6)/(1.+(m-1.6)*.28);return mix(x*(k/m),vec3(k),.55*smoothstep(1.6,9.,m));}
 vec3 tone(vec3 x){x=mI*x;vec3 a=x*(x+.0245786)-.000090537,c=x*(.983729*x+.432951)+.238081;return clamp(mO*(a/c),0.,1.);}
 float lu(vec3 c){float l=dot(c,vec3(.3,.59,.11));return l/(1.+l);}
 /* the air itself is struck: a thin ring of it bends what is seen through it */
 vec2 bent(){vec2 o=v;for(int i=0;i<3;i++){vec4 w=uW[i];if(w.w<=0.)continue;vec2 d=(v-w.xy)*vec2(asp,1.);float l=length(d),x=(l-w.z)/(.018+w.z*.16);o-=d/max(l,1e-3)*x*exp(-x*x)*w.w/vec2(asp,1.);}return o;}
 void main(){vec2 bv=bent();vec2 v=bv;vec2 q=v-.5;float e=dot(q,q);vec3 c=texture2D(t,v).rgb;bool eg=false;
  if(fx>.5){float a=lu(texture2D(t,v+vec2(-px.x,-px.y)*.5).rgb),b1=lu(texture2D(t,v+vec2(px.x,-px.y)*.5).rgb),d=lu(texture2D(t,v+vec2(-px.x,px.y)*.5).rgb),f=lu(texture2D(t,v+vec2(px.x,px.y)*.5).rgb),m=lu(c),lo=min(m,min(min(a,b1),min(d,f))),hi=max(m,max(max(a,b1),max(d,f)));
   if(hi-lo>max(.025,hi*.11)){vec2 g=vec2(-((a+b1)-(d+f)),(a+d)-(b1+f));float k=1./(min(abs(g.x),abs(g.y))+max((a+b1+d+f)*.03,.008));g=clamp(g*k,-6.,6.)*px;vec3 A=.5*(min(texture2D(t,v-g/6.).rgb,vec3(8.))+min(texture2D(t,v+g/6.).rgb,vec3(8.))),B=A*.5+.25*(min(texture2D(t,v-g*.5).rgb,vec3(8.))+min(texture2D(t,v+g*.5).rgb,vec3(8.)));float l=lu(B);c=l<lo||l>hi?A:B;eg=true;}}
  if(!eg){vec3 a=min(texture2D(t,v+vec2(0.,px.y)).rgb,vec3(4.)),b1=min(texture2D(t,v-vec2(0.,px.y)).rgb,vec3(4.)),d=min(texture2D(t,v+vec2(px.x,0.)).rgb,vec3(4.)),f=min(texture2D(t,v-vec2(px.x,0.)).rgb,vec3(4.));vec3 mn=min(min(a,b1),min(d,f)),mx=max(max(a,b1),max(d,f));vec3 z=min(c,vec3(4.)),h=clamp(z+(z-(a+b1+d+f)*.25)*.55,min(mn,z),max(mx,z));if(max(c.r,max(c.g,c.b))<4.)c=h;}
  if(aoK>0.){float o=texture2D(ao,v).r;c*=mix(vec3(1.),mix(shT*.55,vec3(1.),o),aoK*(1.-smoothstep(1.1,2.6,max(c.r,max(c.g,c.b)))));}
  if(dofK>0.){vec4 d=texture2D(dof,v);c=mix(c,d.rgb,max(smoothstep(.35,1.25,coc(lz(v),v)),smoothstep(0.,.45,d.a)));}
  if(speed>.02){vec3 s=c;float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+fract(T)*61.,vec2(.06711056,.00583715))));vec2 u=q*speed*.019*smoothstep(.02,.3,e);for(int i=0;i<6;i++)s+=min(texture2D(t,v-u*(float(i)+j)*.8).rgb,vec3(6.));c=s/7.;}
  if(uChroma>.002){vec2 u=q*e*uChroma;c.r=mix(c.r,min(texture2D(t,v-u).r,6.),.85);c.b=mix(c.b,min(texture2D(t,v+u).b,6.),.85);}
  c+=texture2D(b,v).rgb*.34;if(sv>.01){vec2 d=(sp-v)/13.;vec2 p=v+d*r(gl_FragCoord.xy+T);vec3 g=vec3(0.);float w=1.;for(int i=0;i<12;i++){if(float(i)>=taps)break;g+=min(texture2D(b,p).rgb,vec3(3.))*w;w*=.88;p+=d;}c+=g*(.144/taps)*sv;}
  /* in a great moment the light is held back: it keeps its colour and the armour inside it keeps its shape, where it would have burnt a white hole */
  if(uDim>.002){float m=max(c.r,max(c.g,c.b));c*=1./(1.+uDim*KNEE*max(m-.9,0.));}
  c*=expo*(1.-e*.42);
  /* the house lights go down: whatever stands well behind the two of them is left a quarter of its light, the ring they stand in keeps its own */
  if(uDim>.002){float z=lz(v),bk=max(smoothstep(uZf+26.,uZf+130.,z),.55*smoothstep(.06,.4,e));c*=mix(1.,.25,uDim*bk);}
  // contrast is pulled in stops around middle grey; then cool shadows, warm lights
  c=exp2((log2(max(c,vec3(1e-4)))+2.474)*con-2.474);float l0=dot(c,vec3(.2126,.7152,.0722));c*=mix(shT,hiT,smoothstep(-4.2,.6,log2(l0+1e-4)));c=tone(roll(c*1.35));float l=dot(c,vec3(.2126,.7152,.0722));float ch=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=max(vec3(0.),mix(vec3(l),c,sat-.22*smoothstep(.45,.9,ch)));
  c=mix(c,vec3(l*1.1,l*.12,l*.08),hurt*smoothstep(.06,.42,e)*.9);
  // a great moment: the picture is pulled apart in contrast and wet ink runs in from its edge, coloured only where it is thin
  if(uImpact>.002){vec2 w=vec2(q.x*asp,q.y);float R=length(w)*2./length(vec2(asp,1.));vec2 h=w/max(length(w),1e-3);float n1=texture2D(nz,h*.31+vec2(R*.06,.17),1.).r*.62+texture2D(nz,h*.93+vec2(.4,R*.11),1.).g*.38;
   float m1=smoothstep(.5,1.06,R+(n1-.5)*.95)*uImpact,rm=smoothstep(.02,.42,m1)*(1.-smoothstep(.42,.95,m1));c=clamp((c-.16)*(1.+.42*uImpact)+.16,0.,1.);c=mix(c,vec3(.005,.004,.007),m1*.80);c+=uInkC*rm*.13*uImpact;}
  c=mix(c,fc,flash);c=pow(c,vec3(1./2.2));{float g=r(floor(gl_FragCoord.xy)*.017+floor(T*24.)*.0713)+r(floor(gl_FragCoord.xy)*.013+floor(T*24.)*.0371+3.1)-1.;c+=g*.013*(1.-smoothstep(.15,1.,l)*.7);}
  if(fade<1.){vec2 u=v*vec2(asp,1.);vec2 w=vec2(texture2D(nz,u*.13+vec2(T*.011,0.),4.).r,texture2D(nz,u*.13+vec2(.4,-T*.009),4.).g)-.5;float n=clamp((texture2D(nz,u*.17+w*.22+vec2(T*.021,-T*.008),4.).r*.65+texture2D(nz,u*.39-w*.3-vec2(T*.034,T*.013),3.5).g*.35-.5)*1.7+.5+(.5-v.y)*-.22,0.,1.),k=smoothstep(n*.6,n*.6+.4,1.-fade);c=mix(c,mist*(.74+.3*n+.2*v.y)*(1.-e*.5)+(r(gl_FragCoord.xy)-.5)*.012,k);}if(box>0.&&abs(q.y)>.5-box)c=vec3(0.);gl_FragColor=vec4(c,1.);}`,
  { dep: pAO.uniforms.dep, nf: pAO.uniforms.nf, foc: FOC, edg: EDG, dof: { value: null }, dofK: { value: 0 }, ao: { value: null }, aoK: { value: 0 }, fx: { value: PHONE ? 1 : 0 }, con: { value: 1.1 }, shT: { value: V(1, 1, 1) }, hiT: { value: V(1, 1, 1) }, taps: { value: 12 }, px: { value: new THREE.Vector2() }, t: { value: null }, b: { value: null }, sp: { value: new THREE.Vector2() }, sv: { value: 0 }, T: { value: 0 }, hurt: { value: 0 }, speed: { value: 0 }, expo: { value: 1 }, fade: { value: 1 }, sat: { value: 1.08 }, asp: { value: 1 }, box: { value: 0 }, flash: { value: 0 }, fc: { value: new THREE.Color(1, 1, 1) }, mist: { value: new THREE.Vector3(.3, .33, .36) }, nz: U.uNoise, uW: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uImpact: { value: 0 }, uChroma: { value: 0 }, uDim: { value: 0 }, uZf: { value: 100 }, uInkC: { value: new THREE.Vector3(1, .2, .1) } });
const IMP = { k: 0, t: 0, T: .35 };
/** c: colour of the edge, k: how hard 0..1, T: gone after this many seconds. A weaker one never cuts a stronger one short */
export function impactPost(c, k, T = .35) { const u = pFin.uniforms; if (k < u.uImpact.value * .9) return; IMP.k = Math.min(1, k) * (.45 + .55 * cfg.flash); IMP.t = IMP.T = clamp(T, .2, .5); u.uInkC.value.set(c[0], c[1], c[2]); u.uImpact.value = IMP.k; }
/** on the wall clock, so that slow motion does not hold the ink on the picture */
export function impactStep(dt) { const u = pFin.uniforms; if (IMP.t <= 0) { u.uImpact.value = u.uChroma.value = 0; return; } IMP.t -= dt; const q = Math.max(0, IMP.t / IMP.T), e = q * q * (3 - 2 * q); u.uImpact.value = IMP.k * e; u.uChroma.value = IMP.k * e * IMPACT.chroma; }
/** 震波：空氣被打彎的一圈。bend 彎多少（畫面高度的幾分之幾）, reach 擴散到多大, time 幾秒 */
export const SHOCK = { bend: .034, reach: .42, time: .34 };
const SW3 = [0, 1, 2].map(() => ({ p: V(), t: -9, k: 0 })); let swi = 0; const swp = V();
/** k 0..1 */
export const shock = (p, k) => { const s = SW3[swi = (swi + 1) % 3]; s.p.copy(p); s.t = U.uT.value; s.k = Math.min(1, k); };
const shockStep = () => { const L = pFin.uniforms.uW.value; for (let i = 0; i < 3; i++) { const s = SW3[i], h = (U.uT.value - s.t) / (SHOCK.time * (.7 + .5 * s.k)), w = L[i]; if (h < 0 || h >= 1) { w.w = 0; continue; } swp.copy(s.p).project(camera); if (swp.z > 1) { w.w = 0; continue; } const g = 1 - (1 - h) ** 3; w.set(swp.x * .5 + .5, swp.y * .5 + .5, SHOCK.reach * (.35 + .65 * s.k) * g, SHOCK.bend * s.k * (1 - h) ** 1.5 * (cfg.shake ? 1 : .5)); } };
/** 後處理墨色強度: 色散最大位移 */
export const IMPACT = { chroma: .075 };
export const post = Object.fromEntries(['hurt', 'speed', 'expo', 'fade', 'sat', 'box', 'flash', 'mist', 'uDim'].map(k => [k, pFin.uniforms[k]]));
let main, refl, aoA, aoB, dofA, dofB, chain = [], W = 0, H = 0, SW = 0, SH = 0;
/** k: share of full resolution, never under .86: a soft picture is worse than a slower one */
export const dyn = { ao: 1, k: 1, sh: 1, part: 1, taps: 1, aa: 4, mir: 1, step: 0 };
export function resize(force) {
  const w = view.w, h = view.h, dp = devicePixelRatio || 1; let d = dp > 1.5 ? Math.min(dp, q().hi) : q().lo * dp; d *= Math.min(1, Math.sqrt(q().cap * 1e6 / (w * h * d * d))) * dyn.k; const x = Math.max(2, w * d | 0), y = Math.max(2, h * d | 0); if (!force && x === W && y === H) return; W = x; H = y;
  const o2 = Math.max(d, Math.min(dp, PHONE ? 2.4 : 2)) /* the last pass is paid for by the screen pixel, so it gives way too */ , k2 = Math.min(1, Math.sqrt(3.2e6 / (w * h * o2 * o2))); SW = Math.max(W, w * o2 * k2 | 0); SH = Math.max(H, h * o2 * k2 | 0); renderer.setPixelRatio(1); if (canvas.width !== SW || canvas.height !== SH) renderer.setSize(SW, SH, false); camera.aspect = pFin.uniforms.asp.value = w / h; camera.updateProjectionMatrix(); main?.depthTexture?.dispose(); main?.dispose(); aoA?.dispose(); aoB?.dispose(); dofA?.dispose(); dofB?.dispose(); refl?.dispose(); chain.forEach(c => c.forEach(r => r.dispose())); const o = { type: THREE.HalfFloatType, depthBuffer: false }, h1 = { ...HDR, depthBuffer: false };
  main = new THREE.WebGLRenderTarget(W, H, { ...HDR, samples: Math.min(q().msaa, dyn.aa), depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); aoA = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { depthBuffer: false }); aoB = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { depthBuffer: false }); dofA = new THREE.WebGLRenderTarget(W >> 1, H >> 1, o); dofB = new THREE.WebGLRenderTarget(W >> 1, H >> 1, o); pCoc.uniforms.px.value.set(1 / W, 1 / H); pDof.uniforms.px.value.set(2 / W, 2 / H); pAO.uniforms.px.value.set(2 / W, 2 / H); const rk = PHONE ? 1 / 3 : .5; /* ripples blur it anyway */ refl = new THREE.WebGLRenderTarget(W * rk | 0, H * rk | 0, { ...HDR }); U.uRef.value = refl.texture; mirrored = false; chain = []; for (let i = 1; i < 7; i++) { const a = Math.max(2, W >> i), b = Math.max(2, H >> i); chain.push([new THREE.WebGLRenderTarget(a, b, h1), new THREE.WebGLRenderTarget(a, b, h1)]); }
}
// ---------- the lake is a mirror: whatever lives on layer 1 is drawn once more, upside down, at half size
const mc = new THREE.PerspectiveCamera(), mt = V(), mu = V(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); mc.layers.set(1); let rip = 0;
export const ripple = (x, z, a = 1) => U.uRip.value[rip++ & 3].set(x, z, U.uT.value, a);
let mt0 = 0;
function mirror() {
  if (U.uWet.value < .01 || stage.solo || dyn.mir > 1 && ++mt0 % dyn.mir) return; const hide = key.visible; camera.getWorldDirection(mt); mu.set(0, 1, 0).applyQuaternion(camera.quaternion); mc.position.copy(camera.position); mc.position.y *= -1; mt.y *= -1; mu.y *= -1; mc.up.copy(mu); mc.lookAt(mt.add(mc.position)); mc.projectionMatrix.copy(camera.projectionMatrix); mc.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mc.updateMatrixWorld();
  U.uRefM.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse); const sy = sky.position.y, au = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false; U.uRef.value = null; renderer.setRenderTarget(refl); renderer.clear(); renderer.render(scene, mc); U.uRef.value = refl.texture; renderer.shadowMap.autoUpdate = au; renderer.shadowMap.needsUpdate = nu;
}
const blit = (m, to) => { fsq.material = m; renderer.setRenderTarget(to); renderer.render(ps, pc); };
const sv = V(); let tick = 0, mirrored = false;
/** builds every shader in the scene now, hidden effects included, so none is first built in the middle of a fight; the key of a program depends on the target, hence the HDR one is bound */
export const warmTarget = () => { resize(); renderer.setRenderTarget(main); renderer.render(scene, camera); renderer.setRenderTarget(null); };
/** solo: only the bodies are on stage, there is no lake to mirror them */
export const stage = { solo: false };
/** after a lost context: what was painted on the card itself (the grain of the steel, the light the metal mirrors) is gone and has to be painted again; the rest three.js sends up by itself */
export const revive = () => { makeDetail(); setBiome(Object.keys(BIOME).find(k => BIOME[k] === biome)); renderer.shadowMap.needsUpdate = true; resize(true); };
export const warm = () => { resize(); renderer.setRenderTarget(main); renderer.compile(scene, camera); renderer.setRenderTarget(null); };
export function render() {
  resize(); renderer.info.reset(); if (cfg.quality === 0 || dyn.step > 0 || PHONE) { renderer.shadowMap.autoUpdate = false; if (++tick & 1) renderer.shadowMap.needsUpdate = true; } else renderer.shadowMap.autoUpdate = true; skyMat.uniforms.uFlash.value *= .9; camera.getWorldDirection(mt); key.target.position.copy(camera.position).add(mt); key.position.copy(camera.position).add(mu.set(-.78, .62, -.62).applyQuaternion(camera.quaternion)); key.updateMatrixWorld(); key.target.updateMatrixWorld(); /* shadows and the reflection take turns: each carries the matrix it was drawn with, so neither slips when the lens moves */ if (renderer.shadowMap.autoUpdate || !(tick & 1) || !mirrored) { mirror(); mirrored = true; } renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
  let src = main.texture, w = W, h = H; for (let i = 0; i < chain.length; i++) { pDown.uniforms.t.value = src; pDown.uniforms.px.value.set(1 / w, 1 / h); pDown.uniforms.first.value = i ? 0 : 1; blit(pDown, chain[i][0]); src = chain[i][0].texture; w = chain[i][0].width; h = chain[i][0].height; }
  for (let i = chain.length - 2; i >= 0; i--) { pUp.uniforms.t.value = src; pUp.uniforms.b.value = chain[i][0].texture; pUp.uniforms.px.value.set(1 / w, 1 / h); blit(pUp, chain[i][1]); src = chain[i][1].texture; w = chain[i][1].width; h = chain[i][1].height; }
  pAO.uniforms.dep.value = main.depthTexture; pAO.uniforms.nf.value.set(camera.near, camera.far);
  /* open the lens only where it would show, and give it up with the light shafts when the frame rate falls */ const A = optics.A * (H >> 1), R = A * 1.25 + optics.edge * (H >> 1), dk = optics.on && cfg.quality > 0 && dyn.taps >= .4 && A > (PHONE ? 1.6 : .35); /* on a phone only when it is wide open: portraits, menus, supers */ if (dk) { const o = optics; FOC.value.set(o.zf, o.band, A, 1 / R); EDG.value = o.edge * (H >> 1); pCoc.uniforms.t.value = main.texture; blit(pCoc, dofA); pDof.uniforms.t.value = dofA.texture; pDof.uniforms.R.value = R; pDof.uniforms.taps.value = Math.round((PHONE ? 12 : 18) * (.5 + .5 * dyn.taps)); blit(pDof, dofB); }
  pFin.uniforms.dofK.value = dk ? 1 : 0; pFin.uniforms.dof.value = dofB.texture;
  const at = Math.round((cfg.quality ? PHONE ? 8 : 12 : 6) * dyn.ao), aw = at > 1; if (aw) { const a = pAO.uniforms, e = camera.projectionMatrix.elements; a.pj.value.set(1 / e[0], 1 / e[5]); a.taps.value = at; blit(pAO, aoA); pAOb.uniforms.t.value = aoA.texture; blit(pAOb, aoB); }
  const f = pFin.uniforms; f.ao.value = aoB.texture; f.aoK.value = aw ? .8 : 0; f.t.value = main.texture; f.px.value.set(1 / W, 1 / H); f.b.value = src; f.T.value = U.uT.value % 97; sv.copy(U.uSunD.value).multiplyScalar(1000).add(camera.position).project(camera); const inF = sv.z < 1 ? smooth(1.5, .7, Math.max(Math.abs(sv.x), Math.abs(sv.y))) : 0; f.sp.value.set(sv.x * .5 + .5, sv.y * .5 + .5); f.taps.value = Math.round(12 * dyn.taps); f.sv.value = dyn.taps < .4 ? 0 : inF; const fl = f.flash.value; f.flash.value = fl * cfg.flash; f.uZf.value = optics.zf; shockStep(); blit(pFin, null); f.flash.value = fl;
}
export const flashSky = k => skyMat.uniforms.uFlash.value = k * cfg.flash;
