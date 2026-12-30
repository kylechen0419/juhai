// Machine against machine, by the rules of a fighting game: strings that cancel into skills, launches that can be followed, guards that can be opened, mistakes that are paid for.
import { V, camera, clamp, smooth as ease, lerp, rand, pick, angDiff, U, biome, Spring3, Dyn, TAU, impactPost, shock, cfg } from './core.js'; import { smite } from './gale.js';
import { phys } from './phys.js';
import { Titan, MOVES } from './rig.js';
import './moves.js'; import './moves2.js'; import './moves3.js'; import './moves4.js'; import './contact.js';
import { world, near, crush, topple, floorAt, breach, IN, WALL } from './world.js';
import { inp, axes, look2, easy } from './input.js';
import { lens, softMin, ROOM } from './lens.js';
import { STYLE, hitstop, star, bar, spark, boom, dust, ring, shake, light, puff, ZERO, slowmo, debris, trace, feel, rumble, buzz, inkSplash, hitFire, weld, spill, arc, INK } from './fx.js';
import { play, setEar, HULL, BLADE, duckMusic } from './audio.js'; import { scorch, spotArena } from './arena.js';
import { mark, afterCut } from './mark.js';
import { CARRY } from './guise.js';
import { KIT, STR, EXEC, HABIT, voice } from './kit.js';
import { showOf, SHOW, FLOOR, COLD } from './show.js'; import { TUNE, WHO, WAKE, stunOf } from './tune.js';
import { ACT, SHOT, BLOW, HOT, pf, flame } from './arts.js';
import { initProps, initWater, prop, along, spin, flushProps, calm, clearProps } from './props.js';
export { KIT, voice };
/** moves that happen to you rather than by you */
const HURT = new Set(['recoil', 'hitH', 'hitB', 'hitL', 'hurtR', 'hurtL', 'reel', 'down', 'held', 'clash', 'stagger', 'roar', 'splat', 'crumple']);
const LOCKED = new Set(['splat', 'stagger', 'down', 'held', 'reel', 'crumple']);
/** 鬥氣: six bars of a hundred. Everything that can be tuned about them stands here */
export const DRIVE = { full: 600, bar: 100, di: 100, rush: 100, cancel: 250, dodge: 60, regen: 30, forward: 42, busy: 13, hold: 38, onHit: 20, absorb: 32, perfect: 70, block: 58, burnout: 11, armor: 2, window: .15, tech: .14, rushT: .6, together: .07, diSlow: .28 };
const a = V(), b = V(), c = V(), e0 = V(), h0 = V(), h1 = V(), cl = V(), TG = V(), CH = V(0, 17, 4), UP = V(0, 1, 0), DN = V(0, -1, 0), IDLE = V();
const UNIT = 50, CAN = { q: 1, f: 1, r: 1 }, SK = ['q', 'f', 'r'];
const SEE = V(), FACE = [[1, .3, .15], [1, .8, .35], [.55, .45, 1]];
/** what sort of blow this was, for the word of advice after a lost fight */
const cause = (f, q) => { const M = q?.m; return !M ? 'skill' : q.name === f.name + 'E' ? 'sup' : M.thr || M.grab ? 'thr' : q.sk ? 'skill' : M.lo ? 'low' : M.slam || M.brk || q.full || q.name === f.name + 'H' ? 'heavy' : q.pl ? 'plain' : 'skill'; };
class Fighter {
  constructor(D, name, me, hpK, dmgK) {
    this.D = D; this.kit = KIT[name]; this.name = name; this.me = me; this.pk = {}; this.gho = 0; this.flipH = false; this.T = new Titan(name, CARRY[name].size, false).makeTrail(this.kit.tr); this.max = this.kit.hp * hpK; this.dmgK = this.kit.dmg * dmgK; this.dd = V(); this.kb = V(); this.drive = V(); this.jv = V(); this.ms = new Spring3(); this.cd = { q: 0, f: 0, r: 0 }; this.nv = false; this.en = 0; this.drv = DRIVE.full; this.o = null; this.path = { on: 0, t: 0, T: 1, x0: 0, z0: 0, x1: 0, z1: 0, w: 0, m: null };
    this.step = q => D.swing(this, this.o, q); this.stagMax = 100; this.reset();
  }
  /** everything a new round takes back; energy and whoever has already risen from the ashes are kept */
  reset() {
    this.hp = this.max; this.stag = 0; this.drv = DRIVE.full; this.burnout = false; this.drL = 0; this.pr = false; this.diArmor = 0; this.drT = 0; this.dcd = 0; this.techT = 0; this.caT = 0; this.arcT = 0; this.guard = false; this.gT = 9; this.inv = 0; this.dash = 0; this.combo = 0; this.comT = 0; this.rip = 0; this.da = 0; this.chg = 0; this.fl = 0; this.fly = false; this.hs = 0; this.ice = 0; this.root = 0; this.held = null; this.shield = 0; this.eye = 0; this.reel = null; this.cn = 0; this.cd2 = 0; this.jug = 0; this.otg = 0; this.tell = 0; this.tellT = 0; this.just = false; this.hid = null; this.doit = null; this.hitT = 9; this.wall = 0; this.ws = 0; this.gb = 0; this.wh = 1; this.hit = 0; this.cr = false; this.al = 0; this.pre = 0; this.jp = false; this.ja = 0; this.jd = 0; this.jv.set(0, 0, 0); this.broke = 0; this.T.hurt = 0; this.ko = false; this.lag = 0; this.adv = 0; this.cutT = 0; this.cutS = 0; this.qk = 0; this.nx = 0;
    this.ov = 0; this.ovM = 1; this.ovC = 0; this.sunp = 0; this.nail = 0; this.frost = 0; this.hunt = 0; this.huntT = 0; this.rock = 3; this.rockT = 0; this.will = 0; this.face = 0; this.burn = 0; this.tide = 0; this.tp = this.me ? 0 : 2.2; this.clouds = 0; this.kb.set(0, 0, 0); this.drive.set(0, 0, 0); this.path.on = 0; this.cd.q = this.cd.f = this.cd.r = 0; this.T.uHide.value.set(1, 1, 1, 1); if (this.name === 'king') this.lay(0); this.T.y = 0; this.T.vy = 0; this.T.move = null; this.T.show(true); this.T.b.handL.scale.setScalar(1); this.ms.set?.(ZERO);
  }
  /** the old single bar of stamina, for whoever still asks for it: a share of the six */
  get sta() { return this.drv / DRIVE.full * 100; } set sta(v) { this.drv = clamp(v, 0, 100) * DRIVE.full / 100; }
  /** what a dodge costs this one */
  get dc() { return DRIVE.dodge * (this.kit.dc || 1) * (this.dcK || 1); }
  get ca() { return this.en >= 100 && this.hp > 0 && this.hp < this.max * .25; }
  get p() { return this.T.p; } get stunned() { const n = this.T.move?.name; return n === 'stagger' || this.ice > 0 || !!this.held; }
  get air() { return this.T.y > 4; }
  chest(o = V()) { return this.T.at('torso', CH, o); }
  /** which of the king's eight swords are off the wheel, a bit for each; the wheel shows the gaps */
  lay(m) { this.out = m; let n = 0; for (let i = m; i; i >>= 1) n += i & 1; this.nOut = n; this.T.uHide.value.y = 1 + m; }
  swords() { const h = this.T.uHide.value; return h.x + h.y + h.z + h.w; }
}
const REC = () => ({ on: false, k: '', f: null, o: null, p: V(), a: V(), b: V(), v: V(), t: 0, n: 0, r: 1, w: 0, T: 1, x: 0, hit: 0, last: 0, dmg: 0, sup: 0, id: 0, own: 0, slot: 0, big: 0, tint: null });
export class Duel {
  /** o: {foeHp, foeDmg, myHp, myDmg, rounds, practice} */
  constructor(g, mine, foe, lvl, o = {}) {
    initProps(); initWater(); this.g = g; this.lvl = lvl; this.opt = o; this.me = new Fighter(this, mine, true, o.myHp || 1, o.myDmg || 1); this.foe = new Fighter(this, foe, false, TUNE.level.hp[lvl] * (o.foeHp || 1), TUNE.level.dmg[lvl] * (o.foeDmg || 1)); this.me.o = this.foe; this.foe.o = this.me; this.F = [this.me, this.foe]; for (const f of this.F) { const g = f.o.kit.glow, m = Math.max(g[0], g[1], g[2], .01); f.T.uHitC.value.set(g[0] / m, g[1] / m, g[2] / m); /* lit in the colour of whoever strikes it */ } this.foe.stagMax = TUNE.level.stag[lvl];
    this.R = Array.from({ length: 72 }, REC); this.rn = 0; this.mk = new Int16Array(64); this.mi = 0; this.wins = [0, 0]; this.need = o.rounds ?? 2; this.round = 1; this.clock = 99; this.state = 'intro'; this.t = 0; this.parries = 0; this.skh = 0; this.why = {}; this.endE = this.finE = 0; this.taken = 0; this.best = 0; this.exn = 0;
    this.cut3 = { n: 0, t: 0, w: 0, f: null, kind: '', in: 0, one: 0, x: 0, y: 0, z: 0, zz: 0, end: 0 }; this.hk2 = -9; this.yaw = 0; this.pitch = 0; this.ox = 0; this.ai = { t: 1.4, st: 'circle', side: 1, Q: '', i: 0, w: 0, ft: 0, fs: 1, aa: 0, jd: 0, last: '', see: 0, think: 0, bo: 0, g: 0 }; this.nerve = 4; this.clN = 0; this.clT = -9; this.dt = 1 / 60; this.cmd = ''; this.cmdT = 0; this.held0 = 0; this.sup = { t: 0, f: null, sd: 1 }; this.cs = -1; this.vd = V(0, 0, -1); this.pt = { fire: -9, hook: -19, jump: -29 }; this.thrT = -9; this.fwT = -9; this.ff = 0; this.fwWas = false; this.hkOff = false; this.ko = 0; this.exe = null; this.cam = V(); this.camAt = V(); this.sq = V(); this.sc = new Spring3(); this.sa = new Spring3(); this.sf = new Dyn(1.45, .72, .5, 50); this.so = new Dyn(.22, 1, 0); this.sy = new Dyn(.72, .86, .35); this.up = new Dyn(2.2, .95, .7); this.an = V(); this.csd = new Dyn(.62, .95, 0, -1); this.wo = new Dyn(.55, 1, 0); this.nx = new Dyn(.4, 1, 0); this.vh = new Dyn(1, 1, 0); this.vz = new Dyn(1.25, 1, 0); this.vg = new Dyn(.8, 1, 0); this.az = 0; this.flipT = 0; this.turned = 0; this.sx = new Dyn(.9, 1, 0, .07);
    for (const f of this.F) f.T.onStep = (p, sp) => { crush(p, 9, 1); play('stomp', p, .85 + .3 * f.T.mass, clamp(.3 + sp / 60), floorAt(p.x, p.z), HULL[f.name]); if (f.me || sp > 4) dust(p, 10 + sp * .3, 5, biome.dust, .3); if (sp > 9 && f.T.mass > .8) debris(p, 1 + (sp > 24), 9 + sp * .28, 2.4); for (const q of near(p.x, p.z, 7)) topple(q, f.T.v); };
    this.foe.T.mat.defines.RIM = '.8';
  }
  place(mx, mz, fx, fz) { const y = Math.atan2(fx - mx, fz - mz); this.me.T.place(mx, mz, y); this.foe.T.place(fx, fz, y + Math.PI); for (const f of this.F) { f.T.stance = 'fight'; for (const q of near(f.p.x, f.p.z, 14)) topple(q, UP, true); } this.yaw = y; this.ox = this.pitch = 0; this.camera(0, true); }
  kill() { this.leave(); for (const f of this.F) { f.T.b.handL.scale.setScalar(1); f.T.kill(); } clearProps(); }
  /** the next round starts where the last one began, whole again */
  again(n) { this.leave(); this.cut3.n = 0; this.round = n; for (const s of this.R) s.on = false; clearProps(); for (const f of this.F) f.reset(); this.exe = null; this.first = 0; this.sup.t = 0; this.cmd = ''; this.clock = 99; this.ai.st = 'circle'; this.ai.t = .9; this.ai.Q = ''; this.ai.open = this.ai.pn = this.ai.rage = 0; this.counter = false; this.ai.mem = null; this.place(LINE, 66, LINE, -44); }
  face(f, o, rate, dt) { const y = o.p.z > f.p.z ? 0 : Math.PI; f.T.turnTo(y, Math.abs(angDiff(f.T.yaw, y)) > 1 ? rate * 2.6 : rate, dt); }
  /** struck from behind, it comes round to whoever did it, so that the next blow is a fair one */
  regard(f, o, dt) { if (!LOCKED.has(f.T.move.name) && !f.held && !f.air || f.T.move.name === 'reel') this.face(f, o, 4.2, dt); }
  gap(f, o) { return Math.hypot(o.p.x - f.p.x, o.p.z - f.p.z); }
  under(f, o = a) { return o.set(f.p.x, phys.ground(f.p.x, f.p.z) + 1, f.p.z); }
  pop(f, s, col) { this.g.ui.pop(s, col); }
  // ================================================= pool of things in flight
  spawn(k, f) { let s = null; for (let i = 0; i < this.R.length; i++) { const q = this.R[(this.rn + i) % this.R.length]; if (!q.on) { s = q; this.rn = (this.rn + i + 1) % this.R.length; break; } } s ||= this.R[this.rn = (this.rn + 1) % this.R.length]; s.on = true; s.k = k; s.f = f; s.o = f.o; s.t = s.n = s.w = s.x = s.hit = s.last = s.dmg = s.sup = s.id = s.own = s.slot = s.big = 0; s.r = s.T = 1; s.tint = null; s.p.copy(f.p); s.a.set(0, 0, 0); s.b.set(0, 0, 0); s.v.set(0, 0, 0); s.em = f.emp || 1; return s; }
  newMark(n = 1) { this.mi = this.mi % 62 + 1; this.mk[this.mi] = n; return this.mi; } onceIn(s) { return this.mk[s.id] > 0; } mark(s) { this.mk[s.id]--; }
  /** one of the four jade swords leaves its sheath; whoever borrows the skill gets one out of thin air */
  draw(f, i) { const s = this.spawn('sword', f); s.slot = i; f.T.at('torso', a.set(i % 2 ? -17 : 17, 24, -13), s.p); s.v.set(0, 30, 0); if (f.name === 'dragon') f.T.uHide.value.setComponent(i, 0); return s; }
  sheathe(f, i) { if (f.name !== 'dragon') return; f.T.uHide.value.setComponent(i, 1); f.T.at('torso', a.set(i % 2 ? -17 : 17, 24, -13), b); ring(b, 9, .25, f.kit.glow, 3); play('impact', b, 1.6, .3, 'jade'); }
  /** every blow the blade lands, one sword repeats */
  follow(f) { const h = f.T.uHide.value; for (let i = 0; i < 4; i++) if (h.getComponent(i) > .5) { const s = this.draw(f, i); s.r = 0; s.T = .12; s.dmg = .22; return; } }
  later(f, fn) { f.doit = fn; }
  slashLine(p, q, col, w = 3, T = .16) { trace(p, q, w, HOTTER(col), T); }
  gather(f, r, col) { f.chest(TG); for (let i = 0; i < 2; i++) { b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(r * rand(.7, 1.2)); c.copy(TG).add(b); pf(c, b.multiplyScalar(-2.6), .36, 3, .8, col, .85); } light(TG, f.kit.glow, 7000, 190); }
  /** a hole in the picture, with whatever light is left falling round it */
  hole(p, R, f) {
    if (R < .5) return; prop('hole', p, spin(0), R); const t = U.uT.value, k = f.kit.glow; HC[0] = k[0] * 1.6; HC[1] = k[1] * 1.6 + .12; HC[2] = k[2] * 1.6; prop('halo', p, along(b.set(Math.sin(t * .7) * .4, 1, .5), t * 2), R, R, R, HC); b.subVectors(camera.position, p).normalize(); c.set(0, 1, 0).cross(b); /* the ring that always faces the lens */ prop('halo', p, along(d0.crossVectors(b, c).normalize(), t * .8), R * .92, R * .92, R * .92, HC);
    for (let i = 0; i < 2; i++) { const u = rand(TAU), r = R * rand(1.8, 3.4); b.set(Math.sin(u) * r, rand(-.5, .5) * R, Math.cos(u) * r); c.copy(p).add(b); pf(c, b.multiplyScalar(-1.7).add(d0.set(Math.cos(u), 0, -Math.sin(u)).multiplyScalar(R * 2.2)), .5, R * .1, R * .03, HOT.dark, .8); } light(p, k, 380 * R, R * 9);
  }
  wave0(p, R, f) { for (let i = 0; i < 26; i++) { const t = i / 26 * TAU; b.set(Math.sin(t), 0, Math.cos(t)); c.copy(p).addScaledVector(b, R * .35); d0.copy(b).multiplyScalar(R * 1.5).setY(rand(8, 26)); pf(c, d0, rand(.6, 1), 8, 24, biome.dust, .5, 0, 0, 40); } debris(p, 14, 70, 18); for (const q of near(p.x, p.z, R * .8)) topple(q, b.set(q.x - p.x, 0, q.z - p.z)); }
  // ================================================= beginning a move
  /** what the other side sees before it comes: gold can be guarded, red has to be left */
  warn(f, M, sp, E) { const at = M.hit ? landsAt(M) : E ? 1 : .55; f.tell = M.red || M.grab || E ? 2 : 1; f.tellT = at / (sp * f.kit.atk * TEMPO * [1, 1.08, 1.16][this.lvl]); f.th = f.o.me && !f.o.burnout ? 0 : M.lo ? this.lvl || this.tut ? 3 : 0 : M.ov && this.lvl ? 4 : 0; /* in the parrying stance height does not matter; only a burnt-out guard has to choose */ if (f.me) return; const red = f.tell === 2; play(red ? 'danger' : 'warn', f.p); h0.copy(f.T.wb); light(h0, red ? [1, .1, .05] : [1, .8, .3], 9000, 200); for (let i = 0; i < 4; i++) pf(h0, ZERO, .32, 3, 15 + i * 5, red ? RED : GOLD, .45); }
  attack(f, n, sp = 1) {
    const M = MOVES[n], S = f.T, K = n[n.length - 1], hv = f.hv9; f.hv9 = 0; f.guard = false; f.chg = 0; f.path.on = 0; play('creak', f.p, 1.1 / Math.sqrt(S.mass), .5, HULL[f.name]); if (f.name === 'lion') sp *= 1 + .028 * f.hunt; if (f.ov > 0) sp *= WAKE[f.name].atk; if (f.name === 'asura' && f.face === 2) sp *= 1.17; const dr = f.drT > 0 && !'QFRE'.includes(K); if (dr) sp *= 1.2;
    if (!f.me || K === 'E') this.warn(f, M, sp, K === 'E'); const m = S.act(n, sp * f.kit.atk * (f.me ? 'QFRE'.includes(K) ? QUICK : TUNE.tempo.speed : TEMPO * [1, 1.08, 1.16][this.lvl]), f.step); m.hb = m.sw = 0; { const u = WHO[f.name].start, h = MOVES[n].hit; m.up = 0; m.ct = 0; if (h && !m.m.stay && K !== 'E' && (K !== 'H' || hv)) { m.ct = landsAt(M); if ((f.me || f.qk) && !'QFR'.includes(K)) { const i = STR[f.name].indexOf(n), bt = i >= 0 ? beatOf(f.name, i) : 0; if (bt) m.sp *= clamp(.5 / bt, .7, 1.45); const N = u + (K === 'H' ? TUNE.heavy.start : i > 1 && i === STR[f.name].length - 1 ? 4 : M.slam ? 3 : i > 1 || K === 'D' || K === 'L' ? 1 : 0) + TUNE.tempo.wind * 60; m.up = Math.max(.5, m.ct / (m.sp * (N - 1.7) / 60)) /* one frame goes to reading the button, most of another to the edge crossing the armour */; m.mid = clamp(m.up * 1.5, 1.65, 2.3); m.N = N / 60; } else if (f.me) m.ct = 0; } } m.pt = 0; m.ev = 0; m.con = 0; m.dk = 1; m.cut = 0; m.got = 0; m.dr = dr ? 1 : 0; m.wt = 0; { const L = STR[f.name]; m.fin = n === L[L.length - 1] || f.me && !hv && n === L[L.length - 2] ? 1 : 0; } m.hvy = hv && !this.str9(f, n) || K === 'H' ? 1 : 0; if (hv && 'HDL'.includes(K)) m.fin = 1; if (hv && K === 'H') m.dk = TUNE.heavy.dmg; m.pl = !'QFREGHLDJ'.includes(K) ? 1 : 0; m.blk = m.rec = 0; f.lag = 0; f.adv = 0; m.end = () => { f.tell = 0; };
    if (f.name === 'sakura' && !'QFRE'.includes(K)) { if (f.will >= 1) { m.dk = 2.3; m.iai = 1; f.will = 0; this.g.ui.pop('一閃', '#ffb3cf'); ring(f.chest(c), 50, .3, f.kit.glow, 5); play('parry', f.p); m.sp *= 1.25; } } return m;
  }
  /** a cut of the string, not a single heavy blow */
  str9(f, n) { return STR[f.name].includes(n); }
  /** a skill: q, f, r. The sun at noon is settled here */
  skill(f, k) {
    const s = f.kit[k], n = f.name + k.toUpperCase(); f.cd[k] = s.c * (f.me ? 1 : 1.2) * ((f.me ? this.opt.cdK : this.opt.cdF) || 1); f.sk9 = k === 'q' ? 1 : k === 'f' ? 2 : 4; if (f.me && k === 'f' && (f.name === 'moth' || f.name === 'sakura' || f.name === 'asura')) this.skh |= 2; /* these three do not strike with it */ f.emp = 1; if (f.name === 'sun' && f.sunp >= 5) { f.sunp = 0; f.emp = 1.45; this.wake(f); }
    const m = this.attack(f, n, f.me ? 1.24 : 1.06); star(f.T.wb, 12.5, f.kit.glow, f.T.dir(d0), .26, STYLE[f.name]); m.emp = f.emp > 1 ? 1 : 0; m.dk = f.emp; m.sk = 1; if (f.me) { buzz(14); this.g.ui.call?.(s.n); } return m;
  }
  /** the art: everybody stops and looks */
  /** one of the large shapes of a skill, laid where the table says */
  show(f, o, w) {
    const [, sh, fw, up, W, H, T, roll = 0, who = 0] = w, x = who ? o : f, k = clamp(f.T.hipY / 63, .9, 1.25); f.T.dir(b); h0.copy(x.p).addScaledVector(b, fw * k); h0.y = sh === FLOOR ? phys.ground(h0.x, h0.z) + 1.5 : x.p.y + up * k;
    showOf(sh, h0, W * k, H * k, b.z < 0 ? -1 : 1, f.name, f.kit.glow, biome.dust, T, roll);
  }
  /** the last art is fought where the fight is: the hall goes down to a quarter, every lamp turns on the two of them */
  enter(f) { this.sup.dom = f; feel.art = true; this.sup.cu = 0; this.sup.out = .55; document.documentElement.classList.add('close'); spotArena(4.5, h0.addVectors(f.p, f.o.p).multiplyScalar(.5)); }
  leave() { this.sup.dom = null; feel.art = false; if (this.cut3.kind === 'sup') this.cut3.n = 0; document.documentElement.classList.remove('close'); spotArena(0); }
  super(f) { const ca = f.ca, T1 = ca ? .62 : CUTS.one; this.leave(); this.enter(f); this.roll3(f, 'sup'); f.en = 0; f.emp = 1; f.caT = ca ? 6 : 0; const m = this.attack(f, f.name + 'E', 1); m.sk = 2; m.ca = ca ? 1 : 0; f.inv = Math.max(f.inv, .5); this.sup.T = T1; this.sup.ca = ca; this.sup.t = T1; duckMusic(.45); this.g.hype(ca ? 1 : .6); if (ca) { this.ink(f.chest(h0), UP, 'ca', 1.6); this.flashPost('ca', 1, .45); for (let i = 0; i < 3; i++) ring(h0, 60 + i * 34, .5 + i * .16, INK.gold, 7 - i); play('boom', f.p, .7); } else this.flashPost('art', .6, .4); this.sup.f = f; this.sup.sd = f === this.me ? this.cs : -this.cs; f.o.hs = Math.max(f.o.hs, T1 * 1.7); play('roar', f.p, voice(f.name)); play('bell', f.p, 62, 1.4); f.T.flutter = 1; if (f.pk.chain) { f.cd.q = f.cd.f = f.cd.r = 0; this.tag(f, '連環'); } buzz(34); this.g.ui.art?.(f.kit.e.n, f.me, ca); return m; }
  // ================================================= every frame of every move
  swing(f, o, q) {
    const M = q.m, S = f.T, H = M.hit, HS = M.hits, n = q.name; this.cutNow = 0;
    if (q.chg) { const peak = M.k[0][0] - .06; if (q.t >= peak) { q.hold = (q.hold || 0) + this.dt; if ((f.me ? inp.down.hv : q.hold < q.want) && q.hold < 1.2) { q.t = peak; this.charge(f, q); return; } q.chg = false; f.chg = 0; q.dk *= 1 + .75 * (q.pow || 0); if (q.pow >= 1) { q.full = 1; ring(f.chest(c), 46, .3, f.kit.glow, 4); } } }
    if (H && !q.stop) { const N = HS ? HS.length : 1;
      for (let i = 0; i < N; i++) { const h = HS ? HS[i] : H, bit = 1 << i;
        if (!(q.sw & bit) && q.t > CT(h) - .15) { q.sw |= bit; if (M.blunt && !M.arms) play('rocket', f.p, .8); play('swing', f.p, WHO[f.name].swing * (M.slam ? .8 : 1) * (i ? 1.12 : 1), clamp(.5 + .3 * q.sp)); if (M.wing) S.flutter = 1; }
        if (q.t >= (q.take ? Math.max(h[0] - .02, (!i && M.at ? Math.min(h[1], Math.max(h[0], M.at)) : CT(h)) - .05) : h[0] - .02) && q.pt <= h[1] + .04) { if (!M.blunt) this.sweep(f); if (!(q.hb & bit) && (q.t >= (M.tail || M.grab ? CT(h) : h[1]) || M.thru && this.gap(f, o) < 40 || !M.tail && !M.grab && this.touching(f, o, M)) && this.reach(f, o, q)) { q.hb |= bit; if (M.thr) { this.seize(f, o, q); if (S.move !== q) return; continue; } if (this.clashes(f, o, q)) { q.pt = q.t; return this.clash(f, o); } if (M.grab) { if (this.strike(f, o, M.dmg, GRAB, null, q) === 'hit') { q.got = 1; o.held = f; o.hm = q; } } else this.strike(f, o, M.dmg * (HS ? h[2] : 1), null, null, q, i === N - 1); if (S.move !== q) return; } } }
      if (q.t > landsAt(M) && !q.fx) { q.fx = 1; this.flavour(f, o, q, M); }
      if (M.slam && !q.qk && q.t > H[1] - .02) { q.qk = 1; if (!ACT[n]) { a.copy(M.near ? f.p : S.wb); a.y = phys.ground(a.x, a.z) + 1; this.quake(a, q.full ? 72 : M.quake || 44, f, q.con || q.full || M.quake ? .45 : 0); } } }
    if (H && !q.wt && q.pl && (q.con > 1 || q.t > H[1])) { q.wt = 1; f.nx = this.t + beatOf(f.name, STR[f.name].indexOf(n)) - (q.N || .2); } if (q.fin && !q.blk && H && q.t > H[1] && !q.rec) this.late(f, q, q.hvy ? TUNE.heavy.open : TUNE.string.lag); if (M.thr) return this.throwStep(f, o, q); ACT[n]?.(this, f, o, q); q.pt = q.t; const W = SHOW[n]; if (W) for (let i = 0; i < W.length; i++) if (q.t >= W[i][0] && !(q.sm >> i & 1)) { q.sm |= 1 << i; this.show(f, o, W[i]); }
  }
  /** open for so long after a blow, and the body takes that long to come home */
  late(f, q, t) { f.lag = Math.max(f.lag, t); f.combo = 0; q.rec = clamp((q.m.len - q.t) / (t * q.sp), .45, 2.4); }
  /** small habits that belong to one weapon: water off the trident, dark from the fist, a gale from the wings */
  flavour(f, o, q, M) {
    const S = f.T; if (M.tide && f.tide > .35) { const s = this.spawn('ripple', f); S.dir(s.v); s.p.copy(f.p).addScaledVector(s.v, 40).setY(f.p.y + 62); s.v.multiplyScalar(250); s.dmg = .4; play('crash', s.p, 1.2, .4, 'water'); } if (M.pulse) { S.at('handL', a.set(0, -10, 0), c); ring(c, 40, .3, f.kit.glow, 5); boom(c, 12, f.kit.glow); play('boom', c, .6); } if (M.gust || M.wing) { S.dir(b); for (let i = 0; i < 14; i++) { f.chest(c); c.x += rand(-24, 24); c.y += rand(-30, 20); c.z += rand(-24, 24); pf(c, d0.copy(b).multiplyScalar(rand(120, 220)), .4, 4, 13, M.gust ? HOT.moth : f.kit.hot, .35); } S.flutter = 1; } if (M.tent) { const s = this.spawn('ripple', f); s.t = .5; s.p.copy(f.p); play('groan', f.p, .8, .6); }
    if (M.arms) for (let i = 0; i < 3; i++) { S.dir(b); a.set(f.p.x + b.z * rand(-22, 22), f.p.y + rand(56, 96), f.p.z - b.x * rand(-22, 22)).addScaledVector(b, 14); this.slashLine(a, c.copy(a).addScaledVector(b, 46).setY(a.y + rand(-14, 14)), f.kit.glow, 2.4, .12); }
  }
  /** the longer the button is held the more the machine winds itself up: light drawn into the weapon, the body shaking against its own strength */
  charge(f, q) {
    const p0 = q.pow || 0, p = q.pow = f.chg = Math.min(1, q.hold / .62), T = f.T, at = T.at('handR', b.copy(T.hilt).lerp(T.tip, .6), a); T.shiver = Math.max(T.shiver, .16 + .3 * p); light(at, f.kit.glow, 5000 + 16000 * p, 180); if (Math.random() < .4 + .4 * p) { c.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(20); at.add(c); pf(at, c.multiplyScalar(-2.8), .32, 1.4 + 1.4 * p, .4, f.kit.hot, .9); }
    if (!q.c0) { q.c0 = 1; play('creak', f.p, .8, .8, HULL[f.name]); } if (p0 < 1 && p >= 1) { play('crit', f.p); ring(T.at('handR', T.tip, a), 30, .35, f.kit.glow, 4); f.fl = 1; buzz(30); shake(.2); }
  }
  /** two blades that meet: both are in the middle of a plain cut */
  clashes(f, o, q) { const n = o.T.move, M = n?.m; return !!(M && M.hit && !M.blunt && !q.m.blunt && !q.m.red && !M.red && !q.sk && !n.sk && !q.full && !n.full && !n.chg && !o.guard && !(n.con > 0) /* a blow that has landed, or been stopped, has nothing left to meet another with */ && !o.air && !f.air && n.t > M.hit[0] - TUNE.tempo.clash && n.t < M.hit[1] + .02 && this.t - this.clT > .3); }
  clash(f, o) {
    const G = this.g, y = this.me, x = this.foe, at = y.chest(V()).lerp(x.chest(c), .5); this.clN = this.t - this.clT < 2.6 ? this.clN + 1 : 1; this.clT = this.t; const n = this.clN, win = false; a.subVectors(x.p, y.p).setY(0).normalize(); x.kb.copy(a).multiplyScalar((win ? 95 : 38) / x.T.mass); y.kb.copy(a).multiplyScalar((win ? -14 : -34) / y.T.mass); y.T.flinch(-a.x, -a.z, 1.4); x.T.flinch(a.x, a.z, 1.8); x.tell = y.tell = 0;
    y.T.act('clash', win ? 1.8 : 1.25); x.T.act(win ? 'reel' : 'clash', 1); y.en = Math.min(100, y.en + 8 + 4 * n); this.gain(y, 60); this.ai.st = 'circle'; this.ai.t = win ? 1.2 : .12; this.cmd = ''; y.hs = x.hs = .13 + .03 * n;
    play('parry', at, .82 + .12 * n, 1); play('clang', at, .9 + .1 * n, 1, BLADE[y.name], BLADE[x.name]); slowmo(.4, .3); shake(.4 + .15 * n); buzz(22 + 10 * n); light(at, [1, .8, .45], 14000 + 4000 * n, 340); ring(at, 34 + 16 * n, .35, [1, .85, .5], 5); spark(at, 70 + 30 * n, 120, [1, .8, .4]); dust(y.p, 14, 6, biome.dust); dust(x.p, 14, 6, biome.dust); weld(at, UP, .7 + .2 * n); G.hype(.35 + .15 * n); G.ui.pop(n > 1 ? `拼刀 ${n}！` : '拼刀！', '#ffd98a'); this.checkStag(x);
  }
  /** is anything this blow strikes with on the other body right now? Both weapons, both fists, both feet against an upright column as thick as a chest */
  touching(f, o, M) {
    const T = f.T, y0 = M.lo ? 0 : 20, y1 = M.lo ? 36 : 118; if (!M.blunt && (this.on(o, T.wa, T.wb, y0, y1) || T.dual && this.on(o, T.at('handL', e0.copy(T.hilt).setX(-T.hilt.x), t0), T.at('handL', e0.copy(T.tip).setX(-T.tip.x), t1), y0, y1))) return true;
    return this.on(o, T.at('farmR', ZERO, t0), T.at('handR', KN, t1), y0, y1) || this.on(o, T.at('farmL', ZERO, t0), T.at('handL', KN, t1), y0, y1) || this.on(o, T.at('footR', HEEL, t0), T.at('footR', TOE, t1), y0, y1) || this.on(o, T.at('footL', HEEL, t0), T.at('footL', TOE, t1), y0, y1);
  }
  on(o, p, q, y0, y1) { const g = o.p.y; for (let i = 0; i <= 10; i++) { const k = i / 10, y = p.y + (q.y - p.y) * k - g, x = p.x + (q.x - p.x) * k - o.p.x, z = p.z + (q.z - p.z) * k - o.p.z; if (y > y0 - 3 && y < y1 + 3 && x * x + z * z < 324) return true; } return false; }
  reach(f, o, q) {
    const M = q.m, d = this.gap(f, o), hy = f.T.y + f.T.hop, oy = o.T.y + o.T.hop; if (M.grab ? oy > 14 : M.trip ? oy > 12 : oy - hy > (M.up ? 74 : 58)) return false; if (M.air && oy < 1 && hy > 78 && M.blunt) return false; if (M.grab && !M.thr && o.cr && !o.guard && !o.T.move) return false;
    const an = Math.abs(angDiff(f.T.yaw, Math.atan2(o.p.x - f.p.x, o.p.z - f.p.z))), R = M.R ? M.R : M.tail ? 104 : M.near ? (M.left && f.T.dual ? 94 : M.grab ? 86 : 90) : f.T.reach * (M.thrust ? 1.06 : .94) + 8; return d < R + (oy > 4 ? 10 : 0) && (M.wide || M.thru || d < 34 || an < (M.thrust || M.slam || M.near ? .7 : 1.15));
  }
  sweep(f) { for (let i = 0; i < 3; i++) { a.copy(f.T.wa).lerp(f.T.wb, .45 + i * .28); for (const q of near(a.x, a.z, 4)) if (q.p.y + q.h > a.y - 4) { b.subVectors(f.T.wb, f.T.pb); topple(q, b.lengthSq() > .01 ? b : f.T.dir(b)); spark(a, 10, 50); } } const y = phys.ground(f.T.wb.x, f.T.wb.z); if (f.T.wb.y < y + 3) { c.copy(f.T.wb).setY(y + 1); spark(c, 5, 40); dust(c, 9, 1, biome.dust); } if (f.burn > 0 || f.name === 'abyss' && f.tide > .35) for (let i = 0; i < 2; i++) { c.copy(f.T.wa).lerp(f.T.wb, rand(.4, 1)); f.burn > 0 ? flame(c, 6, 20) : pf(c, d0.set(rand(-20, 20), rand(0, 26), rand(-20, 20)), .6, 3, 8, HOT.water, .6, 0, 1, 50); } }
  /** the ground takes a blow. share: what of it reaches a machine standing within r */
  quake(p, r, f, share) { h0.copy(p); p = h0; scorch(p.x, p.z, r * .62); ring(p, r, .7, f.kit.glow, 3); ring(p, r * .6, .5, [1, .8, .6], 2); dust(p, r * .5, 18, biome.dust, .5); debris(p, 12, 38, 14); play('boom', p, 1.6); play('stomp', p, 1.3, 1, floorAt(p.x, p.z), HULL[f.name]); shake(clamp(120 / camera.position.distanceTo(p), 0, .9)); for (const q of near(p.x, p.z, r * .72)) topple(q, a.set(q.x - p.x, 0, q.z - p.z)); const o = f.o, m = f.T.move; if (share && !(m && m.con) && !o.air && Math.hypot(o.p.x - p.x, o.p.z - p.z) < r) this.strike(f, o, share, BLOW.quake); }
  // ================================================= who is hit, and what it costs
  /** weight behind a blow: everything felt (freeze, push, shake, bend) is a saturating curve of this one number */
  force(f, B, M, k) { return B ? B.light ? .3 : B.heavy ? 1.5 : .85 : (M.slam ? 1.5 : M.up || M.hits ? 1 : .8 + .25 * Math.min(1.4, k)) * Math.sqrt(f.T.mass) * (M.blunt ? 1.05 : clamp(f.T.tv / 260, .7, 1.4)); }
  /** k how much of a unit of damage, B the kind of blow (null: the weapon itself), q the move it came from. returns hit, block, parry, armour or miss */
  strike(f, o, k, B, p, q, last) {
    if (this.state !== 'fight' || this.exe && !B?.fin) return 'miss'; const M = q?.m || NOM, G = this.g, T = o.T, m = T.move; if (o.held && o.held !== f || o.hid) return 'miss';
    const sup = B?.sup, light_ = B?.light, red = B?.red || B?.grab || M.red || q?.red, at = cl; if (p) at.copy(p); else { o.chest(at).lerp(f.chest(c), .22); at.y = M.lo ? phys.ground(o.p.x, o.p.z) + 16 : M.ov ? at.y + 22 : at.y + rand(-8, 8); } const hx = o.p.x - f.p.x, hz = o.p.z - f.p.z, hl = Math.hypot(hx, hz) || 1, nx = hx / hl, nz = hz / hl;
    if (B?.low && o.air) return 'miss'; if (q?.pl && o.air && o.jug >= TUNE.combo.air) return 'miss'; /* a plain blow keeps nobody in the air for long: that takes a skill */
    if (o.inv > 0) { if (o.just === false && o.dash > -.2 && !sup) { o.just = true; o.en = Math.min(100, o.en + 12); o.rip = 1.3; if (o.pk.ghost) { o.gho = 3; this.tag(o, '無影'); } if (o.me) { this.tut?.dodged(); slowmo(.35, .45); G.ui.pop('完美閃避', '#8fe6ff'); play('crit'); } } return 'miss'; }
    if (o.diArmor > 0 && m?.m.di && m.t < m.m.hit[1] && !sup && !B?.grab && !M.grab && !B?.fin) return this.through(f, o, k, B, M, q, at, nx, nz);
    if (o.eye > 0 && !B?.grab && !sup) { this.eyeOpen(o, f, at, B?.proj); return 'miss'; }
    if (o.shield > 0 && !red && !sup) { play('clang', at, 1.3, .6, BLADE[o.name], 'steel'); spark(at, 26, 80, o.kit.glow); ring(at, 22, .2, o.kit.glow, 4); o.en = Math.min(100, o.en + 5); if (!B?.proj) { f.T.act('recoil', .8); f.kb.set(-nx, 0, -nz).multiplyScalar(50 / f.T.mass); f.hs = Math.max(f.hs, .1); } return 'block'; }
    const downed = m?.name === 'down' && !o.air && m.t > .3; if (downed && !B?.fin && !(o.held === f)) { if (q && !B && !q.sk && !q.full || o.otg >= 2 || m.t > 1.5) return 'miss'; o.otg++; }
    // ---- a raised guard. In the parrying stance height does not matter and a blow gives drive back; plainly blocked it costs drive, and with none left it costs steel
    if (o.guard && !red && !o.air && (o.pr || !this.opened(f, o, M, B))) {
      if (!sup && o.pr && o.gT < DRIVE.window * (o.kit.par ?? .3) / .3 || this.tut && o.me && !sup) return this.parry(f, o, at, nx, nz, B);
      if (M.di) return this.wallOrBlock(f, o, k, M, q, at, nx, nz);
      if (M.brk && !B || q?.full) { o.guard = o.pr = false; this.drain(o, 120); o.stag += 22; T.act('reel', .95); o.kb.set(nx, 0, nz).multiplyScalar(74 / T.mass); this.cost(f, o, k * UNIT * .7, 1); play('clang', at, .7, 1, HULL[o.name], HULL[f.name]); play('stomp', at, 1, .8); f.hs = HOLD(STOP.heavy); o.hs = HOLD(STOP.heavy); rumble(.8); ring(at, 60, .4, f.kit.glow, 5); weld(at, a.set(nx, .35, nz), 1); debris(at, 9, 40, 12, .9); if (q) q.con = this.t; this.tag(f, '破防'); this.g.hype(.55); o.cn = 1; this.checkStag(o); return 'hit'; }
      const E = this.force(f, B, M, k), s = 1 - Math.exp(-.8 * E), gd = o.kit.gd || 1, burn = o.burnout, st = o.pr; if (!sup || light_ && Math.random() < .5) T.act('block', q?.pl ? .288 / TUNE.block.stun * (burn ? .6 : 1) : burn ? .5 : st ? 1.3 : 1);
      if (st) { this.gain(o, DRIVE.absorb * Math.min(1.2, k) * (sup ? .4 : 1)); if (sup) this.cost(f, o, k * UNIT * .12 * this.power(f, o, B), 1); ring(at, 20 + 22 * s, .22, INK.par, 3); }
      else { this.cost(f, o, k * UNIT * (sup ? .3 : .14) * (burn ? 2.4 : 1) * gd * this.power(f, o, B), burn && (sup || q?.sk || B?.proj) ? 2 : 1); this.drain(o, k * DRIVE.block * gd * (sup ? .5 : 1)); }
      o.kb.set(nx, 0, nz).multiplyScalar(40 * s / T.mass); T.flinch(nx, nz, 1.3 * s, .3); if (!B?.proj) { f.T.flinch(-nx, -nz, .9 * s); f.hs = Math.max(f.hs, .04 + .05 * s); f.kb.set(-nx, 0, -nz).multiplyScalar((q?.pl ? TUNE.block.push : 14) * s); } o.hs = Math.max(o.hs, .05 + .05 * s); play('clang', at, 1.32 - .2 * s, .25 + .6 * s, BLADE[o.name], BLADE[f.name]); shake(.5 * s); if (o.me) { buzz(12); this.tut?.parried(); } spark(at, (10 + 34 * s) * (q?.pl ? TUNE.look.plain : 1), 40 + 60 * s, st ? INK.par : [1, .7, .3]); o.en = Math.min(100, o.en + 3); f.en = Math.min(100, f.en + (B?.en ?? 6) * .4); if (q) { q.con ||= .5; this.edge(o, q); } if (q?.pl && !B) { /* the turn passes to whoever held */ q.blk = 1; q.rec = 0; this.late(f, q, TUNE.block.lag); o.adv = TUNE.block.answer; if (!f.me) { this.ai.Q = ''; this.ai.i = 9; this.ai.fast = 0; } else this.held9(o); } else if (q && !B && !sup && (q.hvy || q.sk === 1)) { q.blk = 1; q.rec = 0; this.late(f, q, q.sk ? TUNE.special.lag : TUNE.heavy.lag); o.adv = TUNE.block.answer; if (!f.me) { this.ai.Q = ''; this.ai.i = 9; } else this.held9(o); } this.frames(f, o, q, 'block'); if (q && o.pk.quake && !B?.proj && !sup) { f.stag += 12; this.checkStag(f); } this.checkStag(o); this.checkHp(o, f); return 'block';
    }
    // ---- it lands
    const air = o.air, sleeping = LOCKED.has(m?.name) || HURT.has(m?.name) && m.name !== 'roar', starting = m && !sleeping && (m.sk || m.m.hit) && m.t < (m.m.hit ? landsAt(m.m) : .4) && !(m.m.arm && m.sk), solid = m && !sleeping && m.m.arm && m.sk && m.t < (m.m.hit ? m.m.hit[1] : m.m.len * .6) && !(B ? B.heavy : M.slam || M.brk || q?.full) && !B?.fin || o.pk.mount && o.hp > o.max * .5 && m && !sleeping && m.m.hit && !air && !sup && !red && !(B ? B.heavy : M.slam || M.brk || q?.full) && !B?.fin;
    if (o.hitT > .3 && !air && !o.ice && !(o.T.move && HURT.has(o.T.move.name))) f.n2 = 0; if (o.hitT > .9 && !sleeping && !air && !o.ice) { o.cn = 0; o.jug = 0; o.cd2 = 0; } if (air && o.jug > 6 && !B?.fin) return 'miss';
    const ice = o.ice > 0, w = sup ? .22 : light_ ? .55 : 1; o.cn += w; const nth = Math.max(0, o.cn - 1.6), sc = Math.max(sup || q?.sk === 2 ? .55 : TUNE.combo.floor, 1 - TUNE.combo.scale * nth), ctr = starting && !sup, pun = !sup && !ctr && m && !sleeping && !!m.m.hit && m.t > m.m.hit[1] && o.cn <= 1.01; this.scl = sc; let dmg = k * UNIT * sc * this.power(f, o, B) * (q?.pl ? (TUNE.combo.plain[f.name] || 1) * (f.me ? .84 * (WHO[f.name].avg / .5) ** .5 : 1) : 1) * (q?.dk || 1) * (ctr ? TUNE.counter.ctr : pun ? TUNE.counter.pun : 1) * (downed ? .5 : 1) * (o.T.move?.name === 'stagger' ? 1.2 : 1) * (ice ? 1.2 : 1) * (solid ? .85 : 1); if (B && B.proj && f.emp > 1 && !sup) dmg *= f.emp;
    this.cost(f, o, dmg); o.hitT = 0; o.fl = 1; o.cd2 += dmg; if (q) q.con = this.t; this.feed(f, o, k, B, M, q, at);
    // the ledger both players read
    f.en = Math.min(100, f.en + (B ? (B.en ?? 5) * .7 : 4.2) * (f.enK || 1)); o.en = Math.min(100, o.en + 26 * dmg / o.max + 1.2); f.n2 = (f.n2 || 0) + (sup || light_ ? .34 : 1); f.c2t = 1.15; if (f.pk.spring && f.n2 >= 5 && !sup && !light_) f.hp = Math.min(f.max, f.hp + f.max * .008); if (f.pk.flow && last && q && !q.sk && q.name === STR[f.name]?.[STR[f.name].length - 1]) { for (let i = 0; i < 3; i++) f.cd[SK[i]] = Math.max(0, f.cd[SK[i]] - 2); this.tag(f, '連斬'); } if (f.me) { if (sup || f.T.move?.name === f.name + 'E') this.endE = 1; else { this.endE = 0; if (q?.sk || B) this.skh |= f.sk9 || 0; } this.tut?.hit(q); const n = Math.max(1, Math.floor(f.n2 + .02)); G.ui.combo(n, o.cd2, sc); if (n > this.best) this.best = n; } else G.hurtFx = Math.min(1, .35 + dmg / 90); if (this.tgT === this.t) ; else if (ctr) this.tag(f, '破招'); else if (o.jp && o.air && !B?.proj) this.tag(f, '對空'); else if (!sup && !this.first) this.tag(f, '先制'); else if (pun) this.tag(f, '確反'); if (!sup) this.first = 1; this.gain(f, DRIVE.onHit * w * (B?.proj ? .5 : 1)); if (pun) this.drain(o, 50);
    const E = this.force(f, B, M, k) * (ctr || pun ? 1.3 : 1) * (q?.iai ? 1.6 : 1), s = 1 - Math.exp(-.75 * E), hi = clamp((at.y - o.p.y - 62) / 12, -1, 1), ck = o.me ? 1 : .6;
    // freeze: both bodies for a blade, only the struck one for something thrown. The struck one is held a little longer and shakes
    { const end = last && q && !q.sk && q.name === STR[f.name]?.[STR[f.name].length - 1], rise = M.up || B?.up, n = M.di ? STOP.great : sup || light_ ? STOP.chip : ctr || pun || rise && !air || q?.iai || q?.full ? STOP.great - (rise && !ctr ? 1 : 0) : end || M.slam || M.brk || B?.heavy || q?.sk ? STOP.heavy : STOP.light, W = WHO[f.name], own = q?.pl && n <= STOP.light && !sup && !light_, st = own ? W.stop * 1.7 : sup || light_ ? HOLD(n) : HOLD(n) * W.heavy, late = own && W.late; if (late) { f.cutT = W.late; f.cutS = st; } else o.hs = Math.max(o.hs, st); o.wh = sup || light_ ? .4 : q?.pl && !ctr ? TUNE.look.flash : n >= STOP.great - 1 ? 1.35 : n >= STOP.heavy ? 1.1 : 1; if (n >= STOP.great - 1) { }
      if (!B?.proj) { if (!late) f.hs = Math.max(f.hs, st); if (!sup && !light_) f.T.strike(.82); } }
    T.flinch(nx, nz, (sup ? 1.1 : TUNE.flinch.struck) * s, hi); if (!B?.proj) f.T.flinch(-nx, -nz, TUNE.flinch.striker * s);
    if (sup || light_) play('clang', at, 1.5, .2, HULL[o.name], (M.blunt || B ? HULL : BLADE)[f.name]); else play('blow', at, s, HULL[o.name], (M.blunt || B ? HULL : BLADE)[f.name], f.n2, WHO[f.name].hit, f.name); if (E > 1.2 && !sup) play('boom', at, .7);
    if (sup || q?.sk === 2) shake(light_ ? .4 : .8); else if (ctr) rumble(1); else if (!q?.pl && !q?.sk && !B && (M.slam || M.brk || q?.full || q?.name.endsWith('H') || M.di)) rumble(.7); if (!sup && !light_) { o.rel = Math.max(o.rel || 0, clamp(q?.pl && !ctr ? .35 + .4 * s : .6 + .5 * s)); o.relD = nz; if (!air && !o.held && !(M.pull || B?.pull)) o.p.z += nz * TUNE.struck.lean * (.5 + .5 * s) / Math.sqrt(T.mass); } T.rattle = Math.max(T.rattle || 0, sup || light_ ? .5 : q?.pl ? 1 : 1.5); if (!light_) { buzz(o.me ? 20 + 40 * s : 10 + 16 * s); if (s > .72 && !q?.pl) { debris(at, 7 * s | 0, 30 + 40 * s, 12, .8); dust(o.p, 10 + 16 * s, 6 * s | 0, biome.dust); } }
    /* the cut itself, drawn across the wound in the direction it travelled */ if (!sup && f.name === 'sakura') { b.subVectors(f.T.wb, f.T.pb); if (B || M.blunt || b.lengthSq() < 1) b.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)); b.normalize().multiplyScalar(16 + 18 * s); a.copy(at).sub(b); c.copy(at).add(b); this.slashLine(a, c, f.kit.glow, 1.1 + 1.2 * s, .1 + .06 * s); }
    const see = SEE.set(LINE + 25, clamp(at.y, o.p.y + 46, o.p.y + 104), at.z * .45 + (o.p.z - nz * 21) * .55); d0.set(nx, M.up ? 1.1 : M.slam || M.ov ? -.9 : .12, nz); const pl = q?.pl && !ctr ? TUNE.look.plain : 1; star(see, sup ? 9 : light_ ? 14 : pl < 1 ? BURNS.has(f.name) ? 14 : 11 : 20 + 26 * s * s, f.kit.glow, d0, sup ? .12 : light_ ? .16 : .2 + .14 * s, STYLE[f.name], undefined, 1, STYLE[o.name]); o.hit = 1; if (light_ || sup || !(pl < 1) || BURNS.has(f.name)) hitFire(see, d0, light_ || sup ? .08 : clamp(s * (q?.pl && !ctr ? .5 : 1)) * .7, COLD[f.name], f.name); if (!light_ && !sup) { const sk = clamp(q?.hvy || !q?.pl || ctr ? .35 + .65 * s : .12 + .2 * s); smite(see, d0, sk, f.name); if (sk > .5) shock(see, sk * .7); } if (!sup) { d0.multiplyScalar(.8); if (!light_) mark(f.name, see, nz < 0 ? -1 : 1, clamp(pl < 1 ? .85 + .3 * s : .9 + .5 * s, 0, 1.35), f, o); spark(see, light_ ? 8 : (pl < 1 ? 6 : 14) + 20 * s, 80 + 130 * s, f.kit.glow, d0); if (!light_ && pl === 1) spill(see, d0, STYLE[f.name], s); if (!light_) light(see, pl < 1 ? f.kit.glow : COLD[f.name] || [1, .66, .36], (pl < 1 ? 1700 : 2600) + 4200 * s * pl, 190); } if (last && !light_ && !B && !q?.pl && s > .5 && !(ctr || q?.iai || q?.full)) slowmo(.32, .2); if (M.di && !B) this.burst6(f, o, at, nx, nz, q); else if (pun && s > .4) { this.ink(at, a.set(nx, .3, nz), 'punish', .8 + .5 * s); this.flashPost('punish', .75, .32); } if (!sup && !light_ && pl === 1 && (s > .62 || ctr || pun)) { weld(see, a.set(nx, .3, nz), s, f.kit.glow); G.hype(ctr || pun ? .5 : .3 * s); } if (ctr || q?.iai || q?.full) { slowmo(.3, .32); ring(at, 80, .4, [1, .9, .6], 6); light(at, f.kit.glow, 7000, 300); }
    this.wound(o, at); if (ice) this.thaw(o); if (!solid || o.hp <= 0) { if (!(o.name === 'mount' && this.rocky(o, B, M, q, at))) { this.react(f, o, k, B, M, q, nx, nz, ctr || pun, last, s); if (q) this.edge(o, q); this.frames(f, o, q, 'hit'); } } else if (!light_) { ring(at, 26, .25, [1, .9, .7], 3); }
    if (!o.air) o.stag += (sup ? 1 : light_ ? 3 : q?.pl ? TUNE.stag.light : B?.heavy || M.slam ? TUNE.stag.heavy : 8) * (f.kit.sg || 1) * (ctr ? 1.5 : 1); this.checkStag(o); this.checkHp(o, f); return 'hit';
  }
  /** each machine's own reasons to hit harder, and to be hit less */
  power(f, o, B) {
    let k = f.dmgK * (f.caT > 0 && (B?.sup || f.T.move?.sk === 2) ? 1.25 : 1); const pk = f.pk; if (pk.break && o.T.move?.name === 'stagger') k *= 1.5; if (pk.rage && f.hp < f.max * .5) k *= 1.3; if (pk.ghost && f.gho > 0) k *= 1.4; if (pk.burst && B?.sup) k *= 1.5; if (f.ov > 0) k *= WAKE[f.name].dmg; switch (f.name) { case 'sun': if (!B && this.gap(f, o) < 75) k *= .85; break; case 'dragon': if (f.swords() < .5) k *= .85; break; case 'flame': k *= (1 + .6 * (1 - f.hp / f.max)) * (f.burn > 0 ? 1.15 : 1); break; case 'asura': if (f.face === 0) k *= 1.2; break; case 'abyss': if (f.tide > .35) k *= 1.4; break; }
    if (o.name === 'king') k *= 1 + .025 * o.nOut; if (o.name === 'asura' && o.face === 1) k *= .8; return k;
  }
  cost(f, o, d, chip) { if (this.opt.practice) d = Math.min(d, Math.max(0, o.hp - 1)); o.hp -= d; if (chip === 1 && o.hp < 1) o.hp = 1; /* nobody dies of chipped paint, unless the drive is burnt out and it was more than a plain blow */ if (o.me) { this.taken += d; const w = cause(f, f.T.move); this.why[w] = (this.why[w] || 0) + d; } if (f.kit.ls || f.lsK) f.hp = Math.min(f.max, f.hp + d * ((f.kit.ls || 0) + (f.lsK || 0)) * (f.pk.rage && f.hp < f.max * .5 ? 2 : 1)); }
  /** what a landed blow does to the gauges of both sides */
  feed(f, o, k, B, M, q, at) {
    const sup = B?.sup; if (f.name === 'sun' && !sup && q?.sk !== 1 && !B) f.sunp = Math.min(5, f.sunp + 1); if (f.name === 'bone' && !sup && (B?.nail || !B && (M.slam || q?.sk || q?.pow > .5)) && !B?.fin) { if (o.nail < 3) { o.nail++; play('impact', at, .7, .9, 'bone'); } } if (f.name === 'dragon' && !B && !q?.sk) this.follow(f); if (f.name === 'lion' && !sup) { f.hunt = Math.min(6, f.hunt + 1); f.huntT = 2.6; if (f.hunt >= 6 && f.ov <= 0 && f.ovC <= 0) this.wake(f); }
    const fr = (f.name === 'lion' && !B && M !== NOM ? 1 : 0) + (M.frost || 0) + (B?.frost || 0); if (fr && !o.ice) { o.frost += fr; for (let i = 0; i < 4; i++) pf(at, d0.set(rand(-30, 30), rand(-10, 30), rand(-30, 30)), .6, 4, 10, HOT.ice, .5); if (o.frost >= 8 && !sup && !B?.fin) this.freeze(o, 1.25, f); }
    if (M.fire || B?.fire || f.burn > 0 && !B) for (let i = 0; i < 8; i++) flame(d0.set(at.x + rand(-9, 9), at.y + rand(-14, 14), at.z + rand(-9, 9)), 8, 40);
  }
  /** three plates of living rock, each good for one blow */
  rocky(o, B, M, q, at) { const w = o.T.move; if (w && w.pl) return false; /* the stone is no cover while it is swinging plain blows itself */ if (o.rock <= 0 || B?.fin || B?.sup || B?.grab || o.air || o.T.move && LOCKED.has(o.T.move.name)) return !!B?.sup && o.rock > 0 && !B.fin; o.rock--; o.rockT = 0; debris(at, 14, 50, 16); play('crash', at, 1, .9, 'stone'); dust(at, 20, 5, biome.dust); ring(at, 34, .3, o.kit.glow, 3); if (o.rock <= 0) this.wake(o); return true; }
  /** the machine's own second wind: the limiter off, the furnace past control, the beast, the shell thrown away. What it is worth stands in tune.js */
  wake(f) { const W = WAKE[f.name]; f.ov = f.ovM = W.t; f.ovC = W.t + (W.rest || 0); f.fl = 1.2; f.T.flutter = 1; f.chest(h0); ring(h0, 64, .42, f.kit.glow, 6); ring(this.under(f, a0), 78, .5, f.kit.glow, 4); play('growl', f.p, voice(f.name)); play('reload', f.p); if (f.name === 'mount') { debris(h0, 26, 70, 16); dust(h0, 30, 6, biome.dust); play('crash', f.p, .7, 1, 'steel'); } else boom(h0, 20, f.kit.glow); this.g.ui.wake(W.word, f.me); if (f.me) buzz(30); }
  /** 精準招架: met in the first instant. The world holds its breath and the other one hangs open */
  parry(f, o, at, nx, nz, B) {
    const G = this.g; if (o.me) this.parries++; if (o.pk.ghost) { o.gho = 3; this.tag(o, '無影'); } o.en = Math.min(100, o.en + 12); o.gT = 0; this.gain(o, DRIVE.perfect); a.set(-nx, .4, -nz); if (B?.proj) { play('clang', at, 1.5, .7, BLADE[o.name], 'steel'); ring(at, 40, .35, INK.par, 4); spark(at, 40, 100, INK.par); this.ink(at, a, 'parry', .5); o.hs = .08; if (o.me) { this.tut?.parried(); this.tag(o, '彈開'); } return 'parry'; }
    f.stag += 28; f.T.act('recoil', .4); f.tell = 0; f.kb.set(-nx, 0, -nz).multiplyScalar(36 / f.T.mass); f.T.flinch(-nx, -nz, 2.6, 1); o.T.flinch(nx, nz, .5); f.hs = .24; o.hs = .1; f.hitT = 9; if (!f.me) { this.ai.st = 'circle'; this.ai.t = 1.3; } play('pparry', at); slowmo(.2, .85); shake(.45); buzz(26); light(at, [.55, .85, 1], 16000, 340); ring(at, 60, .5, INK.par, 3.4); ring(at, 96, .7, INK.navy, 5); spark(at, 90, 130, INK.par); this.ink(at, a, 'parry', 1.1); this.flashPost('parry', .85, .4); G.hype(.6); for (let i = 0; i < 3; i++) pf(at, ZERO, .16 + i * .05, 5, 16 + i * 9, INK.white, .4); o.rip = 1.5; this.tag(o, '精準招架'); if (o.me) { this.tut?.parried(); } this.checkStag(f); return 'parry';
  }
  // ================================================= 鬥氣: what the six bars pay for
  gain(f, n) { if (f.burnout) { f.drv = Math.min(DRIVE.full, f.drv + n * .5); return; } f.drv = Math.min(DRIVE.full, f.drv + n); }
  /** taken away by the other side, or paid out of one's own will: at nothing the engine burns out */
  drain(f, n) { if (f.burnout || this.tut) return; f.drv -= n; f.drL = Math.max(f.drL, .55); if (f.drv <= 0) this.burn(f); }
  burn(f) { f.drv = 0; f.burnout = true; f.pr = false; f.diArmor = 0; play('burnout', f.p); f.chest(h0); spark(h0, 60, 90, [1, .75, .5]); boom(h0, 9, [.9, .8, .75]); for (let i = 0; i < 10; i++) pf(h0, d0.set(rand(-30, 30), rand(10, 50), rand(-30, 30)), rand(.8, 1.5), 6, 24, STEAM, .55, 0, 0); f.T.flinch(rand(-1, 1), rand(-1, 1), 1.6); shake(.4); this.tag(f, '燃盡'); if (f.me) { buzz(60); } }
  /** each frame of the gauge: it comes back by itself, sooner to whoever walks in, not at all behind a raised guard */
  driveTick(f, dt) {
    f.drL -= dt; f.dcd -= dt; f.drT -= dt; f.caT -= dt; const m = f.T.move; if (!f.guard) f.pr = false; if (!(m && m.m.di)) f.diArmor = 0; if (this.state !== 'fight') return;
    if (f.burnout) { f.drv += DRIVE.full / DRIVE.burnout * dt; if (f.drv >= DRIVE.full) { f.drv = DRIVE.full; f.burnout = false; f.fl = 1; play('reload', f.p); ring(f.chest(c), 50, .4, INK.jade, 4); if (f.me) buzz(20); } return; }
    if (f.pr) { f.drv -= DRIVE.hold * dt; if (f.drv <= 0 && !this.tut) this.burn(f); else f.drv = Math.max(f.drv, 0); return; }
    if (this.opt.practice && f.drL < -.5) f.drv += 420 * dt; else if (f.drL <= 0 && !f.guard) { T0.subVectors(f.o.p, f.p).setY(0).normalize(); f.drv += (m && m.m.hit ? DRIVE.busy : f.T.v.dot(T0) > 8 ? DRIVE.forward : DRIVE.regen) * dt; } if (f.drv > DRIVE.full) f.drv = DRIVE.full;
  }
  begin(f, n, sp) { const T = f.T; f.guard = f.pr = false; f.gl = 0; f.chg = 0; f.tell = 0; f.path.on = 0; f.dash = 0; f.combo = 0; T.move = null; const m = T.act(n, sp, f.step); m.hb = m.sw = m.pt = m.ev = m.con = m.cut = m.got = m.dr = 0; m.dk = 1; m.end = () => { f.tell = 0; }; return m; }
  /** 鬥氣衝撞 */
  impact(f) {
    if (f.burnout || f.drv <= 0) return null; const m = this.begin(f, 'di', 1.06); m.fx = 1; f.diArmor = DRIVE.armor; f.inv = 0; this.drain(f, DRIVE.di); if (f.burnout) f.diArmor = DRIVE.armor; play('di', f.p, 0); play('growl', f.p, voice(f.name)); f.T.dir(b); f.chest(h0); this.ink(h0, a.copy(b).negate().setY(.6), 'impact', .8); ring(h0, 46, .35, INK.red, 5); light(h0, [1, .16, .06], 12000, 260); f.T.flutter = 1; 
    if (!f.me) { f.tell = 2; f.tellT = .39; f.th = 5; play('danger', f.p); } else { buzz(24); } return m;
  }
  /** a blow taken on the way in: nothing stops it, twice. If that blow is an impact of the same kind, the later of the two goes through the earlier */
  through(f, o, k, B, M, q, at, nx, nz) {
    if (q) { q.con = this.t; } if (M.di) { const n = o.T.move; n.ctr = 1; o.diArmor = DRIVE.armor; f.diArmor = 0; f.hs = Math.max(f.hs, .3); o.hs = Math.max(o.hs, .16); f.kb.set(0, 0, 0); f.T.flinch(-nx, -nz, 2.4, 1); play('di', at, 1); slowmo(.24, .34); shake(.7); buzz(50); this.ink(at, a.set(-nx, .4, -nz), 'impact', 1.3); this.flashPost('impact', 1, .45); weld(at, a.set(-nx, .5, -nz), 1); this.tag(o, '反衝撞'); this.g.hype(.9); return 'armour'; }
    o.diArmor--; o.T.move.took = 1; this.cost(f, o, k * UNIT * .5 * this.power(f, o, B), 1); o.fl = 1; o.hs = Math.max(o.hs, .05); if (!B?.proj) f.hs = Math.max(f.hs, .1); o.T.flinch(nx, nz, .8); play('clang', at, .8, .8, HULL[o.name], (M.blunt || B ? HULL : BLADE)[f.name]); this.ink(at, a.set(-nx, .4, -nz), 'impact', .6); spark(at, 40, 100, INK.red); ring(at, 34, .25, INK.gold, 4); shake(.35); return 'armour';
  }
  nearWall(o, nx, nz) { const r = Math.hypot(o.p.x, o.p.z); return r > IN - 42 && (o.p.x * nx + o.p.z * nz) / r > .15; }
  /** guarded. In the open that is an answer; with the wall at one's back it is not, and with the engine burnt out it is the end of the round */
  wallOrBlock(f, o, k, M, q, at, nx, nz) {
    const T = o.T; q.con = this.t; this.ink(at, a.set(nx, .4, nz), 'impact', 1); this.flashPost('impact', .6, .3); shake(.8); f.hs = Math.max(f.hs, .12);
    if (this.nearWall(o, nx, nz)) { const r = Math.hypot(o.p.x, o.p.z) || 1, out = o.burnout; o.guard = o.pr = false; o.ws = 0; this.drain(o, 60); this.splat(o, o.p.x / r, o.p.z / r, 120); if (out) this.dizzy(o); this.checkHp(o, f); return 'hit'; }
    T.act('block', o.burnout ? .4 : .6); o.hs = Math.max(o.hs, .12); o.kb.set(nx, 0, nz).multiplyScalar(135 / T.mass); this.cost(f, o, k * UNIT * .2 * (o.burnout ? 2 : 1) * this.power(f, o, null), 1); this.drain(o, 60); play('clang', at, .7, 1, HULL[o.name], HULL[f.name]); play('boom', at, .7); weld(at, a.set(nx, .3, nz), .8); if (o.me) buzz(40); this.g.hype(.35); return 'block';
  }
  /** 眩暈: standing, but nobody at home */
  dizzy(o) { o.stag = 0; o.guard = o.pr = false; o.tell = 0; o.fly = false; o.T.act('stagger', o.me ? 1.35 : .95); if (!o.me) { this.ai.st = 'circle'; this.ai.t = 1; this.ai.Q = ''; } play('roar', o.p, voice(o.name) * .7); slowmo(.3, .5); this.g.ui.pop('眩暈！', '#ff5a3c'); this.g.hype(1); }
  /** an impact that went home: black, vermilion, gold, and a quarter of a second in which everybody sees it */
  burst6(f, o, at, nx, nz, q) { const c6 = q.ctr; play('di', at, c6 ? 1 : 0); slowmo(.22, DRIVE.diSlow + (c6 ? .3 : 0)); this.ink(at, a.set(nx, .35, nz), 'impact', c6 ? 1.7 : 1.35); weld(at, a.set(nx, .4, nz), 1.2); this.flashPost('impact', 1, .42); shake(.9); buzz(60); light(at, [1, .25, .1], 20000, 360); this.tgT = this.t; if (!c6) this.tag(f, '衝撞'); this.g.hype(c6 ? 1 : .75); }
  /** 鬥氣衝鋒: out of a stance for one bar, out of a blow that has touched for two and a half */
  driveRush(f, cancel) {
    const o = f.o, T = f.T; if (f.burnout) return false; f.dd.subVectors(o.p, f.p).setY(0); if (f.dd.lengthSq() < .01) T.dir(f.dd); f.dd.normalize(); T.move = null; f.tell = 0; f.guard = f.pr = false; f.gl = 0; f.chg = 0; f.da = 0; f.rip = 0; f.combo = 0; f.just = null; f.dash = cancel ? .2 : .36; f.dl = cancel ? 1.8 : 2.2; f.drT = DRIVE.rushT + f.dash; this.drain(f, cancel ? DRIVE.cancel : DRIVE.rush); f.hs = 0; if (f.me) this.hkOff = true;
    play('dr', f.p); T.hv -= 24; T.flutter = 1; T.cv[0] += 3; f.chest(h0); this.ink(h0, a.copy(f.dd).negate().setY(.15), 'rush', cancel ? 1.3 : .9); ring(this.under(f, h0), 54, .35, INK.jade, 4); light(h0, [.1, 1, .6], 9000, 240); dust(f.p, 24, 8, biome.dust, .3); if (cancel) { this.tag(f, '綠衝取消'); this.flashPost('rush', .5, .28); slowmo(.35, .12); } else { if (f.me) this.tag(f, '綠衝'); } if (f.me) { buzz(18); } return true;
  }
  /** a blow out of a rush leaves the other one behind the beat, and its owner ahead of it */
  edge(o, q) { if (!q.dr || q.dr > 1) return; q.dr = 2; q.sp *= 1.3; const m = o.T.move; if (m && (HURT.has(m.name) || m.name === 'block') && m.name !== 'down') m.sp *= .74; }
  /** 投技 */
  grab(f) { const m = this.begin(f, 'thr', 1); m.fx = 1; if (f.me) { this.thrT = this.t; m.bk = this.fk < -.4; } play('swing', f.p, 1.7, .5); play('creak', f.p, 1.3, .5, HULL[f.name]); return m; }
  /** two hands close. On somebody who is reeling, off the ground or not there they close on nothing; on somebody who had the same idea they lock */
  seize(f, o, q) {
    const m = o.T.move, n = m?.name; if (o.inv > 0 || o.air || o.hid || o.ice > 0 || o.held || f.held || this.exe || this.state !== 'fight' || n === 'block' && m.t < .1 || HURT.has(n) && n !== 'roar') return; if (m?.m.thr && m.t < .3 || o.me && this.t - this.thrT < DRIVE.tech) return this.tech(f, o);
    q.got = 1; q.tw = DRIVE.tech; q.con = this.t; q.base = o.pr ? 1.35 : m && m.m.hit ? 1.2 : 1; if (o.pr) this.tag(f, '破招架'); o.guard = o.pr = false; o.tell = 0; o.chg = 0; o.held = f; o.hm = q; o.dash = 0; if (!o.me) o.techT = !this.opt.practice && Math.random() < [.1, .26, .44][this.lvl] ? rand(.03, .12) : 0;
  }
  /** from the grip to the floor: the first instant can still be broken, a grip on nothing ends in open hands */
  throwStep(f, o, q) {
    q.pt = q.t; if (!q.got) { if (q.t > q.m.hit[1] + .02) { f.tell = 0; f.T.act('whiff', f.me ? 1 : .9); if (!f.me) this.ai.t = Math.max(this.ai.t, .3); } return; } if (o.hm !== q) return;
    if (q.tw > 0) { q.tw -= this.dt; if (q.tw <= 0) this.roll3(f, 'thr'); if (o.me ? this.t - this.thrT < DRIVE.tech : o.techT > 0 && (o.techT -= this.dt) <= 0) return this.tech(f, o); } this.carry(f, o, q, 1.02, 'handL', () => this.slam(f, o, q));
  }
  /** 拆投 */
  tech(f, o) {
    f.held = o.held = null; f.hm = o.hm = null; for (const x of this.F) { x.T.act('clash', 1.05); x.T.y = 0; x.T.vy = 0; x.guard = x.pr = false; x.tell = 0; x.hs = .11; x.inv = Math.max(x.inv, .2); x.just = null; x.kb.subVectors(x.p, x.o.p).setY(0).setLength(118 / x.T.mass); } this.ai.st = 'circle'; this.ai.t = .3; this.ai.Q = ''; this.cmd = ''; this.thrT = -9;
    const at = this.me.chest(h0).lerp(this.foe.chest(c), .5); play('throwtech', at); shake(.6); buzz(30); ring(at, 52, .35, INK.par, 5); spark(at, 60, 110, INK.par); weld(at, UP, .6); light(at, [.6, .85, 1], 12000, 300); this.tag(o, '拆投'); this.g.hype(.4);
  }
  slam(f, o, q) { this.last3(); this.strike(f, o, 2 * (q.base || 1), BLOW.thrown); f.T.dir(b); if (q.bk) b.negate(); o.kb.copy(b).multiplyScalar((q.bk ? 170 : 110) / o.T.mass); if (q.bk) f.pass = .5; const p = this.under(o, h0); this.quake(p, 50, f, 0); weld(p, UP, .8); this.tag(f, '投技'); this.g.hype(.45); }
  ink(p, dir, theme, k) { inkSplash(p, dir, theme, k); }
  flashPost(theme, k, T) { const t = POSTC[theme]; impactPost(t, k, T); if (k > .5) duckMusic(.3 + .15 * k); }
  /** the practice yard counts it out: how long the blow took to come, who moves first afterwards, and what the whole string has cost */
  frames(f, o, q, how) { if (!this.opt.data || !f.me || !q || !q.m.hit) return; const M = q.m, S = this.fd ||= { on: 0, t: 0, st: 0, how: '', q: null, dmg: 0 }; S.q = q; S.st = Math.round(landsAt(M) / (q.sp * (q.up || 1)) * 60); S.how = how; S.on = 1; S.t = 0; S.adv = null; S.dmg = Math.round(o.cd2); }
  /** counted on the bodies themselves: the frame in which each of them could act again */
  frameStep(dt) {
    const S = this.fd; if (!S || !S.on) return; S.t += dt; const f = this.me, o = this.foe, fr = (x, y) => { const m = x.T.move; return !m || (HURT.has(m.name) ? m.t > m.m.len * .72 : m.name === 'block' ? m.t > m.m.len * .72 : m.t > (m.m.hit ? Math.max(m.m.hit[1] + .12, m.m.len * .58) : m.m.len * .72)); }; if (S.a === undefined || S.t <= dt) { S.a = S.b = -1; } if (S.a < 0 && fr(f)) S.a = S.t; if (S.b < 0 && fr(o) && !o.air) S.b = S.t; S.dmg = Math.round(o.cd2) || S.dmg;
    if (S.a >= 0 && S.b >= 0 || S.t > 3) { S.on = 0; S.adv = Math.round(((S.b < 0 ? 3 : S.b) - (S.a < 0 ? 3 : S.a)) * 60); } this.g.ui.data?.(S);
  }
  /** 心眼: the one who strikes a closed eye has already been cut */
  eyeOpen(o, f, at, proj) { o.eye = 0; play('parry', at); ring(at, 70, .4, o.kit.glow, 6); slowmo(.2, .45); this.g.ui.pop('守刀反斬', '#ff9aa8'); if (proj) { spark(at, 50, 90, o.kit.glow); return; } f.T.act('recoil', .5); f.tell = 0; f.hs = .3; f.inv = 0; const m = this.attack(o, o.name + 'H', 2.1); m.dk = 1.15; m.t = .3; m.iai = 1; o.inv = .5; o.just = null; }
  /** how the struck one takes it: turned the way it was hit, bent over, thrown up, or taken off its feet */
  react(f, o, k, B, M, q, nx, nz, ctr, last, s) {
    const T = o.T, mass = Math.sqrt(T.mass), air = o.air, held = o.held === f; o.jp = false; o.pre = 0; o.chg = 0; o.tell = 0; o.guard = false; if (B?.sup && !B.fin) { if (!T.move || !LOCKED.has(T.move.name) && T.move.name !== 'hurtR' && T.move.name !== 'hurtL' || T.move.t > .32 && !air) { if (!air) T.act(Math.random() < .5 ? 'hurtR' : 'hurtL', .9); } if (!o.me) this.stun(.4); return; } if (held && !B?.fin) return;
    if (M.di && !B && !air) { if (o.path.on) o.path.on = 0; o.drive.set(0, 0, 0); if (o.hid) this.appear(o); if (!o.me) this.aiHit(f, o, B, M); o.kb.set(nx, 0, nz).multiplyScalar(34 / T.mass); T.act('crumple', q?.ctr ? .82 : o.me ? 1.12 : .96); if (!o.me) this.stun(1); o.guard = o.pr = false; return; }
    if (o.path.on) o.path.on = 0; o.drive.set(0, 0, 0); if (o.hid) this.appear(o); if (!o.me) this.aiHit(f, o, B, M);
    const worn = o.cn >= TUNE.combo.cap; if (worn) o.jug = Math.max(o.jug, 7); const fin = worn || q && !q.sk && last && (q.name === STR[f.name]?.[STR[f.name].length - 1] || q.hvy && !q.full && 'HD'.includes(q.name.at(-1))) /* a heavy blow drives them out of reach: after it both start again from a distance, unless a skill follows */, kbk = o.kit.kbk || 1, up = B?.up || (M.up ? 215 : 0) || (q?.full && !air ? 150 : 0) || (q?.rise ? 132 : 0), knock = worn || fin && air || M.trip || q?.iai && !q.sk || B?.fin || M.slam && (q?.sk || q?.pow > .5) || M.air && M.red || M.di; o.kb.set(nx, 0, nz).multiplyScalar((B?.kb ? 95 * B.kb : M.gust ? 210 : knock ? 150 : up ? 46 : (38 + 80 * s) * TUNE.struck.kick) * (B?.pull ? 0 : 1) * kbk / T.mass); if (M.pull) o.kb.multiplyScalar(-1.25); if (fin && !knock && !up) { /* the end of a string: driven back, on its feet */ o.kb.set(nx, 0, nz).multiplyScalar(TUNE.string.push * TUNE.struck.kick * kbk / T.mass); T.act('reel', .972 / (q?.hvy ? TUNE.heavy.stun : stunOf(TUNE.string.finStun, 1))); T.jolt(TUNE.struck.heavy); return; }
    if (up || air || knock) { // off the ground. Each catch lifts less and drops faster, so that nothing goes on for ever
      if (T.move?.name !== 'down' || T.move.t > .6 || !air) T.act('down', 1.12), T.jolt(TUNE.struck.air); else T.move.t = Math.min(T.move.t, .16); const g = air ? Math.max(.25, 1 - .13 * o.jug) : 1; T.vy = -(air ? Math.max(up * .72, M.slam || fin ? 40 : 112) : up || (M.trip ? 88 : 104)) * g / mass; if ((M.slam || fin && !up) && air) { T.vy = 390; o.kb.multiplyScalar(.7); } T.y = Math.max(T.y, .6); o.fly = true; if (air) { o.kb.multiplyScalar(knock ? 1 : .42); } o.jug++; o.spike = (M.slam || fin && !up) && air && !o.gb ? 1 : 0; if (up || knock) play('groan', o.p, 1, 1); return;
    }
    if (B?.root) { o.root = B.root; T.act('hurtR', .72); return; } const big = B ? B.heavy : M.slam || M.brk || ctr || q?.sk; if (big) { T.act('reel', .972 / stunOf(TUNE.stun.heavy * (ctr ? TUNE.counter.stun : 1), o.cn)); T.jolt(TUNE.struck.heavy); return; }
    const side = B ? B.side : M.side, lo = M.lo || B?.low, turn = !lo && (side === 'R' || side === 'L') && (o.flipH = !o.flipH), n = lo ? 'hitL' : turn ? 'hurt' + side : M.ov || side === 'U' || side !== 'N' && T.move?.name === 'hitB' ? 'hitH' : 'hitB'; const W = WHO[f.name], how = lo || !q?.pl ? '' : W.how, as = how === 'fold' ? 'hitB' : how === 'snap' ? 'hitH' : how === 'twist' && !turn ? (o.flipH = !o.flipH) ? 'hurtR' : 'hurtL' : n, base = TUNE.stun.light * (q?.pl && f.me ? clamp(beatOf(f.name, STR[f.name].indexOf(q.name)) / .5, .85, 1.3) : 1);
    if (q?.pl) { o.kb.multiplyScalar(W.push); T.hv = (T.hv || 0) - W.sink; } T.act(as, MOVES[as].len * .72 / stunOf(base, o.cn)); T.jolt(TUNE.struck.light + .1 * s);
  }
  /** the second beat of a blow: the freeze lets go, and the weight that was held arrives in the feet */
  give(o) {
    const k = o.rel * TUNE.struck.give; o.rel = 0; if (o.air || o.held || k <= 0) return; play('give', o.p, o.T.mass, k, HULL[o.name]); const T = o.T; T.hv = (T.hv || 0) - 16 * k;
    for (let i = 0; i < T.legs.length; i++) { const l = T.legs[i].p; for (let j = 0; j < 3 + 4 * k; j++) pf(a.set(l.x + rand(-7, 7), o.p.y + 2, l.z + rand(-7, 7)), c.set(rand(-16, 16), rand(4, 18), o.relD * rand(20, 95) * k), rand(.3, .6), 3, 13 * k + 4, biome.dust, .4, 0, 0); if (k > .55) spark(a.set(l.x, o.p.y + 1, l.z), 5 * k, 60, [1, .62, .25], b.set(rand(-.2, .2), .25, o.relD)); }
  }
  /** plates break away as it is worn down; what is under them glows */
  wound(o, at) {
    const h = 1 - Math.max(0, o.hp) / o.max, s = h > .82 ? 3 : h > .55 ? 2 : h > .28 ? 1 : 0; o.T.hurt = Math.max(o.T.hurt || 0, h); if (s <= o.broke) return; o.broke = s; const p = o.chest(h0); debris(p, 26, 60, 20, .85); spark(p, 90, 110, [1, .6, .25]); boom(p, 16, [1, .5, .2]); play('crash', p, .8, 1); play('clang', p, .6, 1, HULL[o.name], 'steel'); shake(.5); for (let i = 0; i < 6; i++) pf(p, d0.set(rand(-26, 26), rand(4, 30), rand(-26, 26)), 1.6, 6, 22, SOOT, .6, 0, 0);
  }
  checkStag(o) { if (o.stag >= o.stagMax && !o.stunned && !o.air && o.hp > 0 && !this.exe && !o.held && !(this.sup.t > 0)) { o.stag = 0; o.stagMax *= 1.2; o.guard = false; o.tell = 0; o.T.act('stagger', o.me ? 1.5 : 1); if (!o.me) { this.ai.st = 'circle'; this.ai.t = .5; } play('roar', o.p, voice(o.name) * .8); play('stomp', o.p, 1.3, 1, floorAt(o.p.x, o.p.z), HULL[o.name]); dust(o.p, 30, 14, biome.dust); this.g.ui.pop(o.me ? '架勢崩了！' : '破綻', '#ff8a5c'); } }
  checkHp(o, f) {
    if (o.hp > 0 || this.state !== 'fight') return; if (o.name === 'phoenix' && !o.nv) { o.nv = true; o.hp = o.max * .22; o.inv = 1.5; o.just = null; o.held = null; o.ice = o.root = 0; o.T.y = 0; o.T.act('roar', 1.5); o.stag = 0; const s = this.spawn('nova', o); s.p.copy(o.p); s.r = 130; s.T = .5; s.dmg = 1; s.n = 1; boom(o.chest(h0), 50, o.kit.glow); play('art', o.p, 'phoenix'); slowmo(.25, .8); this.g.flash(.5); this.wake(o); this.g.ui.combo(0); f.kb.set(f.p.x - o.p.x, 0, f.p.z - o.p.z).setLength(120 / f.T.mass); return; }
    o.hp = 0; this.finish(o, f);
  }
  /** somebody is down. last blow in slow motion; main decides whether there is another round */
  finish(o, f) { this.state = 'over'; o.ko = true; o.guard = false; o.held = null; o.ice = 0; if (f) { if (f.me && this.endE) this.finE = 1; this.wins[f.me ? 0 : 1]++; if (!this.exe) { o.T.act('down', .62); if (!o.air) { o.T.y = 1; o.T.vy = -120 / Math.sqrt(o.T.mass); o.fly = true; o.kb.set(o.p.x - f.p.x, 0, o.p.z - f.p.z).setLength(90 / o.T.mass); } } } this.g.duelOver(f ? !o.me : null, o, f || o.o); }
  // ================================================= holding, throwing, vanishing
  freeze(o, t, f) { if (o.hp <= 0) return; o.ice = Math.max(o.ice, t); o.frost = 0; o.root = 0; o.guard = false; o.tell = 0; if (!o.air) o.T.act('hurtR', .8).t = .12; if (!o.me) { this.ai.st = 'circle'; this.ai.t = t; } play('crash', o.p, 1.6, .8, 'jade'); play('bell', o.p, 392, .8); ring(o.chest(h0), 50, .4, [.5, .8, 1], 5); this.g.ui.pop(o.me ? '結凍了！' : '凍住了！', '#bfe6ff'); }
  thaw(o) { o.ice = 0; o.chest(h0); debris(h0, 16, 60, 9); spark(h0, 60, 110, [.6, .85, 1]); play('crash', h0, 1.8, .9, 'jade'); }
  /** the victim hangs from one hand until T, then goes where that hand sends it */
  carry(f, o, q, T, hand, done, over) {
    if (!q.got || o.hm !== q) return; f.T.at(hand, a.set(0, -8, 4), c); if (q.t < T) { f.inv = Math.max(f.inv, .1); if (o.T.move?.name !== 'held') { o.T.act('held', .001).t = .9; } o.T.move.t = 1.1 + Math.min(.6, (q.t - .4) * .7); f.T.dir(b); const k = 1 - Math.exp(-16 * this.dt); o.p.x += (c.x + b.x * (over ? 4 : 10) - o.p.x) * k; o.p.z += (c.z + b.z * (over ? 4 : 10) - o.p.z) * k; const y = Math.max(0, c.y - phys.ground(o.p.x, o.p.z) - 82); o.T.y += (y - o.T.y) * k; o.T.vy = 0; o.T.turnTo(f.T.yaw + Math.PI, 6, this.dt); o.kb.set(0, 0, 0); if (!q.g0) { q.g0 = 1; play('latch', c, .6, 1, HULL[o.name]); play('groan', o.p, .8, 1); ring(c, 30, .25, f.kit.glow, 4); shake(.4); f.hs = o.hs = .12; } }
    else if (!q.rel) { q.rel = 1; o.held = f; done(); o.held = null; o.hm = null; }
  }
  /** pinned under the claws: every beat of `when` is a bite, the last lets go */
  pin(f, o, q, when, bite) {
    if (!q.got || o.hm !== q) return; const n = q.i || 0; if (n >= when.length) return; f.inv = Math.max(f.inv, .1); if (o.T.move?.name !== 'down') o.T.act('down', .001); o.T.move.t = Math.max(.62, Math.min(o.T.move.t, .8)); if (!q.g0) { q.g0 = 1; o.T.move.t = .35; dust(this.under(o, a), 36, 12, biome.dust); play('stomp', a, 1, 1, floorAt(a.x, a.z), HULL[o.name]); shake(.6); } f.T.dir(b); const k = 1 - Math.exp(-12 * this.dt); o.p.x += (f.p.x + b.x * 46 - o.p.x) * k; o.p.z += (f.p.z + b.z * 46 - o.p.z) * k; o.T.turnTo(f.T.yaw + Math.PI, 5, this.dt); o.T.y *= 1 - k; o.kb.set(0, 0, 0);
    if (q.t >= when[n]) { q.i = n + 1; const l = q.i === when.length; bite(n); play('clang', o.p, 1.2, .8, HULL[o.name], 'steel'); if (l) { o.held = null; o.hm = null; } }
  }
  /** gone at t0, there again at t1: beside or behind, `turn` radians round from where it stood */
  vanish(f, o, q, t0, t1, dist, turn, col, wings, to) {
    if (q.t >= t0 && !q.v0) { q.v0 = 1; f.T.show(false); f.hid = q; f.chest(c); this.burst(c, col, wings, f); play('swing', f.p, 1.9, .7); play('boom', c, .5); ring(c, 34, .25, f.kit.glow, 4); f.vx = o.p.x - f.p.x; f.vz = o.p.z - f.p.z; } if (f.hid) f.inv = Math.max(f.inv, .08), f.just = null;
    if (q.t >= t1 && !q.v1) { q.v1 = 1; const y = Math.atan2(-f.vx, -f.vz) + turn, x = LINE; let z = o.p.z + (Math.abs(Math.cos(y)) > .5 ? Math.sign(Math.cos(y)) : Math.sign(o.p.z - f.p.z) || 1) * (dist + 8); const m = f.T.move; if (to) { const s = Math.sign(to.z - o.p.z) || 1; z = clamp(o.p.z + s * Math.max(dist + 8, Math.abs(to.z - o.p.z)), -IN + 6, IN - 6); } f.T.place(x, z, Math.atan2(o.p.x - x, o.p.z - z)); f.T.move = m; this.appear(f); f.chest(c); this.burst(c, col, wings, f); play('swing', f.p, 1.4, 1); ring(c, 40, .3, f.kit.glow, 5); }
  }
  burst(p, col, wings, f) { if (wings) for (let i = 0; i < 13; i++) { const s = this.spawn('flit', f); s.p.set(p.x + rand(-16, 16), p.y + rand(-46, 34), p.z + rand(-16, 16)); s.v.set(rand(-90, 90), rand(-10, 70), rand(-90, 90)); s.T = rand(.6, 1.1); s.w = rand(TAU); } for (let i = 0; i < 26; i++) { a.set(p.x + rand(-16, 16), p.y + rand(-52, 34), p.z + rand(-16, 16)); pf(a, b.set(rand(-60, 60), rand(-10, 50), rand(-60, 60)), rand(.4, .9), wings ? 2.2 : 6, wings ? 1 : 15, col, .8); } }
  appear(f) { f.hid = null; f.T.show(true); }
  /** a ride on its own sword: round the side of them and up behind */
  behind(f, o, q, T, dist) { const P = f.path; P.on = 1; P.t = 0; P.T = (T - q.t) / q.sp; P.x0 = f.p.x; P.z0 = f.p.z; P.w = Math.random() < .5 ? 1 : -1; P.d = dist; P.m = q; }
  // ================================================= the one at the controls
  /** something the other one threw is still in the air */
  fly(o) { for (let i = 0; i < this.R.length; i++) if (this.R[i].on && this.R[i].f === o) return true; return false; }
  /** on its knees and within reach: it can be finished */
  down1(o, dist) { return o.T.move?.name === 'stagger' && dist < this.me.T.reach + 60; }
  control(dt) {
    const f = this.me, o = this.foe, T = f.T, I = inp, H = I.hit, D = I.down, ax = axes(), ux = Math.abs(ax[0]) * .84, up1 = ax[1] > .5 && ax[1] > ux, dn = -ax[1] > .5 && -ax[1] > ux, off = f.jp || f.pre > 0, W = this.steer(f, o, ax[0]), wx = W[0], wz = W[1], wl = Math.hypot(wx, wz), dist = this.gap(f, o), fk = this.fk = Math.abs(ax[0]) < .15 ? 0 : ax[0] * (this.fs || 1), m = T.move, hurt = m && HURT.has(m.name), n = f.name, ui = this.g.ui;
    // ---- what was asked for, remembered for a moment (the clock stops while a blow is felt)
    const P = this.pt, now = this.t, fwd = fk > .5; if (H.fire) P.fire = now; if (H.hv) P.hv = now; if (H.hook) P.hook = now; if (H.jump) P.jump = now; if (!D.hook) this.hkOff = false; /* two buttons as one: within seventy thousandths of each other */
    const okD = !this.tut || this.tut.open.includes('di'), di = okD && (H.di || (H.fire || H.hv) && Math.abs(P.fire - P.hv) < DRIVE.together), thr = (!this.tut || this.tut.open.includes('thr')) && (H.thr || (H.fire || H.jump) && Math.abs(P.fire - P.jump) < DRIVE.together); if (easy() && (H.fire || H.hook) && f.held) this.thrT = now; /* two quick taps of the guard, nose to nose, are the throw */ if (easy() && H.hook && !this.tut) { if (now - this.hk2 < .27 && dist < 92 && !o.air && !o.tell) { this.thrT = now; this.cmd = 'thr'; this.cmdT = TUNE.tempo.buffer; } this.hk2 = now; } if (thr) { this.thrT = now; if (f.dash > .2 && f.drT <= 0 && !H.thr) { f.dash = 0; f.inv = 0; if (!f.burnout) f.drv = Math.min(DRIVE.full, f.drv + f.dc); } }
    const fresh = fwd && !this.fwWas; if (fresh) { this.ff = !easy() && now - this.fwT < .28 ? .34 : 0; this.fwT = now; } this.ff -= dt; this.fwWas = fwd;
    const ask = di ? 'di' : thr ? 'thr' : H.e ? 'e' : H.r ? 'r' : H.f ? 'f' : H.q ? 'q' : H.sp ? this.pickSk() : H.hv ? 'hv' : H.jump || H.dash ? 'dash' : H.fire ? 'atk' : up1 && !this.upWas ? 'up' : ''; this.upWas = up1; if (ask) { this.cmd = ask; this.cmdT = TUNE.tempo.buffer; if (ask === 'atk' || ask === 'hv') { if (!m) { T.cv[1] -= .9; T.hv -= 6; } } } else if (f.hs <= 0 && !(m && m.pl && m.con && (this.cmd === 'atk' || this.cmd === 'hv') && (!m.wt || this.t < f.nx)) /* the slow machines keep the next key in mind for the whole of the blow that landed */ && (this.cmdT -= dt) <= 0) this.cmd = ''; const C = this.cmd;
    f.comT -= dt; if (f.comT <= 0) f.combo = 0; f.rip -= dt; f.da -= dt; 
    if (C) { if (C === 'e' && f.en < 100 && !this.down1(o, dist) || CAN[C] && f.cd[C] > .3 || C === 'dash' && (f.burnout ? f.dcd > 0 : f.drv < f.dc) && f.dash <= 0 || C === 'di' && f.burnout) { if (ask) ui.deny(C === 'dash' ? 'jump' : easy() && CAN[C] ? 'sp' : C); this.cmd = ''; } }
    if (m?.name === 'down' && !f.air && m.t > .55 && m.t < 1.5 && (C === 'dash' || C === 'atk' || C === 'hv') && !f.held) { m.t = 1.5; m.sp = 2.2; f.inv = .55; f.just = null; this.cmd = ''; play('rocket', f.p); dust(f.p, 20, 6, biome.dust); }
    const locked = f.stunned || f.held || m && LOCKED.has(m.name) || f.hid || f.path.on, free = !locked && !off && f.lag <= 0 && (!m || !m.chg && (m.name === 'clash' ? m.t > .15 : hurt ? m.t > m.m.len * .72 : m.t > (m.m.hit ? Math.max(m.m.hit[1] + .12, m.m.len * .58) : m.m.len * .72))), told = m && !off && m.con && f.hs <= .03 && m.t > (m.m.hit?.[0] || 0) && !m.chg && !hurt, H9 = m?.m.hits, chain = m && !off && f.lag <= 0 && !m.blk && !m.fin && m.m.hit && !m.sk && !m.chg && !hurt && (m.con && f.hs <= 0 ? m.t > (H9 ? H9[H9.length - 1][0] : m.m.hit[0]) + .02 : m.t > m.m.hit[1] + (m.con ? 0 : .05));
    // ---- guard
    const wasG = f.guard; f.cr = dn && !off && !locked; let hk = !!D.hook || easy() && now - P.hook < .15;
    /* the stick pulled back: a step away while nothing is coming, a guard as soon as something is */
    if (easy()) { const om = o.T.move, bk = fk < -.35, com = om && om.m.hit && om.t < om.m.hit[1] + .08 && !om.m.thr || om && om.sk || m?.name === 'block' || this.fly(o); this.bk = com ? .22 : (this.bk || 0) - dt; if (!hk && (!this.tut || this.tut.open.includes('hook'))) hk = bk && (this.bk > 0 || !!this.tut?.hold); if (hk && this.bw && !wasG) this.eg = 1; this.bw = bk; } f.al -= dt; f.guard = hk && !locked && !off && (!m || m.name === 'block' || free || !hurt && m.m.hit && !m.sk && !m.chg && (m.t < m.m.hit[0] * .5 && !m.m.di && !m.m.thr || m.t > m.m.hit[1] + .06)) && !this.hkOff && f.dash <= 0 && f.lag <= 0; f.pr = f.guard && !f.burnout && (fk > -.4 || !!this.tut || easy()); if (f.guard && !wasG) { f.gT = this.eg ? 1 : 0; this.eg = 0; /* the exact moment counts only for a hand that chose it */ play('creak', f.p, 1.3, .4, HULL[n]); T.cv[0] -= .5; T.cv[9] -= 2; T.cv[18] -= 2; T.hv -= 9 * T.wm; dust(f.p, 9, 3, biome.dust); } f.gT += dt; f.gl = f.guard ? .32 : (f.gl || 0) - dt; if (f.guard && m && m.name !== 'block') { T.move = null; f.tell = 0; } T.stance = this.stand(f);
    // ---- and what comes of it, in this order: art, skill, step, blow
    const cancel = told && !m.sk && !m.m.di && !m.m.thr, set6 = m && !hurt && !m.sk && !m.chg && m.m.hit && !m.m.di && m.t < m.m.hit[0] * .5;
    if (C === 'di' && !locked && !off && !f.burnout && f.drv > 0 && f.root <= 0 && (free || cancel || set6 || f.dash > 0)) { this.cmd = ''; this.impact(f); }
    else if (C === 'thr' && !locked && !off && (free || set6)) { this.cmd = ''; this.grab(f); }
    else if (cancel && C === 'dash' && fwd && !f.burnout && f.drv >= DRIVE.cancel && f.root <= 0) { this.cmd = ''; this.driveRush(f, true); }
    else if (!this.tut && !f.burnout && f.drv > 0 && f.root <= 0 && f.dash <= 0 && !locked && !off && (f.guard && (!m || free) && (fresh || C === 'dash' && fk > -.3 && !o.tell) || C === 'dash' && this.ff > 0 && fwd && free)) { this.cmd = ''; this.ff = 0; this.driveRush(f, false); }
    else if (C === 'e' && (free || told) && this.down1(o, dist) && !this.tut) { this.cmd = ''; this.execute(); }
    else if (C === 'e' && f.en >= 100 && (free || told)) { this.cmd = ''; T.move = null; this.super(f); }
    else if (CAN[C] && f.cd[C] <= 0 && f.root <= 0 | C !== 'r' && (free || told && m.sk !== 2 || n === 'asura' && C === 'f' && !locked && !(m && HURT.has(m.name)))) { this.cmd = ''; T.move = null; f.combo = 0; this.skill(f, C); }
    else if (C === 'dash' && (f.burnout ? f.dcd <= 0 : f.drv >= f.dc) && f.dash <= 0 && f.root <= 0 && !locked && !off && (!m || free || told || !hurt && !m.sk && m.m.hit && m.t < m.m.hit[0] * .7 || m.chg)) { this.cmd = ''; this.dodge(f, wl > .1 ? c.set(wx / wl, 0, wz / wl) : this.aside(f, o, c)); }
    else if (C === 'up' && f.root <= 0 && f.dash <= 0 && (free || told && !m.sk)) { this.cmd = ''; T.move = null; f.tell = 0; this.jump(f, wx, wz); }
    else if (C === 'atk' && f.pre > 0 && now - P.fire < .2 && MOVES[n + 'H']) { /* up and the blow together: not a leap but a rising cut, for whoever comes from above */ this.cmd = ''; f.pre = 0; f.jv.set(0, 0, 0); T.move = null; f.combo = 0; const q = this.attack(f, n + 'H', 1.35); q.pow = .25; q.rise = 1; if (o.air) f.inv = Math.max(f.inv, .12); }
    else if (C === 'hv' && !f.air && f.pre > 0 && now - P.hv < .2 && MOVES[n + 'H']) { this.cmd = ''; f.pre = 0; f.jv.set(0, 0, 0); T.move = null; f.combo = 0; f.hv9 = 1; const q = this.attack(f, n + 'H', 1.2); q.rise = 1; f.inv = Math.max(f.inv, .12); }
    else if ((C === 'atk' || C === 'hv') && f.jp && f.air && !f.ja) { this.cmd = ''; this.airCut(f, 1.22); }
    else if (C === 'hv' && !off && (free || (cancel || set6) && m.lt)) { this.cmd = ''; f.dash = 0; const lit = cancel && m.lt, G9 = f.guard || f.gl > 0; f.guard = false; f.gl = 0; T.move = null; T.stance = 'fight'; f.hv9 = 1; const L = STR[n];
      if (o.T.move?.name === 'stagger' && dist < T.reach + 60 && !this.tut) { f.hv9 = 0; this.execute(); }
      else if (lit) { /* 輕、輕、重: a light blow that lands opens the way for the last cut of the string */ f.combo = 0; this.attack(f, L[L.length - 1], 1.14); }
      else if (dn) { f.combo = 0; this.attack(f, n + 'L', 1.1); }
      else if (G9 && f.adv <= 0) this.attack(f, n + 'G', 1.12);
      else if (fk > .5 && dist > T.reach + 16 && dist < 260) { f.combo = 0; this.attack(f, n + 'D', 1.05); }
      else { f.combo = 0; const q = this.attack(f, n + 'H', 1.05); q.chg = true; q.pow = 0; } }
    else if (C === 'atk' && (free || chain) && (now >= f.nx || f.adv > 0)) { this.cmd = ''; f.dash = 0;
      if (o.T.move?.name === 'stagger' && dist < T.reach + 60 && !this.tut) this.execute();
      else if (dn) { f.guard = false; f.gl = 0; T.move = null; f.combo = 0; this.attack(f, n + 'L', 1.14); }
      else if (f.adv > 0) { /* it has just been held off: the quickest answer there is */ f.guard = false; f.gl = 0; T.move = null; T.stance = 'fight'; f.combo = 1; f.comT = 1.3; const q = this.attack(f, n + '1', 1.14); q.lt = 1; }
      else if (f.guard || f.gl > 0) { f.guard = false; f.gl = 0; T.move = null; T.stance = 'fight'; this.attack(f, n + 'G', 1.12); }
      else if (f.rip > 0) { f.rip = 0; T.move = null; f.combo = 1; f.comT = 1.2; const q = this.attack(f, dist > T.reach ? n + 'D' : n + '1', 1.35); q.dk *= 1.45; f.inv = Math.max(f.inv, .3); f.just = null; ui.pop('反擊！', '#ffd98a'); ring(f.chest(c), 40, .3, f.kit.glow, 4); }
      else if (!m && fk > .5 && dist > T.reach + 44 && dist < 250 && MOVES[n + 'D'] && !this.tut) { /* leaning in from afar: the blow brings the machine with it */ T.move = null; f.combo = 1; f.comT = 1.2; this.attack(f, n + 'D', 1.05); }
      else if (f.da > 0 && MOVES[n + 'D']) { f.da = 0; T.move = null; f.combo = 1; f.comT = 1.2; this.attack(f, n + 'D', 1.16); }
      else { /* the light key plays every cut but the last: that one belongs to the heavy key */ const L = STR[n], i = f.combo % (L.length - 1); f.combo = i + 1; f.comT = 1.3; T.move = null; const q = this.attack(f, L[i], 1.14); q.lt = 1; } }
    // ---- feet. The last third of a recovery belongs to whoever pushes the stick: it melts into the first step
    if (free && m && T.move === m && wl > .3 && !m.sk && !f.guard) { T.move = null; m.end?.(); f.ms.v?.set?.(0, 0, 0); }
    const M2 = T.move; if (!M2 || M2.chg || free && !M2.sk) this.face(f, o, 3.4, dt); else if (f.hid || f.path.on) this.face(f, o, 9, dt); else if (!HURT.has(M2.name)) { if (M2.m.hit && !M2.sk ? M2.t < M2.m.hit[0] : M2.t < (M2.m.hit ? M2.m.go ? M2.m.go[0] : M2.m.hit[0] : .7)) this.face(f, o, 4.4, dt); else if (M2.sk === 2) this.face(f, o, 1, dt); } else this.regard(f, o, dt);
    const s = f.kit.spd * (f.ov > 0 ? WAKE[f.name].run : 1) * (f.name === 'lion' ? 1 + .03 * f.hunt : 1) * (f.cr ? 0 : f.pr ? .16 : f.guard ? .5 : M2 ? M2.chg ? .3 : .1 : Math.abs(wz) > .1 && Math.sign(wz) !== Math.sign(o.p.z - f.p.z) ? 1.65 : 2.05); a.set(wx * s, 0, wz * s); this.motion(f, o, a, dt);
  }
  /** one key for three skills: the way the stick is held says which. Forward the second, back or down the third, let go the first; one that is not ready lets the next one through */
  pickSk() { const ax = axes(), fk = Math.abs(ax[0]) < .3 ? 0 : ax[0] * (this.fs || 1), c = this.me.cd, k = -ax[1] > .5 || fk < -.3 ? 'r' : fk > .3 ? 'f' : 'q'; return c[k] <= .3 ? k : c.q <= .3 ? 'q' : c.f <= .3 ? 'f' : c.r <= .3 ? 'r' : k; }
  /** one line between the two of them, and the stick walks along it: whichever way the other one stands on the screen is forward */
  steer(f, o, mx) {
    const x = o.p.x - f.p.x, z = o.p.z - f.p.z, l = Math.hypot(x, z) || 1, v = this.vd, s = (x * -v.z + z * v.x) / l; if (this.turned && Math.abs(mx) > .15) ; /* the lens walked round while the stick was held: that hand keeps its meaning until it lets go */ else if (Math.abs(s) > .25 || !this.fs) { this.turned = 0; this.fs = s < 0 ? -1 : 1; } const k = Math.abs(mx) < .15 ? 0 : mx * this.fs; WAY[0] = x / l * k; WAY[1] = z / l * k; return WAY;
  }
  dodge(f, d) {
    /* on one line there are two ways to go: through them, or back. A step with no way of its own goes back */ d.set(0, 0, Math.abs(d.z) > .3 ? Math.sign(d.z) : f.o.p.z > f.p.z ? -1 : 1);
    const T = f.T, L = f.kit.dl || 1; if (f.name === 'moth') { const s = this.spawn('cloud', f); s.p.copy(f.p); s.dmg = .6; f.clouds = Math.min(3, f.clouds + 1); } f.da = .5; f.chg = 0; f.tell = 0; if (f.burnout) f.dcd = 1.1; else { f.drv = Math.max(1, f.drv - f.dc); f.drL = Math.max(f.drL, .5); } f.pr = false; f.dash = .32; f.dl = L; f.inv = .3 + .05 * L; f.just = false; T.move = null; f.guard = false; f.dd.copy(d); play('swing', f.p, 1.8); play('rocket', f.p); dust(f.p, 24, 8, biome.dust, .3); T.hv -= 20; T.flutter = 1; const sd = d.x * Math.cos(T.yaw) - d.z * Math.sin(T.yaw); T.tl.v.z -= sd * 1.5; T.tl.v.x += 1; if (f.me) { buzz(12); }
  }
  // ================================================= the end of someone on its knees
  /** a scene of its own: run through, lifted and kicked off the blade, or beaten down blow by blow */
  execute() {
    const f = this.me, o = this.foe, x = EXEC[f.name], G = this.g; f.T.move = null; f.guard = false; f.combo = 0; this.cmd = ''; this.exn++; o.stag = 0; f.just = null; G.ui.pop('處決！', '#ff6a3c'); G.ui.cine?.(true); this.roll3(f, 'exe'); play('roar', f.p, voice(f.name)); slowmo(.4, .35); for (const s of this.R) if (s.on && s.f === o) s.on = false;
    const E = this.exe = { t: 0, x, i: 0, y: Math.atan2(o.p.x - f.p.x, o.p.z - f.p.z), sd: this.cs, cut: -1, gap: Math.min(f.T.reach * .66, 74), lat: 0 }; const hit = (d, q) => { this.state === 'fight' && this.blow(f, o, d, q); };
    if (x[0] === 'impale') { const sp = this.exn > 1 ? 1.35 : 1.1; E.end = 3.0 / sp; o.T.act('held', sp); f.T.act('impale', sp, m => { const D = m.done; if (!D.a && m.t > .55) { D.a = 1; hit(80, .8); play('swing', f.p, .8); } if (m.t > .62 && m.t < 1.75 && Math.random() < .5) spark(f.T.at('handR', b.copy(f.T.tip).multiplyScalar(.6), a), 6, 50, f.kit.glow); if (!D.b && m.t > 1.2) { D.b = 1; play('groan', o.p, .8, 1); play('creak', o.p, .7, 1, HULL[o.name]); } if (!D.c && m.t > 2.18) { D.c = 1; hit(150, 1); this.fling(f, o, 170); this.last3(); } }); }
    else { E.end = 9; const go = i => { if (this.state !== 'fight' || !this.exe) return; const last = i === x.length - 1; if (!last) o.T.act('stagger', 1).t = .75; let done = 0; const M = MOVES[x[i]]; f.T.act(x[i], last ? 1 : 1.3 * f.kit.atk, m => { if (!done && m.t > CT(M.hit)) { done = 1; hit(230 / (x.length + 1) * (last ? 2 : 1), last ? 1 : .6); if (last) { this.fling(f, o, 160); this.last3(); if (M.slam) this.quake(this.under(o), 60, f, 0); E.end = E.t + .9; } } if (!last && !m.done.n && m.t > M.hit[1] + .08) { m.done.n = 1; go(i + 1); } }); }; go(0); }
  }
  blow(f, o, d, q) { const at = o.chest(h0); o.hp = Math.max(0, o.hp - d * f.dmgK); if (this.opt.practice) o.hp = Math.max(1, o.hp); o.fl = 1; if (f.kit.ls) f.hp = Math.min(f.max, f.hp + d * f.kit.ls); f.en = Math.min(100, f.en + 8); o.cd2 += d * f.dmgK; f.n2 = (f.n2 || 0) + 1; f.c2t = 3; this.g.ui.combo(f.n2, o.cd2); f.T.dir(a); o.T.flinch(a.x, a.z, 3 * q, .4); play('blow', at, 1, HULL[o.name], BLADE[f.name], 0); play('boom', at, 1.2); f.hs = .1 + .06 * q; o.hs = .14 + .08 * q; shake(.6 + .5 * q); buzz(40); ring(at, 60 * q, .4, f.kit.glow, 5); spark(at, 130 * q | 0, 130, f.kit.glow); debris(at, 14 * q | 0, 50, 15, .9); boom(at, 14 * q, f.kit.glow); this.wound(o, at); }
  fling(f, o, v) { const T = o.T; T.act('down', .92); T.y = Math.max(T.y, 1); T.vy = -120 / Math.sqrt(T.mass); o.fly = true; o.jug = 9; o.kb.copy(f.T.dir(a)).multiplyScalar(v / T.mass); this.stun(1.5); slowmo(.3, .5); }
  exeStep(dt) {
    const E = this.exe, f = this.me, o = this.foe; E.t += dt; f.inv = Math.max(f.inv, .5); f.just = null; const fly = o.T.move?.name === 'down'; f.T.turnTo(E.y, 5, dt);
    if (!fly) { o.T.turnTo(E.y + Math.PI, 5, dt); const T = f.T, im = E.x[0] === 'impale'; if (im && E.t > .3 && E.t < 1.9) { /* how far beside the heart the shaft runs, measured square to the line of attack */ o.chest(b); a.subVectors(T.wb, T.wa); const al = (a.x * Math.sin(E.y) + a.z * Math.cos(E.y)) || 1, s = ((b.x - T.wa.x) * Math.sin(E.y) + (b.z - T.wa.z) * Math.cos(E.y)) / al, ex = (T.wa.x + a.x * s - b.x) * Math.cos(E.y) - (T.wa.z + a.z * s - b.z) * Math.sin(E.y); E.lat = clamp(E.lat - ex * Math.min(1, dt * 7), -26, 26); } const k = 1 - Math.exp(-7 * dt), L = E.lat, tx = o.p.x - Math.sin(E.y) * E.gap + Math.cos(E.y) * L, tz = o.p.z - Math.cos(E.y) * E.gap - Math.sin(E.y) * L; f.T.v.x = (tx - f.p.x) * k / Math.max(dt, .001); f.T.v.z = (tz - f.p.z) * k / Math.max(dt, .001); f.T.v.clampLength(0, 260); } else f.T.v.multiplyScalar(Math.exp(-6 * dt)); o.T.v.set(0, 0, 0); if (fly) this.motion(o, f, c.set(0, 0, 0), dt);
    if (E.t > E.end || o.hp <= 0 && fly && E.t > .4) { this.exe = null; if (this.cut3.n < 3) this.cutOff(1); this.g.ui.cine?.(false); f.inv = .4; this.gain(f, 100); this.checkHp(o, f); }
  }
  // ================================================= bodies
  motion(f, o, want, dt) {
    const T = f.T, m = T.move, M = m?.m, d = this.gap(f, o); let k = 5; f.pass = f.pass > 0 ? f.pass - dt : 0; want.x = 0; want.multiplyScalar(PACE); f.kb.x = 0;
    if (f.dash > 0) { const dr = f.drT > 0; want.copy(f.dd).multiplyScalar(140 * f.dl * Math.min(1, f.dash / .12) * (dr ? clamp((d - 56) / 16) : 1)); k = 20; if (dr) rushTrail(this, f); else f.pass = Math.max(f.pass, .05); for (let i = -1; i < 2; i += 2) pf(T.at('torso', a0.set(i * 7, 7, -11), b), c.copy(f.dd).multiplyScalar(-40), .28, 4, 8, f.kit.hot, .3); }
    else if (M && !HURT.has(m.name)) {
      if (M.push && M.hit && m.t > M.hit[0] * .4 && m.t < M.hit[1] && !m.got) { const close = Math.max(0, d - (M.near ? TUNE.space.near : M.thru ? 30 : Math.max(TUNE.space.near + 2, T.reach * (M.cl || .82)))), s = Math.min(M.push * (M.thr ? 3 : 14), close * 18); T.dir(want).multiplyScalar(s); k = 20; if (M.thru) f.pass = .15; }
      if (M.go && m.t > M.go[0] && m.t < M.go[1] && !m.got) { const v = M.go[2] / (M.go[1] - M.go[0]) * m.sp, stop = TUNE.space.near + (M.near ? 0 : 2), fw = M.go[2] > 0; T.dir(want).multiplyScalar(!fw || M.thru ? v : Math.min(v, Math.max(0, d - stop) * 9)); k = 30; if (M.thru) f.pass = .2; if (!M.thru && fw && Math.abs(angDiff(T.yaw, Math.atan2(o.p.x - f.p.x, o.p.z - f.p.z))) > 1.4) want.multiplyScalar(.2); }
    }
    if (f.pre > 0) { want.set(0, 0, 0); k = 12; if ((f.pre -= dt) <= 0) this.liftoff(f); } if (f.jp) { want.copy(f.jv); k = 9; /* whoever strikes on the way down lands in front, not inside */ if (f.ja && d < 58 && f.jv.x * (o.p.x - f.p.x) + f.jv.z * (o.p.z - f.p.z) > 0) want.multiplyScalar(clamp((d - 34) / 24)); if (f.jv.lengthSq()) f.pass = Math.max(f.pass, T.y > 40 ? .05 : 0); }
    if (f.root > 0) want.set(0, 0, 0); if (m && HURT.has(m.name) && f.dash <= 0) want.set(0, 0, 0); f.ms.to(want, k > 6 ? k * 1.55 : TUNE.foot.walk * Math.sqrt(T.wm), .95, dt, 1);
    /* grit under the soles: a light shove dies at once, a heavy one ploughs on. In the air there is none */ f.kb.multiplyScalar(Math.exp(-(f.air ? 1.1 : TUNE.struck.grip + 45 / (12 + f.kb.length())) * dt)); T.v.copy(f.ms.p).add(f.kb).add(f.drive); T.v.x = 0;
    const P = f.path; if (P.on) { P.t += dt / P.T; if (T.move !== P.m || P.t >= 1) { P.on = 0; f.ms.set?.(ZERO); } else { const ang = Math.atan2(P.x0 - o.p.x, P.z0 - o.p.z) + Math.PI * P.w * smooth(P.t), r0 = Math.hypot(P.x0 - o.p.x, P.z0 - o.p.z), r = lerp(r0, P.d + 6, smooth(P.t)) + Math.sin(P.t * Math.PI) * 26, x = o.p.x + Math.sin(ang) * r, z = o.p.z + Math.cos(ang) * r, h = Math.max(dt, .004); T.v.set((x - f.p.x) / h, 0, (z - f.p.z) / h).clampLength(0, 900); } }
    if (T.y > 0 && !f.held) { T.vy += (f.jp ? JG : 420 * (1 + .1 * Math.min(8, f.jug))) * dt; T.y = Math.max(0, T.y - T.vy * dt); if (f.fly && T.move?.name === 'down' && T.y > 3 && T.move.t > .34) T.move.t = .34; if (T.y === 0) { if (f.fly) { f.fly = false; this.fall(f); } else if (f.jp) this.landed(f); if (T.y === 0) T.vy = 0; /* unless the floor has just thrown it back up */ } } else if (!f.held) T.vy = 0;
    f.wall -= dt; const hard = f.kb.length() > 42; for (const q of near(T.p.x, T.p.z, hard ? 15 : 9)) { if (hard && !(f.wall > 0)) { f.wall = 1; this.smash(f, q); } topple(q, T.v); T.v.multiplyScalar(.8); }
    const r = Math.hypot(T.p.x, T.p.z); if (r > IN) { const x = T.p.x / r, z = T.p.z / r, out = f.kb.x * x + f.kb.z * z; T.p.x = x * IN; T.p.z = z * IN; if (out > 46 && f.hitT < 1.1 && !f.ws && !f.held && !this.exe) this.splat(f, x, z, out); else if (out > 0) { f.kb.x -= x * out; f.kb.z -= z * out; } }
  }
  /** everything that runs down by itself */
  tick(f, dt) {
    if (f.cutT > 0 && (f.cutT -= dt) <= 0) { /* the blade has long gone by; now it is felt */ f.hs = Math.max(f.hs, f.cutS); f.o.hs = Math.max(f.o.hs, f.cutS); afterCut(f, f.o); play('parry', f.o.p); }
    const T = f.T, m = T.move, n = f.name; if (m?.name === 'down' && !f.air && m.t > 1.5 && this.state === 'fight') { if (f.inv < .4) { f.inv = .4; f.just = null; } f.cn = 0; f.cd2 = 0; f.jug = 0; f.otg = 0; f.ws = f.gb = 0; } f.dash -= dt; f.inv -= dt; f.shield -= dt; f.eye -= dt; f.root -= dt; f.hitT += dt; f.burn -= dt; this.driveTick(f, dt); f.lag -= dt; f.adv -= dt; if (f.hitT > 1.2) f.stag = Math.max(0, f.stag - (f.me ? 9 : 6) * dt); f.fl = Math.max(0, f.fl - dt * 4); for (let i = 0; i < 3; i++) if (f.cd[SK[i]] > 0) f.cd[SK[i]] -= dt; if (f.c2t > 0 && (f.c2t -= dt) <= 0) { f.n2 = 0; if (f.me) this.g.ui.combo(0); } if (f.hitT > 1 && !(m && HURT.has(m.name)) && !f.air) { f.jug = 0; f.otg = 0; f.ws = f.gb = 0; if (f.cn) { f.cn = 0; f.cd2 = 0; if (f.o.n2) { f.o.n2 = 0; if (f.o.me) this.g.ui.combo(0); } } }
    if (this.state !== 'fight') return; f.en = Math.min(100, f.en + .7 * (f.enK || 1) * dt);
    if (f.ovC > 0) f.ovC -= dt; if (f.ov > 0) { f.ov -= dt; if (Math.random() < .4) pf(f.chest(c).add(b.set(rand(-18, 18), rand(-24, 26), rand(-18, 18))), b.set(rand(-6, 6), rand(24, 50), rand(-6, 6)), .5, 2.4, .4, f.kit.glow, 1, 0, 1, 0); if (f.ov <= 0) { f.ov = 0; if (n === 'mount') { f.rock = 3; f.rockT = 0; f.fl = .8; play('impact', f.p, .6, .9, 'steel'); ring(f.chest(c), 40, .3, f.kit.glow, 4); } } } if (n === 'flame' && !f.ovC && f.hp > 0 && f.hp < f.max * WAKE.flame.at) this.wake(f);
    if (n === 'mount' && f.ov <= 0 && f.rock < 3 && f.hitT > 3 && (f.rockT += dt) > 4.4) { f.rockT = 0; f.rock++; play('impact', f.p, .6, .7, 'stone'); dust(f.chest(c), 16, 4, biome.dust); }
    if (n === 'sakura') { const w = f.will; if (!(m && !HURT.has(m.name)) && !f.guard) f.will = Math.min(1, f.will + dt * .36); if (w < 1 && f.will >= 1) { play('windbell', f.p, 1.4, .8); T.at('handR', T.tip, c); ring(c, 20, .35, f.kit.glow, 4); f.fl = .8; } } if (n === 'lion' && f.hunt > 0 && (f.huntT -= dt) < 0) { f.huntT = .5; f.hunt--; } if (n === 'asura' && f.face === 1 && f.hp > 0) f.hp = Math.min(f.max, f.hp + f.max * .007 * dt); if (f.regen && f.hp > 0) f.hp = Math.max(Math.min(f.hp, f.max * .05), Math.min(f.max, f.hp + f.max * f.regen * (f.pk.life && f.en >= 100 ? 3 : 1) * dt)); f.gho -= dt;
    if (n === 'abyss') { f.tp += dt * TAU / 15; const t = Math.sin(f.tp); if (f.tide <= .35 && t > .35 && f.me) this.g.ui.pop('臨界', '#9ff0ff'); f.tide = t; if (t > .35 && Math.random() < .5) { const u = rand(TAU); pf(c.set(f.p.x + Math.sin(u) * 26, f.p.y + 3, f.p.z + Math.cos(u) * 26), b.set(Math.cos(u) * 40, rand(2, 16), -Math.sin(u) * 40), .7, 3, 9, HOT.water, .5, 0, 1, 20); } } if (n === 'moth') { let k = 0; for (const s of this.R) if (s.on && s.k === 'cloud' && s.f === f) k++; f.clouds = Math.min(3, k); }
    if (f.burn > 0 && Math.random() < .7) flame(T.at(Math.random() < .5 ? 'handR' : 'handL', a0.copy(T.tip).multiplyScalar(rand(.5, 1)), c), 6, 26); if (n === 'phoenix' && f.nv && Math.random() < .4) flame(f.chest(c).add(b.set(rand(-16, 16), rand(-10, 30), rand(-16, 16))), 5, 40);
  }
  /** what hangs on a body and has to be drawn there: ice, nails, roots, held doors */
  dress(f) {
    this.fumes(f);
    if (f.ice > 0) for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + 1, k = Math.min(1, f.ice * 6); prop('ice', a0.set(f.p.x + Math.sin(t) * 17, f.p.y - 1 + (i % 3) * 14, f.p.z + Math.cos(t) * 17), along(b.set(Math.sin(t) * .5, 0, Math.cos(t) * .5), 0), 1.5 * k, (1.4 + i % 2 * .5) * k, 1.5 * k); } if (f.root > 0 && f.ice <= 0) { this.under(f, c); if (Math.random() < .2) dust(c, 8, 1, biome.dust); }
    for (let i = 0; i < f.nail; i++) { f.T.at('torso', a0.set((i - 1) * 9, 20 - (i % 2) * 9, 12), c); f.T.dir(b).negate(); b.y = -.3 + i * .2; prop('spike', c, tilt(b), .42, .5, .42); }
  }
  /** what a machine gives off without being asked: steam when the drive is burnt out, oil smoke and stray current once the armour is open, red gold when the last art is ready */
  fumes(f) {
    if (f.hid || this.dt <= 0) return; const T = f.T, k = this.dt * 60, w = f.hp / f.max;
    if (f.burnout && Math.random() < .55 * k) { T.at('torso', a0.set(Math.random() < .5 ? -15 : 15, rand(16, 30), -4), c); pf(c, b.set(rand(-9, 9), rand(26, 60), rand(-9, 9)), rand(.7, 1.3), 4, rand(13, 22), STEAM, .36, 0, 0, -6); if (Math.random() < .1) spark(c, 3, 40, INK.gold); }
    if (w < .45 && f.hp > 0) { const q = 1 - w / .45; if (Math.random() < (.08 + .3 * q) * k) { T.at('torso', a0.set(rand(-13, 13), rand(4, 28), rand(-9, 9)), c); pf(c, b.set(rand(-10, 10), rand(24, 50), rand(-10, 10)), rand(1.1, 2), 4, rand(14, 24), OIL, .34 + .2 * q, 0, 0, -4); }
      if ((f.arcT -= this.dt) < 0) { f.arcT = rand(.35, 1.5) * (1.2 - .7 * q); const i = Math.random() * 3 | 0; T.at(i ? 'torso' : 'uarmL', a0.set(rand(-14, 14), rand(0, 26), 8), c); T.at(i ? 'torso' : 'farmL', d0.set(rand(-14, 14), rand(0, 26), 9), b); arc(c, b, 1); spark(c, 7, 46, [.6, .85, 1]); light(c, [.5, .75, 1], 2600, 130); if (Math.random() < .5) play('zap', c, rand(.9, 1.3), .4); } }
    if (f.ca) { if (Math.random() < .8 * k) { T.at('torso', a0.set(rand(-20, 20), rand(-20, 34), rand(-14, 14)), c); pf(c, b.set(rand(-8, 8), rand(40, 80), rand(-8, 8)), rand(.35, .7), 5, 1.5, Math.random() < .6 ? CAF : INK.gold, .55, 1, 1); } }
  }
  /** driven back into a building: the city hits back, and holds you up long enough for one more blow */
  smash(f, q) { const p = h0.set(q.p.x, f.p.y + Math.min(60, q.h * .6), q.p.z), d = 34; f.hp = Math.max(1, f.hp - d); f.stag += f.me ? 0 : 10; f.fl = 1; f.T.flinch(-f.kb.x / 90, -f.kb.z / 90, 1.6); f.kb.multiplyScalar(.45); play('crash', p, .8, 1); play('boom', p, .9); debris(p, 30, 60, 18); dust(p, 40, 16, biome.dust); shake(.8); f.hs = Math.max(f.hs, .14); if (!f.me) { this.me.en = Math.min(100, this.me.en + 6); this.g.ui.pop('撞樓！', '#ffb36b'); } if (!f.air && this.state === 'fight' && f.hitT < .8) { f.T.act('reel', .95); if (!f.me) this.stun(.7); } }
  /** driven into the ring wall: the stone breaks, the body sticks for a moment, and one more blow is free. Once in a string */
  splat(f, x, z, v) {
    const T = f.T, was = breach(x, z, v / 90 * Math.sqrt(T.mass)), p = h0.set(x * (WALL - 6), f.p.y + 46, z * (WALL - 6)), over = this.state !== 'fight' || f.hp <= 0; f.ws = 1; f.kb.set(-x, 0, -z).multiplyScalar(14); f.ms.set?.(ZERO); f.stag += 12; f.fl = 1; f.hs = Math.max(f.hs, .16); f.o.hs = Math.max(f.o.hs, .1); if (!over) { const d = 26 * f.o.dmgK; f.hp = Math.max(1, f.hp - d); f.cd2 += d; f.hitT = 0; f.o.c2t = 1.6; f.jug = Math.min(f.jug, 3); f.fly = false; T.vy = Math.max(-30, Math.min(20, T.vy)); if (v > BOUNCE.wallAt || f.air) { /* 彈牆: hard enough, and the ring throws it back into the air towards whoever sent it */ T.act('down', 1.12).t = .1; f.fly = true; T.y = Math.max(T.y, 2); T.vy = -BOUNCE.wall / T.mass ** .25; f.kb.set(-x, 0, -z).multiplyScalar(96 / Math.sqrt(T.mass)); f.hs = Math.max(f.hs, HOLD(9)); if (!f.me) this.stun(1.1); this.tag(f.o, '彈牆'); }
      else { T.act('splat', 1.05); T.turnTo(Math.atan2(-x, -z), 9, this.dt); if (!f.me) this.stun(.9); this.tag(f.o, '撞牆'); } }
    play('crash', p, was > 1 ? .65 : .85, 1); play('boom', p, .8); play('clang', p, .6, .9, HULL[f.name], 'stone'); debris(p, was > 2 ? 14 : 34, 70, 20, .9); dust(p, 44, 16, biome.dust, .5); dust(this.under(f, c), 26, 8, biome.dust); ring(p, 70, .4, [1, .85, .6], 4); weld(p, a.set(-x, .5, -z), 1.3); this.g.hype(.7); shake(1); buzz(50); slowmo(.35, .28);
  }
  // ================================================= off the ground, and down behind the guard
  stand(f) { return f.jp ? 'air' : f.pre > 0 ? 'crouch' : f.guard ? f.cr || f.al > 0 ? 'guardlow' : 'guard' : f.cr ? 'crouch' : 'fight'; }
  /** did the blow go under or over the guard? The first difficulty (and the lessons) guard at the right height by themselves */
  opened(f, o, M, B) { if (B || !(M.lo || M.ov)) return false; if (o.me && (this.lvl === 0 || this.tut)) { o.al = M.lo ? .45 : 0; return false; } const bad = M.lo ? !o.cr : o.cr; if (bad) { this.tag(f, M.lo ? '下段' : '中段'); this.tgT = this.t; } return bad; }
  tag(f, s) { this.g.ui.tag?.(f.me ? 0 : 1, s); }
  /** a step round the other one, towards the middle of the ring */
  aside(f, o, out) { out.set(-(o.p.z - f.p.z), 0, o.p.x - f.p.x).normalize(); if (out.x * f.p.x + out.z * f.p.z > 0) out.negate(); return out; }
  jump(f, x, z) { const l = Math.hypot(x, z), T = f.T; f.pre = TUNE.foot.crouch * Math.sqrt(T.mass); f.guard = false; f.chg = 0; f.ja = 0; if (l > .1) f.jv.set(x / l, 0, z / l).multiplyScalar(118 * Math.sqrt(f.kit.spd / 28)); else f.jv.set(0, 0, 0); T.hv -= 34; T.stance = 'crouch'; play('creak', f.p, 1.4, .5, HULL[f.name]); }
  liftoff(f) { const T = f.T; f.pre = 0; f.jp = true; f.ja = 0; T.y = 1; T.vy = -JV / T.mass ** .1; T.hv += 20; T.flutter = 1; play('rocket', f.p, 1.05); play('stomp', f.p, .8, .6, floorAt(f.p.x, f.p.z), HULL[f.name]); this.under(f, h0); dust(h0, 26, 10, biome.dust, .4); ring(h0, 30, .35, [1, .85, .6], 1.6); if (f.me) { buzz(12); } }
  airCut(f, sp) { f.ja = 1; f.T.move = null; return this.attack(f, f.name + 'J', sp); }
  landed(f) { const T = f.T, m = T.move, p = this.under(f, h0), q = Math.sqrt(T.mass); f.jp = false; f.jv.set(0, 0, 0); f.tell = 0; T.hv -= 30; T.cv[0] += 2.2; if (m && !HURT.has(m.name)) { T.move = null; if (!m.con) T.act('land', .85); m.end?.(); } play('stomp', p, 1.1 * q, .9, floorAt(p.x, p.z), HULL[f.name]); dust(p, 30, 9, biome.dust, .4); ring(p, 34, .4, [1, .85, .6], 1.4); shake(.34 * q); if (f.me) buzz(16); for (const w of near(p.x, p.z, 16)) topple(w, UP); }
  /** a body this size comes down */
  fall(f) { const p = this.under(f, h0), hard = f.spike; f.spike = 0; scorch(p.x, p.z, hard ? 34 : 20); play('stomp', p, 1.4 * f.T.mass, 1, floorAt(p.x, p.z), HULL[f.name]); play('boom', p, .9); play('clang', p, .55, .9, HULL[f.name], 'stone'); dust(p, 46, 18, biome.dust, .4); debris(p, 14, 34, 12); ring(p, 60, .6, [1, .85, .6], 2); shake(.8); f.hs = Math.max(f.hs, .06); buzz(34); for (const q of near(p.x, p.z, 34)) topple(q, a.set(q.x - p.x, 0, q.z - p.z)); if (hard && f.hp > 0) { /* 彈地: back up off the floor, once in a string, high enough to be met again */ f.gb = 1; f.T.vy = -BOUNCE.floor / f.T.mass ** .25; f.T.y = 1; f.fly = true; f.jug = Math.min(f.jug, 3); f.kb.multiplyScalar(.4); f.T.shiver = 1; f.hs = Math.max(f.hs, HOLD(5)); this.tag(f.o, '彈地'); weld(p, UP, .9); if (!f.me) this.stun(.6); return; } if (f.T.move?.name === 'down') { f.T.move.t = Math.max(f.T.move.t, .46); f.T.move.sp = f.me ? 1.5 : 1.3; } f.otg = Math.max(0, f.otg); }
  // ================================================= the other one
  stun(t) { const A = this.ai; A.st = 'circle'; A.t = Math.max(A.t, t); A.Q = ''; }
  aiHit(f, o, B, M) { const A = this.ai; o.hits = (this.t - (this.hT ?? -9) < 1.6 ? o.hits || 0 : 0) + 1; this.hT = this.t; A.st = 'circle'; A.Q = ''; A.t = .15; if (o.hits > this.nerve) { o.hits = 0; this.nerve = rand([4, 3, 2][this.lvl], [7, 5.5, 4][this.lvl]); this.counter = true; } }
  think(dt) {
    const f = this.foe, o = this.me, T = f.T, A = this.ai, m = T.move, dx = o.p.x - f.p.x, dz = o.p.z - f.p.z, d = Math.hypot(dx, dz) || 1, L = this.lvl, hb = HABIT[f.name], hurt = m && HURT.has(m.name) && !(m.name === 'clash' ? m.t > .15 : m.name !== 'down' && m.name !== 'roar' && m.t > m.m.len * .72); f.tellT -= dt; f.gT += dt; if (this.opt.practice) this.nurse(dt); if (this.tut || this.opt.practice && this.opt.dummy < 4) return this.dummy(dt);
    // turning: committed blows do not track
    if (!m || f.hid || f.path.on) this.face(f, o, f.hid || f.path.on ? 9 : 2.6, dt); else if (!hurt && m.t < (m.m.go ? m.m.go[0] : m.m.hit ? m.m.hit[0] - .06 : .7)) this.face(f, o, 3, dt); else if (m.sk === 2) this.face(f, o, .8, dt); else if (hurt) this.regard(f, o, dt);
    a.set(dx / d, 0, dz / d); const side = h0.set(-a.z, 0, a.x).multiplyScalar(A.side), like = T.reach * hb.keep; let s = 0, k = 0; const can = !f.stunned && !hurt && !f.air && !f.jp && !(f.pre > 0) && f.lag <= 0 && this.state === 'fight'; this.learn(o, dt);
    if (f.jp && !f.ja && !hurt && !f.stunned && T.vy > -150 && d < T.reach + 6 && A.jd) { A.jd = 0; this.airCut(f, [1, 1.1, 1.2][L]); }
    if (can) {
      if (A.ans && !(m && m.name === 'block' && m.t < m.m.len * .72)) { A.ans = 0; if (f.adv > 0 && d < T.reach + 24) { A.g = 0; T.move = null; const sk = hb.near[Math.random() * hb.near.length | 0]; this.go1(pick(ANS) + ('QFR'.includes(sk) ? '*' + sk : ''), 1); } }
      if (A.was) { /* on its feet again after a blow: the first thought is the guard */ A.was = 0; if (A.st !== 'busy' && d < o.T.reach + 60 && Math.random() < TUNE.ai.guard[L] * clamp(hb.g, .55, 1.5) + this.seen()) this.hold(f); }
      if (A.st !== 'busy' && !(A.g > 0) && (A.rd = (A.rd || 0) - dt) <= 0 && d < o.T.reach + 34 && !o.air) { A.rd = .3; if (this.seen() > 0 && Math.random() < TUNE.ai.read[L]) this.hold(f); }
      if (A.st === 'busy') this.play1(dt, d); else {
        A.t -= dt; if (A.open > 0) { A.open -= dt; if (Math.random() < .5) { T.at('torso', a0.set(Math.random() < .5 ? -14 : 14, rand(12, 28), -6), c); pf(c, b.set(rand(-14, 14), rand(20, 44), rand(-6, 6)), rand(.5, .9), 4, rand(12, 20), STEAM, .3, 0, 0, -6); } } const om = A.open > 0 ? null : o.T.move; // in and out along the line: half a step to bait a blow, half a step to be there when it has missed
        if ((A.ft -= dt) < 0) { A.fs = A.open > 0 ? 0 : d > like * 1.12 ? 1 : d < like * .82 ? -1 : A.fs > 0 ? -1 : 1; A.ft = rand(.16, .34); }
        s = d > like * 1.7 ? f.kit.spd * 1.75 : f.kit.spd * 1.15 * A.fs; k = 0; f.guard = A.g > 0; f.pr = f.guard && !!A.pr && !f.burnout; A.g -= dt; if (!f.guard) f.cr = false; else if (s) s *= .4;
        // the other one leaves the ground: knock it down, stand and guard, or be wrong
        if (o.jp && !this.jw && d < 190) { this.jw = 1; const x = Math.random(); if (x < [.12, .3, .5][L] && d < T.reach + 60) A.aa = [.3, .2, .12][L]; else if (x < [.45, .68, .86][L]) { A.g = .75; A.pr = 0; f.gT = .5; f.guard = true; f.cr = Math.random() < [.4, .22, .1][L]; } } else if (!o.jp) this.jw = 0; if (A.aa > 0 && (A.aa -= dt) <= 0 && o.jp && d < T.reach + 26) { A.g = 0; f.cr = false; this.go1('1'); A.ch = false; }
        // an impact on its way: the answer worth learning is to send one back, later
        if (om?.m.di && om.t < om.m.hit[0]) { A.sd = (A.sd || 0) + dt; if (A.sd > [.34, .25, .18][L] && A.saw !== om && d < 190) { A.saw = om; const x = Math.random(), can6 = !f.burnout && f.drv > 0; if (can6 && x < [.1, .32, .58][L]) return void this.impact(f); if (x < [.3, .55, .8][L]) this.step(f, side); else { A.g = .5; A.pr = 0; f.gT = .5; f.guard = true; } } } else if (!om?.m.di) A.sd = 0;
        // it sees a blow coming, but not before a person would
        if (om && !om.m.di && om.m.hit && !HURT.has(om.name) && om.t < om.m.hit[1]) { A.see += dt; if (A.see > TUNE.ai.see[L] && A.saw !== om && d < o.T.reach + 34) { A.saw = om; const W = TUNE.ai, kn = this.known(om), hg = clamp(hb.g, .55, 1.5), x = Math.random(), know = Math.random() < [.3, .5, .72][L]; if (om.m.lo || om.m.ov) f.cr = know === !!om.m.lo; else if (!f.guard) f.cr = Math.random() < .25; if (om.m.red || om.m.grab || om.m.brk && x < .5) { if (x < W.red[L] * Math.min(1.5, .5 + .5 * hb.v) + kn) this.step(f, side); } else if (om.name.endsWith('H') && x < W.jab[L] + kn) { /* late to see it: the guard, and then the answer; early: a quick blow gets there first */ if (om.t < landsAt(om.m) * .55) this.go1('12', 1); else { A.g = rand(.5, .8); A.pr = 0; f.gT = .5; f.guard = true; } } else if (x < W.guard[L] * hg + kn) { A.g = rand(.5, .9); const pp = Math.random() < [.05, .12, .22][L]; A.pr = pp || Math.random() < [.15, .3, .5][L] ? 1 : 0; f.gT = pp ? .03 : .5; f.guard = true; } else if (x < W.guard[L] * hg + kn + W.step[L] * hb.v) this.step(f, side); else if (x > 1 - [.05, .12, .2][L] && !m) this.go1(Math.random() < .5 ? '1' : 'F');} } else { A.see = 0; A.saw = null; }
        if (o.sk0 !== om && om?.sk === 2 && f.en >= 100 && Math.random() < .3) this.super(f); o.sk0 = om;
        // whoever misses pays
        if (om && om.m.hit && !om.con && om.t > om.m.hit[1] + .05 && om.t < om.m.len * .7 && d < T.reach + 20 && A.miss !== om) { A.miss = om; if (Math.random() < TUNE.ai.whiff[L]) { A.g = 0; this.go1(pick(hb.s)); } }
        if (A.st !== 'busy' && A.t <= 0) this.decide(d);
      }
    } else if (m && hurt) { A.was = 1; if (!f.stunned) f.guard = false; }
    if (m?.name === 'down' && !f.air) A.up = 1; else if (A.up && !m && can) { A.up = 0; if (Math.random() < [.55, .7, .85][L]) { f.inv = Math.max(f.inv, .34); f.just = null; this.go1(pick(hb.s)); } }
    if (this.counter && !f.stunned && !f.air && m && hurt && m.name !== 'down' && m.name !== 'reel' && this.state === 'fight') { this.counter = false; T.move = null; f.guard = false; ring(f.chest(b), 40, .3, f.kit.glow, 3); if (Math.random() < .55) { this.step(f, a.negate()); A.t = .4; } else { f.inv = .22; f.just = null; this.go1('1'); } }
    T.stance = this.stand(f); const run = A.st === 'busy' && !T.move && A.ch ? 1 : 0; if (run) { s = f.kit.spd * 1.75; k = 0; } a.set(dx / d, 0, dz / d); if (f.cr) s = 0; h0.set(-a.z, 0, a.x).multiplyScalar(A.side); c.copy(a).multiplyScalar(s).addScaledVector(h0, k); if (f.root > 0) c.set(0, 0, 0); this.motion(f, o, c, dt);
  }
  /** the kind of blow a watcher would call it: strings are one kind, however many cuts they have */
  kind(m) { const k = m.name[m.name.length - 1]; return m.m.thr ? 'T' : m.m.di ? 'I' : m.sk ? 's' + k : 'GHLDJ'.includes(k) ? k : 'P'; }
  /** it remembers what it has seen, once it has had the time to see it: the same thing again and again is soon no secret */
  learn(o, dt) {
    const A = this.ai, M = A.mem ||= { k: '', n: 0, t: 9, cur: null, age: 0, done: true }, m = o.T.move; M.t += dt; if (M.t > TUNE.ai.forget) { M.n = 0; M.k = ''; } if (m && m !== M.cur && m.m.hit && !HURT.has(m.name)) { if (!M.done) this.note(M); M.cur = m; M.age = 0; M.done = false; } if (!M.done && (M.age += dt) > TUNE.ai.see[this.lvl]) this.note(M);
  }
  note(M) { const k = this.kind(M.cur); M.done = true; M.n = k === M.k ? M.n + 1 : 1; M.k = k; M.t = 0; }
  /** how much readier it is for this one because of that */
  known(m) { const M = this.ai.mem, W = TUNE.ai, n = M && this.kind(m) === M.k ? M.n : 0; return n < W.from ? 0 : Math.min(W.top[this.lvl], W.more[this.lvl] * (n - W.from + 1)); }
  /** how sure it is that the next thing will be a plain blow again */
  seen() { const M = this.ai.mem, W = TUNE.ai; return M && (M.k === 'P' || M.k === 'D') && M.n >= W.from ? Math.min(W.top[this.lvl], W.more[this.lvl] * (M.n - W.from + 1)) : 0; }
  hold(f) { const A = this.ai; f.guard = true; f.cr = false; A.pr = 0; f.gT = .5; A.g = rand(.45, .85); A.t = Math.max(A.t, A.g * .8); }
  /** its guard has held a plain blow: it goes first now, and most of the time it knows */
  held9(f) { if (this.tut || this.opt.practice && this.opt.dummy < 4) return; if (Math.random() < TUNE.ai.counter[this.lvl]) this.ai.ans = 1; }
  step(f, dir) { if ((f.burnout ? f.dcd > 0 : f.drv < f.dc) || f.root > 0) return; c.copy(dir); if (Math.random() < .5) c.addScaledVector(f.T.dir(b), -.6).normalize(); f.T.move = null; this.dodge(f, c); this.ai.g = 0; this.ai.t = Math.min(this.ai.t, .35); }
  /** what next: the art, something from afar, something up close, or one of its strings */
  decide(d) {
    const f = this.foe, A = this.ai, W = TUNE.ai, rd = A.mem, R9 = rd && rd.n > W.from && d < this.me.T.reach + 40 && !this.me.air && Math.random() < W.read[this.lvl]; if (R9) { /* it has seen this often enough to be there first */ if (rd.k === 'P' || rd.k === 'D' || rd.k === 'H' && Math.random() < .5) { f.guard = true; f.cr = false; A.pr = 0; f.gT = .5; A.g = A.t = rand(.45, .85); return; } if (rd.k === 'H' || rd.k === 'T' || rd.k === 'G') { if (Math.random() < .6) return this.go1('12', 1); return this.step(f, h0.set(0, 0, 0)); } }
    const hb = HABIT[f.name], far = d > f.T.reach + 34; A.side = Math.random() < .5 ? 1 : -1; f.guard = false; A.g = 0;
    if (f.en >= 100 && d < 170 && Math.random() < (A.rage ? .9 : .5)) { this.super(f); A.st = 'busy'; A.Q = ''; A.i = 0; return; } const S = far ? hb.far : hb.near, x = Math.random(), o = this.me, z = Math.random(), L6 = this.lvl, wallE = Math.hypot(o.p.x, o.p.z) > IN - 46;
    /* the drive: hands for whoever only guards, an impact for whoever stands with the wall behind, now and then one out of nowhere */
    if (d < 84 && !o.air && z < (o.guard ? [.2, .42, .6] : [.04, .08, .12])[L6]) { const m = this.grab(f); m.sp *= [.8, .9, 1][L6]; f.tell = 2; f.tellT = .21 / m.sp; f.th = 6; A.st = 'busy'; A.Q = ''; A.i = 0; return; }
    if (!f.burnout && f.drv > 160 && d < 150 && this.t > 6 && z > 1 - ([.03, .07, .1][L6] + (o.guard ? [.05, .1, .14][L6] : 0) + (wallE ? [.04, .1, .16][L6] : 0) + (o.burnout ? .14 : 0))) { this.impact(f).sp *= [.82, .92, 1][L6]; A.st = 'busy'; A.Q = ''; A.i = 0; return; }
    /* the king with a sword behind them does not wait long to call it home */ if (f.name === 'king' && f.nOut && f.cd.f <= 0 && z < [.3, .5, .7][L6] && this.R.some(s => s.on && s.k === 'kblade' && s.f === f && s.n === 1 && (s.b.z - o.p.z) * (f.p.z - o.p.z) < 0)) return this.go1('F');
    if (x < hb.w[far ? 0 : 1]) { const k = S[Math.random() * S.length | 0]; if ('QFR'.includes(k) ? f.cd[k.toLowerCase()] <= 0 && !(k === 'R' && f.root > 0) : true) { if (k === 'D' && d > 175) return void (A.t = .3); return this.go1(k); } }
    if (far && Math.random() < .25 && d < 150) return this.go1('D'); let s = pick(hb.s); if (s === A.last) s = pick(hb.s); A.last = s; const y = Math.random(), L = this.lvl; /* from above, at the ankles, or the string it likes */ if (y < [.16, .24, .3][L] && d > 84 && d < 185 && f.name !== 'mount' || y < .07) s = 'J' + pick(AFT); else if (y > [.84, .75, .68][L]) s = pick(LOWS); this.go1(s);
  }
  go1(s, fast = 0) { const A = this.ai; A.fast = fast; A.st = 'busy'; A.Q = s; A.i = 0; A.w = 0; A.ch = !'QFR'.includes(s[0]) && s[0] !== 'D' && s[0] !== '*' && s[0] !== 'J'; A.t2 = 0; this.foe.guard = false; }
  /** plays a string token by token: digits the string, letters as on the buttons, + quicker, - slower, . a held breath, * only if the last one landed */
  play1(dt, d) {
    const f = this.foe, A = this.ai, T = f.T, m = T.move, Q = A.Q, o = this.me; if (m && m.con && !m.sk && !m.drc && m.m.hit && !m.m.di && !m.m.thr) { m.drc = 1; if (f.drv > 380 && !f.burnout && o.hp > 0 && Math.random() < [0, .1, .2][this.lvl]) { this.driveRush(f, true); A.Q = pick(HABIT[f.name].s); A.i = 0; A.w = .12; A.ch = true; A.t2 = 0; return; } } if (m && !HURT.has(m.name)) { const e = m.m.hit ? m.m.hit[1] + (m.con === 0 ? .2 : .07) : m.m.len; A.ch = false; if (m.t < Math.min(e, m.m.len) || m.sk === 2) return; if (A.i >= Q.length || m.got) return; if (A.fast && this.t < f.nx) return; }
    if (A.i >= Q.length) { if (!m) this.rest(HABIT[f.name].r); return; } if (A.w > 0) { A.w -= dt; return; }
    if (A.ch && !m) { /* walk up to it, with a leap of the engines if it is far */ if (d > T.reach * 1.02) { if ((A.t2 += dt) > 2.4) { A.st = 'circle'; A.t = .1; } else if ((A.bo -= dt) < 0 && d > T.reach * 1.5) { A.bo = 1.7; if (this.lvl && !f.burnout && f.drv > 260 && Math.random() < [0, .3, .5][this.lvl]) { this.driveRush(f, false); return; } T.dir(b); f.kb.copy(b).multiplyScalar(Math.min(150, 50 + d * .6) / Math.sqrt(T.mass)); play('rocket', f.p); dust(f.p, 24, 8, biome.dust, .3); T.hv -= 14; } return; } A.ch = false; }
    const k = Q[A.i++]; if (k === 'J') { T.move = null; A.jd = 1; T.dir(b); d < 60 ? this.jump(f, 0, 0) : this.jump(f, b.x, b.z); return; } if (k === '.') { A.w = .34; f.T.glow(3); return; } if (k === '*') { if (!(A.lm && A.lm.con > 1)) { A.i = Q.length; } return; } if (k === '+' || k === '-') return; const nx = Q[A.i], sp = [.78, .88, .98][this.lvl] * (nx === '+' ? 1.16 : nx === '-' ? .88 : 1) * (A.i > 1 ? 1.05 : .95); f.guard = false;
    if (k === 'Q' || k === 'F' || k === 'R') { const l = k.toLowerCase(); if (f.cd[l] > 0) return; T.move = null; A.lm = this.skill(f, l); A.lm.sp *= sp; return; } if (!MOVES[f.name + k]) return; if (m && k !== 'H') T.move = null; else if (m) return void A.i--; f.qk = A.fast; const q = A.lm = this.attack(f, f.name + k, sp); f.qk = 0; if (k === 'H' && Math.random() < .35) { q.chg = true; q.want = rand(.25, .7); } void o;
  }
  /** 壓制 → 破綻 → 爆發: two or three strings close together, then a breath in which it stands open (vents wide, guard down). Badly hurt it breathes less and comes on harder */
  rest(k = 1) {
    const A = this.ai, f = this.foe, L = this.lvl, rage = f.hp < f.max * .3; A.st = 'circle'; if (rage && !A.rage) { A.rage = 1; f.fl = 1.4; f.T.flutter = 1; play('growl', f.p, voice(f.name)); ring(f.chest(b), 60, .4, f.kit.glow, 5); }
    if ((A.pn = (A.pn || 0) + 1) >= (rage ? 4 : 2 + (A.pm || 0)) && !(this.seen() > .3 && Math.random() < TUNE.ai.read[L])) { /* it does not open up in front of somebody who only hammers */ A.pn = 0; A.pm = Math.random() < .5 ? 1 : 0; A.t = A.open = TUNE.ai.rest[L] * (rage ? .7 : 1); f.guard = f.pr = f.cr = false; A.g = 0; play('reload', f.p, .7); f.T.tl.v.x += 1.6; f.T.hv -= 12; }
    else A.t = rand([.3, .16, .08][L], [.6, .36, .2][L]) * k * (rage ? .6 : 1);
  }
  /** nobody falls in the practice yard: a moment's peace and both are whole again */
  nurse(dt) { const f = this.foe, o = this.me; if (f.hitT > 1.6) f.hp = Math.min(f.max, f.hp + f.max * dt * 2); o.hp = Math.max(o.hp, o.max * .3); if (o.hitT > 2) o.hp = Math.min(o.max, o.hp + o.max * dt); o.en = Math.min(100, o.en + 22 * dt); this.frameStep(dt); }
  /** a partner that does as it is told: the lessons, and the practice yard */
  dummy(dt) {
    const f = this.foe, o = this.me; if (this.tut) { f.guard = false; f.T.stance = 'fight'; c.set(0, 0, 0); this.tut.think(c, dt); return this.motion(f, o, c, dt); } const w = this.opt.dummy || 0, busy = f.T.move && f.T.move.name !== 'block' || f.stunned || f.air; if (!busy) this.face(f, o, 2.6, dt); f.guard = !busy && (w === 1 || w === 5); if (w === 5 && !f.burnout) { f.drv = 0; f.burnout = true; } if (w === 5) f.drv = Math.min(f.drv, 300); f.gT = 9; f.pr = false; if (w !== 5) f.drv = Math.max(f.drv, 240); f.cr = w === 3; if (w === 3) f.guard = !busy; f.T.stance = this.stand(f); c.set(0, 0, 0); if (w === 2 && !busy) { this.ai.t -= dt; const d = this.gap(f, o); if (d > f.T.reach * .95) c.set(o.p.x - f.p.x, 0, o.p.z - f.p.z).setLength(f.kit.spd); else if (this.ai.t < 0) { this.ai.t = 1.6; this.attack(f, f.name + pick(['1', '2', 'H', 'G', 'L']), .82); } } this.motion(f, o, c, dt);
  }
  // ================================================= one frame
  update(dt) {
    this.dt = dt; const f = this.me, o = this.foe, S = this.sup; this.t += dt; if (S.t > 0) S.t -= dt; const stop = S.t > 0; if (S.dom) { if (S.dom.T.move?.sk === 2) S.out = 1; else S.out -= dt; if (S.out <= 0 && !this.cut3.n /* the last blow is still looked at */ || this.exe || this.g.cine || this.state !== 'fight') this.leave(); } if (this.state === 'fight' && !this.exe && !stop && !this.tut && !this.opt.practice && !this.g.cine) { this.clock -= dt; if (this.clock <= 0) { this.clock = 0; const h = f.hp / f.max - o.hp / o.max; this.g.ui.pop('時間到', '#ffd98a'); this.finish(h >= 0 ? o : f, h >= 0 ? f : o); } }
    if (this.exe) this.exeStep(dt * (f.hs > 0 ? .02 : 1)); else for (const x of this.F) { const k = x.hs > 0 || x.ice > 0 ? .02 : 1, dx = dt * k; if (this.state === 'fight' && !(x.ice > 0)) x.me ? this.control(dx) : this.think(dx); else this.motion(x, x.o, IDLE.set(0, 0, 0), dx); }
    for (const x of this.F) { const cold = x.ice > 0, k = x.hs > 0 || cold ? .02 : 1; x.T.frozen = k < 1 && !cold; if (x.hs > 0) x.hs -= dt * 1.7; if (x.rel && x.hs <= 0) this.give(x); if (cold && (x.ice -= dt) <= 0) this.thaw(x); this.tick(x, dt * (x.hs > 0 ? .3 : 1)); x.T.update(dt * k); if (x.hid && x.T.move !== x.hid) this.appear(x); if (x.held && (x.held.T.move !== x.hm || !x.hm)) { x.held = null; x.hm = null; if (x.T.move && (x.T.move.name === 'held' || x.T.move.sp < .01)) { x.T.act('down', 1.1).t = .3; x.fly = x.T.y > 1; } } if (x.doit) { const h = x.doit; x.doit = null; h(); } /* two or three frames of white, counted on the picture and not on the slowed body; then it is over at once */ x.hit = Math.max(0, (x.hit || 0) - dt * 60 / FLASH.frames); x.T.uHit.value = FLASH.k * (.55 + .45 * cfg.flash) * (x.wh || 1) * Math.min(1, x.hit * 1.8); x.T.glow(1 + x.fl * 3 + (x.tell || 0) * 1.6 + (x.en >= 100 ? .7 + Math.sin(U.uT.value * 8) * .5 : 0) + (x.ice > 0 ? 1.5 : 0) + (x.ov > 0 ? 2 + Math.sin(U.uT.value * 14) * .8 : 0) + (x.name === 'flame' ? 1.2 * (1 - x.hp / x.max) : 0)); this.dress(x); }
    // two bodies do not share a place, unless one is passing through
    const n0 = TUNE.space.body, d = this.gap(f, o), pass = f.pass > 0 || o.pass > 0 || f.held || o.held || f.hid || o.hid || f.path.on || o.path.on || Math.abs(f.T.y + f.T.hop - o.T.y - o.T.hop) > 46; if (d < n0 && !pass) { a.subVectors(o.p, f.p).setY(0); a.x = 0; if (a.lengthSq() < .01) a.set(0, 0, 1); a.normalize(); const k = (n0 - d) * Math.min(.5, dt * 14), w = o.T.mass / (o.T.mass + f.T.mass); o.p.addScaledVector(a, k * 2 * (1 - w)); f.p.addScaledVector(a, -k * 2 * w); }
    if (!this.exe) for (const x of this.F) if (!x.path.on && !x.hid && !x.held) x.p.x += (LINE - x.p.x) * Math.min(1, dt * 14);
    const ds = stop ? dt * .04 : dt; for (let i = 0; i < this.R.length; i++) { const s = this.R[i]; if (s.on && SHOT[s.k](this, s, s.f === S.f || !stop ? ds : dt * .04)) s.on = false; } flushProps(); calm(); this.camera(dt);
  }
  /** 三段切鏡, for the arts, a throw and an execution, always in the ring itself: 1 the one who calls, from the floor and tilted; 2 both of them close and low from the side, through every blow; 3 over the shoulder of the one who takes the last of it */
  roll3(f, kind) { const C = this.cut3; if (C.n && C.kind === 'sup' && kind === 'thr') return; C.n = 1; C.t = C.w = 0; C.f = f; C.kind = kind; C.in = 0; C.one = kind === 'thr' ? .2 : CUTS.one; C.end = 9; if (kind !== 'sup') spotArena(2.4, h0.addVectors(f.p, f.o.p).multiplyScalar(.5)); }
  /** the last blow has landed: everything stands still, the plates fly, and the lens is behind the one they fly from */
  last3() { const C = this.cut3; if (!C.n || C.n > 2 || this.state !== 'fight') return; C.n = 3; C.t = 0; C.in = 0; const f = C.f, o = f.o, at = o.chest(h0); hitstop(CUTS.hold); f.T.dir(b); star(at, 46, f.kit.glow, b, .22, STYLE[f.name], 1); weld(at, a.copy(b).setY(.5), 1.3); debris(at, 22, 74, 15, .85); light(at, HOTTER(f.kit.glow), 9000, 300); shake(.5); buzz(40); }
  cutOff(soft) { const C = this.cut3; if (!C.n) return; C.n = 0; if (this.state === 'fight' && !this.g.vic) { if (soft) { lens.ease(CUTS.back); } else lens.cut(1.2); } }
  shots(dt) {
    const C = this.cut3, S = this.sup; if (!C.n) return; const f = C.f, o = f.o, T = f.T, w = clamp(T.hipY / 63, .9, 1.3), wo = clamp(o.T.hipY / 63, .9, 1.3); C.t += dt; this.g.dim = 1;
    if (C.kind === 'sup') { const m = T.move, end = SHOW[f.name + 'E'], tl = end[end.length - 1][0], own = m && m.sk === 2, past = !own || m.t > tl + .75; C.w = past ? C.w + dt : 0; /* a blow that is still falling out of the roof is waited for */ if (C.n < 3 && (past || m.t > tl - .06) && o.hitT < .06) this.last3(); if (C.n < 3 && C.w > CUTS.wait) return this.cutOff(1); }
    else if (C.kind === 'thr' && C.n < 3 && o.held !== f) return this.cutOff(1);
    if (C.n === 1 && C.t > C.one) { C.n = 2; C.t = 0; C.in = 0; document.documentElement.classList.remove('close'); } if (C.n === 3 && C.t > CUTS.tail) return this.cutOff(1);
    const fresh = !C.in; if (fresh) { C.in = 1; lens.cut(C.n === 1 ? 1.4 : 1.12); } T.dir(b); const gy = Math.max(0, phys.ground(f.p.x, f.p.z)), sd = b.z < 0 ? -1 : 1;
    if (C.n === 1) { /* knee high in front of it, the whole machine leaning over the lens */ const q = 1 - Math.exp(-C.t * 5); if (fresh) light(T.at('torso', a.set(0, 30, 60), h1), [1, .93, .85], 16000, 300); /* between the two of them, never behind the other one's back */ const fw = Math.min((104 - 22 * q) * w, Math.max(34, Math.abs(o.p.z - f.p.z) - 34)); this.sq.copy(f.p).addScaledVector(b, fw); this.sq.x += Math.sqrt(Math.max(3600, (122 - 14 * q) ** 2 * w * w - fw * fw)); this.sq.y = gy + 13 + T.y; h0.set(f.p.x, f.p.y + T.y + (80 + 5 * q) * w, f.p.z).addScaledVector(b, 6); lens.roll = -.13 * sd; lens.open(.013, 26, .004); this.g.look(this.sq, h0, 50, 0, 0, 0, h0); }
    else if (C.n === 2) { const d = Math.abs(o.p.z - f.p.z), my = Math.max(T.y + T.hop, o.T.y + o.T.hop) * .5, H = Math.max(138 * Math.max(w, wo) + my, (d + 122) / camera.aspect), q = Math.min(1, C.t / 2.2), Dx = 128; const z = (f.p.z + o.p.z) * .5 + sd * (10 - 14 * q); this.sq.set(LINE + Dx, gy + 12 + 5 * q, z - sd * 26 * (1 - q)); h0.set(LINE, gy + H * .42 + my * .6, z); if (!fresh) { h0.z = C.z + (h0.z - C.z) * (1 - Math.exp(-6 * dt)); h0.y = C.y + (h0.y - C.y) * (1 - Math.exp(-6 * dt)); } C.z = h0.z; C.y = h0.y; lens.roll = .035 * sd; lens.open(.006, 44, .002); this.g.look(this.sq, h0, 2 * Math.atan(H * .5 / Dx) * 57.2958 * (1 - .06 * q), 0, 0, 0, h0); }
    else { /* over the fallen side: low, close behind it, the one that struck stands above everything */ const q = 1 - Math.exp(-C.t * 3); if (fresh) { C.x = o.p.x; C.zz = o.p.z; } const far = C.kind === 'thr' ? 1.34 : C.kind === 'sup' && WIDE[f.name] || 1; this.sq.set(C.x + (50 + 6 * q) * wo * far, gy + 11, C.zz + b.z * (84 + 12 * q) * wo * far); h0.set(f.p.x * .4 + C.x * .6, gy + 72 * w * (far > 1 ? 1.14 : 1), f.p.z * .55 + C.zz * .45); lens.roll = .09 * sd; lens.open(.0085, 46, .004); this.g.look(this.sq, h0, 60 - 5 * q, 0, 0, 0, h0); }
  }
  /** square on from the side, like a stage: the pair is always whole in the picture, your side stays your side, and nothing but the fight moves.
      Both whole bodies, their weapons and the floor under them are always inside; the picture only opens when they part or one of them flies */
  camera(dt, snap) {
    setEar(125);
    if (this.g.cine) return; if (this.g.vic) return this.g.vic(dt); look2(); const f = this.me, o = this.foe, S = this.sup, d = Math.abs(o.p.z - f.p.z), big = Math.max(1, f.T.P.parts.head.pivot.y * f.T.scale / 100, o.T.P.parts.head.pivot.y * o.T.scale / 100);
    /* hop: how high the higher one is, and where it will be a tenth of a second from now, so that the picture opens before the head arrives */
    const hop = Math.max(f.T.y + f.T.hop, o.T.y + o.T.hop, 0) + Math.max(0, f.T.vy || 0, o.T.vy || 0) * .1, asp = Math.max(1.3, camera.aspect), H = Math.max(VIEW.close * big, (big * 100 + VIEW.head * big * big) / (VIEW.up + .5 - .165), (d + VIEW.side * big) / asp, d / (VIEW.wide * asp), VIEW.side * big + hop * 1.6);
    /* opens three times as fast as it closes: nobody is ever outside while the lens is still on its way */
    /* both stand open to the ringside: chest and face are turned a third of the way towards the lens, and square up as soon as they strike */ f.T.face = Math.cos(f.T.yaw) * .62 * f.T.C.open; o.T.face = Math.cos(o.T.yaw) * .62 * o.T.C.open;
    if (snap) this.vh.set(H); else for (let i = H > this.vh.x ? 3 : 1; i > 0; i--) this.vh.to(H, dt); const h = Math.max(this.vh.x, 1);
    /* the middle of the pair is the middle of the picture, always, right up to the wall */
    const z = (f.p.z + o.p.z) * .5; let x = snap ? this.vz.set(z) : this.vz.to(z, dt); const slack = Math.max(0, h * camera.aspect * .325 - d * .5); x = clamp(x, z - slack, z + slack); if (this.vz.x !== x) this.vz.x = x;
    const g0 = Math.max(0, phys.ground(LINE, x)), gy = snap ? this.vg.set(g0) : this.vg.to(g0, dt), D = VIEW.eye - LINE;
    /* on a phone the thumbs own the right side: the pair stands a little to the left, clear of the buttons */ if (easy()) x -= h * camera.aspect * VIEW.off; this.cam.set(VIEW.eye, gy + VIEW.low, x); this.camAt.set(LINE, gy + h * VIEW.up, x); this.vd.set(-1, 0, 0); this.fov = 2 * Math.atan(h * .5 / D) * 57.2958; lens.calm = 0; lens.roll = 0; this.g.dim = 0; lens.open(.0022, 90, 0); if (snap || S.on) { S.on = 0; lens.cut(1); }
    this.g.look(this.cam, this.camAt, this.fov, 0, 0, 0, this.camAt); this.g.speed = 0;
    this.shots(dt);
  }
}
/** the ones whose blows are fire: only they leave a fireball on a plain hit */
const BURNS = new Set(['flame', 'phoenix', 'sun']);
const STEAM = [.74, .76, .8], OIL = [.035, .03, .032], CAF = [7, 1.5, .35];
/** the colour each kind of moment leaves at the edge of the picture */
const T0 = V();
const POSTC = { impact: [1, .12, .03], rush: [.05, .85, .5], parry: [.22, .6, 1], punish: [1, .42, .05], art: [.95, .55, .2], ca: [1, .3, .04], ko: [1, .62, .16] };
/** slid along on jade: ink under the soles, white threads in the air behind */
function rushTrail(D, f) { const p = D.under(f, t0); for (let i = -1; i < 2; i += 2) { t1.set(p.x + f.dd.z * i * 13, p.y + 3, p.z - f.dd.x * i * 13); pf(t1, d0.copy(f.dd).multiplyScalar(-50).setY(rand(4, 16)), .5, 6, 17, INK.jade, .5); pf(t1, d0.set(0, 3, 0), .7, 5, 14, INK.black, .5, 0, 1); } f.T.at('torso', a0.set(rand(-20, 20), rand(-30, 30), -8), t1); trace(t1, d0.copy(t1).addScaledVector(f.dd, -rand(30, 60)), .55, Math.random() < .4 ? INK.white1 : INK.jade1, .16); }
/** a jump: gravity of its own, so that something this heavy still comes down on time (62 up, three quarters of a second) */
const JG = 900, JV = 334, AFT = ['1', '12', 'L', '12*F'], LOWS = ['L', '1L', '12L'], ANS = ['12', '123', '12'];
const t0 = V(), t1 = V(), KN = V(0, -6, 0), HEEL = V(0, 0, -4), TOE = V(0, 0, 12);
const a0 = V(), d0 = V(), HC = [0, 0, 0], HX = [0, 0, 0], NOM = {}, WAY = [0, 0], GRAB = { grab: 1, en: 4 }, RED = [9, .6, .3], GOLD = [8, 5, 1.4], WARM = [2.4, 1.5, .6], SOOT = [.12, .1, .1];
/** the moment a blade is truly there. Measured over all the strings: the edge is fastest, and crosses the other body, about seven tenths into its window */
const CT = h => h[0] + .68 * (h[1] - h[0]), TEMPO = 1.12, QUICK = 1.36; /* your own blows answer the button sooner than theirs */
/** seconds from this blow of the string to the next */
const beatOf = (n, i) => { const b = WHO[n].beat; return b[Math.min(Math.max(i, 0), b.length - 1)]; };
/** 頓幀: frames both bodies hold still, by the weight of what landed. chip: one of many small ones; the struck one is held a frame longer */
export const STOP = Object.fromEntries(Object.entries(TUNE.tempo.stop).map(([k, v]) => [k, v * 60])); const HOLD = n => n / 60 * 1.7; /* the hold runs down 1.7 times as fast as the clock */
/** 受擊白閃: how many frames the struck armour stands in white, and how brightly */
export const FLASH = { frames: 2.6, k: 1 };
/** a blow that drives a flying body into the floor or the ring sends it back up once in a string: how fast, before its weight is counted */
export const BOUNCE = { floor: 212, wall: 236, wallAt: 92 };
export const landsAt = M => M.at ?? CT(M.hits ? M.hits[0] : M.hit);
/** the white heart of a cut, coloured only at the edges */
const HOTTER = k => { HX[0] = .55 + k[0] * .6; HX[1] = .5 + k[1] * .6; HX[2] = .5 + k[2] * .6; return HX; };
const smooth = t => t * t * (3 - 2 * t), tilt = d => along(d, 0);
/** the fight lens, in metres for a machine of middling height */
/** the fight happens on one line, set back from the middle of the ring so that the lens has room; both machines walk along it and nowhere else */
export const LINE = -75; const PACE = 2;
/** 鏡頭: close 貼身時畫面高度相當於幾公尺 (越小機甲越大), side 兩人拉開時左右留的空間, eye 鏡頭離擂台中線多遠, low 鏡頭高度, shift 手機上讓開按鈕的偏移 */
export const VIEW = { close: 172, side: 158, wide: .66, eye: 168, low: 30, up: .39, off: .05, head: 30 };
/** 奧義三鏡: one 起手特寫秒數, hold 終結定格秒數, tail 第三鏡停留秒數, back 拉回標準鏡頭秒數 */
/** 終結鏡要退遠幾倍: 從天上砸下來的東西太大, 靠近只看得到它的背面 */
const WIDE = { king: 2.1, dragon: 1.25 };
export const CUTS = { wait: 1, one: .45, hold: .14, tail: .42, back: .5 };
