// The game itself: who fights whom, the scenes between the rounds, saves and the main loop.
import * as C from './core.js';
import { V, U, camera, clamp, lerp, smooth, rand, pick, cfg, post } from './core.js';
import { phys } from './phys.js';
import { loadTakes } from './takes.js'; import * as F from './fx.js'; import { log, watch, initDiag, lines } from './diag.js';
import * as A from './audio.js'; import { listen } from './soundscape.js'; import { hypeArena, flashes, arenaStep, sideArena, AU as AR } from './arena.js';
import * as W from './world.js';
import { Titan } from './rig.js';
import { Duel, LINE as LX } from './duel.js';
import { KIT, ORDER, voice } from './kit.js'; import { HULL } from './audio.js';
import { initProps, initWater } from './props.js';
import { TUNE } from './tune.js'; import { lens } from './lens.js';
import { ui, loading, K, sheet, cut, mt, ic, pic } from './ui.js';
import { GOALS, stars, count, total, master, earn, row, daily, today, HEAT, advice } from './goals.js';
import { Tutor } from './tutor.js'; import { banner, loadHangar } from './banner.js'; import { wear } from './livery.js';
import { prime } from './show.js';
import { flock, startle } from './birds.js';
import { inp, easy, endFrame, lock, unlock, onUnlock, pollPad } from './input.js';
const { play } = A, a = V(), b = V(), NAMES = Object.keys(KIT);

// ---------- save. won: which machines have been taken through all eleven, and how hard; lad: a ladder left half-way; pro: the lesson is done
const fresh = () => ({ pro: 1, won: {}, lad: null, rush: null, last: 'lion', lvl: 0, star: {}, day: null, heat: 0 });
/** the home screen keeps its own memory, apart from the browser's: what has been won travels there in the address. Only read where nothing is saved yet, and never with anything in it that could be markup */
const carried = () => { try { const t = atob(new URLSearchParams(location.search).get('k') || ''); return /[<>&]/.test(t) ? null : t; } catch { return null; } };
const carry = () => { document.querySelector('link[rel=manifest]')?.remove(); try { history.replaceState(null, '', '?k=' + encodeURIComponent(btoa(JSON.stringify(save)))); } catch {} };
let save = fresh(); try { const s = JSON.parse(localStorage.getItem('juhai.save') || carried()); if (s) { for (const k in save) if (s[k] !== undefined) save[k] = s[k]; /* saves from before the game was only about fighting */ save.pro = 1; if (!s.last && s.mechs?.length) save.last = s.mechs[s.mechs.length - 1]; if (!KIT[save.last]) save.last = 'sun'; if (save.lad && !KIT[save.lad.me]) save.lad = null; } } catch {}
const store = () => { try { localStorage.setItem('juhai.save', JSON.stringify(save)); } catch {} };
const LVL = ['簡單', '普通', '困難'], BIO = [['dusk', '地下鐵籠'], ['snow', '冠軍巨蛋'], ['storm', '暴雨鐵場']], NTH = ['一', '二', '三', '四', '五'];

const LINE = {
  f_sun: ['天曉丸', '冠軍腰帶在我這裡。想要，就自己來拿。'], f_bone: ['骸武者', '站好。你的尺寸剛好塞得進我的壓縮機。'], f_dragon: ['辰風', '你有兩隻手，我有四把刃。算數你會吧？'], f_king: ['黑御影', '你又來了。你每一次都說，這次不一樣。'],
  f_flame: ['焰童子', '爐子燒開了。要嘛你倒，要嘛我炸。'], f_lion: ['雪獅子', '……（引擎低吼。它繞著你走了半圈。）'], f_moth: ['朧月', '噓。你剛才砍到的，是我三秒前站的地方。'], f_mount: ['不動山', '我是來施工的。你站的地方，剛好要拆。'],
  f_abyss: ['渦潮', '上面好乾，好吵。跟我下去吧，下面很安靜。'], f_sakura: ['八重櫻', '綠燈一亮，我只出一刀。你先請。'], f_phoenix: ['緋鳳', '引擎熱好了。別眨眼，會錯過。'], f_asura: ['六道', '三張臉都看過你了。沒有一張點頭。'],
  pro: ['黑御影', '聯盟十二台，你排最後。天曉丸，第一場就是你。'], end0: ['鐘姥', '十二台，你全打贏了。整座競技場都在喊你的名字。'], end1: ['', '腰帶換人戴了。可是台下，已經有人在排隊。'], end2: ['', '下一場，隨時奉陪。'],
};
const g = window.__game = {
  ui, st: 'load', timers: [], hurtFx: 0, speed: 0, time: 0, save, inp, cfg, seen: new Set(),
  look(p, at, fov, sx, nx, ny, foc) { lens.aim(p, at, this.cine ? fov : fov, sx, nx, ny, foc); },
  later(t, f) { this.timers.push({ t, f }); }, say(k, who) { const l = LINE[k]; if (l) ui.say(who || l[0], l[1]); },
  duelOver, endCine, fight, menu, select, ladder, rush, finale, need: (n, f) => need(n, f), dim: 0, /** the house has seen something: voices, cameras, lamps. k 0..1 */ hype(k) { const D = this.duel; if (!D || this.tutor || this.m?.mode === 'pro') return; A.cheer(k); hypeArena(k, a.addVectors(D.me.p, D.foe.p).multiplyScalar(.5)); }, flash(k) { post.flash.value = k; },
};

// ---------- cutscenes: a list of shots, each [seconds, t => shot(pos, look, fov, nx, ny, open, focus), when it starts, where the focus starts]
/** scratch vectors for shots, handed out in turn: a shot uses five at the most */
const RV = Array.from({ length: 16 }, () => V()); let rv = 0; const R3 = (x, y, z) => RV[rv = (rv + 1) & 15].set(x, y, z);
const SH = { p: null, at: null, fov: 50, nx: 0, ny: 0, A: .008, foc: null }, shot = (p, at, fov = 50, nx = 0, ny = 0, ap = .008, foc = at) => { SH.p = p; SH.at = at; SH.fov = fov; SH.nx = nx; SH.ny = ny; SH.A = ap; SH.foc = foc; A.setEar(0); };
/** a push on rails: already moving when the shot opens, slowing as it goes, still moving when it ends */
const glide = t => (1 - (1 - t) ** 1.7) * .86 + t * .14;
function cine(shots, end, flow) { g.cine = { shots, i: 0, t: 0, end, flow }; ui.cine(true); }
function endCine() { const k = g.cine; if (!k) return; g.cine = null; ui.cine(false); ui.title(); inp.hit = {}; k.end?.(); }
function runCine(dt) { const k = g.cine; if (g.hold === 0) { inp.hit = {}; dt = 0; } k.t += dt; if ((inp.hit.jump || inp.hit.fire || inp.hit.esc || inp.hit.tap) && g.time - (k.born ??= g.time) > .5) return endCine(); let s = k.shots[k.i]; while (s && k.t > s[0]) { k.t -= s[0]; s = k.shots[++k.i]; k.shown = false; } if (!s) return endCine(); if (!k.shown) { k.shown = true; s[2]?.(); /* one take: behind the mist a shot may begin where it likes, in plain sight the lens has to travel there */ k.i || k.flow ? lens.ease(Math.min(s[3] || 1.15, s[0] * .62)) : lens.cut(1.25); } s[1](k.t / s[0], k.t); lens.calm = 0; lens.open(SH.A, 22, SH.A * .4); g.look(SH.p, SH.at, SH.fov, 0, SH.nx, SH.ny, SH.foc); }
const mixV = (p, q, t) => p.lerp(q, glide(t));

// ---------- a match
function wipe() { shotClass(false); banner.hide(); g.tutor?.end(); g.tutor = null; g.hold = 1; g.titan?.kill(); g.duel?.kill(); g.end?.m.forEach(T => T.kill()); g.end = g.titan = g.duel = null; g.timers = []; F.clearFx(); g.cine = null; ui.cine(false); ui.boss(); ui.data(); ui.vsEnd?.(); ui.combo(0); ui.tip(''); ui.title(); ui.art(); g.vic = null; g.speed = 0; g.dim = 0; g.final = false; post.flash.value = 0; g.menuT = null; F.feel.slow = 1; F.feel.slowT = 0; }
/** the opening dream: the player starts in the strongest machine of all, and learns to fight against the first it buried */
function prologue() { g.woke = false; ui.onSkip = () => g.cine ? endCine() : g.tutor ? wakeUp() : 0; fight({ mode: 'pro', me: 'king', foe: 'sun', bio: 'dream', lvl: 0 }); }
function wakeUp() { g.tutor?.end(); save.pro = 1; store(); select('ladder'); }
/** no picture is replaced by another in plain sight: the mist comes up, what has to change changes inside it, and it thins out again. A second wish while the first is still on its way takes its place.
    names: the machines that have to be there; fetched while the mist is rising, and it stays until they are */
