// The game itself: who fights whom, the scenes between the rounds, saves and the main loop.
import * as C from './core.js';
import { V, U, camera, clamp, lerp, smooth, rand, pick, cfg, post } from './core.js';
import { phys } from './phys.js';
import * as F from './fx.js';
import * as A from './audio.js'; import { listen } from './soundscape.js';
import * as W from './world.js';
import { Titan } from './rig.js';
import { Duel, LINE as LX } from './duel.js';
import { KIT, ORDER, voice } from './kit.js';
import { initProps, initWater } from './props.js';
import { lens } from './lens.js';
import { ui, loading, K, ic, sheet, cut, skin, print, pic } from './ui.js';
import { Tutor } from './tutor.js';
import { prime, domain } from './show.js';
import { flock, startle } from './birds.js';
import { inp, endFrame, lock, unlock, onUnlock, pollPad } from './input.js';
const { play } = A, a = V(), b = V(), NAMES = Object.keys(KIT);

// ---------- save. won: which machines have been taken through all eleven, and how hard; lad: a ladder left half-way; pro: the lesson is done
const fresh = () => ({ pro: 0, won: {}, lad: null, rush: null, last: 'sun', lvl: 0 });
let save = fresh(); try { const s = JSON.parse(localStorage.getItem('juhai.save')); if (s) { for (const k in save) if (s[k] !== undefined) save[k] = s[k]; /* saves from before the game was only about fighting */ if (s.done && !s.pro) save.pro = 1; if (!s.last && s.mechs?.length) save.last = s.mechs[s.mechs.length - 1]; if (!KIT[save.last]) save.last = 'sun'; if (save.lad && !KIT[save.lad.me]) save.lad = null; } } catch {}
const store = () => { try { localStorage.setItem('juhai.save', JSON.stringify(save)); } catch {} };
const LVL = ['簡單', '普通', '困難'], BIO = [['dusk', '晨霧'], ['snow', '雪夜'], ['storm', '雷暴']], NTH = ['一', '二', '三', '四', '五'];

const LINE = {
  f_sun: ['燭陽', '冠軍腰帶在我這裡。想要，就自己來拿。'], f_bone: ['白葬', '站好。你的尺寸剛好塞得進我的壓縮機。'], f_dragon: ['青鱗', '你有兩隻手，我有四把刃。算數你會吧？'], f_king: ['無相王', '你又來了。你每一次都說，這次不一樣。'],
  f_flame: ['刑燼', '頭？早拆了。打架用不到那個。'], f_lion: ['霜吼', '……（引擎低吼。它繞著你走了半圈。）'], f_moth: ['月繭', '噓。雷達找到我之前，你都還活著。'], f_mount: ['負嶽', '我是來施工的。你站的地方，剛好要拆。'],
  f_abyss: ['滄溟', '上面好乾，好吵。跟我下去吧，下面很安靜。'], f_sakura: ['緋櫻', '綠燈一亮，我只出一刀。你先請。'], f_phoenix: ['朱羽', '引擎熱好了。別眨眼，會錯過。'], f_asura: ['千臂', '三顆核心都算過了：你，不行。'],
  pro: ['無相王', '聯盟十二台，你排最後。燭陽，第一場就是你。'], end0: ['鐘姥', '十二台，你全打贏了。整座競技場都在喊你的名字。'], end1: ['', '腰帶換人戴了。可是台下，已經有人在排隊。'], end2: ['', '下一場，隨時奉陪。'],
};
/** what to press, said once, at the moment it would help */
const TIPS = {
  combo0: ['fire', () => `連按 ${K('fire')} 打出整套連擊`], guard0: ['hook', () => `武器閃金光：按住 ${K('hook')} 擋下來`], tdash0: ['jump', () => `武器閃紅光擋不住：按 ${K('jump')} 閃開`], sk0: ['q', () => `打中之後馬上接 ${K('q')}，連段就會續下去`], sp0: ['e', () => `氣滿了，按 ${K('e')} 放大招！`],
  charge0: ['fire', () => `按住 ${K('fire')} 蓄力，放開是重擊`], dash0: ['jump', () => `${K('jump')} 之後馬上按 ${K('fire')}，衝過去打`], kick0: ['hook', () => `它一直擋？${K('hook')} 接 ${K('fire')} 打破防禦`], clash0: ['fire', () => `它揮刀時你也揮刀，就會拼刀`],
  jump0: ['move', () => `${K('move')} 往上推是跳，在空中按 ${K('fire')} 從上面打`], low0: ['move', () => `${K('move')} 往下推再按 ${K('fire')}，把它的腳掃掉`], dn0: ['move', () => `它蹲低就是打下面：往下推，再按 ${K('hook')}`],
};

const g = window.__game = {
  ui, st: 'load', timers: [], hurtFx: 0, speed: 0, time: 0, save, inp, cfg, seen: new Set(),
  look(p, at, fov, sx, nx, ny, foc) { lens.aim(p, at, this.cine ? fov : fov + (F.feel.zoomK || 0), sx, nx, ny, foc); },
  later(t, f) { this.timers.push({ t, f }); }, say(k, who) { const l = LINE[k]; if (l) ui.say(who || l[0], l[1]); },
  tip(k) { if (!k || this.seen.has(k)) return; this.seen.add(k); if (this.tipK && this.tipK.off === k) { this.tipK = null; ui.tip(''); } }, teach(k, off, t = 9) { if (this.seen.has(off) || this.seen.has('t:' + k) || this.tipK && this.time < this.tipK.t) return; this.seen.add('t:' + k); this.tipK = { k, off, t: this.time + t }; ui.tip(TIPS[k][1](), t, TIPS[k][0]); },
  duelOver, endCine, fight, menu, select, ladder, rush, finale, need: (n, f) => need(n, f), flash(k) { post.flash.value = k; },
};

// ---------- cutscenes: a list of shots, each [seconds, t => shot(pos, look, fov, nx, ny, open, focus), when it starts, where the focus starts]
/** scratch vectors for shots, handed out in turn: a shot uses five at the most */
const RV = Array.from({ length: 16 }, () => V()); let rv = 0; const R3 = (x, y, z) => RV[rv = (rv + 1) & 15].set(x, y, z);
const SH = { p: null, at: null, fov: 50, nx: 0, ny: 0, A: .008, foc: null }, shot = (p, at, fov = 50, nx = 0, ny = 0, ap = .008, foc = at) => { SH.p = p; SH.at = at; SH.fov = fov; SH.nx = nx; SH.ny = ny; SH.A = ap; SH.foc = foc; A.setEar(0); };
/** a push on rails: already moving when the shot opens, slowing as it goes, still moving when it ends */
const glide = t => (1 - (1 - t) ** 1.7) * .86 + t * .14;
function cine(shots, end, title) { g.cine = { shots, i: 0, t: 0, end }; ui.cine(true); if (title) ui.title(...title); }
function endCine() { const k = g.cine; if (!k) return; g.cine = null; ui.cine(false); ui.title(); inp.hit = {}; k.end?.(); }
function runCine(dt) { const k = g.cine; k.t += dt; if ((inp.hit.jump || inp.hit.fire || inp.hit.esc || inp.hit.tap) && g.time - (k.born ??= g.time) > .5) return endCine(); let s = k.shots[k.i]; while (s && k.t > s[0]) { k.t -= s[0]; s = k.shots[++k.i]; k.shown = false; } if (!s) return endCine(); if (!k.shown) { k.shown = true; s[2]?.(); lens.cut(s[3] || 1.25); } s[1](k.t / s[0], k.t); lens.calm = 0; lens.open(SH.A, 22, SH.A * .4); g.look(SH.p, SH.at, SH.fov, 0, SH.nx, SH.ny, SH.foc); }
const mixV = (p, q, t) => p.lerp(q, glide(t));

