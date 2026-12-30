// The mixing desk. Three layers: a bed that never stops (soundscape.js drives it), things placed in space, and the touch of one material on another.
// Every recording comes from foley.js; here each one gets a place, a force, a distance and a small accident of its own.
import { cfg, camera, clamp, rand, dyn, PHONE } from './core.js';
import { lib, beds, spaces, SR, BEDRATE, bake } from './foley.js';
let C, sum, fade, fast, world, bedB, bedLP, duckB, duckM, uiB, mus, verb = {}, wetK = 1, airK = 1, held = false, lit = false;
export const ready = () => !!C, now = () => C.currentTime;

// ---------- the library is worked out on a thread of its own; if the page may not have one, in slices of a few milliseconds
const baked = new Promise(res => {
  let on = false; const here = () => { if (on) return; on = true; const it = bake(), run = () => { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 6); if (r.done) res(); else setTimeout(run, 6); }; run(); };
  try {
    const w = new Worker(new URL('./foley.js', import.meta.url), { type: 'module' }); let any = 0; const late = setTimeout(() => { if (!any) { w.terminate(); here(); } }, 5000);
    w.onmessage = e => { any = 1; const d = e.data; if (d.end) { clearTimeout(late); w.terminate(); res(); } else ({ lib, beds, spaces })[d.kind][d.k] = d.L; }; w.onerror = e => { e.preventDefault?.(); clearTimeout(late); w.terminate(); here(); };
  } catch { here(); }
});
export const whenReady = () => baked.then(() => new Promise(r => setTimeout(r, 0)));

const gainOf = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
/** move a control without a step: a step in level is a click */
const glide = (p, v, tau, t = C.currentTime) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };
export function initAudio() {
  if (C) return wake(); try { C = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { try { C = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } }
  // last in line: a limiter for the loud moments, then a curve that bends whatever is still too loud. Nothing can pass .97, so nothing can crackle
  const lim = C.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 6; /* slow enough to let the crack of a blow through before it closes */ lim.attack.value = .007; lim.release.value = .11;
  const clip = C.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const u = (i / 1024 - 1) * 2, a = Math.abs(u); cv[i] = Math.sign(u) * (a < .6 ? a : .6 + .37 * Math.tanh((a - .6) / .37)); } clip.curve = cv;
  if (!PHONE) sum = gainOf(.46, lim); else {
    /* a phone cannot move air below two hundred beats a second. Left in, that weight is never heard and still pushes the limiter down on everything else. So it is taken off the straight way, and sent round through a bent curve: what comes out are its overtones, which a small speaker can say, and the ear puts the weight back underneath */
    sum = gainOf(.52); const cutL = C.createBiquadFilter(), low = C.createBiquadFilter(), bend = C.createWaveShaper(), band = C.createBiquadFilter(), top = C.createBiquadFilter(), w = new Float32Array(1025); cutL.type = 'lowshelf'; cutL.frequency.value = 150; cutL.gain.value = -7; low.type = 'lowpass'; low.frequency.value = 190; low.Q.value = .5; for (let i = 0; i < 1025; i++) { const u = i / 512 - 1; w[i] = Math.tanh(3.4 * u + .5) - Math.tanh(.5); } bend.curve = w; band.type = 'bandpass'; band.frequency.value = 420; band.Q.value = .55; top.type = 'peaking'; top.frequency.value = 3200; top.Q.value = .7; top.gain.value = 2;
    sum.connect(cutL).connect(top).connect(lim); sum.connect(low).connect(bend).connect(band).connect(gainOf(.5, lim)); } lim.connect(gainOf(.62, clip)); clip.connect(C.destination);
  fade = gainOf(0, sum); fast = gainOf(0, sum); uiB = gainOf(0, fast); world = gainOf(0, fade); duckB = gainOf(1, fade); duckM = gainOf(1, fade); bedB = gainOf(0, duckB); mus = gainOf(0, duckM);
  bedLP = C.createBiquadFilter(); bedLP.type = 'lowpass'; bedLP.frequency.value = 2600; bedLP.Q.value = .5; bedLP.connect(bedB);
  { const c = C.createConvolver(); c.normalize = false; verb.valley = { in: gainOf(1, c), c }; c.connect(gainOf(.5, world)); }
  verb.send = gainOf(1); verb.send.connect(verb.valley.in); verb.mus = gainOf(.5, verb.valley.c);
  for (let i = 0; i < 34; i++) strips.push(new Strip()); setVol(); C.onstatechange = () => { if (C.state === 'running') return rise(); /* cut off by a call: come back from silence, not mid-wave */ lit = false; const t = C.currentTime; for (const g of [fade.gain, fast.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(0, t); } };
  baked.then(() => { verb.valley.c.buffer = room(spaces.valley); let L = Object.keys(lib), i = 0; const f = () => { if (i < L.length) { bank(L[i++]); setTimeout(f, 12); } }; f(); });
  records(); wake(); loop();
}
/** the convolver wants the device's own rate */
function room(L) { const r = C.sampleRate / 48000, n = L[0].length * r | 0, b = C.createBuffer(2, n, C.sampleRate); L.forEach((x, c) => { if (r === 1) return b.copyToChannel(x, c); const o = b.getChannelData(c); for (let i = 0; i < n; i++) { const u = i / r, j = u | 0; o[i] = x[j] + ((x[j + 1] || 0) - x[j]) * (u - j); } }); return b; }
/** sound comes up like light: the world over a second, the buttons at once. From exactly nothing, so there is no first click */
function rise() { if (lit) return; lit = true; const t = C.currentTime; for (const [g, a] of [[fade, .38], [fast, .008]]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1, t, a); } if (wait) { const [n, a, at] = wait; wait = null; if (performance.now() - at < 260) play(n, ...a); } }
/** iOS stops the sound for calls and locked screens and forgets to start it again: any touch brings it back */
let wait = null; export function wake() { if (!C || document.hidden) return; if (C.state === 'running') return rise(); try { C.resume()?.then?.(() => C.state === 'running' && rise(), () => {}); } catch { } }
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, () => C && (C.state !== 'running' || !lit) && wake(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!C) return; if (document.hidden) { lit = false; glide(fade.gain, 0, .012); glide(fast.gain, 0, .012); setTimeout(() => document.hidden && C.suspend(), 70); } else wake(); });
export const setVol = () => { if (!C) return; const k = held ? 0 : 1; glide(world.gain, cfg.vol * k, .03); glide(bedB.gain, cfg.vol * (held ? .3 : 1), .06); glide(uiB.gain, cfg.vol, .02); glide(mus.gain, cfg.music * .5 * (held ? .35 : 1), .08); };
/** a paused world falls silent, the room it is in does not: the bed stays, far away, and the buttons still answer */
export const pause = p => { held = p; if (!C) return; setVol(); glide(bedLP.frequency, p ? 420 : 2600, .09); };
/** the moment something huge lands, everything soft steps back and then returns */
let duckT = 0, musT = 0;
/** the music alone steps back: k of its level, for as long as the moment needs, then straight up again */
export function duckMusic(k = .38) { if (!C || C.state !== 'running') return; const t = C.currentTime, g = duckM.gain; k = clamp(k, 0, .6); musT = t + .3; g.cancelScheduledValues(t); g.setTargetAtTime(1 - k, t, .012); g.setTargetAtTime(1, t + .2 + .3 * k, .22); }
function hush(k) { const t = C.currentTime; if (t < duckT) return; duckT = t + .08; k = clamp(k); for (const [g, m] of [[duckB, .75], [duckM, .42]]) { if (g === duckM && t < musT) continue; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(1 - m * k, t, .014); g.gain.setTargetAtTime(1, t + .1 + .16 * k, .34); } }
/** the ear need not sit where the lens does: seen from the side of the ring the picture is far off, the fight should not sound so */
let ear = 0; export const setEar = m => { ear = m; };
export function setSpace(wet = 1, air = 1) { if (!C) return; wetK = wet; airK = air; }