function veil(fn, names = [], d = .42, keep = false) {
  const miss = names.filter(n => !C.protos[n]), V0 = { fn, d, ok: !miss.length, t: 0 }; if (!keep) ui.screen(); if (g.manual && V0.ok) return fn(); if (!g.vl && !(g.fade > .5)) play('veil'); g.vl?.w?.remove(); g.vl = V0; if (V0.ok) return;
  const w = V0.w = document.createElement('div'); w.className = 'wake ser'; w.textContent = `喚醒${miss.map(n => KIT[n].n).join('、')}`; const get = () => Promise.all(miss.map(n => C.loadModel(n, KIT[n].glow))).then(() => { w.remove(); V0.ok = true; if (g.manual && g.vl === V0) { g.vl = null; fn(); } }, e => { console.error(e); w.innerHTML = '模型讀不進來，檢查網路　<button class="bt">重試</button>'; w.querySelector('button').onclick = () => { w.textContent = '再試一次'; get(); }; }); get();
}
/** the mist itself, on the clock on the wall */
function mistStep(dt) {
  const q = g.vl; if (q) { g.fade = Math.min(1, (g.fade || 0) + dt / q.d); q.t += dt; if (q.w && !q.w.parentNode && !q.ok && g.fade >= 1) ui.root.append(q.w); if (g.fade >= 1 && q.ok) { g.vl = null; g.thin = 2; q.fn(); } } else if (g.thin > 0) g.thin--; else if (g.fade > 0) g.fade = Math.max(0, g.fade - dt / .95);
  const f = C.biome.fog, m = post.mist.value, k = 1 - Math.exp(-3.4 * dt); m.x += (.84 * Math.min(1, f.r) ** .4545 - m.x) * k; m.y += (.84 * Math.min(1, f.g) ** .4545 - m.y) * k; m.z += (.84 * Math.min(1, f.b) ** .4545 - m.z) * k;
}
/** o: mode (pro, ladder, versus, rush, practice), me, foe, bio, lvl, quick (no introductions) */
function fight(o) { const q = g.menuT; if (q) q.go = 1; /* from the menu the lens walks up to the machine and on, into its first shot */ veil(() => begin(o), [o.me, o.foe], q ? 1.1 : .42); }
function begin(o) {
  wipe(); settleRung(); const m = g.m = o; m.t0 = g.time; W.resetWorld(o.bio, 60 + ['dusk', 'snow', 'storm'].indexOf(o.bio), 200, true); g.st = 'play'; if (m.mode !== 'pro') { ui.onSkip = () => g.cine && endCine(); save.last = m.me; store(); } lock();
  const pr = m.mode === 'practice', r = m.rush, dy = m.day?.rule, ht = r?.ht || 0, el = r?.elite ? TUNE.elite : null, D = g.duel = new Duel(g, m.me, m.foe, o.lvl, { rounds: r || dy || m.mode === 'pro' || pr ? 1 : 2, practice: pr, dummy: 4, data: false, foeHp: r ? lerp(.62, 1.2, r.i / 11) * (ht ? 1.15 : 1) * (el?.hp || 1) : 1, foeDmg: r ? lerp(1, 1.5, r.i / 11) * r.tk * (ht ? 1.1 : 1) * (el?.dmg || 1) : 1, myHp: r ? r.max : 1, myDmg: r ? r.dmg : 1, cdK: r?.cd, ...(dy?.[2] || {}) }); if (dy) { if (dy[3]) D.F.forEach(dy[3]); if (dy[4]) D.clock = dy[4]; }
  if (r) { const f = D.me; for (const p of pairs(r.got)) f.pk[p[0]] = 1; if (f.pk.dawn) r.en = Math.max(r.en, 60); f.hp = Math.max(f.max * .08, f.max * r.hp); f.en = r.en; f.enK = r.eg; f.dcK = r.dc; f.lsK = r.ls; f.regen = r.re; f.kit = { ...f.kit, sg: (f.kit.sg || 1) * r.sg, par: f.kit.par === 0 ? 0 : (f.kit.par ?? .3) + r.par }; } if (m.mode === 'pro') { D.foe.max = D.foe.hp = 2500; D.clock = 99; }
  D.place(LX, 66, LX, -44); ui.mode('titan', D.me.kit); ui.obj('', m.mode === 'ladder' ? `征戰　第 ${m.i + 1}／11 戰` : r ? `連戰　第 ${r.i + 1}／12 場${el ? '　強敵' : ''}` : dy ? `每日擂台　${dy[0]}：${dy[1]}` : ''); A.music.mode = 'duel'; A.music.heat = .5;
  /* the card first: the picture behind it is already standing */ if (!o.quick && !pr && m.mode !== 'pro' && !g.manual) { g.hold = 0; ui.versus({ me: m.me, foe: m.foe, mine: LINE['f_' + m.me][1], his: LINE['f_' + m.foe][1], tag: m.foe === 'king' ? '冠軍' : m.mode === 'versus' ? '對手' : '守擂者', en: m.mode === 'ladder' ? m.i === 10 ? 'TITLE MATCH' : 'MAIN EVENT' : r ? 'SURVIVAL' : dy ? 'DAILY' : 'EXHIBITION', zh: dy ? `${dy[0]}：${dy[1]}` : m.mode === 'ladder' ? `征戰第 ${m.i + 1} 戰　${BIO.find(b => b[0] === o.bio)?.[1] || ''}` : r ? `連戰第 ${r.i + 1} 場` : BIO.find(b => b[0] === o.bio)?.[1] || '對戰' }, () => { g.hold = 1; if (g.cine) { g.cine.t = 0; g.cine.born = g.time; inp.hit = {}; } }); }
  const M = D.me.T, O = D.foe.T, quick = o.quick || pr; let land = quick; if (!quick) { O.stance = 'kneel'; O.y = 700; } C.warm(); prime(); const touch = () => { if (!land) { land = true; O.y = 0; D.quake(O.p.clone().setY(2), 100, D.foe, 0); F.rumble(1); } };
  cine([[2.7, t => { const p = M.at('head', R3(0, 4, 0), R3(0, 0, 0)), k = M.hipY / 63; shot(mixV(R3(p.x + 36 * k, p.y - 36, p.z - 78 * k), R3(p.x + 8 * k, p.y - 14, p.z - 70 * k), t), p, 46, .3, .27, .0125); }, () => { play('boot'); M.act('roar', 1); play('roar', M.p, voice(m.me)); ui.title(m.mode === 'pro' ? '這是你的巨骸' : KIT[m.me].sub, KIT[m.me].n); }],
    [2.2, t => { const h = Math.max(0, 1 - t * 1.35); if (!land) O.y = 700 * h * h; if (h <= 0) touch(); shot(R3(M.p.x + 48, 12, 30), R3(O.p.x, O.p.y + O.y + 45, O.p.z), 62, -.16, 0, .007); }, () => { /* the lens comes to stand where your own machine does */ g.later(.7, () => g.cine && M.show(false)); ui.title(); g.say(m.mode === 'pro' ? 'pro' : 'f_' + m.foe); }],
    [2.4, t => { touch(); O.stance = 'fight'; const p = O.at('head', R3(0, 2, 0), R3(0, 0, 0)); shot(mixV(R3(p.x + 48, p.y - 50, p.z + 84), R3(p.x + 22, p.y - 22, p.z + 72), t), p, 46, .3, .27, .0125); }, () => { M.show(false); ui.title(m.mode === 'pro' ? '這是你的對手' : KIT[m.foe].sub, KIT[m.foe].n); O.act('roar', 1); play('roar', O.p, voice(m.foe)); if (quick) g.say('f_' + m.foe); }]].slice(quick ? 2 : 0),
    () => { M.show(true); touch(); O.y = 0; O.stance = M.stance = 'fight'; M.move = O.move = null; D.camera(0, true, 1.05); g.duelT = g.time; A.music.heat = .8; if (m.mode === 'pro') { D.state = 'fight'; g.tutor = new Tutor(g, D); } else if (pr || r || dy) { D.state = 'ready'; open(D, pr ? '練習開始' : '開戰', pr ? 'TRAINING' : 'FIGHT'); if (r?.news) { const s = r.news; r.news = ''; setTimeout(() => g.duel === D && ui.pop(`湊齊「${s}」`, '#ffd98a'), 1000); } } else round(1); });
}
/** 「開戰」: the card first; only when it has left the picture may anybody move */
function open(D, s, sub) { ui.ko(s, TUNE.start.card * 1000, sub); play('ringbell', D.me.p, 1); g.hype(.6); g.later(TUNE.start.card + TUNE.start.gap, () => { if (g.duel !== D || D.state === 'over') return; inp.hit = {}; D.state = 'fight'; }); }
/** the call before each round: nobody moves until it is over */
function round(n) { const D = g.duel; if (n > 1) return veil(() => { if (g.duel === D) { g.vic = null; F.feel.slowT = 0; settleRung(); D.again(n); call(n); } }); call(n); }
function call(n) { settleRung(); /* the entrance has shown how fast this phone is: what has to give, gives before the fight, not after the first round */ const D = g.duel, last = D.wins[0] + D.wins[1] === 2; D.state = 'ready'; ui.title(); g.dim = 0; g.final = last; A.music.heat = last ? .95 : .7; ui.round?.(n, last); ui.ko(last ? '最終回合' : `第${NTH[n - 1]}回合`, 1150, last ? 'FINAL ROUND' : 'ROUND ' + n); play('bell', D.me.p, 82, 1.2); A.cheer(.4); g.later(1.15, () => { if (g.duel !== D) return; open(D, '開戰', 'FIGHT'); }); }
function duelOver(win, loser, winner) {
  const D = g.duel, m = g.m, done = D.wins[win ? 0 : 1] >= D.need; const tm = D.clock <= 0; koShot(D, loser, winner, tm); ui.combo(0); ui.warn(); ui.tip(''); /* the word waits until the light has gone */ g.later(tm ? 0 : .03, () => ui.ko(tm ? '時間到' : 'K.O.', 1500, tm ? 'TIME UP' : '擊破', 1)); loser.hs = winner.hs = .34; const pf = winner.hp >= winner.max * .995 && D.clock > 0; if (pf) g.later(.95, () => { if (g.duel !== D) return; ui.ko('完勝', 1900, 'PERFECT', 2); play('win'); g.hype(1); g.vic = heroShot(winner); winner.T.move = null; winner.T.act('roar', 1); play('roar', winner.p, voice(winner.name)); ui.title(winner.kit.sub, winner.kit.n); }); A.music.heat = .2;
  if (!pf && !tm) g.later(KOS.hero, () => { if (g.duel !== D) return; g.vic = heroShot(winner); winner.T.move = null; winner.T.act('roar', 1.1); play('roar', winner.p, voice(winner.name)); g.hype(.8); ui.title(winner.kit.sub, winner.kit.n); });
  if (!done) return g.later(pf ? 2.7 : tm ? 1.7 : 2.7, () => { if (g.duel === D) round(D.round + 1); });
  g.later(pf ? 2.75 : tm ? 1.1 : 2.5, () => { if (g.duel !== D) return; if (!pf || !win) play(win ? 'win' : 'lose'); g.vic = null; lens.roll = 0; g.dim = 0; g.hype(.8); ui.boss(); ui.mode('titan', D.me.kit); const T = winner.T, p = loser.p.clone(), q = winner.p.clone(); T.move = null; T.rule(); T.act('roar', .9); play('roar', T.p, voice(winner.name)); loser.T.stance = 'dead'; for (let i = 0; i < 4; i++) g.later(i * .45, () => { F.boom(loser.chest(V()).add(V(rand(-14, 14), rand(-10, 14), rand(-9, 9))), rand(8, 16), loser.kit.glow); play('boom', loser.p, 1); });
    /* and then it is gone: the last picture belongs to the one that stands */ if (m.mode !== 'pro') g.later(1.5, () => { if (g.duel !== D) return; loser.chest(a); F.boom(a, 30, loser.kit.glow); F.debris(a, 26, 80, 15, .9); F.dust(a, 40, 14, C.biome.dust, .5); play('crash', a, .8, 1); loser.T.show(false); });
    ui.title(win ? '勝' : '敗', winner.kit.n); /* round the one still standing, and on round it for as long as anybody is reading */ const h = T.hipY / 63, t0 = g.time, sd = Math.cos(T.yaw) < 0 ? -1 : 1, pose = () => { const t = g.time - t0, e = 1 - Math.exp(-t * .55), y = T.yaw + sd * (1 - e * .5) + .22 * Math.sin(Math.max(0, t - 2) * .11), F0 = FIT[winner.name], r = (232 - e * 20) * Math.max(h, F0[1] / 66), at = R3(q.x, q.y + F0[2], q.z), c = R3(q.x + Math.sin(y) * r, Math.max(phys.ground(q.x, q.z), 0) + 14 + e * 14, q.z + Math.cos(y) * r); lens.orbit(c, q); const k = clamp((t - 3.4) / 1.4); shot(c, at, 50, .42 + .2 * k * k * (3 - 2 * k), 0, .0095); };
    if (m.mode !== 'pro') g.vic = () => { pose(); lens.calm = 1; lens.open(SH.A, 22, SH.A * .4); lens.aim(SH.p, SH.at, SH.fov, 0, SH.nx, SH.ny, SH.foc); g.speed = 0; }; cine([[m.rush ? 2.2 : 3.6, pose, null, 1.7]], () => m.mode === 'pro' ? wakeUp() : m.rush ? win ? rushWon(D) : rushEnd(false) : result(win), true); });
}
/** the blow that ends it: nothing moves for .18 s, the picture goes black and gold, then a sixth of the speed, the lens on the floor, looking up at what is coming apart */
function koShot(D, loser, winner, tm) {
  const G = loser.kit.glow, h = loser.T.hipY / 63; F.rumble(1); A.duckMusic(.45); play('ringbell', loser.p, 3); g.hype(1); g.later(.25, () => g.hype(1)); g.later(.8, () => flashes(24, 1.2)); if (tm) { F.slowmo(.3, .9); play('bell', loser.p, 55, 1.6); return; }
  F.hitstop(KOS.still); F.slowmo(KOS.slow, KOS.t); post.flash.value = .62; C.impactPost(KO, 1, .5); g.dim = 1; play('clang', loser.p, .7); play('boom', loser.p, .7); play('crash', loser.p, .8); const p = loser.chest(V()), out = V().subVectors(loser.p, winner.p).setY(0).normalize(); /* a cross of white light as tall as the picture, held for as long as nothing moves */ F.star(p, 112, winner.kit.glow, out, .045, 0, 1); F.star(p, 56, [1, .95, .85], UPK, .045, 0, 0); F.light(p, [1, .95, .85], 26000, 480); F.boom(p, 15, G); F.debris(p, 34, 70, 16); F.inkSplash(p, out, 'punish', 1.8); F.weld(p, out, 1.6); for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283 + rand(.5); F.debris(V(loser.p.x + Math.sin(an) * 14, loser.p.y + rand(30, 80) * h, loser.p.z + Math.cos(an) * 14), 5, 80, 11, .9); }
  for (let i = 0; i < 5; i++) g.later(.05 + i * .06, () => { F.boom(loser.chest(V()).add(V(rand(-16, 16), rand(-22, 20), rand(-9, 9))), rand(9, 17), G); play('boom', loser.p, .9 + i * .08); });
  /* on the floor at its feet, and round it for as long as it falls: first the side it was struck from, then its face, then the dust it goes down in */
  const sd = out.z < 0 ? -1 : 1, t0 = g.time, c = V(), at = V(), ph = Math.atan2(out.x, out.z); let dusted = 0; g.vic = () => {
    const t = g.time - t0, e = 1 - Math.exp(-t * 2.4), y = ph + sd * (1.62 - .85 * e), r = (124 - 20 * e) * h; c.set(loser.p.x + Math.sin(y) * r, Math.max(phys.ground(loser.p.x, loser.p.z), 0) + 9 + 4 * e, loser.p.z + Math.cos(y) * r); if (c.x < LX + 34) c.x = LX + 34 + (LX + 34 - c.x) * .5; lens.orbit(c, loser.p); lens.calm = 0; lens.roll = (.11 - .07 * e) * sd; lens.open(.0095, 40, .005); at.set(loser.p.x, loser.p.y + loser.T.y * .8 + (62 - 18 * e) * h, loser.p.z); lens.aim(c, at, 58 - 7 * e, 0, 0, .02); g.speed = .16; g.dim = 1;
    if (Math.random() < .3) { loser.chest(at); at.x += rand(-16, 16); at.y += rand(-34, 22); F.arc(at, c.copy(at).add(R3(rand(-22, 22), rand(-26, 12), rand(-22, 22))), 1.1); }
    if (!dusted && t > .12 && loser.T.y < 2) { dusted = 1; F.ring(R3(loser.p.x, 2, loser.p.z), 96, .8, [1, .8, .55], 3); F.dust(loser.p, 40, 22, C.biome.dust, .28); F.debris(loser.p, 16, 60, 14, .7); play('stomp', loser.p, .7, 1); }
  };
  lens.cut(1);
}
/** a head and shoulders of the one still standing, from below, coming closer */
function heroShot(w) { const t0 = g.time, sd = Math.cos(w.T.yaw) < 0 ? -1 : 1, h = w.T.hipY / 63; lens.cut(1.2); return () => { const e = 1 - Math.exp(-(g.time - t0) * .9), H = w.T.at('head', R3(0, 0, 0), R3(0, 0, 0)), y = w.T.yaw + sd * (.95 - .2 * e), r = (158 - 20 * e) * h, c = R3(H.x + Math.sin(y) * r, Math.max(10, H.y - 34 * h), H.z + Math.cos(y) * r); lens.orbit(c, H); lens.calm = 0; lens.roll = -.045 * sd; lens.open(.0125, 20, .005); H.y -= 17 * h; lens.aim(c, H, 44, 0, 0, .1); g.speed = 0; g.dim = .8; }; }
/** K.O.: still 靜止閃白秒數, slow 慢動作倍率, t 慢動作秒數, hero 幾秒(遊戲時間)後切到勝者特寫 */
const KOS = { still: .18, slow: .18, t: 1.6, hero: .78 }, UPK = V(.25, 1, .1);
const KO = [1, .62, .16], mmss = q => `${q / 60 | 0} 分 ${Math.floor(q % 60)} 秒`;
function result(win) {
  const D = g.duel, m = g.m, F0 = KIT[m.foe], lad = m.mode === 'ladder', t = g.time - g.duelT; g.st = 'result'; ui.tip(''); ui.mode(); unlock(); A.music.mode = 'end'; let end = false; const sc = 46 + Math.min(18, D.parries * 4) + Math.min(16, D.best) + (D.wins[1] ? 0 : 14) + clamp(1 - t / 200) * 14, gr = sc > 84 ? 'S' : sc > 66 ? 'A' : 'B';
  if (lad && win) { const L = save.lad; if (L && L.me === m.me) { L.i++; if (L.i >= 11) { end = true; save.won[m.me] = Math.max(save.won[m.me] || 0, L.lvl + 1); save.lad = null; } } store(); }
  const got = practiceLess(m) ? earn(save, m.me, D) : 0, dn = m.day; if (dn && win) { const s = save.day; if (s && s.d === dn.d && m.i === s.i) s.i++; } store(); const more = dn && win && m.i < 2, clr = dn && win && m.i === 2;
  const nx = lad && win && !end ? foes(m.me)[save.lad.i] : null, show = () => ui.screen(`<div class="res"><div class="hd"><span>${MODE[m.mode] || ''}</span><span>${BIO.find(b => b[0] === m.bio)?.[1] || ''}</span></div><div class="rw">${mt(win ? '勝利' : '敗北')}<h2 class="ser">${end ? '征戰完成' : clr ? '今日擂台完成' : win ? `擊倒${F0.n}` : `敗給${F0.n}`}</h2></div>${win ? `<b class="gr ${gr}">${gr}</b>` : ''}<p>${end ? `${KIT[m.me].n}打贏了十一具巨骸。` : clr ? '明天換新的規則和對手。' : more ? `還有 ${2 - m.i} 場。下一個，<b class="hi">${KIT[dn.foes[m.i + 1]].n}</b>` : win ? nx ? `下一個，<b class="hi">${KIT[nx].n}</b>。${KIT[nx].role}` : '' : advice(D) || `它的弱點：${F0.weak}`}</p><div class="kv"><div><span>比賽時間</span><b>${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}</b></div><div class="b"><span>最高連擊</span><b>${D.best}</b></div><div class="b"><span>完美防禦</span><b>${D.parries}</b></div><div class="b"><span>處決次數</span><b>${D.exn}</b></div></div>${practiceLess(m) ? goalRow(m.me, got) : ''}<div class="row"><button class="bt hot" id="go">${nx || more ? '下一戰' : '再打一場'}</button>${!win && m.lvl > 0 && !dn ? '<button class="bt" id="ez">調低難度</button>' : ''}<button class="bt" id="pk">${lad && !end ? '出招表' : '換機甲'}</button><button class="bt" id="mn">主選單</button></div></div>`, s => { const on = (k, f) => { const e = s.querySelector(k); if (e) e.onclick = f; }; on('#go', () => nx ? ladder() : end ? select('ladder') : more ? dayFight(m.me, m.i + 1) : fight({ ...m, quick: true })); on('#ez', () => { if (lad && save.lad) { save.lad.lvl = Math.max(0, save.lad.lvl - 1); store(); } fight({ ...m, lvl: m.lvl - 1, quick: true }); }); on('#pk', () => lad && !end ? moves(m.me, show) : select(m.mode)); on('#mn', menu); }, false);
  if (end) finale(m.me, () => { g.st = 'end'; show(); }); else show();
}
/** 練習與教學不算目標 */
const practiceLess = m => m.mode !== 'practice' && m.mode !== 'pro';
/** the three things to do with this machine: done, done just now, still open */
const goalRow = (n, got = 0) => `<div class="gl">${GOALS(n).map((q, i) => { const on = stars(save, n) >> i & 1; return `<div class="${on ? 'on' : ''}${got >> i & 1 ? ' new' : ''}"><i></i><span>${q[0]}</span></div>`; }).join('')}</div>`;
const dayOf = me => ({ ...daily(me), d: today() }), dayFight = (me, i) => { const q = dayOf(me); if (save.day?.d !== q.d) save.day = { d: q.d, i: 0 }; store(); fight({ mode: 'daily', me, foe: q.foes[i], bio: q.bio, lvl: i, i, day: q, quick: i > 0 }); };
const moves = (n, back) => ui.screen(`<div class="pan"><header><button class="bk" id="bk" aria-label="返回">${ic('back')}</button><h2 class="ser">${KIT[n].n}　出招表</h2></header>${goalRow(n)}${sheet(n)}</div>`, s => { s.querySelector('#bk').onclick = back; });