// ---------- a match
function wipe() { g.tutor?.end(); g.tutor = null; g.hold = 1; g.titan?.kill(); g.duel?.kill(); g.end?.m.forEach(T => T.kill()); g.end = g.titan = g.duel = null; g.timers = []; g.tipK = null; F.clearFx(); domain.close(); C.stage.solo = false; g.cine = null; ui.cine(false); ui.boss(); ui.combo(0); ui.tip(''); ui.title(); ui.art(); g.fade = 0; g.speed = 0; post.flash.value = 0; g.menuT = null; F.feel.slow = 1; F.feel.slowT = 0; }
/** the opening dream: the player starts in the strongest machine of all, and learns to fight against the first it buried */
function prologue() { g.woke = false; ui.onSkip = () => g.cine ? endCine() : g.tutor ? wakeUp() : 0; fight({ mode: 'pro', me: 'king', foe: 'sun', bio: 'dream', lvl: 0 }); }
function wakeUp() { g.tutor?.end(); save.pro = 1; store(); g.fade = 1; select('ladder'); }
const PIC = {};
/** o: mode (pro, ladder, versus, rush, practice), me, foe, bio, lvl, quick (no introductions) */
function fight(o) {
  for (const n of [o.me, o.foe]) (PIC[n] ||= new Image()).src = `assets/face_${n}.webp`; if (!C.protos[o.me] || !C.protos[o.foe]) return need([o.me, o.foe], () => fight(o)); wipe(); const m = g.m = o; m.t0 = g.time; W.resetWorld(o.bio, 60 + ['dusk', 'snow', 'storm'].indexOf(o.bio), 200, true); g.st = 'play'; if (m.mode !== 'pro') { ui.onSkip = () => g.cine && endCine(); save.last = m.me; store(); } ui.screen(); lock();
  const pr = m.mode === 'practice', r = m.rush, D = g.duel = new Duel(g, m.me, m.foe, o.lvl, { rounds: r || m.mode === 'pro' || pr ? 1 : 2, practice: pr, dummy: 0, foeHp: r ? lerp(.62, 1.2, r.i / 11) : 1, foeDmg: r ? lerp(1, 1.5, r.i / 11) * r.tk : 1, myHp: r ? r.max : 1, myDmg: r ? r.dmg : 1, cdK: r?.cd });
  if (r) { const f = D.me; for (const p of pairs(r.got)) f.pk[p[0]] = 1; if (f.pk.dawn) r.en = Math.max(r.en, 60); f.hp = Math.max(f.max * .08, f.max * r.hp); f.en = r.en; f.enK = r.eg; f.dcK = r.dc; f.lsK = r.ls; f.regen = r.re; f.kit = { ...f.kit, sg: (f.kit.sg || 1) * r.sg, par: f.kit.par === 0 ? 0 : (f.kit.par ?? .3) + r.par }; } if (m.mode === 'pro') { D.foe.max = D.foe.hp = 2500; D.clock = 99; }
  D.place(LX, 66, LX, -44); ui.mode('titan', D.me.kit); ui.obj('', m.mode === 'ladder' ? `征戰　第 ${m.i + 1}／11 戰` : r ? `連戰　第 ${r.i + 1}／12 場` : pr ? '練習場：按暫停可以看出招表' : ''); A.music.mode = 'duel'; A.music.heat = .5;
  const M = D.me.T, O = D.foe.T, quick = o.quick || pr; let land = quick; if (!quick) { O.stance = 'kneel'; O.y = 700; } C.warm(); prime([o.me, o.foe]); const touch = () => { if (!land) { land = true; O.y = 0; D.quake(O.p.clone().setY(2), 100, D.foe, 0); F.shake(1.2); } };
  cine([[2.1, t => { const p = M.at('head', R3(0, 4, 0), R3(0, 0, 0)), k = M.hipY / 63; shot(mixV(R3(p.x + 36 * k, p.y - 36, p.z - 78 * k), R3(p.x + 8 * k, p.y - 14, p.z - 70 * k), t), p, 46, .3, .27, .0125); }, () => { play('boot'); M.act('roar', 1); play('roar', M.p, voice(m.me)); ui.title(m.mode === 'pro' ? '這是你的巨骸' : KIT[m.me].sub, KIT[m.me].n); }],
    [1.9, t => { const h = Math.max(0, 1 - t * 1.35); if (!land) O.y = 700 * h * h; if (h <= 0) touch(); shot(R3(M.p.x + 48, 12, 30), R3(O.p.x, O.p.y + O.y + 45, O.p.z), 62, -.16, 0, .007); }, () => { M.show(false); /* the lens stands where your own machine does */ ui.title(); g.say(m.mode === 'pro' ? 'pro' : 'f_' + m.foe); }],
    [2.2, t => { touch(); O.stance = 'fight'; const p = O.at('head', R3(0, 2, 0), R3(0, 0, 0)); shot(mixV(R3(p.x + 48, p.y - 50, p.z + 84), R3(p.x + 22, p.y - 22, p.z + 72), t), p, 46, .3, .27, .0125); }, () => { M.show(false); ui.title(m.mode === 'pro' ? '這是你的對手' : KIT[m.foe].sub, KIT[m.foe].n); O.act('roar', 1); play('roar', O.p, voice(m.foe)); if (quick) g.say('f_' + m.foe); }]].slice(quick ? 2 : 0).map((s, i) => i || quick || m.mode === 'pro' ? s : [s[0], s[1], () => { ui.versus(); s[2](); }]).flatMap((s, i) => i || quick || m.mode === 'pro' ? [s] : [[1.9, () => shot(R3(M.p.x + 40, 60, M.p.z - 130), R3(M.p.x, 70, M.p.z), 50), () => { ui.versus(m.me, m.foe, m.mode === 'ladder' ? `征戰　第 ${m.i + 1}／11 戰` : r ? `連戰　第 ${r.i + 1}／12 場` : ''); play('art', M.p, m.me); play('boom', M.p, .7); }], s]),
    () => { M.show(true); touch(); O.y = 0; O.stance = M.stance = 'fight'; M.move = O.move = null; D.camera(0, true); g.duelT = g.time; A.music.heat = .8; if (m.mode === 'pro') { D.state = 'fight'; g.tutor = new Tutor(g, D); } else if (pr || r) { D.state = 'fight'; ui.ko(pr ? '練習開始' : '開始', 620); if (r?.news) { const s = r.news; r.news = ''; setTimeout(() => g.duel === D && ui.pop(`湊齊「${s}」`, '#ffd98a'), 1000); } play('bell', M.p, 98, 1.4); } else round(1); });
}
/** the call before each round: nobody moves until it is over */
function round(n) { const D = g.duel, last = D.wins[0] + D.wins[1] === 2; if (n > 1) { D.again(n); g.fade = 1; } D.state = 'ready'; ui.ko(last ? '最終回合' : `第${NTH[n - 1]}回合`, 1150); play('bell', D.me.p, 82, 1.4); g.later(1.15, () => { if (g.duel !== D) return; D.state = 'fight'; ui.ko('開始', 620); play('bell', D.me.p, 123, 1.6); F.shake(.15); if (n === 1) g.teach('combo0', 'combo', 6); }); }
function duelOver(win, loser, winner) {
  const D = g.duel, m = g.m, done = D.wins[win ? 0 : 1] >= D.need; F.slowmo(.12, 1.9); F.shake(1.1); post.flash.value = .8; F.feel.zoom.v -= 60; play('clang', loser.p, .7); play('boom', loser.p, .7); play('bell', loser.p, 55, 1.8); ui.combo(0); ui.warn(); ui.tip(''); ui.ko(D.clock <= 0 ? '時間到' : 'KO'); loser.hs = winner.hs = .34; if (winner.hp >= winner.max * .995 && D.clock > 0) g.later(.9, () => { ui.pop('完勝', '#ffd98a'); play('win'); }); F.boom(loser.chest(a), 30, loser.kit.glow); F.debris(a, 30, 60, 14); A.music.heat = .2;
  if (!done) return g.later(1.7, () => { if (g.duel === D) round(D.round + 1); });
  g.later(1.1, () => { if (g.duel !== D) return; play(win ? 'win' : 'lose'); ui.boss(); ui.mode('titan', D.me.kit); const T = winner.T, p = loser.p.clone(), q = winner.p.clone(); T.move = null; T.stance = 'idle'; T.act('roar', .9); play('roar', T.p, voice(winner.name)); loser.T.stance = 'dead'; for (let i = 0; i < 4; i++) g.later(i * .45, () => { F.boom(loser.chest(V()).add(V(rand(-14, 14), rand(-10, 14), rand(-9, 9))), rand(8, 16), loser.kit.glow); play('boom', loser.p, 1); });
    ui.title(win ? '勝' : '敗', winner.kit.n); const h = T.hipY / 63; cine([[m.rush ? 2.2 : 3.6, t => { const y = T.yaw + .75 - glide(t) * .5, r = (158 - glide(t) * 26) * h; const at = R3(q.x, q.y + 66 * h, q.z), c = R3(q.x + Math.sin(y) * r, Math.max(phys.ground(q.x, q.z), 0) + 14 + t * 14, q.z + Math.cos(y) * r); lens.orbit(c, q); shot(c, at, 50, .333, 0, .0095); }, null, 1.6]], () => m.mode === 'pro' ? wakeUp() : m.rush ? win ? rushWon(D) : rushEnd(false) : result(win)); });
}
const mmss = q => `${q / 60 | 0} 分 ${Math.floor(q % 60)} 秒`;
function result(win) {
  const D = g.duel, m = g.m, F0 = KIT[m.foe], lad = m.mode === 'ladder', t = g.time - g.duelT; g.st = 'result'; g.tipK = null; ui.tip(''); ui.mode(); unlock(); A.music.mode = 'end'; let end = false; const sc = 46 + Math.min(18, D.parries * 4) + Math.min(16, D.best) + (D.wins[1] ? 0 : 14) + clamp(1 - t / 200) * 14, gr = sc > 84 ? 'S' : sc > 70 ? 'A' : sc > 56 ? 'B' : 'C';
  if (lad && win) { const L = save.lad; if (L && L.me === m.me) { L.i++; if (L.i >= 11) { end = true; save.won[m.me] = Math.max(save.won[m.me] || 0, L.lvl + 1); save.lad = null; } } store(); }
  const nx = lad && win && !end ? foes(m.me)[save.lad.i] : null, show = () => ui.screen(`<div class="res sheet" style="${skin(win ? m.me : F0.name)}">${print(win ? m.me : F0.name)}<div class="on"><h2 class="ser">${end ? '全部打倒' : win ? `打倒${F0.n}` : `敗給${F0.n}`}</h2><p>${end ? `${KIT[m.me].n}打贏了另外十一台。` : win ? nx ? `下一個：${KIT[nx].n}，${KIT[nx].role}` : '' : F0.weak}</p><div class="kv"><div><span>比數</span><b>${D.wins[0]} : ${D.wins[1]}</b></div><div><span>時間</span><b>${mmss(t)}</b></div><div><span>最長連擊</span><b>${D.best}</b></div><div><span>完美防禦</span><b>${D.parries}</b></div></div><div class="row"><button class="bt hot" id="go">${nx ? '下一戰' : '再打一場'}</button>${!win && m.lvl > 0 ? '<button class="bt" id="ez">調低難度</button>' : ''}<button class="bt" id="pk">${lad && !end ? '出招表' : '換機甲'}</button><button class="bt" id="mn">主選單</button></div></div>${win ? `<div class="gr ser">${gr}</div>` : ''}</div>`, s => { const on = (k, f) => { const e = s.querySelector(k); if (e) e.onclick = f; }; on('#go', () => nx ? ladder() : end ? select('ladder') : fight({ ...m, quick: true })); on('#ez', () => { if (lad && save.lad) { save.lad.lvl = Math.max(0, save.lad.lvl - 1); store(); } fight({ ...m, lvl: m.lvl - 1, quick: true }); }); on('#pk', () => lad && !end ? moves(m.me, show) : select(m.mode)); on('#mn', menu); });
  if (end) finale(m.me, () => { g.st = 'end'; show(); }); else show();
}
const moves = (n, back) => ui.screen(`<div class="pan"><header><h2 class="ser">${KIT[n].n}　出招表</h2><button class="x" id="bk">返回</button></header>${sheet(n)}</div>`, s => { s.querySelector('#bk').onclick = back; });