// ---------- strips: 34 fixed channels, each filter > level > place > room. Nothing is built or thrown away while playing except the recording itself
const strips = [], MAX = 28; let fwX = 0, fwZ = -1;
const Pan = () => C.createStereoPanner ? C.createStereoPanner() : Object.assign(C.createGain(), { pan: { value: 0, setTargetAtTime() { }, cancelScheduledValues() { }, setValueAtTime() { } } });
class Strip {
  constructor() { this.in = C.createBiquadFilter(); this.in.type = 'lowpass'; this.in.Q.value = .4; this.vol = gainOf(0); this.pan = Pan(); this.send = gainOf(0, verb.send); this.in.connect(this.vol); this.vol.connect(this.pan); this.pan.connect(world); this.in.connect(this.send); this.end = -1; this.src = []; this.x = this.y = this.z = 0; this.flat = true; this.f = null; }
  /** distance does three things: quieter, duller (air eats the top first), and more room than thing */
  place(snap) {
    let g = this.base, w = this.wet * this.base, cut = this.cut, pan = 0;
    if (!this.flat) {
      if (this.f) { this.x = this.f.x; this.y = this.f.y; this.z = this.f.z; } const P = camera.position, e = camera.matrixWorld.elements, dx = this.x - P.x + e[8] * ear, dy = this.y - P.y + e[9] * ear, dz = this.z - P.z + e[10] * ear, d = Math.sqrt(dx * dx + dy * dy + dz * dz), k = this.ref / Math.max(this.ref, d), inv = 1 / Math.max(d, 1);
      const side = (dx * e[0] + dz * e[2]) * inv, ahead = -(dx * e[8] + dz * e[10]) * inv, close = d / (d + 6); g *= k; w *= Math.sqrt(k); pan = clamp(side * .85 * close, -.85, .85); const air = 17000 / (1 + d / (115 * airK)); cut = 1 / (1 / cut + 1 / air) * (ahead < 0 ? 1 + .38 * ahead * close : 1);
    }
    w *= wetK; const t = C.currentTime; if (snap) { this.vol.gain.cancelScheduledValues(t); this.vol.gain.setValueAtTime(g, t); this.send.gain.cancelScheduledValues(t); this.send.gain.setValueAtTime(w, t); this.pan.pan.cancelScheduledValues(t); this.pan.pan.setValueAtTime(pan, t); this.in.frequency.cancelScheduledValues(t); this.in.frequency.setValueAtTime(Math.min(cut, 2e4), t); }
    else { this.vol.gain.setTargetAtTime(g, t, .05); this.send.gain.setTargetAtTime(w, t, .08); this.pan.pan.setTargetAtTime(pan, t, .05); this.in.frequency.setTargetAtTime(cut, t, .06); } this.lvl = g;
  }
  cutoff() { const t = C.currentTime; glide(this.vol.gain, 0, .006); glide(this.send.gain, 0, .006); for (const s of this.src) try { s.stop(t + .045); } catch { } this.src.length = 0; this.end = t + .05; this.gone = true; }
}
/** force to brightness: a light touch wakes only the low modes, a hard one wakes all of them */
const edge = q => 380 * 2 ** (5.4 * clamp(q, 0, 1.12) ** .75);
let vr = 1, vc = 1, vg = 1; // this trigger's own accident: pitch, brightness, level
const past = {}; function vary(n) { const o = past[n] ||= { t: -9, r: 1, heat: 0 }, m = .04 + .04 * Math.random(), t = C.currentTime; /* the ear tires of what repeats: a volley sinks back a little with every round and recovers in half a second */ o.heat = o.heat * Math.exp((o.t - t) / .42) + 1; let s = Math.random() < .5 ? -1 : 1; if (Math.abs(1 + s * m - o.r) < .03) s = -s; vr = o.r = 1 + s * m; vc = 2 ** rand(-.28, .28); vg = 10 ** (rand(-1.3, 1.3) / 20) / (1 + .2 * (o.heat - 1)); return o; }
/** open a channel. p: where (none = at the ear), vol, ref: distance at which it starts to fade, wet: share sent to the room, q: force 0..1, f: something to stay with */
function out(p, vol, ref = 40, wet = 0, q = .75, f = null) {
  const t = C.currentTime, max = dyn.part < .6 ? 17 : MAX; let s = null, n = 0, low = null; for (const k of strips) { if (k.end < t) { if (!s) s = k; k.gone = false; k.f = null; k.src.length = 0; } else if (!k.gone) { n++; if (!low || k.lvl * (k.end - t) < low.lvl * (low.end - t)) low = k; } }
  if (n >= max && low) low.cutoff(); if (!s) { s = strips.reduce((a, b) => a.end < b.end ? a : b); s.src.length = 0; }
  s.flat = !p; if (p) { s.x = p.x; s.y = p.y; s.z = p.z; } s.f = f; s.base = vol * vg; s.ref = ref; s.wet = wet; s.cut = edge(q) * vc; s.end = t + .02; s.place(true); return s;
}
/** 真實錄音（assets/sfx.mp3，CC0，來源見 assets/CREDITS.md）：一個檔案裝全部，開頭有一個記號音，用來量出解碼器在最前面墊了多少空白。
    還沒載完或載不到時，照舊用 foley.js 合成的聲音 */
