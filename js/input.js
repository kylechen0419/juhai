// Keyboard, mouse and touch, all reduced to one small state object.
import { cfg, canvas, view, local } from './core.js';
export const inp = { x: 0, y: 0, lx: 0, ly: 0, down: {}, hit: {}, locked: false, touch: matchMedia('(pointer:coarse)').matches, on: false };
const KEY = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'lt', ArrowLeft: 'lt', KeyD: 'rt', ArrowRight: 'rt', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyQ: 'q', KeyF: 'f', KeyR: 'r', KeyE: 'e', Digit1: 'q', Digit2: 'f', Digit3: 'r', Digit4: 'e', KeyJ: 'fire', KeyK: 'hook', KeyL: 'jump', KeyU: 'q', KeyI: 'f', KeyO: 'r', Escape: 'esc', KeyP: 'esc' };
export const press = k => { if (!inp.down[k]) { inp.hit[k] = true; if (inp.on) inp.onPress?.(k); } inp.down[k] = true; }; export const lift = k => { inp.down[k] = false; };
addEventListener('keydown', e => { const k = KEY[e.code]; if (!k) return; if (inp.on || k === 'jump' && e.target === document.body) e.preventDefault(); if (!e.repeat) press(k); }); addEventListener('keyup', e => { const k = KEY[e.code]; if (k) lift(k); });
const clear = () => { inp.down = {}; inp.x = inp.y = 0; }; addEventListener('blur', clear);
addEventListener('contextmenu', e => e.preventDefault());
export const lock = () => { if (inp.touch || document.pointerLockElement) return; try { const p = canvas.requestPointerLock({ unadjustedMovement: false }); p?.catch?.(() => {}); } catch {} };
export const unlock = () => { try { document.exitPointerLock?.(); } catch {} };
export let onUnlock = { f: null }; document.addEventListener('pointerlockchange', () => { const was = inp.locked; inp.locked = document.pointerLockElement === canvas; if (was && !inp.locked) { clear(); onUnlock.f?.(); } });
const B = ['fire', 'mid', 'hook']; let last = null;
canvas.addEventListener('mousedown', e => { if (inp.touch) return; if (inp.on && !inp.locked) lock(); press(B[e.button] || 'mid'); last = [e.clientX, e.clientY]; }); addEventListener('mouseup', e => lift(B[e.button] || 'mid'));
addEventListener('mousemove', e => { if (inp.touch || !inp.on) return; let x = e.movementX || 0, y = e.movementY || 0; if (Math.abs(x) > 300 || Math.abs(y) > 300) return; inp.lx += x; inp.ly += y; });
// touch: the left part of the picture is a stick, round buttons do the rest
let stick = null; const REACH = 46;
export function bindTouch(root, knob) {
  const dot = knob.firstElementChild;
  root.addEventListener('touchstart', e => { for (const t of e.changedTouches) { const b = t.target.closest?.('[data-k]'), q = local(t); if (b) { b._t = t.identifier; b.classList.add('on'); press(b.dataset.k); } else if (q[0] < view.w * .45 && !stick) { stick = { id: t.identifier, x: q[0], y: q[1] }; knob.style.cssText = `left:${q[0]}px;top:${q[1]}px;opacity:1`; } } e.preventDefault(); }, { passive: false }); addEventListener('touchstart', e => { if (!e.target.closest?.('button')) inp.hit.tap = true; }, { passive: true });
  root.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (stick?.id === t.identifier) { const q = local(t); let dx = q[0] - stick.x, dy = q[1] - stick.y; const l = Math.hypot(dx, dy); if (l > REACH) { /* the stick comes along with the thumb, so turning back answers at once */ const k = 1 - REACH / l; stick.x += dx * k; stick.y += dy * k; dx *= REACH / l; dy *= REACH / l; knob.style.left = stick.x + 'px'; knob.style.top = stick.y + 'px'; } inp.x = dx / REACH; inp.y = -dy / REACH; dot.style.transform = `translate(${dx}px,${dy}px)`; } e.preventDefault(); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (stick?.id === t.identifier) { stick = null; inp.x = inp.y = 0; knob.style.opacity = 0; dot.style.transform = ''; } root.querySelectorAll('[data-k]').forEach(b => { if (b._t === t.identifier) { b._t = null; b.classList.remove('on'); lift(b.dataset.k); } }); } }; root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
}
{ // a turned page does not scroll the way the finger goes, so lists are moved by hand, and run on a little
  let sx = 0, sy = 0, box = null, y = 0, v = 0, t0 = 0, id = 0; const glide = () => { if (box || Math.abs(v) < .02 || !last_) return; last_.scrollTop -= v * 16; v *= .94; id = requestAnimationFrame(glide); }; let last_ = null;
  addEventListener('touchstart', e => { cancelAnimationFrame(id); box = null; sx = e.touches[0].clientX; sy = e.touches[0].clientY; if (!view.turn || inp.on || e.target.type === 'range') return; for (let n = e.target; n && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)) { box = last_ = n; y = local(e.touches[0])[1]; t0 = e.timeStamp; v = 0; break; } }, { passive: true });
  addEventListener('touchmove', e => { if (!box) { /* a swipe that moves nothing must not cost the next tap */ if (view.turn && !inp.on && e.cancelable && e.target.type !== 'range' && Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 12) e.preventDefault(); return; } const q = local(e.touches[0])[1], h = Math.max(1, e.timeStamp - t0); box.scrollTop -= q - y; v += ((q - y) / h - v) * .5; y = q; t0 = e.timeStamp; if (e.cancelable) e.preventDefault(); }, { passive: false }); const off = () => { if (box) { box = null; glide(); } }; addEventListener('touchend', off); addEventListener('touchcancel', off);
}
// gamepad: polled once per frame; in menus the stick walks through the buttons
const NONE = [], PAD = [['jump'], ['dash'], ['q'], ['e'], ['r'], ['f'], ['hook'], ['fire'], ['esc'], ['esc'], ['dash'], ['hook']]; const was = [], dn = [], SL = [0, 0], SR = [0, 0]; let nav = 0;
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
  inp.x = x; inp.y = -y; const s = 950 * dt; inp.lx += rx * Math.abs(rx) * s; inp.ly += ry * Math.abs(ry) * s * .7;
  dn.forEach((d, k) => { if (d !== !!was[k]) (PAD[k] || NONE).forEach(d ? press : lift); was[k] = d; });
}
/** movement axes, dead-zone free */
export function axes() { const d = inp.down; const x = (d.rt ? 1 : 0) - (d.lt ? 1 : 0) + inp.x, y = (d.up ? 1 : 0) - (d.dn ? 1 : 0) + inp.y, l = Math.max(1, Math.hypot(x, y)); AX[0] = x / l; AX[1] = y / l; return AX; } const AX = [0, 0], LK = [0, 0];
export function look2() { const k = .0022 * cfg.sens, r = LK; r[0] = inp.lx * k; r[1] = inp.ly * k * (cfg.invert ? -1 : 1); inp.lx = inp.ly = 0; return r; }
export const endFrame = () => { for (const k in inp.hit) inp.hit[k] = false; };