// ---------- 征戰: the other eleven, one after another, the king last
const foes = me => { const L = ORDER.filter(n => n !== me); return L; };
function ladder(me, lvl) { if (me) { save.lad = { me, lvl, i: 0 }; save.lvl = lvl; store(); } const L = save.lad, foe = foes(L.me)[L.i]; fight({ mode: 'ladder', me: L.me, foe, bio: KIT[foe].bio, i: L.i, lvl: clamp(L.lvl + (L.i < 2 ? -1 : L.i > 8 ? 1 : 0), 0, 2) }); }

// ---------- 十二連戰: wounds carry over, one gift after every win
const GIFT = {
  soul: ['緊急搶修', '立刻修復 45% 血量', r => { r.hp = Math.min(1, r.hp + .45); }], edge: ['磨利武器', '傷害 +15%', r => { r.dmg *= 1.15; }], bone: ['加厚裝甲', '血量上限 +18%', r => { r.max *= 1.18; }], fire: ['超頻引擎', '大招集氣 +40%', r => { r.eg += .4; }],
  wind: ['輕量化', '閃避耗力少 30%', r => { r.dc *= .7; }], mirror: ['預判雷達', '完美防禦的時機更寬', r => { r.par += .06; }], leech: ['能量回收', '造成傷害的 4% 補回自己', r => { r.ls += .04; }], crack: ['破甲彈頭', '更快把對手打到站不穩', r => { r.sg *= 1.3; }],
  quick: ['強化散熱', '三招技能的等待時間少 20%', r => { r.cd *= .8; }], moss: ['自動修復', '戰鬥中慢慢回血', r => { r.re += .004; }],
  mad: ['拆除限速', '傷害 +40%，但血量上限 −20%', r => { r.dmg *= 1.4; r.max *= .8; }], heavy: ['重裝鋼板', '受傷減 25%，但閃避耗力 +50%', r => { r.tk *= .75; r.dc *= 1.5; }], fast: ['暴走引擎', '大招集氣加倍，但場間回復減半', r => { r.eg += 1; r.heal *= .5; }],
};
/** two gifts that belong together wake a third thing. key: what the duel asks for */
const PAIR = [
  ['break', 'edge', 'crack', '破陣', '對手站不穩時，傷害再 +50%'], ['rage', 'leech', 'mad', '紅線狂飆', '血量低於一半時，傷害 +30%，回血加倍'], ['ghost', 'wind', 'mirror', '無影', '閃開或彈開攻擊後 3 秒，傷害 +40%'],
  ['chain', 'fire', 'quick', '連環', '放大招時，三招技能立刻轉好'], ['mount', 'bone', 'heavy', '不動', '血量過半時，出招不會被普通攻擊打斷'], ['life', 'moss', 'fast', '永動核心', '大招集滿時，回血快三倍'],
  ['flow', 'edge', 'quick', '連斬', '整套連擊打完，技能等待少 2 秒'], ['quake', 'crack', 'heavy', '反震', '防禦擋下攻擊，對手也會站不穩'], ['spring', 'leech', 'moss', '連打充能', '連擊第 5 下起，每一下都回血'],
  ['burst', 'fire', 'mad', '爆發', '大招傷害 +50%'], ['dawn', 'fire', 'fast', '先聲', '每場開打時大招至少有六成'],
];
const pairs = got => PAIR.filter(p => got.includes(p[1]) && got.includes(p[2]));
/** what a gift would wake with those already taken, or whom it is waiting for */
const omen = (k, got) => { const mine = PAIR.filter(p => (p[1] === k || p[2] === k) && !(got.includes(p[1]) && got.includes(p[2]))), full = mine.filter(p => got.includes(p[1] === k ? p[2] : p[1])); return full.length ? full.map(p => `<em>湊齊「${p[3]}」：${p[4]}</em>`).join('') : mine.length ? `<small>搭配${mine.map(p => GIFT[p[1] === k ? p[2] : p[1]][0]).join('、')}會有額外效果</small>` : ''; };
function rush(me) { const o = NAMES.filter(n => n !== 'king'); for (let i = o.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } rushNext({ me, order: [...o, 'king'], i: 0, hp: 1, max: 1, dmg: 1, eg: 1, dc: 1, par: 0, ls: 0, sg: 1, cd: 1, re: 0, tk: 1, heal: .16, en: 40, got: [], t: 0 }); }
function rushNext(r) { const foe = r.order[r.i]; fight({ mode: 'rush', me: r.me, foe, bio: KIT[foe].bio, lvl: r.i < 2 ? 0 : r.i < 7 ? 1 : 2, rush: r, quick: r.i > 0 }); }
function rushWon(d) {
  const r = g.m.rush; r.t += g.time - g.duelT; r.i++; r.hp = d.me.hp / d.me.max; r.en = d.me.en; const o = save.rush || { n: 0 }, all = r.i >= 12; if (r.i > o.n || all && (!o.t || r.t < o.t)) save.rush = { n: r.i, t: all ? r.t : o.t, me: r.me }; store(); g.st = 'result'; ui.mode(); unlock(); if (all) return rushEnd(true);
  r.hp = Math.min(1, r.hp + r.heal); const pool = Object.keys(GIFT).filter(k => (k !== 'soul' || r.hp < .75) && !(k === 'mirror' && KIT[r.me].par === 0)), P = []; while (P.length < 3) { const k = pick(pool); if (!P.includes(k)) P.push(k); } /* a pair that is only one short is more likely to be offered than not */ const want = pool.filter(k => !r.got.includes(k) && !P.includes(k) && PAIR.some(p => p[1] === k && r.got.includes(p[2]) || p[2] === k && r.got.includes(p[1]))); if (want.length && Math.random() < .65) P[2] = pick(want); if (r.hp < .4 && !P.includes('soul')) P[0] = 'soul'; const nx = KIT[r.order[r.i]];
  ui.screen(`<div class="gifts sheet" style="${skin(r.me)}"><header><h2 class="ser">第 ${r.i} 場贏了　挑一樣</h2><p>血量 ${Math.round(r.hp * 100)}%　下一個對手：${nx.n}，${nx.role}</p></header>${P.map((k, i) => `<button class="up" data-g="${k}" style="${skin(d.foe.name)}"><i style="${piece(d.foe.name, i)}"></i><div><b>${GIFT[k][0]}</b><span>${GIFT[k][1]}</span>${omen(k, r.got)}</div></button>`).join('')}<footer>${r.got.length ? '身上有：' + r.got.map(k => GIFT[k][0]).join('、') : ''}${pairs(r.got).length ? `　湊齊：${pairs(r.got).map(p => p[3]).join('、')}` : ''}</footer></div>`, s => s.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const k = b.dataset.g; GIFT[k][2](r); const n = pairs(r.got).length; r.got.push(k); const w = pairs(r.got); r.news = w.length > n ? PAIR.filter(p => (p[1] === k || p[2] === k) && w.includes(p)).map(p => p[3]).join('、') : ''; play('ok'); rushNext(r); }));
}
function rushEnd(win) {
  const r = g.m.rush; g.st = 'result'; g.tipK = null; ui.tip(''); ui.mode(); unlock(); A.music.mode = 'end'; const b = save.rush || { n: 0 };
  ui.screen(`<div class="res sheet" style="${skin(win ? r.me : r.order[r.i])}">${print(win ? r.me : r.order[r.i])}<div class="on"><h2 class="ser">${win ? '十二場全勝' : `倒在第 ${r.i + 1} 場`}</h2><p>${win ? '' : `敗給${KIT[r.order[r.i]].n}。${KIT[r.order[r.i]].weak}`}</p><div class="kv"><div><span>時間</span><b>${mmss(r.t)}</b></div><div><span>最佳紀錄</span><b>${b.n >= 12 ? '全勝　' + mmss(b.t) : b.n + ' 場'}</b></div>${r.got.length ? `<div><span>身上有</span><b class="sm2">${r.got.map(k => GIFT[k][0]).join('、')}</b></div>` : ''}${pairs(r.got).length ? `<div><span>湊齊</span><b class="sm2">${pairs(r.got).map(p => p[3]).join('、')}</b></div>` : ''}</div><div class="row"><button class="bt hot" id="re">再來一次</button><button class="bt" id="hg">換機甲</button><button class="bt" id="mn">主選單</button></div></div></div>`, s => { s.querySelector('#re').onclick = () => rush(r.me); s.querySelector('#hg').onclick = () => select('rush'); s.querySelector('#mn').onclick = menu; });
}