async function records() {
  try {
    const [m, d] = await Promise.all([fetch('assets/sfx.json').then(r => r.json()), fetch('assets/sfx.mp3').then(r => r.arrayBuffer())]), B = await new Promise((y, n) => C.decodeAudioData(d, y, n)), x = B.getChannelData(0), S0 = m._sr || 32000, k = B.sampleRate / S0; delete m._sr; let p = 0, z = 0; for (let i = 0, e = Math.min(x.length, .3 * B.sampleRate); i < e; i++) if (Math.abs(x[i]) > z && i < .098 * B.sampleRate) { z = Math.abs(x[i]); p = i; }
    const lead = Math.round(p - .05 * B.sampleRate); for (const n in m) { banks[n] = { b: m[n].map(([a, l]) => { const N = l * k | 0, o = C.createBuffer(1, N, B.sampleRate), q = Math.max(0, Math.round(a * k) + lead); o.copyToChannel(x.subarray(q, q + N), 0); return o; }), i: -1, bag: 0 }; await new Promise(r => setTimeout(r, 0)); }
  } catch (e) { console.warn('records', e); }
}
const real = n => !!banks[n];
const banks = {}; function bank(n) { return banks[n] ||= lib[n] && (() => { const b = lib[n].map(a => { const x = C.createBuffer(1, a.length, SR); x.copyToChannel(a, 0); return x; }); lib[n] = null; return { b, i: -1, bag: 0 }; })(); }
/** next take: never the one just heard, and every take is used before any comes back */
function take(n) { const q = bank(n); if (!q) return null; const N = q.b.length; if (q.bag === (1 << N) - 1) q.bag = N > 1 ? 1 << q.i : 0; let i; do i = Math.random() * N | 0; while (q.bag >> i & 1); q.bag |= 1 << i; q.i = i; return q.b[i]; }
/** lay a recording on a channel: g level, r speed, at delay */
function lay(s, n, g = 1, r = 1, at = 0) { const b = take(n); if (!b) return s; const t = C.currentTime + at + (at ? Math.random() * .006 : 0), x = C.createBufferSource(), v = r * vr * (1 + rand(-.012, .012)); x.buffer = b; x.playbackRate.value = v; x.connect(g === 1 ? s.in : gainOf(g, s.in)); x.start(t); s.src.push(x); s.end = Math.max(s.end, t + b.duration / v + .03); return s; }
const env = (g, a, v, d, t) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + .01); };
function tone(s, f0, f1, d, v, type = 'sine', at = 0, a = .004) { const t = C.currentTime + at, o = C.createOscillator(), g = gainOf(0, s.in); o.type = type; o.frequency.setValueAtTime(f0 * vr, t); o.frequency.exponentialRampToValueAtTime(Math.max(8, f1 * vr), t + d); env(g, a, v, d, t); o.connect(g); o.start(t); o.stop(t + d + a + .03); s.src.push(o); s.end = Math.max(s.end, t + d + a + .05); }
let hiss; function noise(s, type, f0, f1, d, v, Qq = .7, at = 0, a = .004) { const t = C.currentTime + at, x = C.createBufferSource(), f = C.createBiquadFilter(), g = gainOf(0, s.in); if (!hiss) { hiss = C.createBuffer(1, 96000, 48000); const h = hiss.getChannelData(0); for (let i = 0; i < 96000; i++) h[i] = Math.random() * 2 - 1; } x.buffer = hiss; x.loop = true; f.type = type; f.Q.value = Qq; f.frequency.setValueAtTime(Math.min(2e4, f0 * vc), t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * vc), t + d); env(g, a, v, d, t); x.connect(f).connect(g); x.start(t, rand(2)); x.stop(t + d + a + .03); s.src.push(x); s.end = Math.max(s.end, t + d + a + .05); }
const bell = (s, f, d, v, at = 0) => f < 300 ? lay(s, 'bellL', v, f / 90, at) : lay(s, 'bellH', v * .8, f / 780, at);
/** buttons go straight through, past the room and the distance */
function near(n, g, r = 1, cut = 6000, at = 0) { const b = take(n); if (!b) return; const t = C.currentTime + at, x = C.createBufferSource(), f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut * vc; x.buffer = b; x.playbackRate.value = r * vr; x.connect(f).connect(gainOf(g * vg, uiB)); x.start(t); }