// ---------- 征戰: the other eleven, one after another, the king last
const foes = me => { const L = ORDER.filter(n => n !== me); return L; };
function ladder(me, lvl) { if (me) { save.lad = { me, lvl, i: 0 }; save.lvl = lvl; store(); } const L = save.lad, foe = foes(L.me)[L.i]; fight({ mode: 'ladder', me: L.me, foe, bio: KIT[foe].bio, i: L.i, lvl: clamp(L.lvl + (L.i < 2 ? -1 : L.i > 8 ? 1 : 0), 0, 2) }); }

// ---------- 十二連戰: wounds carry over, one gift after every win
const GIFT = {
  soul: ['緊急搶修', '立刻修復 45% 血量', r => { r.hp = Math.min(1, r.hp + .45); }], edge: ['磨利武器', '傷害 +15%', r => { r.dmg *= 1.15; }], bone: ['加厚裝甲', '血量上限 +18%', r => { r.max *= 1.18; }], fire: ['超頻引擎', '奧義集氣 +40%', r => { r.eg += .4; }],
  wind: ['輕量化', '閃避耗力少 30%', r => { r.dc *= .7; }], mirror: ['預判雷達', '完美防禦的時機更寬', r => { r.par += .06; }], leech: ['能量回收', '造成傷害的 4% 補回自己', r => { r.ls += .04; }], crack: ['破甲彈頭', '更快把對手打到站不穩', r => { r.sg *= 1.3; }],
  quick: ['強化散熱', '三招技能的等待時間少 20%', r => { r.cd *= .8; }], moss: ['自動修復', '戰鬥中慢慢回血', r => { r.re += .004; }],
  mad: ['拆除限速', '傷害 +40%，但血量上限 −20%', r => { r.dmg *= 1.4; r.max *= .8; }], heavy: ['重裝鋼板', '受傷減 25%，但閃避耗力 +50%', r => { r.tk *= .75; r.dc *= 1.5; }], fast: ['暴走引擎', '奧義集氣加倍，但場間回復減半', r => { r.eg += 1; r.heal *= .5; }],
};
/** two gifts that belong together wake a third thing. key: what the duel asks for */
const PAIR = [
  ['break', 'edge', 'crack', '破陣', '對手站不穩時，傷害再 +50%'], ['rage', 'leech', 'mad', '紅線狂飆', '血量低於一半時，傷害 +30%，回血加倍'], ['ghost', 'wind', 'mirror', '無影', '閃開或彈開攻擊後 3 秒，傷害 +40%'],
  ['chain', 'fire', 'quick', '連環', '放奧義時，三招技能立刻轉好'], ['mount', 'bone', 'heavy', '不動', '血量過半時，出招不會被普通攻擊打斷'], ['life', 'moss', 'fast', '永動核心', '奧義集滿時，回血快三倍'],
  ['flow', 'edge', 'quick', '連斬', '整套連擊打完，技能等待少 2 秒'], ['quake', 'crack', 'heavy', '反震', '防禦擋下攻擊，對手也會站不穩'], ['spring', 'leech', 'moss', '連打充能', '連擊第 5 下起，每一下都回血'],
  ['burst', 'fire', 'mad', '爆發', '奧義傷害 +50%'], ['dawn', 'fire', 'fast', '先聲', '每場開打時奧義至少有六成'],
];
const pairs = got => PAIR.filter(p => got.includes(p[1]) && got.includes(p[2]));
/** what a gift would wake with those already taken, or whom it is waiting for */
const omen = (k, got) => { const mine = PAIR.filter(p => (p[1] === k || p[2] === k) && !(got.includes(p[1]) && got.includes(p[2]))), full = mine.filter(p => got.includes(p[1] === k ? p[2] : p[1])); return full.length ? full.map(p => `<em>湊齊「${p[3]}」：${p[4]}</em>`).join('') : mine.length ? `<small>搭配${mine.map(p => GIFT[p[1] === k ? p[2] : p[1]][0]).join('、')}會有額外效果</small>` : ''; };
function rush(me, ht = 0) { const o = NAMES.filter(n => n !== 'king'); for (let i = o.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } rushStart({ me, order: [...o, 'king'], i: 0, hp: 1, max: 1, dmg: 1, eg: 1, dc: 1, par: 0, ls: 0, sg: 1, cd: 1, re: 0, tk: 1, heal: .16, en: 40, got: [], t: 0, ht, elite: 0 }, me); }
/** a machine whose three goals are done brings one gift of its choice with it */
function rushStart(r, me) { if (r.ht > 1) r.heal *= .5; if (!master(save, me)) return rushNext(r); giftPage(r, `${KIT[me].n}　專精`, '三個目標都完成了，開場先選一樣強化：', 1, () => rushNext(r)); }
function rushNext(r) { const foe = r.order[r.i]; fight({ mode: 'rush', me: r.me, foe, bio: KIT[foe].bio, lvl: r.ht > 2 || r.i > 6 ? 2 : r.i < 2 ? 0 : 1, rush: r, quick: r.i > 0 }); }
function rushWon(d) {
  const r = g.m.rush; r.t += g.time - g.duelT; r.i++; r.hp = d.me.hp / d.me.max; r.en = d.me.en; const o = save.rush || { n: 0 }, all = r.i >= 12; if (r.i > o.n || all && (!o.t || r.t < o.t)) save.rush = { n: r.i, t: all ? r.t : o.t, me: r.me }; if (all) save.heat = Math.max(save.heat, Math.min(HEAT.length - 1, r.ht + 1)); const got = earn(save, r.me, d), el = r.elite; r.elite = 0; store(); g.st = 'result'; ui.mode(); unlock(); if (all) return rushEnd(true);
  r.hp = Math.min(1, r.hp + r.heal); giftPage(r, `擊倒${d.foe.kit.n}`, `血量 ${Math.round(r.hp * 100)}%。${el ? '強敵倒下，可以拿兩樣：' : '從它身上取走一樣：'}`, el ? 2 : 1, () => fork(r), got);
}
/** three to choose from, one or two to take */
function giftPage(r, title, line, n, then, got = 0) {
  const pool = Object.keys(GIFT).filter(k => (k !== 'soul' || r.hp < .75) && !(k === 'mirror' && KIT[r.me].par === 0)), P = []; while (P.length < 3) { const k = pick(pool); if (!P.includes(k)) P.push(k); } /* a pair that is only one short is more likely to be offered than not */ const want = pool.filter(k => !r.got.includes(k) && !P.includes(k) && PAIR.some(p => p[1] === k && r.got.includes(p[2]) || p[2] === k && r.got.includes(p[1]))); if (want.length && Math.random() < .65) P[2] = pick(want); if (r.hp < .4 && !P.includes('soul')) P[0] = 'soul'; let left = n; g.st = 'result';
  ui.screen(`<div class="res wide"><div class="hd"><span>連戰　第 ${r.i}／12 場</span><span>戰利品</span></div><h2 class="ser">${title}</h2><p>${line}</p><div class="gift">${P.map(k => `<button class="up" data-g="${k}"><b class="ser">${GIFT[k][0]}</b><span>${GIFT[k][1]}</span>${omen(k, r.got)}</button>`).join('')}</div>${pairs(r.got).length ? `<p class="hz">已湊齊：${pairs(r.got).map(p => p[3]).join('、')}</p>` : ''}${got ? goalRow(r.me, got) : ''}</div>`, s => s.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { if (b.disabled) return; b.disabled = true; b.classList.add('took'); const k = b.dataset.g; GIFT[k][2](r); const m = pairs(r.got).length; r.got.push(k); const w = pairs(r.got); r.news = w.length > m ? PAIR.filter(p => (p[1] === k || p[2] === k) && w.includes(p)).map(p => p[3]).join('、') : r.news || ''; play('ok'); if (--left <= 0) then(); }), false);
}
/** two ways on: the plain one, or a stronger one that is worth two gifts. The last fight has no choice */
function fork(r) {
  if (r.i > 9) return rushNext(r); const A = r.order[r.i], B = r.order[r.i + 1], card = (n, e) => `<button class="up rv ${e ? 'el' : ''}" data-n="${e}" style="${wear(n)}"><i style="${cut(n, 1.35, 1.6)}"></i><b class="ser">${KIT[n].n}</b><span>${KIT[n].role}</span><em>${e ? '強敵：血更厚、更痛。打贏拿兩樣' : '打贏拿一樣'}</em></button>`;
  ui.screen(`<div class="res wide"><div class="hd"><span>連戰　第 ${r.i + 1}／12 場</span><span>血量 ${Math.round(r.hp * 100)}%</span></div><h2 class="ser">選下一個對手</h2><div class="gift">${card(A, 0)}${card(B, 1)}</div></div>`, s => s.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { if (+b.dataset.n) { r.order[r.i] = B; r.order[r.i + 1] = A; r.elite = 1; } play('ok'); rushNext(r); }), false);
}
const tally = L => [...new Set(L)].map(k => { const n = L.filter(q => q === k).length; return GIFT[k][0] + (n > 1 ? ' ×' + n : ''); }).join('　');
function rushEnd(win) {
  const r = g.m.rush; g.st = 'result'; ui.tip(''); ui.mode(); unlock(); A.music.mode = 'end'; const b = save.rush || { n: 0 };
  ui.screen(`<div class="res"><div class="hd"><span>連戰</span></div><div class="rw">${mt(win ? '完勝' : '敗北')}<h2 class="ser">${win ? '十二連戰　全破' : `倒在第 ${r.i + 1} 場`}</h2></div><p>${win ? `${KIT[r.me].n}一口氣打完了十二場。${r.ht < HEAT.length - 1 ? `已開放「${HEAT[r.ht + 1][0]}」。` : ''}` : advice(g.duel) || `它的弱點：${KIT[r.order[r.i]].weak}`}</p><div class="kv"><div class="b s"><span>戰鬥時間</span><b>${mmss(r.t)}</b></div><div class="s"><span>最佳紀錄</span><b>${b.n >= 12 ? '全破　' + mmss(b.t) : b.n + ' 場'}</b></div></div>${r.got.length ? `<p class="tk">${tally(r.got)}</p>` : ''}${pairs(r.got).length ? `<p class="hz">湊齊：${pairs(r.got).map(p => p[3]).join('、')}</p>` : ''}<div class="row"><button class="bt hot" id="re">再挑戰一次</button><button class="bt" id="hg">換機甲</button><button class="bt" id="mn">主選單</button></div></div>`, s => { s.querySelector('#re').onclick = () => rush(r.me, r.ht); s.querySelector('#hg').onclick = () => select('rush'); s.querySelector('#mn').onclick = menu; }, false);
}

