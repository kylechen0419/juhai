// 每台機甲打中人時留下的「筆跡」：不看是誰，只看這一下就知道是誰打的。都很短（十分之二秒內），畫在接觸點上，不蓋住兩台機甲。
// Everything here is drawn in the plane of the picture: the fight runs along z, the lens looks down x.
import { V, rand, TAU, biome } from './core.js';
import { trace, arc, debris, dust, ring, puff, spark } from './fx.js';
const AT = V();
const a = V(), b = V(), v = V(), O = { life: .4, s0: 1, s1: 4, c: [1, 1, 1], a: .7, add: 0, em: 0, d: 3, g: 0, leaf: 0 };
/** a straight stroke through p: angle in the picture, length to each side, width, colour, seconds, slid along itself by k */
const line = (p, an, l0, l1, w, c, T, dz = 0, dy = 0) => { const y = Math.sin(an), z = Math.cos(an), L = l0 + l1; /* thin at both ends, like a thing drawn with a blade */ for (let i = 0; i < 5; i++) { const s = -l0 + L * CUT[i], e = -l0 + L * CUT[i + 1]; a.set(p.x + 2, p.y + dy + y * s, p.z + dz + z * s); b.set(p.x + 2, p.y + dy + y * e, p.z + dz + z * e); trace(a, b, w * WID[i], c, T * 1.35 * (.8 + .1 * WID[i])); } }, CUT = [0, .16, .34, .66, .84, 1], WID = [.16, .42, .8, .42, .16];
/** part of a circle in the picture, as short straight lengths */
const bow = (p, r, from, to, w, c, T, n = 7) => { for (let i = 0; i < n; i++) { const t = from + (to - from) * i / n, u = from + (to - from) * (i + 1) / n, k = Math.sin((i + .5) / n * Math.PI); a.set(p.x + 2, p.y + Math.sin(t) * r, p.z + Math.cos(t) * r); b.set(p.x + 2, p.y + Math.sin(u) * r, p.z + Math.cos(u) * r); trace(a, b, w * (.35 + k), c, T); } };
const bit = (p, vx, vy, vz, life, s0, s1, c, al, em, d, g, leaf = 0) => { O.life = life; O.s0 = s0; O.s1 = s1; O.c = c; O.a = al; O.add = O.em = em; O.d = d; O.g = g; O.leaf = leaf; v.set(vx, vy, vz); puff(p, v, O); };
const C = { gold: [1.5, 1.05, .45], hot: [1.6, 1.3, .9], bone: [1.2, 1.1, .95], jade: [.35, 1.6, .95], red: [1.8, .16, .1], ember: [1.7, .6, .12], ice: [.75, 1.2, 1.7], volt: [.6, .95, 1.8], stone: [1.5, 1.15, .5], sea: [.3, 1.3, 1.4], rose: [1.8, .35, .55], fire: [1.8, .8, .16], violet: [1.1, .45, 1.8], foam: [.75, 1, 1.05], petal: [1.25, .42, .62] };
/** d: which way the blow goes along z (+1 / -1), k: how hard, 0..1.2 */
const M = {
  // 天曉丸：一道光從背後穿出去
  sun(p, d, k) { line(p, 0, d > 0 ? 14 : 62 * k, d > 0 ? 62 * k : 14, 1.7 * k, C.hot, .11); line(p, .05 * d, d > 0 ? 6 : 84 * k, d > 0 ? 84 * k : 6, 1, C.gold, .17); for (let i = -1; i < 2; i += 2) line(p, (d > 0 ? 0 : Math.PI) + i * .5, 0, 26 * k, .9, C.gold, .1); },
  // 骸武者：一塊一塊崩下來，腳下揚起灰
  bone(p, d, k, f, o) { line(p, Math.PI / 2 - .3 * d, 20 * k, 34 * k, 1.5 * k, C.bone, .08); debris(p, 7 + 6 * k, 58, 17, .95); for (let i = 0; i < 4; i++) bit(p, rand(-14, 14), rand(-10, 20), d * rand(0, 50), rand(.4, .7), 4, 15 * k, [.55, .5, .45], .4, 0, 3, 0); a.set(o.p.x, o.p.y + 2, o.p.z); dust(a, 20 * k, 6, biome.dust, .2); },
  // 辰風：兩道細光交叉，一快一慢
  dragon(p, d, k) { line(p, .62 * d, 34 * k, 40 * k, 1.15, C.jade, .11); line(p, -.7 * d, 26 * k, 32 * k, .8, C.jade, .17, 3 * d); },
  // 黑御影：一刀紅黑長痕，只有一道
  king(p, d, k) { line(p, -.52 * d, 58 * k, 66 * k, 2.3, C.red, .15); line(p, -.52 * d, 50 * k, 74 * k, .8, [1.6, 1.2, 1.1], .09); },
  // 焰童子：鋸齒磨鋼，火花貼著一個方向狂噴
  flame(p, d, k) { for (let i = 0; i < 12 * k; i++) { const s = rand(70, 210); a.set(rand(-20, 20), s * rand(.75, 1.05), -d * s * rand(.35, .7)); b.copy(p).addScaledVector(a, .02); spark(b, 1, 24, C.ember, a.multiplyScalar(.045)); } for (let i = 0; i < 3; i++) bit(p, rand(-12, 12), rand(20, 50), -d * rand(10, 40), rand(.22, .4), 3, 11 * k, [6, 1.9, .3], .5, 1, 3, -20); },
  // 雪獅子：三道平行爪痕，結霜
  lion(p, d, k) { for (let i = -1; i < 2; i++) line(p, -.95 * d, 22 * k, 26 * k, 1.5 - .3 * Math.abs(i), C.ice, .13 + .02 * i, i * 9); for (let i = 0; i < 5; i++) bit(p, rand(-14, 14), rand(-10, 26), d * rand(0, 40), rand(.35, .6), 2, 10 * k, [.75, .9, 1], .4, 0, 3, -6); },
  // 朧月：一彎新月，加一截跳電
  moth(p, d, k) { bow(p, 27 * k, d > 0 ? -1.15 : Math.PI + 1.15, d > 0 ? 1.15 : Math.PI - 1.15, 1.9, C.volt, .14); for (let i = 0; i < 2; i++) { a.copy(p); b.set(p.x + 3, p.y + rand(-26, 26), p.z + rand(-22, 22)); arc(a, b, 1); } },
  // 不動山：一圈鈍震，地面跟著跳
  mount(p, d, k, f, o) { for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + rand(-.25, .25), r = rand(17, 24) * k; a.set(p.x + 2, p.y + Math.sin(t) * r, p.z + Math.cos(t) * r); b.set(p.x + 2, p.y + Math.sin(t) * r * 1.5, p.z + Math.cos(t) * r * 1.5); trace(a, b, .7 * k, C.stone, rand(.05, .1)); } a.set(o.p.x, o.p.y + 1.5, o.p.z); ring(a, 58 * k, .4, [1, .8, .45], 3); dust(a, 23, 7, biome.dust, .25); debris(a, 6 * k, 44, 13); },
  // 渦潮：水從另一邊炸開
  abyss(p, d, k) { for (let i = 0; i < 16 * k; i++) { const s = rand(60, 170), t = rand(-.85, .85); bit(p, rand(-26, 26), Math.sin(t) * s + 14, d * Math.cos(t) * s, rand(.28, .5), 1, 5.5, i % 3 ? C.foam : [.3, .8, .85], .75, 0, 2.4, 120); } line(p, 0, d > 0 ? 4 : 44 * k, d > 0 ? 44 * k : 4, 1.8, C.sea, .1); },
  // 八重櫻：當下什麼都沒有，只掉花瓣；線在之後才亮（afterCut）
  sakura(p, d, k) { for (let i = 0; i < 6; i++) bit(p, rand(-24, 24), rand(-6, 46), d * rand(10, 70), rand(.6, 1.1), 2.2, 2, C.petal, 1, 0, 2.4, 14, 1); },
  // 緋鳳：兩刀火痕打叉，灑出燒著的羽毛
  phoenix(p, d, k) { for (let j = -1; j < 2; j += 2) { line(p, .8 * j, 28 * k, 28 * k, 1.7, C.fire, .12); for (let i = -1; i < 2; i++) { a.set(p.x + 3, p.y + Math.sin(.8 * j) * i * 17 * k, p.z + Math.cos(.8) * i * 17 * k); bit(a, 0, 22, d * 16, .26, 3, 9 * k, [6, 1.7, .25], .5, 1, 3, -20); } } for (let i = 0; i < 4; i++) bit(p, rand(-20, 20), rand(10, 60), d * rand(10, 80), rand(.5, .9), 2.6, 2.2, [1.7, .42, .07], 1, 0, 2.6, 10, 1); },
  // 六道：同一點連開三圈電光
  asura(p, d, k) { for (let i = 0; i < 3; i++) { const t = rand(TAU), r = (9 + 7 * i) * k; bow(p, r, t, t + 2.3, .55, C.violet, .07 + .04 * i, 5); } for (let i = 0; i < 4; i++) { b.set(p.x + 3, p.y + rand(-30, 30) * k, p.z + d * rand(-6, 34) * k); arc(p, b, 1.1); } },
};
export const mark = (name, p, d, k, f, o) => M[name]?.(p, d, k, f, o);
/** 八重櫻：刀已經收了，線才亮，然後世界停住 */
export function afterCut(f, o) { o.chest(b); const d = o.p.z > f.p.z ? 1 : -1, p = AT.copy(b); line(p, -.24 * d, 96, 96, 1.7, C.rose, .2); line(p, -.24 * d, 88, 88, .6, [1.9, 1.7, 1.7], .13); }