/** the last scene: the winner in the middle, the eleven it beat getting up again one by one */
function finale(me, done) {
  need(NAMES, () => {
    wipe(); W.resetWorld('dusk', 31, 330); g.st = 'end'; g.fade = 1; ui.screen(); ui.mode(); unlock(); A.music.mode = 'end'; A.music.heat = 0; const lead = me === 'king' ? 'sun' : 'king', L = NAMES.filter(n => n !== me && n !== lead); L.splice(5, 0, lead);
    const E = g.end = { t: 0, m: L.map((n, i) => { const T = new Titan(n, 1, false), an = (i - 5) * .35, x = Math.sin(an) * 262, z = -Math.cos(an) * 262; T.place(x, z, Math.atan2(-x, -z)); T.stance = 'kneel'; T.on = 0; T.at0 = n === lead ? 17.6 : 5.4 + (i > 5 ? i - 1 : i) * .85; for (let k = 0; k < 90; k++) T.update(1 / 30); return T; }) }; const H = new Titan(me, 1, false); H.place(0, 0, Math.PI); H.stance = 'idle'; H.on = 1; H.at0 = 0; E.m.push(H);
    const Q = E.m[5], gy = phys.ground(0, 0), hd = T => T.at('head', R3(0, 2, 0), R3(0, 0, 0));
    cine([[5.2, t => shot(mixV(R3(64, gy + 9, 128), R3(40, gy + 16, 104), t), R3(0, gy + lerp(74, 60, glide(t)), -30), 56, .24, 0, .006), () => g.later(1.2, () => g.say('end0'))],
      [9.6, t => { const y = lerp(-1.75, 1.75, lerp(t, smooth(0, 1, t), .6)); shot(R3(Math.sin(y) * 104, gy + lerp(22, 46, t), -Math.cos(y) * 104), R3(Math.sin(y) * 262, gy + 62, -Math.cos(y) * 262), 60, .2, 0, .005); }],
      [6, t => { const h = hd(Q), s = 1 - glide(t) * .3; shot(R3(h.x + 34 * s, h.y - 22, h.z + 74 * s), h, 44, -.3, .27, .0125); }, () => { g.say('end1', KIT[lead].n); }],
      [8.2, t => { const k = t * t * (3 - 2 * t); shot(R3(30, gy + 30, 110).lerp(R3(14, gy + 138, 392), k), R3(0, gy + lerp(74, 36, k), -120 * k), lerp(52, 60, k), 0, 0, .0045); }, () => { g.say('end2', KIT[me].n); g.later(2.6, () => { ui.title('十二具　同立', '巨骸'); startle(); for (const T of E.m) T.act('roar', .9); play('roar', Q.p, .7); play('roar', H.p, voice(me)); F.shake(.7); for (const T of E.m) F.dust(T.p, 26, 5, C.biome.dust, .3); }); }]], done);
  });
}
function endStep(dt) {
  const E = g.end; E.t += dt; for (const T of E.m) { if (!T.on && E.t > T.at0) { T.on = .01; T.stance = 'idle'; play('bell', T.p, T === E.m[5] ? 41 : pick([82, 98, 110, 123, 147]), 1.3); F.ring(T.p.clone().setY(T.p.y + 3), 60, 1.2, KIT[T.name].glow, 3); F.dust(T.p, 22, 5, C.biome.dust, .3); } if (T.on) T.on = Math.min(1, T.on + dt * .9); T.glow(T.on ? .1 + T.on * (1.5 + 2.4 * (1 - T.on)) : .02); T.update(dt); }
}