/** the last scene: the winner in the middle, the eleven it beat getting up again one by one */
function finale(me, done) {
  veil(() => {
    wipe(); W.resetWorld('dawn', 31, 330); g.st = 'end'; ui.mode(); unlock(); A.music.mode = 'end'; A.music.heat = 0; const lead = me === 'king' ? 'sun' : 'king', L = NAMES.filter(n => n !== me && n !== lead); L.splice(5, 0, lead);
    const E = g.end = { t: 0, m: L.map((n, i) => { const T = new Titan(n, 1, false), an = (i - 5) * .35, x = Math.sin(an) * 262, z = -Math.cos(an) * 262; T.place(x, z, Math.atan2(-x, -z)); T.stance = 'kneel'; T.on = 0; T.at0 = n === lead ? 17.6 : 5.4 + (i > 5 ? i - 1 : i) * .85; for (let k = 0; k < 90; k++) T.update(1 / 30); return T; }) }; const H = new Titan(me, 1, false); H.place(0, 0, Math.PI); H.stance = 'idle'; H.on = 1; H.at0 = 0; E.m.push(H);
    const Q = E.m[5], gy = phys.ground(0, 0), hd = T => T.at('head', R3(0, 2, 0), R3(0, 0, 0));
    cine([[5.2, t => shot(mixV(R3(64, gy + 9, 128), R3(40, gy + 16, 104), t), R3(0, gy + lerp(74, 60, glide(t)), -30), 56, .24, 0, .006), () => g.later(1.2, () => g.say('end0'))],
      [9.6, t => { const y = lerp(-1.75, 1.75, lerp(t, smooth(0, 1, t), .6)); shot(R3(Math.sin(y) * 104, gy + lerp(22, 46, t), -Math.cos(y) * 104), R3(Math.sin(y) * 262, gy + 62, -Math.cos(y) * 262), 60, .2, 0, .005); }, null, 1.8],
      [6, t => { const h = hd(Q), s = 1 - glide(t) * .3; shot(R3(h.x + 34 * s, h.y - 22, h.z + 74 * s), h, 44, -.3, .27, .0125); }, () => { g.say('end1', KIT[lead].n); }, 1.8],
      [8.2, t => { const k = t * t * (3 - 2 * t); shot(R3(30, gy + 30, 110).lerp(R3(14, gy + 138, 392), k), R3(0, gy + lerp(74, 36, k), -120 * k), lerp(52, 60, k), 0, 0, .0045); }, () => { g.say('end2', KIT[me].n); g.later(2.6, () => { ui.title('十二具　同立', '巨骸'); startle(); for (const T of E.m) T.act('roar', .9); play('roar', Q.p, .7); play('roar', H.p, voice(me)); F.rumble(.6); for (const T of E.m) F.dust(T.p, 26, 5, C.biome.dust, .3); }); }]], done);
  }, NAMES);
}
function endStep(dt) {
  const E = g.end; E.t += dt; for (const T of E.m) { if (!T.on && E.t > T.at0) { T.on = .01; T.rule(); play('bell', T.p, T === E.m[5] ? 41 : pick([82, 98, 110, 123, 147]), 1.3); F.ring(T.p.clone().setY(T.p.y + 3), 60, 1.2, KIT[T.name].glow, 3); F.dust(T.p, 22, 5, C.biome.dust, .3); } if (T.on) T.on = Math.min(1, T.on + dt * .9); T.glow(T.on ? .1 + T.on * (1.5 + 2.4 * (1 - T.on)) : .02); T.update(dt); }
}

