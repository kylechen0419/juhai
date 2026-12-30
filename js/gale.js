// 流體特效：刀弧、噴流、火柱、冰晶、水花、閃電、裂地。畫面都是事先模擬好的流體（blender/gale.py, gust.py, ice_water.py），
// 圖裡存的不是顏色而是「多厚、多熱、受光多少」，所以同一段模擬在每台機甲身上燒出自己的顏色。全部一次繪製。
import { THREE, V, U, scene, rand, sun, hemi, clamp } from './core.js';
/** 種類 */
export const ARC = 0, JET = 1, COL = 2, ICE = 3, WATER = 4, BOLT = 5, CRACK = 6;
/** 十二台的物質：soot 冷掉的煙, mid 主色, hot 高溫色, core 最熱的中心；gem 打中時額外迸出的東西（冰/水/電）
 *  數字是線性亮度，超過 1 的部分會發光 */
export const MATTER = {
  sun:     { soot: [.10, .06, .03], mid: [2.6, .62, .05],  hot: [4.6, 2.3, .42], core: [6, 5, 3.2] },
  bone:    { soot: [.16, .15, .14], mid: [1.5, .10, .08],  hot: [3.6, 1.5, 1.1], core: [5, 4.4, 3.8] },
  dragon:  { soot: [.02, .09, .06], mid: [.03, 1.5, .55],  hot: [.5, 3.8, 1.7],  core: [3.4, 5.4, 3.6] },
  king:    { soot: [.05, .01, .015], mid: [2.0, .03, .05], hot: [4.4, .62, .22], core: [5.6, 3.4, 2.2] },
  flame:   { soot: [.05, .04, .035], mid: [2.5, .36, .03], hot: [4.6, 1.6, .16], core: [6, 4.4, 1.8] },
  lion:    { soot: [.30, .42, .55], mid: [.10, .62, 1.9],  hot: [1.0, 2.6, 4.4], core: [4.4, 5.4, 6], gem: ICE },
  moth:    { soot: [.05, .05, .16], mid: [.28, .80, 2.7],  hot: [1.1, 2.9, 5.0],  core: [4, 5.4, 6], gem: BOLT },
  mount:   { soot: [.26, .19, .11], mid: [1.7, .72, .05],  hot: [3.8, 2.2, .30], core: [5.4, 4.6, 2.2] },
  abyss:   { soot: [.03, .14, .16], mid: [.02, .85, .95],  hot: [.4, 2.8, 2.8],  core: [3.4, 5.2, 5.2], gem: WATER },
  sakura:  { soot: [.22, .08, .12], mid: [2.3, .16, .62],  hot: [4.4, 1.2, 2.0], core: [6, 4.4, 5] },
  phoenix: { soot: [.10, .03, .02], mid: [2.9, .20, .03],  hot: [5, 1.9, .22],   core: [6.4, 5, 2.2] },
  asura:   { soot: [.05, .02, .10], mid: [.62, .08, 2.1],  hot: [2.2, .82, 4.6], core: [5, 4, 6.4] },
};
const NAMES = Object.keys(MATTER), EL = Object.fromEntries(NAMES.map((n, i) => [n, i])), tab = k => `vec3[12](${NAMES.map(n => `vec3(${MATTER[n][k].map(x => x.toFixed(3)).join(',')})`).join(',')})`;
/** 溫度 h (0..1) 換成顏色；e 是第幾台 */
export const PAL = `varying vec3 eS,eM,eH,eC;void pal(int e){eS=${tab('soot')}[e];eM=${tab('mid')}[e];eH=${tab('hot')}[e];eC=${tab('core')}[e];}`; // 頂點端：每張圖只查一次表
export const RAMP = 'varying vec3 eS,eM,eH,eC;vec3 ramp(float h){return mix(mix(eM*smoothstep(.02,.34,h),eH,smoothstep(.30,.72,h)),eC,smoothstep(.74,.98,h));}';
export const elem = n => EL[n] ?? 4;
/** 整體強度：glow 發光, soot 煙的濃度, hide 最多遮住多少背後的東西（越小越看得到機甲） */
export const GALE = { glow: 1, soot: .55, hide: .55 };
const N = 72, S = 20, A = new Float32Array(N * S).fill(-99), uC = { value: 0 }, buf = new THREE.InstancedInterleavedBuffer(A, S); buf.setUsage(THREE.DynamicDrawUsage);
const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); ['iP', 'iV', 'iS', 'iX', 'iY'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); geo.instanceCount = N;
export const gTex = { arc: { value: null } };
const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: 2, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { uC, uNoise: U.uNoise, tA: gTex.arc, tG: { value: null }, tM: { value: null }, uL: { value: new THREE.Color() } },
  /* iP 位置, 出生  iV 方向與速度, 壽命  iS 半寬, 半高, 長大幾倍, 濃度  iX 種類, 傾斜, 哪一台, 熱度  iY 阻力, 起始格, 亂數, 往鏡頭拉近 */
  vertexShader: `attribute vec4 iP,iV,iS,iX,iY;uniform float uC;varying vec2 v;varying vec4 k,q;varying float y;${PAL}void main(){float t=uC-iP.w,h=t/iV.w;if(h<0.||h>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   pal(int(iX.z+.5));float K=iX.x,g=1.-(1.-h)*(1.-h),z=mix(1.,iS.z,g),d=max(iY.x,.01);vec2 p=position.xy;v=p*.5+.5;k=vec4(K,h,iX.z,iX.w);q=vec4(iS.w,iY.y,iY.z,0.);vec3 o=iP.xyz+iV.xyz*(1.-exp(-d*t))/d;y=9.;
   if(K>5.5){float s=sin(iX.y),e=cos(iX.y);gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+vec3(p.x*e-p.y*s,0.,p.x*s+p.y*e)*vec3(iS.x,1.,iS.y),1.);return;}
   vec3 w=(viewMatrix*vec4(iV.xyz,0.)).xyz;float sg=w.x<0.?-1.:1.,r=iX.y;vec2 l=p*vec2(iS.x,iS.y)*z;
   if(K>.5&&K<1.5||K>4.5){l.x+=iS.x*z*.9;if(K<4.5&&iY.z>.5)l.y=-l.y;r+=length(w.xy)>1e-3?atan(w.y,w.x):0.;sg=1.;}else if(K>1.5)l.y+=iS.y*z*(K>2.5&&K<3.5?.84:.92);
   float s=sin(r),e=cos(r);l=mat2(e,s,-s,e)*l;if(K<1.5||K>1.5&&iY.z<.5)l.x*=K<.5?sg:1.;else if(K>1.5&&K<4.5)l.x=-l.x;
   vec4 m=viewMatrix*vec4(o,1.);m.xy+=l;y=(o.y+l.x*viewMatrix[1][0]+l.y*viewMatrix[1][1])/5.;float L=length(m.xyz);m.xyz*=max(.5,1.-min(iY.w,L*.4)/L);gl_Position=projectionMatrix*m;}`,
  fragmentShader: `uniform sampler2D tA,tG,tM,uNoise;uniform vec3 uL;varying vec2 v;varying vec4 k,q;varying float y;${RAMP}
   vec3 pic(float f,vec2 dx,vec2 dy){float K=k.x;vec2 p=clamp(v,.008,.992);vec2 n=vec2(4.);if(K>1.5&&K<2.5)n=vec2(8.,2.);vec2 c=vec2(mod(f,n.x),n.y-1.-floor(f/n.x)),g=(c+p)/n,a=1./n;
    if(K<.5)return textureGrad(tA,g,dx*a,dy*a).rgb;vec2 h=vec2(1.,.5),o=vec2(0.);if(K<1.5)return textureGrad(tG,g*h+vec2(0.,.5),dx*a*h,dy*a*h).rgb;if(K<2.5)return textureGrad(tG,g*h,dx*a*h,dy*a*h).rgb;
    h=vec2(.5);if(K<3.5)o=vec2(0.,.5);else if(K<4.5)o=vec2(.5,.5);else if(K<5.5)o=vec2(0.);else{o=vec2(.5,0.);vec2 j=vec2(mod(floor(q.z*4.),2.),floor(q.z*2.));g=(j+p)*.5;a=vec2(.5);}return textureGrad(tM,g*h+o,dx*a*h,dy*a*h).rgb;}
   void main(){float K=k.x,h=k.y;vec2 dx=dFdx(v),dy=dFdy(v);vec3 c;
    if(K>4.5&&K<5.5){float f=floor(q.z*2.)*8.+min(7.,floor(h*8.));c=pic(f,dx,dy);float fl=(1.-h*h)*q.x;gl_FragColor=vec4((ramp(.55)*c.r*.9+ramp(1.)*c.g*1.3)*fl*k.w,c.g*.3*fl);return;}
    if(K>5.5){c=pic(0.,dx,dy);float cool=exp(-h*5.),f=smoothstep(0.,.03,h)*(1.-smoothstep(.55,1.,h));float a=c.r*f*q.x;vec3 r=ramp(clamp(c.g*(.25+.95*cool),0.,1.))*c.g*(cool*1.25+.10*(1.-h))*k.w;gl_FragColor=vec4((eS*.10*c.b*a+r*f)*q.x,a*.8);return;}
    float f=q.y+h*(15.-q.y),i=floor(f);c=mix(pic(i,dx,dy),pic(min(15.,i+1.),dx,dy),f-i);if(K>.5&&K<2.5){/* 用細碎的雜訊去咬邊緣，火舌才會銳利，不是一團霧 */vec2 u=v*(K<1.5?vec2(2.2,1.1):vec2(1.1,2.2))+q.z*7.;float n=texture2D(uNoise,u*.9-(K<1.5?vec2(h*.9,0.):vec2(0.,h*.9))).r*.6+texture2D(uNoise,u*2.3-(K<1.5?vec2(h*1.6,0.):vec2(0.,h*1.6))).g*.4;n=clamp((n-.5)*2.+.5,0.,1.);float b=n*(.24+.62*h);c.g=clamp((c.g-b*.8)/(1.-b*.55),0.,1.);c.r=smoothstep(b*.45,b*.45+.55,c.r);}
    float a=c.r*q.x*smoothstep(0.,1.,y)*(1.-smoothstep(.86,1.,h));if(K>3.5)a*=smoothstep(.04,.2,v.y)*smoothstep(0.,.07,v.x)*smoothstep(1.,.93,v.x)*(1.-smoothstep(.45,1.,h));if(a<.004)discard;
    if(K>2.5){/* 冰與水：真的光線算出來的明暗，只染上顏色 */vec3 w=K<3.5?mix(vec3(.03,.13,.34),vec3(.42,.72,1.),smoothstep(.25,.95,c.b)):mix(vec3(.006,.13,.17),vec3(.46,.86,.92),smoothstep(.22,.95,c.b));vec3 o=w*(.3+uL*.7)*(.25+.75*c.b)+vec3(1.,1.1,1.2)*pow(c.g,4.)*2.2*k.w;float s=a*(K<3.5?.42+.4*c.b:.22+.42*c.b);gl_FragColor=vec4(o*s*1.25,s);return;}
    float t=c.g*(1.-.35*h);/* 火有自己的影子：背光的一面暗下去，翻滾的形狀才看得出來 */if(K>.5)t*=mix(.42,1.12,smoothstep(.12,.72,c.b));vec3 fire=ramp(clamp(t*1.06,0.,1.))*t*k.w,sm=eS*(.25+c.b*1.5)*uL;float s=a*(1.-.75*t);gl_FragColor=vec4(fire*sqrt(a)*${GALE.glow.toFixed(2)}*q.x+sm*s*${GALE.soot.toFixed(2)},min(${GALE.hide.toFixed(2)},s*${GALE.soot.toFixed(2)}+t*a*.4));}`,
});
const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; scene.add(mesh); let at = 0, end = -1; const NO = V(0, 0, 0);
export const setGale = t => { gTex.arc.value = t.arc; mat.uniforms.tG.value = t.gust; mat.uniforms.tM.value = t.matter; };
/** p 位置, kind 種類, w h 半寬半高（公尺）, T 幾秒, name 哪一台。d 方向（決定左右與噴流朝向）, r 傾斜, grow 長大幾倍, a 濃度, heat 亮度, f 從第幾格開始, near 往鏡頭拉近幾公尺 */
export function gale(p, kind, w, h, T, name, { d = NO, v = 0, r = 0, grow = 1.12, a = 1, heat = 1, drag = 3, f = 0, near = 24 } = {}) {
  const o = at * S; at = (at + 1) % N; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = uC.value; const s = v || .01; A[o + 4] = d.x * s; A[o + 5] = d.y * s; A[o + 6] = d.z * s; A[o + 7] = T; A[o + 8] = w; A[o + 9] = h; A[o + 10] = grow; A[o + 11] = a; A[o + 12] = kind; A[o + 13] = r; A[o + 14] = elem(name); A[o + 15] = heat; A[o + 16] = drag; A[o + 17] = f; A[o + 18] = Math.random() * .999; A[o + 19] = near;
  buf.needsUpdate = true; mesh.visible = true; end = Math.max(end, uC.value + T);
}
export const galeStep = dt => { uC.value += dt; if (mesh.visible && uC.value > end) mesh.visible = false; if (!mesh.visible) return; const u = mat.uniforms.uL.value; u.copy(hemi.color).multiplyScalar(hemi.intensity * .5); u.r += sun.color.r * .34; u.g += sun.color.g * .33; u.b += sun.color.b * .32; };
export const galeClear = () => { A.fill(-99); buf.needsUpdate = true; end = -1; mesh.visible = false; };