// ---------- menus
/** machines are fetched when first needed; the rest follow quietly once the menu is up */
export function need(names, fn) {
  const miss = names.filter(n => !C.protos[n]); if (!miss.length) return fn();
  const v = document.createElement('div'); v.className = 'wake'; v.innerHTML = `<b class="ser">喚醒${miss.map(n => KIT[n].n).join('、')}</b><i></i>`; document.body.append(v);
  Promise.all(miss.map(n => C.loadModel(n, KIT[n].glow))).then(() => { v.remove(); fn(); }, e => { console.error(e); v.innerHTML = '<b>模型讀不進來，檢查網路後再試一次</b><button class="bt">重試</button>'; v.querySelector('button').onclick = () => { v.remove(); need(names, fn); }; });
}
function stage(name, x = 0) { wipe(); W.resetWorld(KIT[name].bio, 7, 165); const T = g.titan = new Titan(name); T.mat.defines.RIM = '1.2'; T.place(0, 0, .35); T.stance = 'fight'; T.hv = -34 * T.wm; T.cv[0] = .7; T.cv[6] = 1; /* it stands in its own place, lit from behind and from one side: the shape first, then the metal */ domain.open(name, V(0, 0, 0)); domain.dim(.55, x === 1 && !g.sel ? .34 : .2); domain.at = T.p; domain.hide([W.world.group, C.sky, F.motes]); C.stage.solo = true; C.sun.intensity = 5; C.hemi.intensity *= .22; C.key.intensity *= .55; C.scene.environmentIntensity = .5; g.menuT = { x, t: 0, spin: 0, sv: -1.1, in: new C.Dyn(.75, .9, 0), px: null }; g.st = 'menu'; ui.mode(); unlock(); A.music.mode = 'menu'; A.music.heat = .2; }
function menu() {
  const top = save.last; if (!C.protos[top]) return need([top], menu); g.m = null; g.sel = 0; stage(top, 1); const L = save.lad, n = Object.keys(save.won).length;
  ui.screen(`<div class="menu sheet" style="${skin(top)}"><div class="logo">巨骸</div><button class="mi top" id="go">${!save.pro ? '開始遊戲' : L ? '繼續征戰' : '征戰'}<small>${!save.pro ? '' : L ? `第 ${L.i + 1}／11 戰` : n ? `通關 ${n}／12` : ''}</small></button>${save.pro ? '<button class="mi" id="rs">十二連戰</button>' : ''}<button class="mi" id="vs">對戰</button><button class="mi" id="tr">練習</button><div class="nav">${save.pro && L ? '<button id="nw">重新征戰</button>' : ''}<button id="hp">怎麼玩</button><button id="st">設定</button>${C.full.can() ? '<button id="fs">全螢幕</button>' : ''}</div></div>`, s => { const on = (k, f) => { const e = s.querySelector(k); if (e) e.onclick = () => { A.initAudio(); f(); }; }; on('#fs', C.full.flip); on('#go', () => !save.pro ? prologue() : L ? ladder() : select('ladder')); on('#nw', () => select('ladder')); on('#vs', () => select('versus')); on('#rs', () => select('rush')); on('#tr', () => select('practice')); on('#hp', () => ui.help(menu, prologue)); on('#st', () => ui.settings(menu)); }, false);
}
/** a different piece of the same poster for each of three cards */
const piece = (n, i) => i === 1 ? cut(n, 1.9) : `background-image:url(assets/face_${n}.webp);background-size:${i ? 215 : 190}% auto;background-position:${i ? '86% 48%' : '34% 78%'}`;
const stats = k => { const b = (n, v) => `<div><span>${n}</span><i><b style="width:${Math.max(8, Math.round(clamp(v) * 100))}%"></b></i></div>`; return `<div class="sts">${b('攻擊', (k.dmg - .6) / .85)}${b('速度', (k.spd - 12) / 27)}${b('出手', (k.atk - .7) / .5)}${b('血量', (k.hp - 600) / 850)}</div>`; };
const TITLE = { ladder: '征戰', versus: '對戰', rush: '十二連戰', practice: '練習' }, sel = { me: save.last, foe: 'bone', bio: 'snow', lvl: save.lvl }; if (sel.foe === sel.me) sel.foe = 'sun';
/** choosing: who you are, then (when it is up to you) whom you meet */
function select(mode, who = 'me') {
  const nm = sel[who], k = KIT[nm]; if (!C.protos[nm]) return need([nm], () => select(mode, who)); if (g.titan?.name !== nm || g.st !== 'menu' || !g.sel) { g.sel = 1; stage(nm, 1); } if (g.menuT) g.menuT.off = 40; const two = mode === 'versus' || mode === 'practice', foe = who === 'foe', opt = (key, list) => `<div class="seg">${list.map(([v, n]) => `<button class="${sel[key] === v ? 'hot' : ''}" data-${key}="${v}">${n}</button>`).join('')}</div>`;
  const four = ['q', 'f', 'r', 'e'].map(q => `<div>${pic(nm, q)}${k[q].n}</div>`).join('');
  ui.screen(`<div class="hng" style="${skin(nm)}"><header><button class="x" id="bk" aria-label="返回">‹</button><h2 class="ser">${TITLE[mode]}</h2><span class="bone">${foe ? '選對手' : two ? '選你的機甲' : ''}</span>${mode === 'ladder' ? `<span class="hard"><span class="lab">難度</span>${opt('lvl', LVL.map((n, i) => [i, n]))}</span>` : ''}</header><div class="body"><h2 class="nm"><small>${k.role}　${['好上手', '要練習', '很難'][k.hard - 1]}</small><i>${k.n}</i></h2><p>${foe ? `<b class="hi">弱點</b>　${k.weak}` : k.d}</p>${stats(k)}${foe ? '' : `<div class="four">${four}</div>`}${foe ? `<div class="duo">${foe && mode === 'versus' ? `<div><span class="lab">場地</span>${opt('bio', BIO)}</div>` : ''}${mode === 'practice' ? '' : `<div><span class="lab">難度</span>${opt('lvl', LVL.map((n, i) => [i, n]))}</div>`}</div>` : ''}</div><footer><button class="bt" id="ml">出招表</button><button class="bt hot" id="go">${two && !foe ? '選對手' : mode === 'practice' ? '開始' : '開打'}</button></footer><div class="pick">${NAMES.map(n => `<button class="pf ${n === nm ? 'hot' : ''} ${mode === 'ladder' && save.won[n] ? 'won' : ''}" data-n="${n}" style="${skin(n)}"><i style="${cut(n, 2.1, 1)}"></i><b>${KIT[n].n}</b></button>`).join('')}</div></div>`, s => {
    const on = (q, f) => { s.querySelector(q).onclick = f; }; s.querySelectorAll('.pick .hot').forEach(b => b.parentElement.scrollLeft = b.offsetLeft - 60); s.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { sel[who] = b.dataset.n; if (foe) sel.bio = KIT[sel.foe].bio; select(mode, who); }); for (const q of ['bio', 'lvl']) s.querySelectorAll(`[data-${q}]`).forEach(b => b.onclick = () => { sel[q] = q === 'lvl' ? +b.dataset[q] : b.dataset[q]; select(mode, who); });
    on('#go', () => { A.initAudio(); if (two && !foe) return select(mode, 'foe'); if (mode === 'ladder') return ladder(sel.me, sel.lvl); if (mode === 'rush') return rush(sel.me); fight({ mode, me: sel.me, foe: sel.foe, bio: mode === 'practice' ? KIT[sel.foe].bio : sel.bio, lvl: mode === 'practice' ? 0 : sel.lvl }); }); on('#ml', () => moves(nm, () => select(mode, who))); on('#bk', () => foe ? select(mode) : menu()); }, false);
}
function pauseGame() { if (g.st !== 'play' || g.paused) return; g.paused = true; inp.on = false; unlock(); A.pause(true); showPause(); }
function resume() { g.paused = false; ui.screen(); inp.on = true; inp.hit = {}; lock(); A.pause(false); }
function showPause() {
  const m = g.m, D = g.duel, pr = m.mode === 'practice'; ui.screen(`<div class="pan nar" style="${skin(m.me)}"><h2 class="ser">暫停</h2><small class="hz">每秒 ${Math.round(g.hz || 0)} 張・畫質 ${5 - Math.min(4, Math.round(C.dyn.step / (LADDER.length - 1) * 4))}／5</small>${pr ? `<span class="lab">對手</span><div class="seg">${['站著不動', '站著防禦', '會攻擊', '蹲著防禦'].map((n, i) => `<button class="${(D.opt.dummy || 0) === i ? 'hot' : ''}" data-d="${i}">${n}</button>`).join('')}</div>` : ''}<div style="margin:6px 0"><button class="mi top" id="re">繼續</button><button class="mi" id="ml">出招表</button><button class="mi" id="hp">怎麼玩</button><button class="mi" id="st">設定</button><button class="mi" id="cp">${m.mode === 'pro' ? '跳過教學' : m.rush ? '從第一場重來' : '這一戰重來'}</button><button class="mi" id="mn">回主選單</button></div></div>`, s => { const on = (k, f) => s.querySelector(k).onclick = f; s.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { D.opt.dummy = +b.dataset.d; showPause(); }); on('#re', resume); on('#ml', () => moves(m.me, showPause)); on('#hp', () => ui.help(showPause)); on('#st', () => ui.settings(showPause)); on('#cp', () => { resume(); if (m.mode === 'pro') wakeUp(); else if (m.rush) rush(m.rush.me); else fight({ ...m, quick: true }); }); on('#mn', () => { g.paused = false; A.pause(false); menu(); }); });
}
onUnlock.f = () => { if (g.st === 'play' && !g.cine) pauseGame(); };
function duelStep(dt) {
  const D = g.duel, m = g.m; if (!g.cine && D.state === 'fight' && !D.tut) { const t = D.t; if (t > 5 && D.foe.tell === 1) g.teach('guard0', 'parry', 7); if (D.foe.tell === 2) g.teach('tdash0', 'tdash', 6); else if (D.foe.tell && D.foe.th === 3) g.teach('dn0', 'parry', 6); if (t > 17) g.teach('jump0', 'air', 7); if (t > 32) g.teach('low0', 'low', 7); if (t > 12) g.teach('sk0', 'sk', 7); if (D.me.en >= 100) g.teach('sp0', 'x', 5); if (t > 26) g.teach('charge0', 'charge', 7); if (t > 38) g.teach('dash0', 'dashcut', 7); if (t > 30 && D.foe.guard) g.teach('kick0', 'kick', 7); if (t > 55) g.teach('clash0', 'clash', 7); }
  D.update(dt); ui.titan(D, m.mode); if (!g.cine && D.state === 'fight') { if (g.tutor && D.foe.tell && D.foe.tellT > -.05) ui.warn(D.foe.tell === 2 ? 2 : D.foe.th || 1, D.foe.T.at('torso', CH0, a), D.foe.tellT / .7); else ui.warn(); A.music.heat = HT.to(Math.min(D.me.hp / D.me.max, D.foe.hp / D.foe.max) < .3 ? 1 : .8, dt); } else ui.warn();
}
const CH0 = V(0, 17, 4);