// ---------- menus
export const need = (names, fn) => veil(fn, names);
/** in the hall every lock is heard: a latch for a joint; a planted weapon shakes the floor and throws light */
function lock1(k, T) { if (g.st !== 'menu' || g.titan !== T) return; const q = g.menuT; T.at('handR', CH0, a); if (k === 'slam') { play('stomp', T.p, 1.6, .5, 'steel', 'steel'); a.y = 1; F.ring(a, 34, .5, KIT[T.name].glow, 2); F.dust(a, 10, 4, C.biome.dust, .3); q.pu = Math.max(q.pu || 0, .8); } else if (k === 'clash') { play('clang', T.p, 1.1, .55, 'steel'); F.spark(a, 26, 60, KIT[T.name].glow); q.pu = Math.max(q.pu || 0, .8); } else { play('latch', T.p, .55); q.pu = Math.max(q.pu || 0, .22); } if (!q.up) { q.up = 1; q.pu = 1.3; play('roar', T.p, voice(T.name)); } }
function stage(name, x = 0) { const keep = g.menuT; wipe(); g.menuT = keep; W.resetWorld('dusk', 7, 165, true); const T = g.titan = new Titan(name); T.mat.defines.RIM = '1.2'; T.makeTrail(KIT[name].glow); T.place(0, 0, .35); T.rule(true, .5).update(0); T.y = 230; T.glow(0); T.onLock = lock1; W.bare(); F.setWeather({ ash: 0, wind: 0 }); banner.show(name); ui.wear(name); const o = g.menuT || {}; g.menuT = { x, t: 0, spin: 0, sv: -.8, in: new C.Dyn(.75, .9, 0), hv: new C.Dyn(1.6, .9, 0), z: o.z || new C.Dyn(.6, 1, 0, 200), nx: o.nx || new C.Dyn(.6, 1, 0, .3), cy: o.cy || new C.Dyn(.6, 1, 0, 60), ox: o.ox || new C.Dyn(.6, 1, 0, 0), box: o.box || [-.3, .95, -.9, .95], show: Math.random() * 6 | 0, rest: 3.2, on: 0, px: null, hov: false, warm: 0 }; g.st = 'menu'; T.uAura.value.set(...KIT[name].glow.map(x => .25 + x * .75), 0); ui.mode(); unlock(); A.music.mode = 'menu'; A.music.heat = .2; }
const MODE = { ladder: '征戰', daily: '每日擂台', rush: '連戰', versus: '對戰', practice: '練習' }, ABOUT = { ladder: '連打十一台，拿下冠軍', versus: '自選對手和場地', rush: '一條血打十二場', practice: '隨便打，不會輸' };
const sel = { me: save.lad?.me || save.last, foe: 'bone', bio: 'snow', lvl: save.lvl, mode: 'ladder', ht: 0 }; if (sel.foe === sel.me) sel.foe = 'sun';
/** where on the page the machine may stand: what the words leave free, in shares of the picture -1..1. Read from the page itself, so it is right on every telephone */
const room = (l, r, t, b) => { const q = g.menuT, w = C.view.w, h = C.view.h; if (q) q.box = [l / w * 2 - 1, r / w * 2 - 1, 1 - b / h * 2, 1 - t / h * 2]; };
const hallOf = (n, f) => { if (g.st !== 'menu') { veil(() => { stage(n, 1); f(); }, [n]); return true; } if (g.titan?.name !== n || g.vl) veil2(n); g.m = null; g.menuT.go = 0; return false; };
/** as many whole sentences as two lines hold */
const brief = t => { const L = t.match(/[^。；]+[。；]/g) || [t]; let o = L[0]; for (const s of L.slice(1)) { if ((o + s).length > 37) break; o += s; } return o.replace(/；$/, '。'); };
const dayI = () => save.day?.d === today() ? save.day.i % 3 : 0;
/** the first page. One question: what do you want to do */
function menu() {
  const nm = sel.me; if (hallOf(nm, menu)) return; const L = save.lad, R = save.rush, DY = dayOf(nm), di = save.day?.d === DY.d ? save.day.i : 0, note = { daily: di > 2 ? '今天已完成' : `今天：${DY.rule[0]}${di ? `　${di}／3` : ''}`, ladder: L ? `${KIT[L.me].n}　第 ${L.i + 1}／11 戰` : ABOUT.ladder, versus: ABOUT.versus, rush: R?.n ? `最佳 ${R.n >= 12 ? '全破' : R.n + ' 場'}` : ABOUT.rush, practice: ABOUT.practice }, tl = (id, i, n) => `<button id="${id}">${ic(i)}<span>${n}</span></button>`;
  ui.screen(`<div class="hall home"><div class="hm">${mt('巨骸', 'lg')}<div class="ms">${Object.keys(MODE).map((k, i) => `<button class="${i ? '' : 'hot'}" data-m="${k}"><b>${k === 'ladder' && L ? '繼續征戰' : MODE[k]}</b><small>${note[k]}</small></button>`).join('')}</div><div class="tot">${row(7)}<b>${total(save)}</b>／36 個目標</div></div><div class="ut">${tl('nb', 'flag', '教學')}${tl('hp', 'book', '玩法')}${tl('st', 'gear', '設定')}${C.full.can() || C.full.ask() ? tl('fs', 'full', '全螢幕') : ''}</div></div>`, s => {
    const on = (q, f) => { const e = s.querySelector(q); if (e) e.onclick = f; }, hm = s.querySelector('.hm'); room(hm.offsetLeft + hm.offsetWidth + 8, s.querySelector('.ut').offsetLeft - 4, 8, C.view.h - 14); for (const b of s.querySelectorAll('[data-m]')) b.onclick = () => { A.initAudio(); select(b.dataset.m); };
    on('#nb', () => { A.initAudio(); prologue(); }); on('#hp', () => ui.help(menu, prologue)); on('#st', () => ui.settings(menu)); on('#fs', C.full.can() ? C.full.flip : () => { carry(); try { localStorage.setItem('juhai.fs', 1); } catch {} ui.large(menu); }); if (!C.full.can() && !localStorage.getItem('juhai.fs')) s.querySelector('#fs')?.classList.add('new'); fetchNext();
  }, false);
}
/** the second page. Heads on the left, the whole machine in the middle, what it can do on the right, one button to go on. Touch a skill and the machine shows it */
function select(mode, who = 'me') {
  sel.mode = mode; const nm = sel[who]; if (hallOf(nm, () => select(mode, who))) return;
  const two = mode === 'versus' || mode === 'practice', foe = who === 'foe', led = (n, v) => `<div><span>${n}</span><i style="--v:${clamp(v, .12, 1).toFixed(2)}"></i></div>`, seg = (id, L, v) => `<div class="sg" id="${id}">${L.map(([k, n]) => `<button class="${k === v ? 'hot' : ''}" data-v="${k}">${n}</button>`).join('')}</div>`;
  const run = () => !foe && mode === 'ladder' && save.lad?.me === sel.me ? save.lad : null, words = () => { const n = sel[who], k = KIT[n]; return `<h2 class="ser">${mt(k.n)}</h2><div class="sb"><span>${k.sub}</span>${foe ? '' : `<button id="gl">${row(stars(save, n))}目標・招式</button>`}</div><div class="led">${led('耐久', (k.hp - 700) / 520)}${led('火力', ((k.dmg * (k.sg || 1)) - .7) / .72)}${led('速度', (k.spd - 12) / 25)}</div><div class="kt">${['q', 'f', 'r', 'e'].map(q => `<button class="${q === 'e' ? 'e' : ''}" data-k="${q}">${pic(n, q)}<b>${k[q].n}</b></button>`).join('')}</div><p class="ds"><b>${k.role.split('・')[0]}</b>${brief(k.trait[1])}</p>`; };
  const more = () => `${mode === 'daily' ? `<p class="rl"><b>${dayOf(sel.me).rule[0]}</b>${dayOf(sel.me).rule[1]}</p>` : ''}${mode === 'rush' && save.heat ? seg('ht', HEAT.slice(0, save.heat + 1).map((q, i) => [i, q[0]]), sel.ht) : ''}${foe && mode === 'versus' ? seg('bi', BIO, sel.bio) : ''}${foe && mode === 'versus' || !foe && mode === 'ladder' && !run() ? seg('lv', LVL.map((n, i) => [i, n]), sel.lvl) : ''}${run() ? '<button class="x" id="nw">從第一戰重新開始</button>' : ''}`, act = () => { const L = run(); return mode === 'daily' ? `第 ${dayI() + 1} 戰` : two && !foe ? '選對手' : L ? `第 ${L.i + 1} 戰　繼續` : '出戰'; };
  ui.screen(`<div class="hall sel${foe ? ' his' : ''}"><header><button class="bk" id="bk" aria-label="返回">${ic('back')}</button><h1 class="ser">${foe ? '選對手' : '選機甲'}</h1><span>${MODE[mode]}</span></header><div class="pick">${NAMES.map(n => `<button class="pf ${n === nm ? 'hot' : ''} ${master(save, n) ? 'won' : ''}" data-n="${n}" style="${wear(n)}" aria-label="${KIT[n].n}"><i style="${cut(n, 1.5, 1.45)}"></i><b>${KIT[n].n}</b>${row(stars(save, n))}</button>`).join('')}</div><div class="side"><div class="pit">${words()}</div><div class="act"><div class="cs"></div><button class="go" id="go"><b></b></button></div></div></div>`, s => {
    const on = (q, f) => { const e = s.querySelector(q); if (e) e.onclick = f; }, row = s.querySelector('.pick'), side = s.querySelector('.side'), ds = () => s.querySelector('.ds');
    const wire = () => { s.querySelector('.cs').innerHTML = more(); ui.put(s.querySelector('#go b'), act()); ui.forge(s); for (const [id, f] of [['#bi', v => sel.bio = v], ['#lv', v => sel.lvl = +v], ['#ht', v => { sel.ht = +v; ds().innerHTML = `<b>${HEAT[+v][0]}</b>${HEAT[+v][1]}`; }]]) for (const b of s.querySelectorAll(id + ' button')) b.onclick = () => { f(b.dataset.v); play('latch', null, .5); for (const e of b.parentNode.children) e.classList.toggle('hot', e === b); }; on('#gl', () => moves(sel[who], () => select(mode, who))); on('#nw', () => { save.lad = null; store(); wire(); });
      for (const b of s.querySelectorAll('[data-k]')) b.onclick = () => { const k = b.dataset.k, K = KIT[sel[who]][k]; for (const e of b.parentNode.children) e.classList.toggle('hot', e === b); ds().innerHTML = `<b>${k === 'e' ? '氣滿' : K.c + ' 秒'}</b>${K.t}`; play('latch', null, .5); perform([sel[who] + k.toUpperCase()]); }; }; wire();
    room(row.offsetLeft + row.offsetWidth + 6, side.offsetLeft - 6, 8, C.view.h - 12);
    for (const b of s.querySelectorAll('[data-n]')) b.onclick = () => { const n = b.dataset.n; if (n === sel[who]) { boast(); return; } sel[who] = n; if (foe) sel.bio = KIT[n].bio; for (const e of row.children) e.classList.toggle('hot', e === b); const w = s.querySelector('.pit'); w.innerHTML = words(); wire(); play('latch', null, .7); for (const [i, e] of [...w.children].entries()) e.animate([{ transform: 'translateX(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 30 + i * 35, fill: 'backwards', easing: 'cubic-bezier(.05,.7,.1,1)' }); veil2(n); };
    on('#go', () => { A.initAudio(); if (!foe && mode === 'ladder') return run() ? ladder() : ladder(sel.me, sel.lvl); if (two && !foe) return select(mode, 'foe'); if (mode === 'daily') return dayFight(sel.me, dayI()); if (mode === 'rush') return rush(sel.me, sel.ht); fight({ mode, me: sel.me, foe: sel.foe, bio: mode === 'practice' ? KIT[sel.foe].bio : sel.bio, lvl: mode === 'practice' ? 0 : sel.lvl }); });
    on('#bk', () => foe ? select(mode) : menu()); fetchNext();
  }, false);
}
/** the machine shows something: a list of moves, one after the other */
const perform = L => { const q = g.menuT; if (q && q.up && g.titan) { q.seq = L.slice(); q.rest = 7; } };
/** what it does when it is touched: its own heaviest swing, then it lets everybody know */
const boast = () => { perform([g.titan.name + 'H', 'roar']); if (g.menuT) g.menuT.pu = 1; };
/** 待機時每隔幾秒自己耍一段: 輪流是連段、重擊、三招、吼 */
const SHOW = n => [[n + '1', n + '2'], [n + 'H'], [n + 'Q'], [n + '1', n + '2', n + '3'], [n + 'F'], ['roar']], EVERY = [5, 8];
/** the others are brought in one at a time while the first is being looked at, the neighbours first, so that a touch is enough */
let bringing = false; function fetchNext() { if (bringing || g.manual || g.st !== 'menu') return; const i = NAMES.indexOf(g.titan?.name), n = NAMES.map((n, k) => [Math.min((k - i + 12) % 12, (i - k + 12) % 12), n]).sort((a, b) => a[0] - b[0]).find(e => !C.protos[e[1]])?.[1]; if (!n) return; bringing = true; setTimeout(() => C.loadModel(n, KIT[n].glow).catch(() => {}).finally(() => { bringing = false; fetchNext(); }), 700); }
/** another machine steps out of the mist; the page of words stays */
const veil2 = n => veil(() => { const q = g.menuT; stage(n, 1); if (q) { g.menuT.box = q.box; } }, [n], .15, true);
function pauseGame() { if (g.st !== 'play' || g.paused || g.vl) return; g.paused = true; inp.on = false; unlock(); A.pause(true); showPause(); }
function resume() { g.paused = false; ui.screen(); inp.on = true; inp.hit = {}; lock(); A.pause(false); }
function showPause() {
  const m = g.m, D = g.duel, pr = m.mode === 'practice'; ui.screen(`<div class="pan"><small class="hz">每秒 ${Math.round(g.hz || 0)} 張・畫質 ${5 - Math.min(4, Math.round(C.dyn.step / (LADDER.length - 1) * 4))}／5</small>${pr ? `<div class="op">${[['對打', 4], ['站著', 0], ['站著擋', 1], ['蹲著擋', 3], ['燃盡擋', 5], ['只會出招', 2]].map(([n, i]) => `<button class="${D.opt.dummy === i ? 'hot' : ''}" data-d="${i}">${n}</button>`).join('')}<button class="${D.opt.data ? 'hot' : ''}" id="dt">顯示格數與傷害</button></div>` : ''}<button class="mi" id="re">繼續</button><button class="mi" id="ml">出招表</button><button class="mi" id="hp">怎麼玩</button><button class="mi" id="st">設定</button><button class="mi" id="cp">${m.mode === 'pro' ? '跳過教學' : m.rush ? '從第一場重來' : '重新開始這一戰'}</button><button class="mi" id="mn">回主選單</button></div>`, s => { const on = (k, f) => s.querySelector(k).onclick = f; s.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { D.opt.dummy = +b.dataset.d; showPause(); }); const dt = s.querySelector('#dt'); if (dt) dt.onclick = () => { D.opt.data = !D.opt.data; ui.obj(); ui.data(); showPause(); }; on('#re', resume); on('#ml', () => moves(m.me, showPause)); on('#hp', () => ui.help(showPause)); on('#st', () => ui.settings(showPause)); on('#cp', () => { resume(); if (m.mode === 'pro') wakeUp(); else if (m.rush) rush(m.rush.me); else fight({ ...m, quick: true }); }); on('#mn', () => { g.paused = false; A.pause(false); menu(); }); }, false);
}
onUnlock.f = () => { if (g.st === 'play' && !g.cine) pauseGame(); };
let shotOn = false; const shotClass = v => { if (v !== shotOn) document.documentElement.classList.toggle('shot', shotOn = v); };
function duelStep(dt) {
  const D = g.duel, m = g.m; shotClass(!!(D.cut3.n || g.vic && g.st === 'play'));
  D.update(dt); ui.titan(D, m.mode); if (dt > 0) for (let i = 0; i < 2; i++) { const f = D.F[i], A = f.T.uAura.value, tell = f === D.foe && f.tell && f.tellT > -.05 && D.state === 'fight', woke = f.ov > 0, full = woke || f.en >= 100; if (tell) { const c = f.tell === 2 ? TELL.red : f.th === 3 ? TELL.low : TELL.gold; A.x = c[0]; A.y = c[1]; A.z = c[2]; } else if (AU[i].x < .05 && full) { const c = f.kit.glow; A.x = .3 + c[0] * .7; A.y = .3 + c[1] * .7; A.z = .3 + c[2] * .7; } A.w = Math.max(0, AU[i].to(tell ? .5 + .6 * clamp(1 - f.tellT / .6) : woke ? .5 + .16 * Math.sin(g.time * 11) : full ? .22 + .1 * Math.sin(g.time * 4) : 0, dt));} if (!g.cine && D.state === 'fight') { if (g.tutor && D.foe.tell && D.foe.tellT > -.05) ui.warn(D.foe.T.move?.m.di ? 5 : D.foe.T.move?.m.thr ? 6 : D.foe.tell === 2 ? 2 : D.foe.th || 1, D.foe.T.at('torso', CH0, a), D.foe.tellT / .7); else ui.warn(); A.music.heat = HT.to(Math.min(D.me.hp / D.me.max, D.foe.hp / D.foe.max) < .25 || g.final ? 1 : .75, dt); } else ui.warn();
}
const CH0 = V(0, 17, 4), TELL = { red: [2.6, .28, .1], gold: [2.3, 1.35, .35], low: [.3, 1.1, 2.6] }, AU = [new C.Dyn(3.2, .9, 0), new C.Dyn(3.2, .9, 0)]; let pk = 1;

// ---------- the machine in the menu: it knows when it is being looked at
let mx = 0, my = 0, mouse = false;
/** 每台機甲站著時佔多大 [半寬, 半高, 中心高度, 中心偏右]（公尺，量出來的）：鏡頭照這個站遠站近 */
const FIT = g.FIT = { sun: [46, 68, 64, -2], bone: [48, 72, 68, 1], dragon: [43, 65, 60, 2], king: [56, 85, 80, -3], flame: [48, 64, 59, 1], lion: [46, 64, 59, 2], moth: [53, 74, 69, -3], mount: [47, 72, 68, 1], abyss: [49, 66, 61, -2], sakura: [38, 60, 55, 3], phoenix: [79, 77, 71, -3], asura: [55, 75, 70, -2] };
function menuStep(d, dt) {
  const T = g.titan, q = g.menuT, A = T.uAura.value, P = T.P.parts; q.t += dt; if (T.y > 0) { /* it comes down like what it weighs, and the floor knows */ const f = q.fall = (q.fall || 0) + (!(g.fade > .7) && !g.vl ? d : 0); T.y = Math.max(0, 230 - 1150 * f * f); if (T.y === 0) { T.hv = -46; T.shiver = .9; play('stomp', T.p, 2, .9, 'steel', 'steel'); play('land', T.p, 1.2); F.ring(b.copy(T.p).setY(2), 70, .7, C.biome.dust, 3); F.dust(T.p, 34, 9, C.biome.dust, .5); } } T.update(d); if (q.px === null) { q.sv *= Math.exp(-1.7 * dt); q.spin += q.sv * dt; } const w = camera.aspect > 1.2 ? 1 : 0, hk = q.hk ||= clamp(P.head.pivot.y / 100, 1.04, 1.16), y = .35 + .30 + q.spin, free = !(g.fade >= .5) && !g.vl;
  // a hand near it: light wakes along its outline, the weight shifts, the head comes round to the hand
  b.set(0, 58 * hk, 0).project(camera); const px = b.x, dx = (mx - px) * camera.aspect, hov = free && (q.px !== null || mouse && Math.abs(dx) < .62 && my > -.9 && my < .92 && b.z < 1); if (hov !== q.hov) { q.hov = hov; view.className = hov ? 'grab' : ''; if (hov) { play('hov'); play('creak', T.p, 1.25, .16, HULL[T.name]); } }
  const h = Math.max(0, q.hv.to(hov ? 1 : 0, dt)), idle = Math.max(0, Math.sin(q.t * .9 - 1.5)) ** 6 * .16; A.w = h * (.5 + .14 * Math.sin(q.t * 3.1)) + idle * (1 - h); if (q.up && !T.move && free) { if (q.seq?.length) { const n = q.seq.shift(); T.act(n, n === 'roar' ? 1.05 : 1.12); if (n === 'roar') { q.pu = 1; play('roar', T.p, voice(T.name)); } else { play('swing', T.p, .7); q.pu = Math.max(q.pu || 0, .45); } } else if ((q.rest -= d) < 0) { const L = SHOW(T.name); q.seq = L[q.show++ % L.length].slice(); q.rest = rand(EVERY[0], EVERY[1]); } } if (!T.move) { T.p.x *= Math.exp(-3 * d); T.p.z *= Math.exp(-3 * d); } q.pu = (q.pu || 0) * Math.exp(-.85 * d); T.glow((q.up ? 1 : .06) + h * 1.3 + 3.2 * q.pu); A.w = Math.min(1, A.w + .7 * q.pu); T.lookYaw = clamp(-q.sv * .16 + h * clamp(dx * .55, -.42, .42) * Math.cos(y - T.yaw), -.5, .5);
  // the lens stands exactly so far away that the whole machine, crest to sole, fits the room the page leaves it. Taken in the hand it comes a step closer
  const z = q.in.to(q.px !== null ? 1 : 0, dt), go = q.go ? (q.gt = Math.min(1, (q.gt || 0) + dt / 1.1)) : q.gt = 0, e = go * go * (3 - 2 * go), B = q.box, F0 = FIT[T.name] || FIT.sun, fov = 54, ty = Math.tan(fov * Math.PI / 360), hh = (B[3] - B[2]) / 2, ww = (B[1] - B[0]) / 2, want = Math.min(330, Math.max(F0[1] / (ty * hh), F0[0] / (ty * camera.aspect * ww)) * 1.03 + 10);
  const R = q.z.to(want, dt) * (1 - .1 * z) * (1 - .5 * e), cy = q.cy.to(F0[2], dt); a.set(Math.sin(y) * R, 26 + 8 * z + 24 * e, Math.cos(y) * R); lens.calm = 1 - z; lens.open(.004, 60, 0); if (!q.on) { q.on = 1; q.z.set(want); q.cy.set(F0[2]); q.ox.set(F0[3]); lens.cut(1); }
  { const o = q.ox.to(F0[3], dt); a.x += Math.cos(y) * o; a.z -= Math.sin(y) * o; b.set(Math.cos(y) * o, cy, -Math.sin(y) * o); } g.look(a, b, fov, 0, q.nx.to((B[0] + B[1]) / 2, dt) * w * (1 - .8 * e), (B[2] + B[3]) / 2); banner.step(dt, T.p, q.up ? 1 + .4 * Math.min(1, q.pu) : 0);
}
addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse'; { const q = C.local(e); mx = q[0] / C.view.w * 2 - 1; my = 1 - q[1] / C.view.h * 2; } if (mouse && e.target.closest?.('button,input,.pan')) mouse = false; }, { passive: true });
const view = C.host;

// ---------- frame
function step(dt) {
  ui.tick(dt); mistStep(dt); { /* stopping is braking, not a freeze: time runs out over a third of a second and comes back the same way */ const w = g.paused ? 0 : 1; if (pk !== w) { pk = clamp(pk + Math.sign(w - pk) * dt / .34); } if (pk <= 0) return void endFrame(); dt *= pk * pk * (3 - 2 * pk); } g.time += dt; lens.tick(dt); if (g.duel) { lens.body(g.duel.me.T); lens.body(g.duel.foe.T); } if (g.titan) lens.body(g.titan); if (g.end) for (const T of g.end.m) lens.body(T); let k = 1; if (F.feel.stop > 0) { F.feel.stop -= dt; k = .02; } else if (F.feel.slowT > 0) { F.feel.slowT -= dt; /* time comes back as a curve, not a switch */ const q = clamp(F.feel.slowT / .22); k = 1 + (F.feel.slow - 1) * q * q * (3 - 2 * q); } const d = dt * k * (g.hold ?? 1); U.uT.value += d;
  if (g.st === 'play' && inp.hit.esc && !g.cine) { pauseGame(); inp.hit.esc = false; }
  for (let i = g.timers.length - 1; i >= 0; i--) { const t = g.timers[i]; if (t && (t.t -= d) <= 0) { g.timers.splice(i, 1); t.f(); } }
  if (g.tutor) g.tutor.update(dt); if (g.cine) runCine(dt);
  if (g.duel && (g.st === 'play' || g.st === 'result')) duelStep(d);
  if (g.end) endStep(d);
  if (g.menuT && g.titan) menuStep(d, dt);
  flock(g.end ? g.end.m[5].p : null, d); W.updateWorld(d); F.updateFx(d, () => play('thunder')); arenaStep(dt, d, g.duel ? b.addVectors(g.duel.me.p, g.duel.foe.p).multiplyScalar(.5) : g.titan ? g.titan.p : null, !g.duel); sideArena(g.duel?.me, g.duel?.foe, dt); C.impactStep(dt); endFrame();
}
{ /* in the menus the machine can be turned by hand: it keeps the speed of the flick and runs down */
  let px = 0, pt = 0; const off = () => { if (g.menuT) { g.menuT.px = null; g.menuT.hov = null; } };
  addEventListener('pointerdown', e => { const q = g.menuT; if (!q || g.vl || e.target.closest?.('button,input,.pan')) return; view.className = 'held'; q.px = px = C.local(e)[0]; pt = performance.now(); q.sv = 0; });
  addEventListener('pointermove', e => { const q = g.menuT; if (!q || q.px === null) return; const t = performance.now(), ex = C.local(e)[0], d = -(ex - px) * .0075, h = Math.max(.004, (t - pt) / 1000); q.spin += d; q.sv += (clamp(d / h, -7, 7) - q.sv) * Math.min(1, h * 30); px = ex; pt = t; });
  addEventListener('pointerup', off); addEventListener('pointercancel', off);
}
const half = 190; const DM = new C.Dyn(2.2, .9, 0), SP = new C.Dyn(1.5, .8, .5), BX = new C.Dyn(1.1, .82, .3), HT = new C.Dyn(.16, 1, 0);
function draw(dt) {
  lens.hold(dt, !!g.duel && !g.cine && !g.vic); /* a fight is watched from a stand, not from the hand */ { const s = F.tremor(dt); if (s > 0) { const t = performance.now() * .001; camera.rotateX(Math.sin(t * 97) * s); camera.rotateY(Math.sin(t * 83 + 1) * s * .7); camera.updateMatrixWorld(); } } camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); listen(g, dt);
  F.air(g.duel ? 190 : 60, C.view.h * 1.4); if (g.duel) { const v = !C.PHONE; g.duel.me.T.near(v); g.duel.foe.T.near(v); } C.sky.position.copy(camera.position); camera.getWorldDirection(a); C.aimSun(b.copy(camera.position).addScaledVector(a, 120).setY(30), half); g.hurtFx = Math.max(0, g.hurtFx - dt * 1.8); post.hurt.value = g.hurtFx * .4; post.speed.value = Math.max(0, SP.to(g.speed || 0, dt)); { const m = clamp(g.fade || 0); post.fade.value = 1 - m * m * (3 - 2 * m); } post.box.value = Math.max(0, BX.to(g.cine ? .1 : 0, dt)); post.flash.value *= Math.exp(-7 * dt); post.expo.value = C.biome.exp; post.uDim.value = clamp(DM.to(g.dim || 0, dt)); { const L = U.uFeet.value; let n = 0; const T1 = g.duel ? g.duel.me.T : g.titan, T2 = g.duel?.foe.T; for (let i = 0; i < 2; i++) { const T = i ? T2 : T1; if (T) for (let j = 0; j < T.legs.length; j++) { const l = T.legs[j]; L[n++].set(l.p.x, l.p.z, 8.5, .62 * clamp(1 - (l.p.y - T.p.y) / 26)); } } while (n < 4) L[n++].w = 0; } F.flushBars(); W.cullWorld(camera, C.sun, half); C.render();
}
g.step = step; g.draw = draw; let prev = 0, fps = 60;
/** the clock of the browser trembles by a millisecond or three though the screen does not. A step close to a whole number of screen beats is that number;
    what was left out is kept and paid back, so the fight never drifts */
let owe = 0; const even = r => { const n = Math.round(r * 60), d = r - n / 60; if (n < 1 || n > 3 || Math.abs(d) > .0045) return r; owe += d; if (Math.abs(owe) > .012) { const k = owe; owe = 0; return n / 60 + k; } return n / 60; };
/** the fight runs on the clock, not on the picture: a slow frame is made up in several short steps, so a tired phone shows fewer pictures of the same fight and never a slow one */
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - prev) / 1000 || .016; prev = t; if (g.manual || g.lost) return; const all = Math.min(.24, even(raw)), n = Math.ceil(all / .034 - .01) || 1, dt = all / n; pollPad(all); fps = lerp(fps, 1 / Math.max(raw, .001), .03);
  const w0 = performance.now(); for (let i = 0; i < n; i++) step(dt); draw(all); g.fps = fps; watch(raw, performance.now() - w0); pace(raw);
}
/** keep it smooth. A window of 24 pictures under 50 fps twice in a row, or one under 32: give something up, in this order: shadow detail and contact shade, light shafts and lens, edge samples, sharpness.
    Nothing changes while two are fighting, see wantRung. What a device settles on is remembered, so it starts there next time. A steady 30 that nothing improves is a screen held at 30 (low-power mode): then the good picture comes back */
