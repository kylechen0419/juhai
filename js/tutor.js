// The first fight teaches itself: one thing at a time, and the world holds its breath until you have done it.
import { ui, K } from './ui.js';
import { inp, easy } from './input.js';
import { Dyn } from './core.js';
import { play } from './audio.js';
import { landsAt } from './duel.js';
import { STR } from './kit.js';
const N = 10, KEYS = ['fire', 'hv', 'sp', 'hook', 'jump', 'dash', 'di', 'thr', 'q', 'f', 'r', 'e'], dots = (n, m) => `<span class="dots">${'●'.repeat(n)}${'○'.repeat(m - n)}</span>`;
const D9 = D => { const m = D.me.T.move; return !!(m && m.lt && m.con); };
export class Tutor {
  /** every action key is dead until its own step has come */
  constructor(g, D) { this.g = g; this.D = D; this.i = 0; this.n = 0; this.t = 0; this.hold = false; this.wait = 0; this.k = 1; this.used = 0; this.grd = 0; this.th = new Dyn(2.6, .9, 0, 1); D.tut = this; ui.root.classList.add('tut'); this.open = ['move']; this.show(); }
  text() {
    switch (this.i) {
      case 0: return [`把 ${K('move')} 往敵人的方向推，走過去`, 'move'];
      case 1: return [this.far ? `再走近一點，然後按 ${K('fire')}` : `按 ${K('fire')} 打中它 ${dots(this.n, 3)}`, this.far ? 'move' : 'fire'];
      case 2: return easy() ? [this.hold ? `就是現在！${K('back')}` : `它要出手了，${K('back')} 擋住`, 'move'] : [this.hold ? `就是現在！按住 ${K('hook')}` : `它要出手了，按住 ${K('hook')} 擋一下`, 'hook'];
      case 3: return [this.hold ? easy() ? `紅色的擋不住！${K('jump')}` : `紅色的擋不住！按 ${K('jump')}` : `下一招是紅色的，準備閃開`, this.hold ? 'jump' : null];
      case 4: return [`按 ${K(easy() ? 'sp' : 'q')} 放絕招`, easy() ? 'sp' : 'q'];
      case 5: return [`氣滿了，按 ${K('e')} 轟倒它！`, 'e'];
      case 6: return [this.far ? '再走近一點' : `連段：${K('fire')} ${K('fire')} 打中，馬上接 ${K('hv')}`, this.far ? 'move' : D9(this.D) ? 'hv' : 'fire'];
      case 7: return [`${K('move')} 往下推蹲著，再按 ${K('hv')} 掃腿`, 'move'];
      case 8: return [this.far ? `走近一點，然後按 ${K('thr')}` : `它一直擋。按 ${K('thr')} 把它抓起來`, this.far ? 'move' : 'thr'];
      default: return ['全部學會了！把它打倒', null];
    }
  }
  show() { const [t, k] = this.text(), h = `<small>教學 ${Math.min(this.i + 1, N)}／${N}</small>${t}`; if (h !== this.h) { this.h = h; ui.tip(h, this.i < N - 1 ? 1e6 : 3.5); } ui.focus(k, this.hold); }
  next() {
    const D = this.D; this.i++; this.n = this.t = this.used = 0; this.hold = false; play('ok'); this.wait = 1; const o = this.open, i = this.i; if (i === 1) o.push('fire'); if (i === 2) o.push('hook'); if (i === 3) { o.push('jump', 'dash'); o.splice(o.indexOf('hook'), 1); } if (i === 4) { o.push('q', 'sp', 'hook'); D.foe.tell = 0; } if (i === 5) { o.push('e'); D.me.en = 100; }
    if (i === 6) o.push('hv'); if (i === 8) { o.push('thr', 'di'); D.me.drv = 600; D.me.burnout = false; }
    if (i === 9) { D.foe.hp = Math.min(D.foe.hp, D.foe.max * .28); D.foe.guard = false; this.wait = 0; } this.show(); if (i === 9) this.end();
  }
  hit() { if (this.i === 1) { this.n++; if (this.n >= 3) this.next(); else this.show(); } }
  /** any guard that held, plain or perfect, is the lesson learnt */
  parried() { if (this.i === 2) this.next(); }
  dodged() {}
  end() { inp.down.hook = false; this.D.tut = null; this.g.tutor = null; this.g.hold = 1; ui.root.classList.remove('tut'); ui.focus(); }
  /** real time, before the fight itself moves */
  update(dt) {
    const g = this.g, D = this.D, f = D.me, o = D.foe, d = D.gap(f, o), H = inp.hit, Q = inp.down, i = this.i; this.t += dt; this.wait -= dt; if (g.cine || D.state !== 'fight') return; for (const k of KEYS) if (!this.open.includes(k)) { H[k] = false; Q[k] = false; }
    if ((this.grd -= dt) > 0 && i === 2) Q.hook = true; /* a tap is as good as a hold here */ f.hp = Math.max(f.hp, f.max * .6); o.hp = Math.max(o.hp, o.max * .34); o.stag = 0; this.far = d > (i === 8 ? 84 : f.T.reach + 10); const m = o.T.move, tel = m?.m.hit && !m.con && (i === 2 || i === 3) ? landsAt(m.m) - m.t : 9; if (i === 0 && this.t > 1 && d < f.T.reach + 14) return this.next(); /* no step can hold anybody: eight seconds on the guard, twenty on any other, and it goes on */ if (this.t > (i === 2 ? 8 : 20)) return this.next();
    // freeze on the very edge of the blow, and thaw at the right button
    if (!this.hold && !m?.thaw && tel < (i === 2 ? .13 : .16) && tel > 0) { this.hold = true; play('warn', o.p); } if (this.hold) { H.fire = false; if (i === 2 ? Q.hook || f.guard || D.fk < -.35 : H.jump || H.dash) { this.hold = false; if (m) m.thaw = true; if (i === 3) this.used = .6; else this.grd = .55; } }
    this.k = this.hold ? this.th.set(.004) : Math.min(1, this.th.to(1, dt)); g.hold = this.k; if (i === 3 && this.used > 0 && (this.used -= dt) <= 0) return this.next();
    if (i === 4) { f.cd.q = this.used ? f.cd.q : 0; if (this.used || f.T.move?.sk === 1) { this.used += dt; if (this.used > 2) return this.next(); } } if (i === 5) { if (!this.used) f.en = 100; if (this.used || f.T.move?.sk === 2) { this.used += dt; if (this.used > 3.6) return this.next(); } }
    if (i === 6 || i === 7) { if (this.used || (i === 6 ? this.fin9(f) : f.T.move?.name === f.name + 'L')) { this.used += dt; if (this.used > 1.1) return this.next(); } } if (i === 8) { f.drv = Math.max(f.drv, 200); if (this.used || f.T.move?.m.thr) { this.used += dt; if (this.used > 1.7) return this.next(); } } this.show();
  }
  /** the last cut of the string, and it landed */
  fin9(f) { const L = STR[f.name], m = f.T.move; return !!m && m.name === L[L.length - 1] && m.con > 0; }
  /** the sparring partner: closes in, stands still, strikes only when the lesson needs a strike */
  think(want, dt) {
    const D = this.D, o = D.foe, f = D.me, d = D.gap(f, o); D.face(o, f, 2.4, dt); want.set(0, 0, 0); if (this.i === 8) { o.guard = !this.used && !o.T.move && !o.stunned && !o.air; if (o.guard) o.T.stance = 'guard'; } if (this.i !== 2 && this.i !== 3 || o.T.move || o.stunned || o.air || this.wait > 0 || this.used > 0) return; const R = o.T.reach * .92; if (d > R) { want.set(f.p.x - o.p.x, 0, f.p.z - o.p.z).setLength(o.kit.spd * 1.3); return; }
    const red = this.i === 3, m = D.attack(o, red ? 'sunH' : 'sun1', .72); if (red) { m.red = 1; o.tell = 2; } this.wait = 1.6;
  }
}