// ---------- frame
function step(dt) {
  g.time += dt; ui.tick(dt); lens.tick(dt); if (g.duel) { lens.body(g.duel.me.T); lens.body(g.duel.foe.T); } if (g.titan) lens.body(g.titan); if (g.end) for (const T of g.end.m) lens.body(T); let k = 1; if (F.feel.stop > 0) { F.feel.stop -= dt; k = .02; } else if (F.feel.slowT > 0) { F.feel.slowT -= dt; /* time comes back as a curve, not a switch */ const q = clamp(F.feel.slowT / .22); k = 1 + (F.feel.slow - 1) * q * q * (3 - 2 * q); } const d = dt * k * (g.hold ?? 1); U.uT.value += d;
  if (g.paused) return; if (g.st === 'play' && inp.hit.esc && !g.cine) { pauseGame(); return; }
  for (let i = g.timers.length - 1; i >= 0; i--) { const t = g.timers[i]; if (t && (t.t -= d) <= 0) { g.timers.splice(i, 1); t.f(); } }
  if (g.tutor) g.tutor.update(dt); if (g.cine) runCine(dt);
  if (g.duel && (g.st === 'play' || g.st === 'result')) duelStep(d);
  if (g.end) endStep(d);
  if (g.menuT) { const T = g.titan, q = g.menuT; q.t += dt; T.update(d); /* the sun of the menu hangs behind it, wherever one looks from */ U.uSunD.value.set(-Math.sin(q.vy || 0), .62, -Math.cos(q.vy || 0)).normalize(); domain.update(dt); if (q.px === null) { q.sv *= Math.exp(-1.7 * dt); q.spin += q.sv * dt; } T.lookYaw = clamp(-q.sv * .16, -.5, .5); const w = camera.aspect > 1.2 ? 1 : 0, hk = q.hk ||= clamp(T.P.parts.head.pivot.y / 100, .95, 1.16), y = .9 + C.noise1(q.t * .05 + 8) * .4 + q.spin; // taken in the hand, it is looked at: a step closer, a longer lens, the hills let go
    const z = q.in.to(q.px !== null ? 1 : 0, dt), R = (q.off ? 122 : 104) * hk - 14 * z; q.vy = y + .75; a.set(Math.sin(y) * R, (q.off ? 26 : 20) + 14 * z, Math.cos(y) * R); lens.calm = 1 - z; lens.open(.0075 + .005 * z, 30, .003); if (!q.on) { q.on = 1; lens.cut(1.5); } g.look(a, b.set(0, ((q.off ? 58 : 72) + 14 * z) * hk, 0), (54 - 8 * z) * (w ? 1 : q.off ? .92 : .86), 0, (q.off ? .44 : .36) * w, w ? 0 : .17); }
  flock(g.end ? g.end.m[5].p : g.menuT ? g.titan.p : null, d); W.updateWorld(d); F.updateFx(d, () => play('thunder')); endFrame();
}
{ /* in the menus the machine can be turned by hand: it keeps the speed of the flick and runs down */
  let px = 0, pt = 0; const off = () => { if (g.menuT) g.menuT.px = null; };
  addEventListener('pointerdown', e => { const q = g.menuT; if (!q || e.target.closest?.('button,input,.pan,.hng')) return; q.px = px = C.local(e)[0]; pt = performance.now(); q.sv = 0; });
  addEventListener('pointermove', e => { const q = g.menuT; if (!q || q.px === null) return; const t = performance.now(), ex = C.local(e)[0], d = -(ex - px) * .0075, h = Math.max(.004, (t - pt) / 1000); q.spin += d; q.sv += (clamp(d / h, -7, 7) - q.sv) * Math.min(1, h * 30); px = ex; pt = t; });
  addEventListener('pointerup', off); addEventListener('pointercancel', off);
}
const half = 190; const SP = new C.Dyn(1.5, .8, .5), BX = new C.Dyn(1.1, .82, .3), HT = new C.Dyn(.16, 1, 0);
function draw(dt) {
  const s = Math.min(1, F.feel.trauma) ** 2, t = U.uT.value * 31 + performance.now() * .01; lens.hold(dt); if (s > .001) { camera.rotateX(Math.sin(t * 1.7) * s * .028); camera.rotateY(Math.sin(t * 2.3 + 1) * s * .028); camera.rotateZ(Math.sin(t * 1.3 + 2) * s * .035); } { F.settle(dt); const q = F.feel.kick; camera.rotateX(clamp(q.x, -.06, .06)); camera.rotateY(clamp(q.y, -.06, .06)); camera.rotateZ(clamp(q.z, -.07, .07)); camera.updateMatrixWorld(); } camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); listen(g, dt);
  F.air(g.duel ? 190 : 60, C.view.h * 1.4); if (g.duel) { const v = !C.PHONE; g.duel.me.T.near(v); g.duel.foe.T.near(v); } C.sky.position.copy(camera.position); camera.getWorldDirection(a); C.aimSun(b.copy(camera.position).addScaledVector(a, 120).setY(30), half); g.hurtFx = Math.max(0, g.hurtFx - dt * 1.8); g.fade = Math.max(0, (g.fade || 0) - dt * 1.1); post.hurt.value = g.hurtFx * .28; post.speed.value = Math.max(0, SP.to(g.speed || 0, dt)); post.fade.value = 1 - clamp(g.fade); post.box.value = Math.max(0, BX.to(g.cine ? .1 : 0, dt)); post.flash.value *= Math.exp(-7 * dt); post.expo.value = C.biome.exp; { const L = U.uFeet.value; let n = 0; const T1 = g.duel ? g.duel.me.T : g.titan, T2 = g.duel?.foe.T; for (const T of [T1, T2]) if (T) for (const l of T.legs) L[n++].set(l.p.x, l.p.z, 8.5, .62 * clamp(1 - (l.p.y - T.p.y) / 26)); while (n < 4) L[n++].w = 0; } F.flushBars(); W.cullWorld(camera, C.sun, half); C.render();
}
g.step = step; g.draw = draw; let prev = 0, acc = 0, slowT = 0, slowN = 0, fps = 60;
/** the clock of the browser trembles by a millisecond or three though the screen does not. A step close to a whole number of screen beats is that number;
    what was left out is kept and paid back, so the fight never drifts */
