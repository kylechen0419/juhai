// What there is to come back for: three things to do with every machine, a ring with another rule every day, and a harder run for those who have finished it.
import { KIT } from './kit.js';
import { TUNE } from './tune.js';
const G = TUNE.goal, NAMES = Object.keys(KIT);
/** 每台機甲三個目標: [說明, 怎樣算做到]。D 是剛打完的那一場 */
export const GOALS = n => [
  [n === 'moth' || n === 'sakura' || n === 'asura' ? `一場內用過${KIT[n].f.n}，打中${KIT[n].q.n}、${KIT[n].r.n}` : `一場內打中${KIT[n].q.n}、${KIT[n].f.n}、${KIT[n].r.n}`, D => (D.skh & 7) === 7],
  [`連擊打到 ${G.combo} 下`, D => D.best >= G.combo],
  [`用奧義「${KIT[n].e.n}」擊倒對手`, D => D.finE],
];
/** which of the three are done, as three bits */
export const stars = (save, n) => save.star[n] || 0, count = b => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
export const total = save => NAMES.reduce((t, n) => t + count(stars(save, n)), 0);
export const master = (save, n) => stars(save, n) === 7;
/** after a fight: the bits that are new */
export function earn(save, n, D) { let b = 0; GOALS(n).forEach((q, i) => { if (q[1](D)) b |= 1 << i; }); const was = stars(save, n), now = b & ~was; if (now) save.star[n] = was | now; return now; }
export const row = b => `<span class="str">${[0, 1, 2].map(i => `<i class="${b >> i & 1 ? 'on' : ''}"></i>`).join('')}</span>`;

/** 輸了以後的一句話：這一場哪一種攻擊讓你掉最多血，下次怎麼辦 */
const WHY = {
  thr: ['被抓摔', '它貼近時往上跳，或先出手打斷'], low: ['被掃腿', '搖桿往斜後下推，蹲著才擋得住'], sup: ['被奧義打中', '它氣滿時把閃避留著'],
  skill: ['被技能打中', '看到它蓄力就閃，或用防禦擋下'], heavy: ['被重擊打中', '它舉手很慢，趁那時按輕打斷'], plain: ['被連續普攻', '搖桿往後拉擋住，擋完馬上按輕反擊'],
};
export const advice = D => { let k = '', m = 0; for (const n in D.why) if (D.why[n] > m) { m = D.why[n]; k = n; } return k ? `這場最多傷害來自<b class="hi">${WHY[k][0]}</b>（${Math.round(m / D.taken * 100)}%）。${WHY[k][1]}。` : ''; };
/** 每日擂台的規則: [名字, 說明, 開打設定, 開打後改兩邊] */
export const RULES = [
  ['狂暴', '兩邊傷害都 1.5 倍', { myDmg: 1.5, foeDmg: 1.5 }],
  ['滿載', '奧義集氣快三倍', {}, f => { f.enK = 3; }],
  ['急速冷卻', '技能等待只剩三分之一', { cdK: .34, cdF: .34 }],
  ['玻璃裝甲', '兩邊血量只有六成', { myHp: .6, foeHp: .6 }],
  ['吸取', '打中就補血', {}, f => { f.lsK = .2; }],
  ['四十秒', '時間只有 40 秒', {}, null, 40],
  ['灼熱擂台', '兩邊一直掉血', {}, f => { f.regen = -.009; }],
  ['重甲', '對手血量 1.6 倍，傷害較低', { foeHp: 1.6, foeDmg: .8 }],
];
/** the day, by the clock of whoever plays */
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const daynum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5), BIOS = ['dusk', 'snow', 'storm'];
/** the same three opponents and the same rule for the whole day */
export function daily(me, n = daynum()) {
  let s = n * 2654435761 >>> 0; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, L = NAMES.slice();
  for (let i = L.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; }
  return { rule: RULES[(n * 3 % RULES.length + RULES.length) % RULES.length], foes: L.filter(x => x !== me).slice(0, 3), bio: BIOS[R() * 3 | 0] };
}
/** 連戰加壓: 每一級都包含前面的 */
export const HEAT = [['一般', '一條血打十二場'], ['加壓一', '對手血量 +15%、傷害 +10%'], ['加壓二', '再加上：場間回復減半'], ['加壓三', '再加上：對手全部是困難']];