// ---------- what things are made of
export const HULL = { sun: 'steel', bone: 'bronze', dragon: 'steel', king: 'bronze', flame: 'bronze', lion: 'steel', moth: 'steel', mount: 'bronze', abyss: 'bronze', sakura: 'steel', phoenix: 'steel', asura: 'bronze' };
export const BLADE = { sun: 'steel', bone: 'steel', dragon: 'steel', king: 'steel', flame: 'steel', lion: 'steel', moth: 'steel', mount: 'steel', abyss: 'bronze', sakura: 'steel', phoenix: 'steel', asura: 'bronze' };
/** hard contact also splinters: a second, higher set of modes that a gentle touch never wakes */
const grit = (s, m, q) => q > .35 && small(s, m, 1.5 * (q - .35), 1.9, .001) && noise(s, 'highpass', 2600, 4200, .018 + .03 * q, .5 * (q - .35), .7, 0, .001);
const small = (s, m, g = 1, r = 1, at = 0) => lay(s, m === 'jade' ? 'jade' : (m || 'stone') + 'S', g, r, at), big = (s, m, g = 1, r = 1, at = 0) => m === 'jade' ? lay(lay(s, 'steelL', g * .7, r * 1.35, at), 'tileL', g * .5, r, at) : lay(s, (m || 'stone') + 'L', g, r, at);
const GROUND = { water: 1.7, snow: 1.35, soil: 1.4, stone: 1.6, bronze: 1.1, steel: 1.2, wood: 1.5, bone: 1.5 };
let air = null; // the last blade still in the air
// (where, k: size or voice, q: force 0..1, m: material)
const S = {
  rifle: p => lay(out(p, .5, 30, .14, .8), 'shot'), scatter: p => lay(out(p, .85, 40, .3, .95), 'scatter'), rocket: (p, k = 1) => lay(out(p, .6, 50, .2, .8), 'launch', 1, k ** .5), bolt: p => lay(out(p, .4, 26, .2, .7), 'spark'),
  boom: (p, k = 1) => { const s = out(p, .95 * Math.min(1.3, k ** .7), 60 * k, .4, .75 + .3 * k); if (real('expl')) { lay(s, 'expl', 1, k ** -.22); if (k > 1.2) lay(s, 'hitX', .5, .85); hush(.5 * k * s.lvl); return; } lay(s, 'blast', .9, k ** -.3); if (k > .6) { lay(s, 'thud', .8, k ** -.25); hush(.5 * k * s.lvl); } if (k > 1.2) lay(s, 'stoneL', .45, .85, .09); },
  impact: (p, k = 1, q = .5, m) => { const s = out(p, .1 + .95 * q ** 1.35, 26, .07, q); small(s, m, 1, k); grit(s, m, q); },
  hit: (p, k = 1, q = .5, m = 'bronze') => { const s = out(p, .14 + .62 * q ** 1.2, 40, .05, .35 + .6 * q); if (m === 'jade') { small(s, 'stone', .8, 1.25); small(s, 'jade', .42, k); } else { small(s, m, 1, 1.12 * k); small(s, 'steel', .3, 1.3); } },
  crit: p => { const s = out(p, .55, 40, .3, .95); lay(s, 'bellH', .8, 1.22); lay(s, 'steelS', .6, .8); }, hook: p => lay(out(p, .5, 40, .15, .85), 'hook'),
  latch: (p, k = 1, q = .6, m = 'bronze') => { const s = out(p, .2 + .6 * q ** 1.2, 40, .1, .3 + .6 * q); small(s, m, 1, .82); small(s, 'steel', .4, 1.1, .012); grit(s, m, q); lay(s, 'clothS', .4, 1, .02); if (q > .6) lay(s, 'thud', .3 * q, 1.7); },
  dash: () => { const s = out(null, .42, 0, .08, .95); if (real('whL')) { lay(s, 'whH', .9, 1.35); lay(s, 'srv', .35, 1.1); return; } lay(s, 'clothL', .9, 1.9); noise(s, 'bandpass', 520, 1500, .26, .55, .7, 0, .025); }, jump: (p, k, q = .5, m) => { const s = out(null, .3, 0, .05, .6); lay(s, 'clothS', 1, 1); m && small(s, m, .4, .9); },
  land: (p, k = 1, q = .5, m = 'stone') => { const s = out(null, .1 + .8 * q ** 1.3, 0, .03 + .08 * q, .25 + .7 * q); small(s, m, 1, .84); lay(s, 'thud', .2 + .4 * q, 1.75); lay(s, 'clothS', .5, .85, .015); if (q > .55) small(s, m, .5, .66, .05); },
  step: (p, k = 1, q = .35, m = 'stone') => { const s = out(null, .22 + .42 * q, 0, .02, .34 + .55 * q); small(s, m, 1, k); if (Math.random() < .5) lay(s, 'clothS', .28, 1.15, .03); }, scuttle: (p, k = 1, q = .2, m) => { const s = out(p, .14, 14, .1, .4); small(s, 'steel', .6, 1.5 * k); small(s, m, .8, 1.3); },
  slash: p => { const s = out(p, .5, 40, .25, 1); noise(s, 'bandpass', 900, 3400, .2, .8, 1.1, 0, .025); lay(s, 'clothS', .8, 1.5); lay(s, 'steelS', .35, 1.45, .03); },
  hurt: (p, k = 1, q = .5) => { const s = out(null, .3 + .4 * q, 0, .06, .3 + .5 * q); lay(s, 'thud', .8, 1.9); lay(s, 'bronzeS', .5, .6); lay(s, 'clothS', .6, .9); },
  tap: () => near('knock', .34, 1, 3800), tick: (p, k = .5) => near('knock', .16, 1.05 + .9 * k, 2600), deny: () => { near('knock', .4, .62, 900); near('knock', .34, .56, 800, .075); }, ui: () => near('jade', .13, .8, 3600),
  /* the four small ones every page shares: over it, open, shut, chosen (ui). Air and a fingertip, never a beep; vary() sees to it that no two are the same */
  hov: () => near('knock', .055, 1.7 + Math.random() * .2, 5200), open: () => { const s = out(null, .1, 0, .12, .5); noise(s, 'bandpass', 420, 1500, .34, .7, .8, 0, .12); near('jade', .05, .62, 2600, .05); }, shut: () => { const s = out(null, .09, 0, .1, .5); noise(s, 'bandpass', 1300, 360, .3, .7, .8, 0, .05); near('knock', .07, .8, 1500, .1); },
  veil: () => { const s = out(null, .34, 0, .5, .8); noise(s, 'bandpass', 220, 900, 1.3, 1, .7, 0, .5); lay(s, 'clothL', .35, .55, .1); }, ok: () => { near('bellH', .3, .564, 4200); near('bellH', .26, .846, 4200, .09); },
  pickup: () => { near('jade', .16, 1.12, 5200); near('windbell', .05, 1.3, 5200, .05); }, reload: () => lay(out(null, .32, 0, .05, .7), 'reload'),
  bell: (p, f = 62, v = 1) => { const s = out(p, .7 * v, 160, .9, .7); bell(s, f, 5, 1.1); }, windbell: (p, k = 1, q = .3) => lay(out(p, .1 + .12 * q, 16, .7, .55 + .3 * q), 'windbell', 1, k), timber: (p, k = 1, q = .3) => lay(out(p, .16 + .3 * q, 22, .4, .45), 'timber', 1, k), drip: (p, k = 1) => lay(out(p, .16, 14, 1.4, .6), 'waterS', 1, k),
  // a foot the size of a house: the ground giving way, what lies on it, and the machine shaken from the sole up
  stomp: (p, k = 1, q = .7, m = 'stone', h = 'bronze', far = 0) => { const s = out(p, (.25 + .85 * q ** 1.4) * Math.min(1.35, k), 95, .4, .45 + .5 * q); if (real('stp')) { s.cut = 9000 * (.6 + q); s.place(true); lay(s, 'stp', 1, k ** -.3, far); if (q > .45) lay(s, 'srv', .16, 1, far + .05); if (q > .8) lay(s, 'hitX', .3, .8, far); if (m === 'water' || m === 'snow') big(s, m, .7, .9, far); hush(.6 * q * s.lvl); return; } lay(s, 'thud', .62, k ** -.35, far); big(s, m, GROUND[m] || 1.1, .9, far); if (h) big(s, h, .14 + .26 * q, .8, far + .02); hush(.75 * q * s.lvl); },
  /** the second beat: plates bending back, the heel ploughing. k: how heavy the one is that was struck */
  give: (p, k = 1, q = .5, m) => { const s = out(p, .2 + .5 * q, 240, .16, .75 + .3 * q); if (real('give')) lay(s, 'give', 1, (m === 'bronze' ? .9 : 1.05) * k ** -.2); else lay(s, 'groan', .6, 1.2 * k ** -.2); },
  groan: (p, k = 1, q = .4, m) => lay(out(p, .16 + .3 * q, 80, .45, .4 + .3 * q), m === 'wood' ? 'timber' : 'groan', 1, k), creak: (p, k = 1, q = .5, m) => S.groan(p, k, q, m),
  roar: (p, k = 1) => { const s = out(p, 1, 260, .75, .95, null); lay(s, 'roar', 1, k ** .62); bell(s, 48 * k ** .5, 5, .3, .2); hush(.55 * s.lvl); }, growl: (p, k = 1) => lay(out(p, .6, 200, .5, .8), 'growl', 1, k ** .6),
  swing: (p, k = 1, q = .8) => { const s = air = out(p, .85, 220, .2, .5 + .6 * q); if (real('whH')) { const big = q > .62 || k < .9, r = clamp(k, .6, 1.5) ** .5; if (big) { lay(s, 'whH', .3 + .4 * q, r); lay(s, 'whL', .5 + .4 * q, r * .8, .03); } else lay(s, 'whL', .4 + .6 * q, r); return; } noise(s, 'bandpass', 170 * k, 700 * k, .56, 1.5, .9, 0, .19); noise(s, 'bandpass', 480 * k, 1700 * k, .34, .4 * q, 1.4, .1, .14); lay(s, 'clothL', .55, .9 * k ** .3); },
  clang: (p, k = 1, q = .6, m = 'bronze', w = 'steel') => { if (real('blk')) { const s = out(p, .3 + .75 * q, 260, .28, 1.1); lay(s, 'blk', 1, (m === 'bronze' ? .9 : 1) * clamp(k, .7, 1.4) ** .6); if (q > .5) lay(s, 'hitL', .45 * q, 1.1); hush(.6 * q); return; } const s = out(p, .14 + 1.05 * q ** 1.45, 260, .5, .3 + .75 * q); big(s, m, m === 'bronze' ? .9 : 1.3, k); big(s, w, .45 + .55 * q, 1.06 * k, .004); lay(s, 'thud', .18 + .4 * q, 1.2); if (q > .55) lay(s, m === 'wood' ? 'woodL' : m === 'bone' ? 'boneL' : 'tileL', .4 * q, .8, .05); hush(.8 * q); },
  /** a blow that lands, three things on one beat: the crack of the edge, the hull giving way, and the weight behind it (a falling tone, high enough for a phone to speak it). n: how far into a string, each one a shade higher */
  blow: (p, q = .5, m = 'bronze', w = 'steel', n = 0, pit = 1, who = '') => { if (air && air.end > C.currentTime) { glide(air.vol.gain, 0, .012); glide(air.send.gain, 0, .02); air = null; } if (real('hitL')) { const hv = q > .6 || pit < .85, v = pit * (m === 'bronze' ? .95 : 1.03) * (1 + .016 * Math.min(12, n)), s = out(p, .62 + .62 * q, 260, .10 + .2 * q, 1.12); lay(s, hv ? 'hitH' : 'hitL', 1, v); if (hv) lay(s, 'hitL', .5, v * 1.12); else lay(s, 'hitH', .22, 1.3 * v); if (q > .74) lay(s, 'hitX', .7, 1.08); if (w === 'steel' && Math.random() < .6) lay(s, 'blk', .16, 1.25, .004); VOICE[who]?.(s, q); hush(.45 + .55 * q); return; }
    const u = 1 + .022 * Math.min(12, n), s = out(p, .3 + .85 * q ** 1.2, 260, .16 + .3 * q, .72 + .4 * q); noise(s, 'highpass', 3200, 1500, .03 + .04 * q, 1.5 + 1.1 * q, .7, 0, .0008); noise(s, 'bandpass', 1500 * u, 520, .07 + .07 * q, 1.1 + .7 * q, .8, 0, .001); tone(s, (250 - 60 * q) * u, 74, .11 + .1 * q, 1 + .4 * q, 'triangle', 0, .0015); tone(s, 96 - 22 * q, 36, .2 + .24 * q, .35 + .4 * q, 'sine', 0, .002); big(s, m, .75 + .45 * q, (1.12 - .22 * q) * u); small(s, w, .9, 1.15 * u); if (q > .6) { lay(s, 'thud', .55 * q, .95); lay(s, m === 'wood' ? 'woodL' : m === 'bone' ? 'boneL' : 'tileL', .5 * q, .72, .06); } hush(.35 + .65 * q); },
  crash: (p, k = 1, q = .7, m = 'wood') => { const s = out(p, .9, 200, .35, 1); const many = past.crash.heat > 1.5; if (real('hitX')) { lay(s, many ? 'hitH' : 'hitX', 1, .9); if (!many) lay(s, 'hitH', .5, .75, .16); hush(.5 * s.lvl); return; } big(s, m, 1, many ? 1.15 : .9); lay(s, 'thud', .6, 1.05, .1); /* a street going down is one event: only the first house is told in full */ if (many) { if (Math.random() < .4) lay(s, 'tileL', .4, 1, .12); return; } lay(s, 'tileL', .5, .9, .16); lay(s, 'woodL', .7, .74, .42); lay(s, 'stoneL', .5, .9, .7); hush(.3 * s.lvl); },
  parry: p => { const s = out(p, .95, 400, .7, 1.1); if (real('par')) { lay(s, 'par', 1); lay(s, 'hitH', .55, 1.15); hush(.9); return; } lay(s, 'steelL', 1, 1.32); lay(s, 'bellH', .8, .67); lay(s, 'bellH', .4, 1); lay(s, 'thud', .8, 1.3); hush(.9); }, warn: p => { const s = out(p, .55, 400, .3, .9); tone(s, 1175, 1175, .16, .3, 'triangle'); lay(s, 'jade', .7, .98); tone(s, 1568, 1568, .26, .32, 'triangle', .09); lay(s, 'jade', .8, 1.3, .09); },
  danger: p => { const s = out(p, .7, 400, .4, .7); tone(s, 220, 160, .5, .5, 'sawtooth'); tone(s, 233, 170, .5, .5, 'sawtooth'); lay(s, 'growl', .9, 1.25); },
  beam: p => { const s = out(p, .8, 300, .5, .85); tone(s, 60, 900, .5, .5, 'sawtooth', 0, .4); noise(s, 'bandpass', 800, 2400, 1.2, 1.1, 1, .4, .05); tone(s, 110, 70, 1.3, 1, 'sawtooth', .4, .02); lay(s, 'blast', .8, .8, .4); hush(.8); },
  // light first, sound when it gets here
  // ---- the drive. Each has one thing in it that nothing else in the game has
  di: (p, counter) => { const s = out(p, 1.05, 420, .55, 1.05); tone(s, 128, 26, .8, 1.5, 'sine', 0, .005); tone(s, 66, 31, .5, .8, 'triangle', .02, .01); noise(s, 'lowpass', 2600, 170, .34, 1.1, .8, 0, .003); if (real('hitX')) { lay(s, 'hitX', 1.1, .95); lay(s, 'expl', .6, 1.1); } lay(s, 'waterS', .8, .52, .015); lay(s, 'bronzeL', .6, .72, .01); lay(s, 'thud', .9, .78); if (counter) { lay(s, 'steelL', .8, 1.62, .03); lay(s, 'bellH', .6, 1.5, .035); noise(s, 'highpass', 4200, 7600, .16, .8, .7, .03, .002); } hush(1); },
  dr: p => { const s = out(p, .85, 320, .35, 1); if (real('whH')) { lay(s, 'whH', 1, 1.25); lay(s, 'stm', .5, 1.4); lay(s, 'srv', .3); return; } noise(s, 'bandpass', 520, 5200, .3, 1.3, .9, 0, .03); noise(s, 'highpass', 5200, 3000, .36, .4, .7, .05, .02); lay(s, 'clothL', .8, 1.7); lay(s, 'jade', .6, 1.15, .02); tone(s, 420, 1500, .13, .3, 'triangle', .02, .01); lay(s, 'reload', .7, 1.3); },
  burnout: p => { const s = out(p, .95, 400, .5, 1); lay(s, 'tileL', .9, 1.45); lay(s, 'steelS', .7, .7, .03); lay(s, 'jade', .5, .6, .02); tone(s, 230, 42, 1, .7, 'sawtooth', 0, .01); noise(s, 'highpass', 5600, 1500, 1.5, .85, .8, .06, .03); noise(s, 'bandpass', 2400, 700, 1.1, .5, 1.6, .1, .05); hush(.8); },
  pparry: p => { const s = out(p, .95, 420, .7, 1.12); if (real('par')) { lay(s, 'par', 1.1, 1.12); lay(s, 'hitX', .5, 1.3); lay(s, 'zap', .3); hush(1); return; } noise(s, 'bandpass', 5200, 300, .24, .7, 1.2, 0, .11); lay(s, 'bellH', .9, 1.34, .01); lay(s, 'bellH', .5, 2.02, .014); lay(s, 'steelL', .7, 1.5); tone(s, 2637, 2630, .9, .16, 'sine', .01, .002); tone(s, 3951, 3940, .6, .08, 'sine', .01, .002); lay(s, 'thud', .7, 1.3); hush(1); },
  throwtech: p => { const s = out(p, 1, 380, .4, 1.1); if (real('blk')) { lay(s, 'blk', 1, .85); lay(s, 'hitH', .6); hush(.7); return; } lay(s, 'bronzeL', 1, .82); lay(s, 'steelL', .8, .95, .025); lay(s, 'thud', .9, 1.05); noise(s, 'bandpass', 900, 2600, .16, .7, 1, .02, .01); lay(s, 'reload', .5, .8, .05); hush(.7); },
  zap: (p, k = 1, q = .5) => { const s = out(p, .45 + .5 * q, 90, .15, 1); if (real('zap')) { lay(s, 'zap', 1, k); lay(s, 'zap', .6, 1.2 * k, .06); return; } for (let i = 0; i < 3; i++) noise(s, 'bandpass', rand(2600, 4600) * k, 1800, rand(.02, .05), 1, 3, i * rand(.03, .06), .001); tone(s, 118 * k, 96, .14, .35, 'sawtooth', 0, .002); },
  /** the bell at ringside: struck brass, partials that beat against each other. count: how many strokes */
  ringbell: (p, count = 1) => { const s = out(null, .85, 0, .55, 1.1); vr = 1; for (let i = 0; i < count; i++) { const t = i * .19, l = i === count - 1 ? 1 : .55; for (const [r, v, d] of BELL) { tone(s, 742 * r, 742 * r * .9985, d * l, v, 'sine', t, .001); tone(s, 742 * r * 1.0042, 742 * r * 1.003, d * l * .8, v * .6, 'sine', t, .001); } noise(s, 'highpass', 5200, 3000, .03, .9, .8, t, .001); lay(s, 'steelS', .5, 1.7, t); } },
  thunder: () => { const a = rand(6.28), d = rand(500, 1500), t = d / 1100, s = out({ x: camera.position.x + Math.sin(a) * d, y: 300, z: camera.position.z + Math.cos(a) * d }, .8, 900, 1, 1); lay(s, 'blast', 1, .42, t); lay(s, 'roar', .22, .36, t + .3); noise(s, 'lowpass', 700, 60, 3.2, 1.1, .7, t + .15, .25); },
  boot: () => { const s = out(null, .5, 0, .7, .9); [110, 165, 220, 330, 440].forEach((f, i) => bell(s, f, 2.4, .5, i * .22)); lay(s, 'groan', .5, .8, .1); tone(s, 40, 160, 1.6, .5, 'sawtooth', 0, .8); }, win: () => { const s = out(null, .5, 0, .9, .95); [330, 416, 495, 660, 831, 990].forEach((f, i) => bell(s, f, 3, .5, i * .13)); lay(s, 'bellL', .6, 1.22); }, lose: () => { const s = out(null, .55, 0, .9, .7); [196, 185, 147, 98].forEach((f, i) => bell(s, f, 3, .6, i * .3)); },
};
/** what each weapon adds to a blow, so that with eyes shut one still knows who struck */
const VOICE = {
  sun: (s, q) => { tone(s, 880, 220, .16, .4 * q, 'sawtooth', 0, .002); noise(s, 'bandpass', 2400, 600, .14, .5, 1.2); },
  bone: (s, q) => { lay(s, 'thud', .8, .7); lay(s, 'hitX', .35 + .3 * q, .75, .01); tone(s, 70, 30, .34, .9, 'sine', 0, .002); },
  dragon: s => { noise(s, 'highpass', 4200, 8200, .07, .8, .8, 0, .001); tone(s, 2093, 2060, .22, .12, 'sine', 0, .001); },
  king: (s, q) => { bell(s, 98, 1.1, .5 * q + .2); noise(s, 'bandpass', 1800, 300, .2, .8, 1.4); },
  flame: s => { for (let i = 0; i < 5; i++) noise(s, 'bandpass', 2600 - i * 180, 1400, .028, 1.1, 2.4, i * .034, .001); tone(s, 150, 120, .18, .5, 'sawtooth', 0, .002); },
  lion: s => { for (let i = 0; i < 3; i++) noise(s, 'highpass', 5200, 3000, .03, .9, .9, i * .018, .001); },
  moth: s => { lay(s, 'zap', .45, 1.4); },
  mount: (s, q) => { lay(s, 'expl', .45 + .3 * q, 1.2, .006); tone(s, 58, 22, .5, 1.3, 'sine', 0, .003); lay(s, 'stoneL', .6, .7, .05); },
  abyss: s => { lay(s, 'waterS', .9, .7, .01); noise(s, 'lowpass', 1800, 240, .26, 1.1, .8, 0, .004); },
  sakura: s => { noise(s, 'highpass', 6500, 9500, .05, .9, .7, 0, .001); },
  phoenix: s => { noise(s, 'bandpass', 500, 1700, .2, .9, .8, 0, .02); tone(s, 1400, 700, .1, .2, 'triangle', 0, .002); },
  asura: s => { lay(s, 'zap', .3, .8); tone(s, 196, 98, .16, .6, 'triangle', 0, .002); bell(s, 392, .6, .16); },
};
const BELL = [[1, .42, 2.4], [2.01, .3, 1.7], [2.76, .2, 1.1], [3.93, .14, .8], [5.42, .09, .4], [.5, .16, 2]];
/** one signature each, so an art can be recognised with eyes closed */
const ART = {
  sun: o => { tone(o, 55, 440, 1, .7, 'sawtooth', 0, .7); [220, 277, 330].forEach((f, i) => tone(o, f, f * 2, 1.1, .35, 'triangle', i * .12, .5)); },
  bone: o => { for (let i = 0; i < 9; i++) { const t = i * .09; tone(o, 340 - i * 22, 120, .07, .8, 'square', t); noise(o, 'bandpass', 1900 - i * 120, 700, .09, 1, 4, t); } bell(o, 41, 4, .9, .2); },
  dragon: o => { [1175, 1397, 1760, 2093].forEach((f, i) => { bell(o, f, 1.4, .5, i * .11); noise(o, 'bandpass', 2500 + i * 500, 7000, .2, .6, 2, i * .11, .02); }); },
  king: o => { tone(o, 220, 18, 2.4, 1.3, 'sawtooth', 0, .5); noise(o, 'bandpass', 2400, 60, 2, 1.2, 2, 0, .6); bell(o, 33, 6, 1.2, .5); tone(o, 311, 294, 2.2, .25, 'sine', 0, 1); },
  flame: o => { for (let i = 0; i < 3; i++) { noise(o, 'lowpass', 300, 2600, .5, 1.2, .8, i * .34, .16); tone(o, 80, 30, .5, 1.1, 'triangle', i * .34); } for (let i = 0; i < 16; i++) noise(o, 'highpass', 3500, 6000, .02, .7, 1, rand(1.5)); },
  moth: o => { for (let i = 0; i < 18; i++) tone(o, 1200 * 2 ** ([0, 3, 7, 10, 12][i % 5] / 12) * (i > 9 ? 2 : 1), 1500, .5, .16, 'sine', i * .05, .01); for (let i = 0; i < 14; i++) noise(o, 'bandpass', 3800, 5200, .035, .5, 3, i * .06, .01); },
  mount: o => { tone(o, 38, 24, 2.4, 1.6, 'triangle', 0, .5); for (let i = 0; i < 14; i++) noise(o, 'lowpass', rand(300, 1100), 60, rand(.2, .5), 1, 1, i * .13 + rand(.08)); },
  abyss: o => { noise(o, 'lowpass', 120, 1500, 1.8, 1.7, .8, 0, .9); noise(o, 'bandpass', 500, 2600, 1.2, .8, 1, .7, .5); tone(o, 130, 98, 2.6, .5, 'sine', 0, .8); tone(o, 196, 147, 2.4, .3, 'sine', .3, .8); },
  sakura: o => { noise(o, 'highpass', 5000, 9000, .14, 1); bell(o, 1568, 2.4, .6, .03); for (let i = 0; i < 9; i++) tone(o, [784, 880, 1047, 1175, 1319][i % 5], 700, .5, .14, 'triangle', .22 + i * .045); noise(o, 'bandpass', 700, 200, .4, 1.3, 1, .62); },
  phoenix: o => { tone(o, 900, 2300, .4, .5, 'sawtooth', 0, .05); tone(o, 2300, 1100, .8, .45, 'sawtooth', .4, .03); tone(o, 1350, 3400, .5, .2, 'triangle', .05, .1); noise(o, 'bandpass', 300, 1800, 1.4, 1.2, .8, .3, .4); },
  asura: o => { [98, 147, 196, 233, 294, 392].forEach((f, i) => { bell(o, f, 1.8, .5, i * .085); tone(o, 90, 40, .12, 1, 'triangle', i * .085); bell(o, f * 1.06, 1.4, .28, .51 + i * .085); }); },
  lion: o => { tone(o, 160, 48, 1.8, 1, 'sawtooth', 0, .12); tone(o, 243, 70, 1.6, .6, 'square', 0, .12); noise(o, 'bandpass', 900, 240, 1.7, 2, 1.4, 0, .1); for (let i = 0; i < 9; i++) tone(o, rand(2400, 4200), 1800, .18, .2, 'sine', .3 + i * .07); },
};
const LV = { moth: 2, phoenix: 1.8, dragon: 1.4, king: .6, mount: .65, lion: .65 }; S.art = (p, n) => { ART[n](out(p, .75 * (LV[n] || 1), 320, .6, .95)); hush(.7); };
/** play(name, where, size, force 0..1, material...). The same name twice within 30 ms is one event */
export function play(n, ...a) { if (!C) return; if (C.state !== 'running') { wait = [n, a, performance.now()]; return; } if (held && !UI.has(n)) return; const t = C.currentTime; if (t - (past[n]?.t ?? -9) < .03) return; vary(n).t = t; try { S[n](...a); } catch (e) { console.warn('sound', n, e); } }
const UI = new Set(['hov', 'open', 'shut', 'tap', 'tick', 'deny', 'ui', 'ok', 'pickup']);
/** once a frame: what is still ringing stays where it is in the world while the head turns */
let odd = 0; export function tickSound() { if (!C || C.state !== 'running' || (odd ^= 1)) return; const t = C.currentTime + .12; for (const s of strips) if (!s.flat && !s.gone && s.end > t) s.place(false); }

