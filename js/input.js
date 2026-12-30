// Keyboard, mouse and touch, all reduced to one small state object.
import { cfg, canvas, host, view, local } from './core.js';
import { TUNE } from './tune.js';
export const inp = { x: 0, y: 0, lx: 0, ly: 0, down: {}, hit: {}, locked: false, touch: matchMedia('(pointer:coarse)').matches, on: false };
/** a hand on the glass: light, heavy, special, throw. Pulling the stick back is the guard, twice the same way the step, and the art comes up when it is full */
export const easy = () => inp.touch && !inp.pad;
const KEY = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'lt', ArrowLeft: 'lt', KeyD: 'rt', ArrowRight: 'rt', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyQ: 'q', KeyF: 'f', KeyR: 'r', KeyE: 'e', Digit1: 'q', Digit2: 'f', Digit3: 'r', Digit4: 'e', KeyC: 'di', KeyV: 'di', KeyG: 'thr', KeyJ: 'fire', KeyK: 'hv', KeyL: 'hook', KeyU: 'q', KeyI: 'f', KeyO: 'r', Escape: 'esc', KeyP: 'esc' };
export const press = k => { if (!inp.down[k]) { inp.hit[k] = true; if (inp.on) inp.onPress?.(k); } inp.down[k] = true; }; export const lift = k => { inp.down[k] = false; };
addEventListener('keydown', e => { const k = KEY[e.code]; if (!k) return; if (inp.on || k === 'jump' && e.target === document.body) e.preventDefault(); if (!e.repeat) press(k); }); addEventListener('keyup', e => { const k = KEY[e.code]; if (k) lift(k); });
const clear = () => { inp.down = {}; inp.x = inp.y = 0; }; addEventListener('blur', clear);
addEventListener('contextmenu', e => e.preventDefault());
export const lock = () => { if (inp.touch || document.pointerLockElement) return; try { const p = canvas.requestPointerLock({ unadjustedMovement: false }); p?.catch?.(() => {}); } catch {} };
export const unlock = () => { try { document.exitPointerLock?.(); } catch {} };
export let onUnlock = { f: null }; document.addEventListener('pointerlockchange', () => { const was = inp.locked; { const e = document.pointerLockElement; inp.locked = !!e && (e === canvas || e === host); } if (was && !inp.locked) { clear(); onUnlock.f?.(); } });
const B = ['fire', 'hv', 'hook']; let last = null;
canvas.addEventListener('mousedown', e => { if (inp.touch) return; if (inp.on && !inp.locked) lock(); press(B[e.button] || 'hv'); last = [e.clientX, e.clientY]; }); addEventListener('mouseup', e => lift(B[e.button] || 'hv'));
addEventListener('mousemove', e => { if (inp.touch || !inp.on) return; let x = e.movementX || 0, y = e.movementY || 0; if (Math.abs(x) > 300 || Math.abs(y) > 300) return; inp.lx += x; inp.ly += y; });
// touch: one stick that never leaves its place, wherever in the left part the thumb comes down; round buttons do the rest
const S = TUNE.stick, FLICK = S.flick; let stick = null, up = false, low = false, wx = 0; const fl = { s: 0, d: 0, t: -1e9 };
const flick = (x, y, t) => { if (fl.s) { if (Math.abs(x) < FLICK.back || x * fl.s < 0) fl.s = 0; } if (!fl.s && Math.abs(x) > FLICK.out && Math.abs(x) > Math.abs(y) * 1.2) { const s = Math.sign(x); fl.s = s; if (fl.d === s && t - fl.t < FLICK.gap) { inp.hit.dash = true; if (inp.on) inp.onPress?.('dash'); fl.d = 0; } else { fl.d = s; fl.t = t; } } };
/** what the thumb means: a way to walk that is at full pace long before the rim, and up or down only when it is clearly pushed there. What has been taken is let go a little later than it was taken, so a trembling thumb never stutters */
const steerBy = (x, y) => { const ax = Math.abs(x), v = ax < (wx && x * wx > 0 ? S.dead * .6 : S.dead) ? 0 : Math.sign(x) * Math.min(1, .45 + .55 * (ax - S.dead) / (S.full - S.dead)); wx = v; up = y > (up ? S.up * .7 : S.up) && y > ax * (up ? .7 : .9); low = -y > (low ? S.up * .7 : S.up) && -y > ax * (low ? .8 : 1.1); inp.x = v; inp.y = up ? 1 : low ? -1 : 0; };
/** the whole right half belongs to the keys: whichever is closest is meant. m: how far from its rim is still a hit */
const near = (root, t, m = 64) => { let best = null; for (const b of root.querySelectorAll('[data-k]')) { const r = b.getBoundingClientRect(), d = Math.hypot(t.clientX - (r.left + r.right) / 2, t.clientY - (r.top + r.bottom) / 2) - r.width / 2; if (d < m && !b.classList.contains('gone')) { m = d; best = b; } } return best; };
export function bindTouch(root, base) {
  const dot = base.firstElementChild, held = new Map();
  const put = (t, time) => { const q = local(t), dx = q[0] - stick.x, dy = q[1] - stick.y, k = Math.min(1, stick.r / (Math.hypot(dx, dy) || 1)), x = dx * k, y = dy * k; dot.style.transform = `translate(${x}px,${y}px)`; steerBy(x / stick.r, -y / stick.r); flick(x / stick.r, -y / stick.r, time); };
  root.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) { const q = local(t); let b = null;
    if (q[0] < view.w * .45) { if (stick) continue; const r = base.getBoundingClientRect(), c = local({ clientX: (r.left + r.right) / 2, clientY: (r.top + r.bottom) / 2 }); stick = { id: t.identifier, x: c[0], y: c[1], r: base.offsetWidth * S.reach }; base.classList.add('on'); put(t, e.timeStamp); continue; }
    b = near(root, t); if (b) { held.set(t.identifier, b); b.classList.add('on'); press(b.dataset.k); } } }, { passive: false });
  addEventListener('touchstart', e => { if (!e.target.closest?.('button')) inp.hit.tap = true; }, { passive: true });
  root.addEventListener('touchmove', e => { e.preventDefault(); if (stick) for (const t of e.changedTouches) if (stick.id === t.identifier) put(t, e.timeStamp);
    /* a thumb that slides from one key onto the next has pressed that one too */ for (const t of e.changedTouches) { const b = held.get(t.identifier); if (!b) continue; const n = near(root, t, -6); if (n && n !== b) { held.set(t.identifier, n); if (![...held.values()].includes(b)) { b.classList.remove('on'); lift(b.dataset.k); } n.classList.add('on'); press(n.dataset.k); } } }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (stick?.id === t.identifier) { stick = null; inp.x = inp.y = wx = 0; up = low = false; fl.s = 0; base.classList.remove('on'); dot.style.transform = ''; } const b = held.get(t.identifier); if (b) { held.delete(t.identifier); if (![...held.values()].includes(b)) { b.classList.remove('on'); lift(b.dataset.k); } } } }; root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
}
{ // a turned page does not scroll the way the finger goes, so lists are moved by hand, and run on a little
  let box = null, ax = 1, y = 0, v = 0, t0 = 0, id = 0; const glide = () => { if (box || Math.abs(v) < .02 || !last_) return; last_[ax ? 'scrollTop' : 'scrollLeft'] -= v * 16; v *= .94; id = requestAnimationFrame(glide); }; let last_ = null;
  let sx = 0, sy = 0; addEventListener('touchstart', e => { cancelAnimationFrame(id); box = null; sx = e.touches[0].clientX; sy = e.touches[0].clientY; if (!view.turn || inp.on || e.target.type === 'range') return; for (let n = e.target; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n), ny = n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(c.overflowY); if (!ny && !(n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(c.overflowX))) continue; ax = ny ? 1 : 0; box = last_ = n; y = local(e.touches[0])[ax]; t0 = e.timeStamp; v = 0; break; } }, { passive: true });
  addEventListener('touchmove', e => { if (!box) { /* a swipe that moves nothing must not cost the next tap */ if (view.turn && !inp.on && e.cancelable && e.target.type !== 'range' && Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 12) e.preventDefault(); return; } const q = local(e.touches[0])[ax], h = Math.max(1, e.timeStamp - t0); box[ax ? 'scrollTop' : 'scrollLeft'] -= q - y; v += ((q - y) / h - v) * .5; y = q; t0 = e.timeStamp; if (e.cancelable) e.preventDefault(); }, { passive: false }); const off = () => { if (box) { box = null; glide(); } }; addEventListener('touchend', off); addEventListener('touchcancel', off);
}
// gamepad: polled once per frame; in menus the stick walks through the buttons
const NONE = [], PAD = [['jump'], ['hv'], ['q'], ['e'], ['r'], ['f'], ['hook'], ['fire'], ['esc'], ['esc'], ['di'], ['thr']]; const was = [], dn = [], SL = [0, 0], SR = [0, 0]; let nav = 0;
const dz = (x, y, o) => { const l = Math.sqrt(x * x + y * y), k = l < .16 ? 0 : Math.min(1, (l - .16) / .8) / l; o[0] = x * k; o[1] = y * k; };
export function pollPad(dt) {
  const G = navigator.getGamepads?.(); let p = null; if (G) for (let i = 0; i < G.length && !p; i++) if (G[i]?.connected && G[i].buttons.length > 9) p = G[i]; if (!p) { if (inp.pad) { inp.pad = false; inp.x = inp.y = 0; } return; }
  dz(p.axes[0] || 0, p.axes[1] || 0, SL); dz(p.axes[2] || 0, p.axes[3] || 0, SR); const x = SL[0], y = SL[1], rx = SR[0], ry = SR[1]; let any = x || y || rx || ry; for (let i = 0; i < p.buttons.length; i++) { const b = p.buttons[i]; dn[i] = i === 6 || i === 7 ? b.value > .35 : b.pressed; if (dn[i]) any = 1; } if (any) inp.pad = true; if (!inp.pad) return;
  const scr = document.querySelector('.scr'), menu = !inp.on && scr;
  if (menu) {
    const L = [...scr.querySelectorAll('button:not(:disabled),input[type=range]')].filter(b => b.offsetParent), i = L.indexOf(document.activeElement), v = (dn[13] || y > .5 ? 1 : 0) - (dn[12] || y < -.5 ? 1 : 0), h = (dn[15] || x > .5 ? 1 : 0) - (dn[14] || x < -.5 ? 1 : 0), slide = L[i]?.type === 'range'; nav -= dt;
    if (!v && !h) nav = 0; else if (nav <= 0) { nav = .2; if (slide && h) { L[i].value = +L[i].value + h * (L[i].max - L[i].min) / 20; L[i].dispatchEvent(new Event('input', { bubbles: true })); } else { (L[i < 0 ? 0 : (i + (v || h) + L.length) % L.length])?.focus(); inp.onMove?.(); } }
    if (dn[0] && !was[0]) (L[i] || L[0])?.click(); if ((dn[1] && !was[1] || dn[9] && !was[9])) scr.querySelector('#bk,#go,.mi,.bt')?.click(); dn.forEach((d, k) => was[k] = d); return;
  }
  /* the cross is as good as the stick, and to many hands better */ const cx = (dn[15] ? 1 : 0) - (dn[14] ? 1 : 0), cy = (dn[13] ? 1 : 0) - (dn[12] ? 1 : 0); inp.x = cx || cy ? cx : x; inp.y = -(cx || cy ? cy : y); const s = 950 * dt; inp.lx += rx * Math.abs(rx) * s; inp.ly += ry * Math.abs(ry) * s * .7;
  dn.forEach((d, k) => { if (d !== !!was[k]) (PAD[k] || NONE).forEach(d ? press : lift); was[k] = d; });
}
/** movement axes, dead-zone free */
export function axes() { const d = inp.down; const x = (d.rt ? 1 : 0) - (d.lt ? 1 : 0) + inp.x, y = (d.up ? 1 : 0) - (d.dn ? 1 : 0) + inp.y, l = Math.max(1, Math.hypot(x, y)); AX[0] = x / l; AX[1] = y / l; return AX; } const AX = [0, 0], LK = [0, 0];
export function look2() { const k = .0022 * cfg.sens, r = LK; r[0] = inp.lx * k; r[1] = inp.ly * k * (cfg.invert ? -1 : 1); inp.lx = inp.ly = 0; return r; }
export const endFrame = () => { for (const k in inp.hit) inp.hit[k] = false; };