let owe = 0; const even = r => { const n = Math.round(r * 60), d = r - n / 60; if (n < 1 || n > 3 || Math.abs(d) > .0045) return r; owe += d; if (Math.abs(owe) > .012) { const k = owe; owe = 0; return n / 60 + k; } return n / 60; };
function frame(t) { requestAnimationFrame(frame); if (g.manual) return; const raw = (t - prev) / 1000 || .016, dt = Math.min(.12, even(raw)); prev = t; pollPad(dt); fps = lerp(fps, 1 / Math.max(raw, .001), .03);
  /* a slow picture never means a slow fight: the time that passed is played in full, in short steps */ const n = Math.ceil(dt / .034); for (let i = 0; i < n; i++) step(dt / n); draw(dt); g.fps = fps; autoRes(); }
/** keep it smooth. Judged twice a second: the worse it runs, the more steps it gives up at once, in this order: shadow detail, light shafts, the contact
    shade, particles and only then resolution. It climbs back one step at a time, and not to a step that has just failed. What held is remembered for next time.
    A steady 30 is a phone in low-power mode: the screen itself is capped, nothing is gained by looking worse */
const LADDER = [[1, 1, 1, 1, 1], [.5, 1, 1, 1, .75], [.5, .5, .75, 1, .5], [.5, 0, .55, 1, 0], [.5, 0, .45, .9, 0], [.5, 0, .35, .8, 0], [.25, 0, .25, .68, 0]]; let calm = 0, cap = 0, ceil = 0, skip = 0;
function rung(n) { const D = C.dyn, k = D.k, was = D.step > 1; D.step = n; [D.sh, D.taps, D.part, D.k, D.ao] = LADDER[n]; if (D.k !== k || C.PHONE && was !== n > 1) C.resize(true); calm = 0; skip = 1; try { localStorage.setItem('juhai.rung', n); } catch {} }
if (C.PHONE) { let r = 1; try { r = +(localStorage.getItem('juhai.rung') ?? 1); } catch {} rung(clamp(r - (r > 1 ? 1 : 0), 1, LADDER.length - 1)); }
function autoRes() {
  if (g.paused || document.visibilityState !== 'visible') { slowT = slowN = 0; return; } if (!slowT) { slowT = prev; slowN = 0; return; } slowN++; const w = prev - slowT; if (w < 500) return; const f = slowN * 1000 / w; slowT = prev; slowN = 0; g.hz = f; if (skip) { skip--; return; } if (f < 3) return; const D = C.dyn, top = LADDER.length - 1;
  if (f > 28 && f < 32) { if (++cap > 6) return; } else cap = 0;
  if (f < 50) { calm = 0; if (f < 45 || (D.miss = (D.miss || 0) + 1) > 3) { D.miss = 0; if (D.step < top) { ceil = D.step + 1; rung(Math.min(top, D.step + (f < 22 ? 3 : f < 36 ? 2 : 1))); } } } else { D.miss = 0; if (f > 57 && ++calm > (D.step - 1 < ceil ? 90 : 16) && D.step > (C.PHONE ? 1 : 0) && !(g.st === 'play' && g.duel?.state === 'fight')) rung(D.step - 1); /* going up costs a hitch: only between rounds */ }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); }); addEventListener('pointerdown', () => A.initAudio(), { once: true }); addEventListener('keydown', () => A.initAudio(), { once: true });