const LADDER = C.PHONE ? [[1, .7, 1, 1, 1, 4, 1], [.75, .5, .9, 1, 0, 4, 2], [.67, 0, .8, .92, 0, 4, 2], [.5, 0, .7, .84, 0, 4, 9]] : [[1, 1, 1, 1, 1, 4, 1], [.5, 1, 1, 1, .75, 4, 1], [.5, .5, .75, 1, .5, 4, 1], [.5, 0, .55, .92, .5, 4, 2], [.5, 0, .45, .82, 0, 2, 2], [.5, 0, .35, .7, 0, 2, 3]];
let calm = 0, bad = 0, winN = 0, winT = 0, ups = 0, skip = 40, from = null, tries = 0, hold = 0, slowF = 0; const TK = 'juhai.tier4'; C.slow(false);
function rung(n, quiet) { const D = C.dyn, k = D.k, aa = D.aa; D.step = n; [D.sh, D.taps, D.part, D.k, D.ao, D.aa, D.mir] = LADDER[n]; if (D.k !== k || D.aa !== aa) C.resize(true); log(`畫質切到第 ${n} 檔${D.k !== k || D.aa !== aa ? '，重建 render target' : ''}`); calm = bad = 0; skip = 10; if (!quiet) try { localStorage.setItem(TK, n + ':' + cfg.quality); } catch {} }
/** a change of quality throws away and rebuilds everything the picture is drawn into, so it waits for a moment when nobody is fighting: the menu, the start of a match, the veil between two rounds */
let wish = -1; const wantRung = n => { if (!g.duel) return rung(n); if (n !== wish) { wish = n; log(`${g.hz | 0} fps，記下：回合之間再切到第 ${n} 檔`); } };
const settleRung = () => { if (wish >= 0 && wish !== C.dyn.step) { rung(wish); C.warm(); } wish = -1; calm = bad = 0; }; g.wantRung = wantRung;
/** the phone took the graphics away (too hot, too little memory). The fight stops until they are back, one step lighter, with what the card itself had painted painted again */
let lostT = 0, lostBox = null; C.canvas.addEventListener('webglcontextlost', () => { g.lost = true; A.pause(true); lostBox ||= document.createElement('div'); lostBox.className = 'wake ser'; lostBox.textContent = '畫面恢復中'; document.body.append(lostBox); clearTimeout(lostT); lostT = setTimeout(() => lostBox.textContent = '畫面沒有恢復，請重新整理', 6000); });
C.canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); C.revive(); rung(Math.min(LADDER.length - 1, Math.max(2, C.dyn.step + 1))); wish = -1; C.warm(); if (g.duel) prime(); lostBox?.remove(); g.lost = false; inp.hit = {}; if (!g.paused) A.pause(false); log('恢復完成，繼續'); });
g.rung = rung; g.pace = pace; g.log = lines; initDiag(() => `${g.st || '載入'}${g.duel ? ' ' + g.duel.state + ' R' + g.duel.round : ''}`); { const m = /^(\d):(\d)$/.exec((() => { try { return localStorage.getItem(TK); } catch {} })() || ''); g.tier0 = m && +m[2] === cfg.quality ? Math.min(+m[1], LADDER.length - 1) : 0; }
function pace(raw) {
  if (g.paused || raw > .6 || document.visibilityState !== 'visible') { skip = 10; return; } if (skip > 0) { skip--; winN = winT = 0; return; }
  winN++; winT += raw; if (winN < 24 && winT < 1.2) return; const f = g.hz = winN / winT, D = C.dyn, last = LADDER.length - 1; winN = winT = 0;
  /* Going down must buy something. If the lightest picture is no faster than the one the descent began with, the phone is holding the screen back by itself (heat, low battery), and the best picture costs nothing: back to it, and no more tries for a while */
  const kind = g.duel ? 2 : 1; if (hold > performance.now()) { calm = bad = 0; return; }
  if (D.step === last && from && from.kind === kind) { from.after += f; if (++tries < 5) return; const a = from.after / tries, b = from; from = null; if (a < b.f * 1.12) { log(`降畫質沒有變快（${b.f | 0} → ${a | 0} fps），是手機自己限速，畫質調回第 ${b.step} 檔`); hold = performance.now() + 3e5; wantRung(b.step); return; } }
  if (f < 50) { calm = 0; if (++bad < 2) slowF = f; else { bad = 0; if (D.step < last) { if (!from || from.kind !== kind) from = { f: (f + slowF) / 2, step: D.step, kind, after: 0 }; tries = 0; wantRung(Math.min(last, D.step + 1)); } } } else { bad = 0; if (f > 57) { if (++calm > 14 && D.step > 0 && ups < 3 && wish < 0) { calm = 0; ups++; from = null; wantRung(D.step - 1); } } else calm = 0; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); }); addEventListener('pointerdown', () => A.initAudio(), { once: true }); addEventListener('keydown', () => A.initAudio(), { once: true });