/** a loop that never ends, only fades: worn by the air or by something that moves */
export class Loop {
  constructor(n, own) { this.n = n; this.own = own; this.on = false; this.g = 0; }
  start() { const L = beds[this.n]; if (!L || !C || C.state !== 'running') return false; const b = bedBuf[this.n] ||= (() => { const x = C.createBuffer(L.length, L[0].length, BEDRATE); L.forEach((a, c) => x.copyToChannel(a, c)); return x; })(); this.src = C.createBufferSource(); this.src.buffer = b; this.src.loop = true; this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .3; this.lp.frequency.value = 800; this.vol = gainOf(0); this.pan = Pan(); this.src.connect(this.lp).connect(this.vol).connect(this.pan); this.pan.connect(this.own ? world : bedLP); if (this.own) { this.send = gainOf(0, verb.send); this.lp.connect(this.send); } this.src.start(C.currentTime, Math.random() * b.duration); return this.on = true; }
  /** level, brightness, speed, side. tau: how lazily it follows */
  set(g, cut = 2400, rate = 1, pan = 0, tau = .25, wet = 0) { if (!this.on && (g < .001 || !this.start())) return; if (g < .0005 && this.g < .0005) return; const t = C.currentTime; this.g = g; this.vol.gain.setTargetAtTime(g, t, tau); this.lp.frequency.setTargetAtTime(cut, t, tau); this.src.playbackRate.setTargetAtTime(rate, t, tau); this.pan.pan.setTargetAtTime(pan, t, tau); this.send?.gain.setTargetAtTime(wet * g * wetK, t, tau); }
  /** the same, for something at a place in the world */
  at(p, g, ref, cut, rate, tau = .08) { const P = camera.position, e = camera.matrixWorld.elements, dx = p.x - P.x, dy = p.y - P.y, dz = p.z - P.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), k = ref / Math.max(ref, d); this.set(g * k * k ** .3, 1 / (1 / cut + (1 + d / (115 * airK)) / 17000), rate, clamp((dx * e[0] + dz * e[2]) / Math.max(d, 1) * .85 * d / (d + 6), -.85, .85), tau, .3 / Math.sqrt(k)); }
}
const bedBuf = {};
// ---------- the crowd: ten thousand throats, worked out here. One short recording made of syllables, heard through four mouths (formants) that open as they get excited
const cw = { on: 0, base: 0, h: 0, tau: 2.4, f: null, g: null, cut: null, roar: 0 };
/** 觀眾音量總開關 */
export const CROWD = { level: .62, cheer: 1 };
function throats() {
  const R = 22050, n = R * 6, b = C.createBuffer(2, n, R); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let p0 = 0, p1 = 0, p2 = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p0 = .997 * p0 + w * .03; p1 = .963 * p1 + w * .08; p2 = .57 * p2 + w * .2; d[i] = (p0 * 1.6 + p1 + p2 * .5) * .32; }
    for (let k = 0; k < 520; k++) { /* one voice, one syllable: a rough buzz that rises or falls */ const L = R * rand(.1, .42) | 0, s = Math.random() * n | 0, f0 = (Math.random() < .3 ? rand(210, 390) : rand(105, 210)) / R, df = rand(-.35, .3) / L, v = rand(.02, .075); let ph = Math.random(); for (let i = 0; i < L; i++) { const u = i / L; ph += f0 * (1 + df * i); d[(s + i) % n] += (2 * (ph % 1) - 1 + (Math.random() - .5) * .9) * v * Math.sin(Math.PI * u) ** .7; } } } return b;
}
function crowdStart() {
  cw.on = 2; const src = C.createBufferSource(), src2 = C.createBufferSource(), b = throats(); src.buffer = src2.buffer = b; src.loop = src2.loop = true; src2.playbackRate.value = .87; cw.g = gainOf(0, bedB); cw.cut = C.createBiquadFilter(); cw.cut.type = 'lowpass'; cw.cut.frequency.value = 1500; cw.cut.connect(cw.g); const s2 = gainOf(.12, verb.send); cw.cut.connect(s2);
  cw.f = [[430, 1.1, 1.1], [820, 1.6, .85], [1350, 2, .3], [2700, 1.8, .1]].map(([f, Q, v]) => { const q = C.createBiquadFilter(), g = gainOf(v, cw.cut); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = Q; src.connect(q); src2.connect(q); q.connect(g); return { q, g, f, v }; }); src.start(0, rand(5)); src2.start(0, rand(5)); cw.src = src; cw.src2 = src2;
}
/** something happened that ten thousand people saw. k 0..1: how far it lifts them; it takes two to three and a half seconds to let go again */
export function cheer(k) { if (!C || C.state !== 'running' || !cw.base) return; k = clamp(k * CROWD.cheer, 0, 1.15); if (k > cw.h) cw.h = k; cw.tau = 1.1 + 1.25 * k; const t = C.currentTime; if (k < .5 || t - cw.roar < 1.1) return; cw.roar = t; if (real('chr')) { lay(out(null, .42 * k * CROWD.level, 0, .35, .9), 'chr', 1, .94); return; } /* single voices over the top of it: whoops that climb, and hands */ const s = out(null, .16 * k * CROWD.level, 0, .7, 1); for (let i = 0; i < 4 + 4 * k; i++) { const f = rand(240, 520), a = rand(.5); tone(s, f, f * rand(1.25, 1.7), rand(.3, .7), .22, 'sawtooth', a, .08); } for (let i = 0; i < 9 * k; i++) noise(s, 'bandpass', rand(1100, 1900), 900, .035, .8, 1.4, .2 + rand(1.2), .002); }
/** called with the rest of the bed, some twenty times a second. base: how full the house is, 0 = nobody */
export function crowdStep(dt, base) {
  if (!C || C.state !== 'running') return; cw.base = base; if (!cw.on) { if (base > 0) { cw.on = 1; setTimeout(() => C && crowdStart(), 0); } return; } if (cw.on < 2) return; cw.h = Math.max(0, cw.h - dt / cw.tau * (.35 + .65 * cw.h)); if (cw.h < .004) cw.h = 0;
  const h = cw.h, t = C.currentTime, on = base > 0 ? 1 : 0, up = h > .3 ? .05 : .22; cw.g.gain.setTargetAtTime(on * CROWD.level * (.2 * base + 1.05 * h ** 1.15), t, up); cw.cut.frequency.setTargetAtTime(1100 + 900 * base + 4300 * h, t, up); const q = cw.f; for (let i = 0; i < 4; i++) { q[i].g.gain.setTargetAtTime(q[i].v * (1 + h * [.1, .7, 2.4, 6][i]), t, up); q[i].q.frequency.setTargetAtTime(q[i].f * (1 + .22 * h), t, .12); } cw.src.playbackRate.setTargetAtTime(1 + .16 * h, t, .15);
}
// ---------- music: drums, low strings and a bell line; layers follow the action
export const music = { mode: 'menu', heat: 0 }; let next = 0, st = 0;
const SC = { menu: [[0, 3, 7, 10], 60, 46.25], climb: [[0, 3, 7, 8], 104, 43.65], soul: [[0, 1, 6, 7], 84, 41.2], duel: [[0, 3, 5, 7], 132, 49], end: [[0, 4, 7, 9], 70, 46.25] }, LINE = [0, 7, 12, 15, 14, 12, 7, 10, 8, 7, 3, 5, 3, 2, 0, -5];
function m(type, f, t, d, v, cut = 900) { const o = C.createOscillator(), g = C.createGain(), l = C.createBiquadFilter(); o.type = type; o.frequency.value = f; o.detune.value = rand(-7, 7); l.type = 'lowpass'; l.frequency.value = cut; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.4, d * .25)); g.gain.linearRampToValueAtTime(.0001, t + d); o.connect(l).connect(g); g.connect(mus); g.connect(verb.mus); o.start(t); o.stop(t + d + .05); }
/** a drum is a skin: struck harder it is brighter as well as louder, and no two strokes match */
function dr(t, f, d, v, n) { const b = take('taiko'); if (!b) return; const x = C.createBufferSource(), l = C.createBiquadFilter(), g = gainOf(v * rand(.8, 1.1) * 1.25, mus); l.type = 'lowpass'; l.frequency.value = (500 + 5200 * v ** 1.2) * rand(.8, 1.25); x.buffer = b; x.playbackRate.value = f / 88 * rand(.95, 1.05); x.connect(l).connect(g); g.connect(verb.mus); x.start(t + rand(.006)); }
/** an amplifier driven too hard: two saws a fifth apart into a curve, a cabinet behind it, palm on the strings */
let amp; function chug(f, t, d, v, open) { if (!amp) { const w = C.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 7; cv[i] = Math.tanh(x + .25 * x * x * (x > 0 ? .12 : -.05)); } w.curve = cv; const hp = C.createBiquadFilter(), lp = C.createBiquadFilter(), pk = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85; lp.type = 'lowpass'; lp.frequency.value = 3400; pk.type = 'peaking'; pk.frequency.value = 720; pk.gain.value = -5; w.connect(hp).connect(pk).connect(lp).connect(gainOf(.105, mus)); amp = w; }
  const g = C.createGain(), l = C.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(open ? 2600 : 1300, t); l.frequency.exponentialRampToValueAtTime(open ? 1500 : 260, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + d); l.connect(g).connect(amp); for (const r of [1, 1.4983, 2.004]) { const o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * r; o.detune.value = rand(-6, 6); o.connect(l); o.start(t); o.stop(t + d + .02); } }