// ---------- 命中：每台打出來的東西不一樣
const q = V(), u = V();
/** p 接觸點, d 打過去的方向, k 力道 0..1, name 誰打的 */
export function smite(p, d, k, name) {
  const M = MATTER[name]; if (!M) return; const z = 15 + 25 * k; u.copy(d).normalize(); q.copy(p).addScaledVector(u, -z * .3);
  gale(q, JET, z * 1.35, z * .68, .34 + .2 * k, name, { d: u, v: 24, heat: 1.1, near: 30 }); if (k > .55) { gale(p, JET, z * .8, z * .5, .3 + .12 * k, name, { d: u, r: 2.5, v: 8, a: .85, near: 26 }); gale(p, JET, z * .8, z * .5, .32 + .12 * k, name, { d: u, r: -2.2, v: 8, a: .85, near: 26 }); }
  if (M.gem === BOLT) { const n = 2 + (k * 4 | 0); for (let i = 0; i < n; i++) gale(p, BOLT, z * rand(.55, 1.05), z * rand(.55, 1.05), rand(.14, .3), name, { d: u, r: (i / n - .5) * 5.2 + rand(-.4, .4), heat: 1.2, near: 30 }); }
  else if (M.gem === ICE && k > .3) gale(q.copy(p).setY(p.y - z * .35), ICE, z * .72, z * .72, .42 + .14 * k, name, { d: u, r: rand(-.5, .5), grow: 1.1, near: 24, f: 2 });
  else if (M.gem === WATER && k > .3) gale(q.copy(p).setY(p.y - z * .7), WATER, z * 1.05, z * 1.05, .6 + .15 * k, name, { d: u, near: 28 });
}