(async () => {
  try {
    const tk = () => loading.tick(), tex = (await loadTakes().catch(e => log('動作資料沒載到：' + e.message)), await C.loadTextures(tk)), first = [...new Set([save.last])]; await Promise.all([loadHangar(), ...first.map(n => C.loadModel(n, KIT[n].glow)), ...['street', 'city', 'vista', 'wall'].map(n => C.loadModel(n))].map(p => p.then(tk))); F.initFx(tex); W.buildWorld(); initProps(); initWater(); rung(g.tier0, true); C.resize(true); stage(save.last, 1); menu(); C.warm();
    requestAnimationFrame(t => { prev = t; frame(t); loading.done(); g.ready = true; const L = save.lad, q = [...(L ? [L.me, foes(L.me)[L.i], foes(L.me)[L.i + 1]].filter(Boolean) : ['sun', 'flame']), ...(C.PHONE ? [] : NAMES)]; /* a phone keeps only what is needed next in memory */ (async () => { for (const n of q) { while (g.duel) await new Promise(r => setTimeout(r, 500)); /* never unpack a machine in the middle of a fight */ await C.loadModel(n, KIT[n].glow).catch(() => {}); await new Promise(r => setTimeout(r, 1200)); } })(); });
  } catch (e) { console.error(e); loading.el.insertAdjacentHTML('beforeend', `<p style="max-width:80vw">讀不進來：${String(e.message || e)}<br>這個遊戲需要支援 WebGL 2 的瀏覽器，請用新版 Chrome、Edge 或 Safari 再開一次。</p>`); }
})();