/** the steel side of the kit: a snare and a hat out of the same hiss the rest of the desk uses */
function hat(t, d, v, f = 7000) { if (!hiss) return; const x = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); x.buffer = hiss; q.type = 'highpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); x.connect(q).connect(g).connect(mus); x.start(t, rand(1.5)); x.stop(t + d + .02); }
const RIFF = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 2, 0, 3];
function loop() {
  if (C.state === 'running' && !window.__noMusic) { const t0 = now(); if (next < t0) next = t0 + .1; while (next < t0 + .4) {
    const [ch, bpm, root] = SC[music.mode], sp = 60 / bpm / 4, i = st % 16, bar = st / 16 | 0, h = music.heat, semi = [0, 0, -4, -2, 3, -2, -4, -5][bar % 8], f = root * 2 ** (semi / 12), n = next;
    if (i === 0) { ch.forEach((c, k) => m('sawtooth', f * 2 * 2 ** (c / 12), n, sp * 17, .035 + h * .02, 380 + h * 900 + k * 60)); m('triangle', f, n, sp * 16, .2, 300); if (bar % 2 === 0) [1, 2.01, 2.4, 3.02].forEach((r, k) => m('sine', f * 4 * r, n, 3, .05 / (k + 1), 5000)); }
    if (music.mode !== 'menu' && music.mode !== 'end') { if (i % 2 === 0 && h > .15) m('sawtooth', f * (i % 8 === 6 ? 1.5 : 1), n, sp * 1.7, .1 + h * .07, 260 + h * 700); if ([0, 6, 10].includes(i)) dr(n, 88, .5, .35 + h * .5); if (h > .3 && [3, 7, 11, 14, 15].includes(i)) dr(n, 190, .16, .1 + h * .16, 1800); if (h > .55 && i % 4 === 0) dr(n, 130, .3, .3, 900);
      if (music.mode === 'duel') { const r = RIFF[i], hot = h > .9; if (r && (h > .4)) chug(f * 2 * (r === 2 ? 1.335 : r === 3 ? 1.26 : 1), n, sp * (r > 1 ? 1.9 : hot ? .85 : 1.2), .3 + .4 * h, r > 1 || i === 0); if (i % 8 === 4) { dr(n, 240, .2, .34 + h * .25, 2600); hat(n, .16, .12 + .1 * h, 1800); } if (i % 2 === 0 || hot) hat(n, i % 4 === 2 ? .07 : .03, .03 + .045 * h); if (hot && i % 2 === 1 && bar % 2) dr(n, 80, .3, .4); } }
    if (i % 4 === 0 && (h > .5 || music.mode === 'menu' || music.mode === 'end') && (bar % 4 > 0)) { const x = f * 8 * 2 ** (LINE[(st / 4 | 0) % 16] / 12); m('sine', x, n, sp * 7, .05, 6000); m('triangle', x * .5, n, sp * 5, .04, 2200); }
    next += sp; st++; } }
  setTimeout(loop, 90);
}