(async () => {
  try {
    const tk = () => loading.tick(), tex = await C.loadTextures(tk), first = [...new Set(save.pro ? [save.last] : ['king', 'sun', save.last])]; await Promise.all([...first.map(n => C.loadModel(n, KIT[n].glow)), ...['street', 'city', 'vista', 'wall'].map(n => C.loadModel(n))].map(p => p.then(tk))); F.initFx(tex); W.buildWorld(); initProps(); initWater(); C.resize(true); menu(); C.warm();
    requestAnimationFrame(t => { prev = t; frame(t); loading.done(); g.ready = true; const L = save.lad, q = [...(L ? [L.me, foes(L.me)[L.i], foes(L.me)[L.i + 1]].filter(Boolean) : ['sun', 'flame']), ...(C.PHONE ? [] : NAMES)]; /* a phone keeps only what is needed next in memory */ (async () => { for (const n of q) { await C.loadModel(n, KIT[n].glow).catch(() => {}); await new Promise(r => setTimeout(r, 1200)); } })(); });
  } catch (e) { console.error(e); loading.el.insertAdjacentHTML('beforeend', `<p style="max-width:80vw;text-align:center">讀不進來：${String(e.message || e)}<br>這個遊戲需要支援 WebGL 2 的瀏覽器，請用新版 Chrome、Edge 或 Safari 再開一次。</p>`); }
})();
