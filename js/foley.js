// The sound library: every recording in the game is worked out here from what the thing is made of. No audio files, no AudioContext: plain arrays.
export const SR = 32000;
const TAU = Math.PI * 2, R = Math.random, rnd = (a, b) => a + (b - a) * R(), sec = s => new Float32Array(Math.ceil(s * SR));

// ---------- building blocks
/** a biquad whose centre may glide from f0 to f1 (in octaves). wrap: the array is a ring, run round once before writing, so its end flows into its start */
export function filt(x, type, f0, Q = .707, f1 = f0, wrap = false, sr = SR) {
  const N = x.length; let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const set = f => { const w = TAU * Math.min(f, sr * .47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al; a1 = -2 * c / a0; a2 = (1 - al) / a0; if (type === 'lp') { b1 = (1 - c) / a0; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c) / a0; b0 = b2 = -b1 / 2; } else { b0 = al / a0; b1 = 0; b2 = -b0; } };
  set(f0); for (let pass = wrap ? 0 : 1; pass < 2; pass++) for (let i = 0; i < N; i++) { if (f1 !== f0 && !(i & 63)) set(f0 * (f1 / f0) ** (i / N)); const s = x[i], y = b0 * s + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = s; y2 = y1; y1 = y; if (pass) x[i] = y; }
  return x;
}
const white = n => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = R() * 2 - 1; return x; };
const mix = (o, x, k = 1, t = 0) => { const s = t * SR | 0, n = Math.min(x.length, o.length - s); for (let i = 0; i < n; i++) o[s + i] += x[i] * k; return o; };
/** one resonance dying away: begins at a zero crossing, so it cannot click */
function ring(o, t, f, a, tau) {
  if (f > SR * .45 || f < 18) return; const w = TAU * f / SR, r = Math.exp(-1 / (tau * SR)), c = 2 * Math.cos(w) * r, q = r * r, s = Math.max(0, t * SR | 0), e = Math.min(o.length, s + tau * SR * 9 | 0); let y1 = 0, y2 = -a * Math.sin(w) / r;
  for (let i = s; i < e; i++) { const y = c * y1 - q * y2; o[i] += y1; y2 = y1; y1 = y; }
}
/** a burst of filtered noise: rises in a (s), falls to a thousandth in d (s) */
function burst(o, t, type, f0, f1, d, k, Q = .8, a = .001) { const n = (a + d) * SR | 0, x = filt(white(n), type, f0, Q, f1), A = a * SR, D = d * SR; for (let i = 0; i < n; i++) x[i] *= i < A ? i / A : Math.exp(-6.9 * (i - A) / D); return mix(o, x, k, t); }
/** bend loud peaks over instead of cutting them; the harmonics this makes are what a phone speaker can still play of a very low note */
const drive = (x, k, bias = 0) => { const z = Math.tanh(bias * k), n = 1 / Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = (Math.tanh((x[i] + bias) * k) - z) * n; return x; };
function seal(x, peak = .9, tail = .03) { let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); const k = peak / (m || 1), a = SR * .0004, n = x.length, z = Math.min(n * .5, tail * SR); for (let i = 0; i < n; i++) { let g = k; if (i < a) g *= i / a; if (i > n - z) { const q = (n - 1 - i) / z; g *= q * q * (3 - 2 * q); } x[i] *= g; } return x; }

// ---------- matter
// tan: internal friction. A mode at f dies in 1 / (pi f tan) seconds: metal hardly loses anything, wood swallows its own ring.
// hold: loss through whatever it is fixed to (1/s). ms: how long two bodies stay in contact, which sets how many high modes wake. dust: noise of the surface breaking
const plate = (k, n) => { const L = []; for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) L.push(i * i + (j * k) ** 2); L.sort((a, b) => a - b); return L.slice(0, n).map(v => v / L[0]); };
const BAR = [1, 2.76, 5.4, 8.93, 13.34], BOX = [1, 1.42, 1.93, 2.76, 3.4, 4.3, 5.4, 6.6, 8.93, 11];
const MATTER = {
  bronze: { r: plate(.71, 26), tan: .0034, hold: 1.6, ms: .35, tilt: .42, dust: .16, df: 5200 },
  steel: { r: [...BAR, 1.51, 3.63, 4.12, 6.9, 7.7, 10.4], tan: .0016, hold: 1.2, ms: .16, tilt: .1, dust: .2, df: 7000 },
  wood: { r: BOX, tan: .021, hold: 9, ms: 1, tilt: .75, dust: .3, df: 1500 },
  bone: { r: [1, 2.2, 2.76, 4.1, 5.4, 7.2, 8.93], tan: .0105, hold: 5, ms: .5, tilt: .4, dust: .3, df: 2700 },
  stone: { r: plate(1.31, 18), tan: .03, hold: 24, ms: .7, tilt: .3, dust: .85, df: 1900 },
  jade: { r: [1, 2.32, 2.76, 4.25, 5.4, 6.63], tan: .0024, hold: 5, ms: .25, tilt: .8, dust: .04, df: 5000 },
};
/** strike a body of the given matter whose lowest mode is f */
function strike(o, t, name, f, k = 1, z = {}) {
  const M = MATTER[name], ms = (z.ms || M.ms) / 1000 * (z.slow || 1);
  for (let i = 0; i < M.r.length; i++) { const g = f * M.r[i] * rnd(.985, 1.015), u = 2 * g * ms, c = Math.abs(1 - u * u) < .02 ? .785 : Math.abs(Math.cos(Math.PI * g * ms) / (1 - u * u)); ring(o, t, g, k * c * M.r[i] ** -M.tilt * rnd(.45, 1) * .5 * (R() < .5 ? -1 : 1), (z.long || 1) / (Math.PI * g * M.tan + M.hold * (z.hold ?? 1))); }
  if (M.dust && z.dust !== 0) burst(o, t, 'bp', M.df * rnd(.8, 1.25), M.df * .6, (z.dd || .03) * (name === 'stone' ? 2 : 1), k * M.dust * (z.dust || 1) * 2, .7, .0006); return o;
}
/** many small events strewn over time; b > 1 crowds them to the start */
const strew = (n, d, b, f) => { for (let i = 0; i < n; i++) { const q = R() ** b; f(q * d, 1 - q, i); } };
/** the low body of something enormous landing: the pitch falls as the ground gives way */
function weight(o, t, f0, f1, d, k, dr = 2.4) { const n = d * SR | 0, x = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const q = i / n; p += TAU * (f1 + (f0 - f1) * Math.exp(-q * 9)) / SR; x[i] = Math.sin(p) * Math.min(1, i / (SR * .003)) * Math.exp(-5.2 * q) * (1 - q); } drive(x, dr, .16); return mix(o, x, k, t); }
/** air closing under water: a sine that climbs while it dies. f in Hz, up: how strongly the pitch climbs */
function bubble(o, t, f, k, up = .1) { const d = .13 * f + .0072 * f ** 1.5, n = Math.min(o.length - (t * SR | 0), 6 / d * SR | 0), s = t * SR | 0; let p = 0; for (let i = 0; i < n; i++) { const u = i / SR; p += TAU * f * (1 + up * d * u) / SR; o[s + i] += Math.sin(p) * Math.exp(-d * u) * k; } }
/** pops of a crushed crust: each a tiny resonant crack */
const crunch = (o, t, n, d, lo, hi, k, b = 1.3) => strew(n, d, b, (u, q) => ring(o, t + u, lo * (hi / lo) ** R(), k * (.15 + R() ** 3) * (.4 + q), rnd(.0007, .003)));
const slow = (n, hz) => { const m = Math.ceil(n / SR * hz) + 3, v = Array.from({ length: m }, R), o = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i / SR * hz, j = u | 0, f = u - j, s = f * f * (3 - 2 * f); o[i] = v[j] + (v[j + 1] - v[j]) * s; } return o; };
/** cloth has no note at all: soft noise, opened and shut by its folds */
function cloth(o, t, d, k, f, hz) { const n = d * SR | 0, x = filt(filt(white(n), 'bp', f, .5, f * .7), 'lp', f * 2.4), m = slow(n, hz); for (let i = 0; i < n; i++) { const q = i / n; x[i] *= m[i] ** 2.2 * Math.sin(Math.PI * q ** .55) ** 1.4; } return mix(o, x, k * 5, t); }
/** stick and slip: a joint that has not moved for three thousand years */
function groan(o, name, f, d, k, h0, h1) { let t = .02; const c = rnd(.35, .65); while (t < d - .3) { const q = t / d, e = Math.sin(Math.PI * q) ** .8, hz = h0 + (h1 - h0) * (1 - Math.abs(q - c) * 1.8); strike(o, t, name, f * (1 + .16 * Math.sin(q * 5)), k * e * rnd(.5, 1), { ms: 1.1, dust: .3, dd: .012, hold: 6 }); t += rnd(.7, 1.35) / Math.max(5, hz); } }
function voice(o, d, f, k, z) {
  const n = d * SR | 0, x = new Float32Array(n), j = slow(n, 17), g = slow(n, 5), A = z.a; let p = 0, p2 = 0; const w = white(n);
  for (let i = 0; i < n; i++) { const q = i / n, e = q < A ? (q / A) ** 1.4 : ((1 - q) / (1 - A)) ** 1.5, F = f * (z.p0 + (1 - z.p0) * Math.min(1, q / A)) * (1 - z.fall * Math.max(0, q - A)) * (1 + .1 * (j[i] - .5)); p += F / SR; p2 += F * .5 / SR; const s = 1 - 2 * (p - Math.floor(p)), u = 1 - 2 * (p2 - Math.floor(p2)), am = .55 + .45 * Math.sin(TAU * p2 + g[i] * 6); x[i] = (s * .55 + u * .4 + w[i] * (.3 + .5 * g[i]) * (1 - (p % 1))) * am * e; }
  const dry = Float32Array.from(x), out = new Float32Array(n); for (const [F, G, Q, K] of z.fm) { const y = filt(Float32Array.from(dry), 'bp', F, Q, G); mix(out, y, K); } mix(out, filt(dry, 'lp', 240), .22); filt(out, 'hp', z.hp || 95); drive(out, 3, .12);
  // the throat is a bronze hull, and it rings along
  const h = new Float32Array(n); for (const r of [1, 1.51, 2.17, 3.02, 4.4, 5.9]) mix(h, filt(Float32Array.from(out), 'bp', 118 * r * rnd(.97, 1.03), 26), .9 / r ** .3); mix(out, h, .55); return mix(o, out, k);
}
const BELL = [[.5, .5, 1.3], [1, .8, 1], [1.183, .45, .8], [1.506, .3, .7], [2, .5, .6], [2.514, .22, .4], [2.662, .18, .35], [3.011, .16, .25], [4.166, .1, .15], [5.43, .06, .1]];
/** a cast bell: every partial is really two, a hair apart, and beats slowly */
function bell(o, f, d, soft) { for (const [r, A, l] of BELL) { const a = soft ? A : A * r ** 1.1; /* a deep bell is known by what rings above it */ for (const s of [-1, 1]) ring(o, 0, f * r * (1 + s * rnd(.0004, .0016)), a * .5 * (s > 0 ? 1 : rnd(.4, .9)), d * l / 6.9); } burst(o, 0, 'bp', Math.min(9000, f * 6), f * 4, soft ? .04 : .07, soft ? .15 : .45, 1); return o; }
const taps = (o, name, n, d, b, f0, f1, k, z) => strew(n, d, b, (u, q) => strike(o, u, name, f0 * (f1 / f0) ** R(), k * (.15 + .85 * R() ** 2) * (.3 + q), z));

// ---------- the library: [how many takes, seconds, recipe]
const SET = {
  // the pilot's own size
  bronzeS: [5, .75, o => strike(o, 0, 'bronze', rnd(330, 420), 1, { hold: 5 })], steelS: [5, .7, o => strike(o, 0, 'steel', rnd(820, 1050), 1, { hold: 6 })], woodS: [5, .3, o => { strike(o, 0, 'wood', rnd(210, 280), 1); strike(o, rnd(.004, .012), 'wood', rnd(420, 520), .35); }],
  boneS: [5, .4, o => strike(o, 0, 'bone', rnd(420, 540), 1)], stoneS: [5, .3, o => { strike(o, 0, 'stone', rnd(260, 340), 1); crunch(o, .004, 14, .1, 1500, 5000, .3); }],
  snowS: [6, .34, o => { for (const [t, d, k] of [[0, .1, .7], [.085, .17, 1]]) { crunch(o, t, 95, d, 700, 4200, .16 * k, 1.1); burst(o, t, 'bp', 1500, 900, d, .5 * k, .6, .018); } burst(o, 0, 'lp', 260, 120, .1, 1.1, .7, .004); }],
  waterS: [6, .6, o => { burst(o, 0, 'bp', 1300, 480, .2, .9, .6, .006); burst(o, .01, 'lp', 340, 150, .09, 1, .7, .004); strew(17, .4, 1.7, (u, q) => bubble(o, .012 + u, rnd(420, 2100), .32 * (.3 + q) * R(), .13)); }],
  soilS: [5, .24, o => { burst(o, 0, 'lp', 620, 180, .1, 2.2, .7, .003); burst(o, .02, 'bp', 1900, 1100, .13, .35, .6, .02); crunch(o, 0, 18, .13, 900, 2600, .12); }],
  clothS: [6, .42, o => cloth(o, 0, .4, 1, rnd(850, 1150), rnd(24, 36))], clothL: [4, 1.1, o => { cloth(o, 0, 1.05, 1, rnd(420, 560), rnd(9, 14)); burst(o, .05, 'lp', 260, 110, .3, .8, .7, .06); }],
  // the size of a mountain
  bronzeL: [5, 3.2, o => { strike(o, 0, 'bronze', rnd(76, 94), .55, { slow: 1.7, dd: .1, dust: 1.6, long: 1.2 }); strike(o, rnd(.004, .014), 'bronze', rnd(168, 214), 1, { slow: 1.1 }); strike(o, rnd(.01, .03), 'bronze', rnd(330, 420), .45, { hold: 2 }); filt(o, 'hp', 85); drive(o, 1.7); }],
  steelL: [5, 2.6, o => { strike(o, 0, 'steel', rnd(265, 340), 1, { slow: 1.5, dd: .07 }); strike(o, .003, 'steel', rnd(410, 520), .55); burst(o, 0, 'bp', 2600, 5200, .16, .35, 1.2, .004); }],
  woodL: [4, 2, o => { strike(o, 0, 'wood', rnd(86, 118), 1.1, { slow: 1.6 }); burst(o, 0, 'lp', 1000, 190, .35, 1.4); filt(o, 'hp', 70); taps(o, 'wood', 34, 1.35, 1.7, 150, 900, .75, { dust: 1.6, dd: .018 }); crunch(o, .01, 110, .9, 900, 3600, .3, 1.8); }],
  boneL: [4, 1.6, o => { strike(o, 0, 'bone', rnd(118, 150), .8, { slow: 1.4, dust: 1.6, dd: .06 }); strike(o, .012, 'bone', rnd(290, 360), 1); taps(o, 'bone', 12, .7, 1.8, 420, 1300, .45); drive(o, 1.4); }],
  stoneL: [5, 2.4, o => { strike(o, 0, 'stone', rnd(120, 160), 1.5, { slow: 2, dd: .16, dust: .5 }); burst(o, 0, 'lp', 1100, 150, .6, 2.6); taps(o, 'stone', 46, 1.9, 1.9, 150, 760, .6, { dd: .02, dust: .45 }); crunch(o, 0, 60, 1.5, 420, 1900, .2, 1.6); filt(o, 'lp', 3400); }],
  tileL: [4, 1.9, o => taps(o, 'jade', 42, 1.5, 1.5, 620, 2300, .4, { dust: 12, hold: 5, dd: .014 })],
  waterL: [5, 2.6, o => { burst(o, 0, 'lp', 1500, 260, .55, 1.7, .7, .012); burst(o, .12, 'bp', 900, 1900, 1.1, .5, .5, .16); strew(120, 1.9, 1.5, (u, q) => bubble(o, .03 + u, 150 * 11 ** R(), .3 * R() ** 2 * (.3 + q), .12)); }],
  snowL: [4, 1.3, o => { burst(o, 0, 'lp', 700, 130, .5, 2, .7, .012); crunch(o, 0, 420, .7, 420, 3000, .2, 1.4); burst(o, .02, 'bp', 1300, 700, .6, .6, .5, .04); }],
  soilL: [4, 1.5, o => { burst(o, 0, 'lp', 760, 90, .7, 2.1, .7, .006); taps(o, 'stone', 16, .9, 1.7, 240, 900, .28, { dd: .015 }); crunch(o, 0, 90, .9, 500, 2200, .2); }],
  thud: [5, 1.5, o => { weight(o, 0, rnd(96, 112), rnd(36, 42), 1.2, .62, 4.2); burst(o, 0, 'lp', 900, 170, .34, 2.6, .8, .002); for (const f of [126, 181, 243, 322, 407, 530]) ring(o, .002, f * rnd(.94, 1.06), .42, rnd(.05, .12)); filt(o, 'hp', 42); drive(o, 1.5); }],
  taiko: [5, .9, o => { const f = rnd(84, 90); for (const [r, a] of [[1, 1], [1.59, .55], [2.14, .4], [2.3, .28], [2.65, .22], [2.92, .18], [3.5, .1]]) ring(o, 0, f * r, a * r ** .6, .24 / r ** .6); burst(o, 0, 'bp', 700, 380, .05, 2.6, .8); drive(o, 2.4, .15); filt(o, 'hp', 50); }],
  groan: [5, 1.9, o => { groan(o, 'bronze', rnd(120, 175), 1.8, .5, rnd(12, 18), rnd(38, 60)); filt(o, 'lp', 2600); }], timber: [4, 1.5, o => groan(o, 'wood', rnd(230, 330), 1.4, .7, rnd(14, 20), rnd(45, 70))],
  // beasts and machines
  roar: [4, 3.3, o => voice(o, 3.2, rnd(80, 92), 1, { a: .2, p0: .62, fall: .55, fm: [[250, 340, 3, 1.3], [540, 780, 3.5, 2.2], [1150, 980, 4, 1.8], [2300, 1800, 3, .7]] })],
  growl: [4, 1.7, o => voice(o, 1.6, rnd(56, 66), 1, { a: .3, p0: .8, fall: .3, hp: 80, fm: [[190, 240, 3, 1], [420, 360, 3.5, 2], [900, 700, 4, 1.2]] })],
  blast: [4, 2.8, o => { const n = o.length, x = filt(white(n), 'lp', 7000, .7, 70); for (let i = 0; i < n; i++) x[i] *= Math.min(1, i / 60) * Math.exp(-4.4 * i / n); drive(x, 3.2); mix(o, x); weight(o, 0, 120, 36, 1.2, .9, 3); strew(80, 2, 1.8, (u, q) => burst(o, .05 + u, 'bp', rnd(500, 2600), 400, rnd(.006, .03), .3 * R() * q, 1.2)); }],
  shot: [5, .42, o => { burst(o, 0, 'bp', 3000, 900, .045, 1.5, .6, .0005); burst(o, .002, 'lp', 900, 200, .16, 1.3); weight(o, 0, 330, 95, .16, .75, 2); strike(o, .012, 'steel', rnd(1300, 1600), .1, { hold: 14, dust: 0 }); }],
  scatter: [4, .8, o => { burst(o, 0, 'lp', 5200, 260, .4, 1.6, .7, .0006); weight(o, 0, 210, 52, .4, 1.2, 3); burst(o, 0, 'bp', 760, 420, .2, 3.4, .7, .001); strike(o, .02, 'bronze', rnd(480, 600), .2, { hold: 9 }); filt(o, 'hp', 70); drive(o, 1.7); }],
  launch: [4, 1.1, o => { burst(o, 0, 'bp', 480, 1500, .9, 1.6, .5, .05); weight(o, 0, 170, 60, .3, .8); cloth(o, .05, .9, .3, 620, 40); }],
  spark: [5, .4, o => { const n = o.length; let p = 0; const f = rnd(820, 980), m = rnd(1.4, 1.52); for (let i = 0; i < n; i++) { const q = i / n, F = f * (.2 + .8 * Math.exp(-q * 7)); p += TAU * F / SR; o[i] += Math.sin(p + 2.2 * Math.exp(-q * 9) * Math.sin(p * m)) * Math.exp(-6 * q) * Math.min(1, i / 40); } burst(o, 0, 'bp', 2100, 700, .12, .5, .8, .001); }],
  hook: [4, .6, o => { cloth(o, 0, .5, .5, 1500, 60); let t = 0; while (t < .42) { strike(o, t, 'steel', rnd(1500, 1900), .22 * (1 - t), { hold: 26, dust: 1.5, dd: .006 }); t += rnd(.017, .024); } burst(o, 0, 'bp', 700, 2300, .3, .7, 1.2, .015); }],
  reload: [4, .62, o => { strike(o, 0, 'steel', rnd(900, 1050), .6, { hold: 12 }); burst(o, .05, 'bp', 1500, 2400, .13, .22, 1, .03); strike(o, .235, 'bronze', rnd(480, 560), .9, { hold: 14 }); strike(o, .29, 'steel', rnd(1200, 1400), .5, { hold: 14 }); }],
  // signals
  bellL: [2, 6.5, o => bell(o, 90, 6, false)], bellH: [3, 3, o => bell(o, 780, 2.6, true)], windbell: [4, 2.4, o => { for (const [r, a] of [[1, 1], [2.76, .5], [5.4, .2]]) for (const s of [-1, 1]) ring(o, 0, 1480 * r * rnd(.99, 1.01) * (1 + s * .0011), a * .5, .55 / r ** .7); burst(o, 0, 'bp', 4200, 3000, .012, .18); }],
  jade: [5, .4, o => strike(o, 0, 'jade', rnd(1180, 1260), 1, { dust: 1 })], knock: [6, .12, o => { strike(o, 0, 'wood', rnd(560, 640), 1, { hold: 3, dd: .008 }); ring(o, 0, 190, .5, .012); }],
};
/** beds: rings of stereo noise with no seam. Their lengths share no common multiple, so what they add up to never comes round again */
const SRB = 24000, bed = (s, f) => { const n = s * SRB | 0; return [f(n), f(n)]; };
const pink = n => { const x = white(n), o = new Float32Array(n); let a = 0, b = 0, c = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const w = x[i]; a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; c = .57 * c + w * 1.0526913; if (p) o[i] = (a + b + c + w * .1848) * .2; } return o; };
const Lp = (x, f, q) => filt(x, 'lp', f, q, f, true, SRB), Bp = (x, f, q) => filt(x, 'bp', f, q, f, true, SRB), Hp = (x, f) => filt(x, 'hp', f, .7, f, true, SRB), level = x => { let e = 0; for (const v of x) e += v * v; const k = .16 / Math.sqrt(e / x.length); for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
/** a slow random swell that also closes on itself */
const swell = (n, hz, p) => { const m = Math.max(3, Math.round(n / SRB * hz)), v = Array.from({ length: m }, R), o = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i / n * m, j = u | 0, f = u - j, s = f * f * (3 - 2 * f); o[i] = (v[j] + (v[(j + 1) % m] - v[j]) * s) ** p; } return o; }, times = (x, m, a = 0) => { for (let i = 0; i < x.length; i++) x[i] *= a + (1 - a) * m[i]; return x; };
const ringAt = (o, i, f, a, tau, up = 0) => { const N = o.length, n = tau * 7 * SRB | 0; let p = 0; for (let k = 0; k < n; k++) { p += TAU * f * (1 + up * k / SRB) / SRB; o[(i + k) % N] += Math.sin(p) * a * Math.exp(-k / (tau * SRB)); } };
const BED = {
  air: [9.7, n => Lp(Lp(Hp(Hp(pink(n), 90), 70), 520), 900)], wind: [13.1, n => times(Lp(Hp(pink(n), 90), 3200), swell(n, 1.7, 1), .55)],
  lake: [11.3, n => { const o = times(Bp(pink(n), 520, .5), swell(n, .9, 2.6), .12); for (let i = 0; i < 70; i++) { const f = rnd(260, 1100); ringAt(o, R() * n | 0, f, .05 * R() ** 2, 1 / (.13 * f), f * .012); } return Lp(o, 2400); }],
  hush: [8.9, n => Lp(times(Bp(pink(n), 1500, .4), swell(n, 2.3, 1.8), .3), 2600)],
  // loops worn by moving things
  engine: [5.3, n => { const o = Lp(Hp(Hp(pink(n), 90), 70), 520); const q = Math.round(27 * n / SRB); for (let i = 0; i < n; i++) { const u = i / n * q, s = u - Math.floor(u); o[i] = o[i] * (.7 + .5 * (1 - s) ** 2) + .1 * Math.sin(TAU * u * 2) + .12 * (1 - s) ** 6 * Math.sin(TAU * u * 9); } return Lp(o, 900); }],
};
/** the space itself. valley: hard cliffs far off answer one by one, then a long dark tail. */
export function space(kind, sr) {
  const v = kind === 'valley', T = v ? 3.4 : 1.7, n = T * sr | 0, out = [0, 1].map(() => new Float32Array(n)), bands = v ? [[160, 3], [520, 2.5], [1500, 1.6], [4200, .7]] : [[180, 1.5], [600, 1.25], [1700, .85], [4800, .4]];
  for (const o of out) for (const [f, t] of bands) { const x = filt(white(n), 'bp', f, .55, f, false, sr), s = (v ? .055 : .009) * sr, up = (v ? .16 : .012) * sr; for (let i = s | 0; i < n; i++) o[i] += x[i] * Math.min(1, (i - s) / up) * Math.exp(-6.9 * i / sr / t) * (1 - i / n) * (v ? .5 : .8); }
  if (v) for (const [t, p, k, f] of [[.11, .25, .9, 3800], [.17, .85, .75, 3200], [.26, .1, .7, 2500], [.34, .7, .55, 2100], [.47, .35, .5, 1600], [.63, .9, .36, 1300], [.82, .2, .28, 950], [1.08, .6, .2, 700]]) { const m = .03 * sr | 0, x = filt(white(m), 'lp', f, .7, f, false, sr); for (let i = 0; i < m; i++) { const e = Math.sin(Math.PI * i / m) * k * 3; out[0][(t * sr | 0) + i] += x[i] * e * Math.cos(p * 1.57); out[1][(t * sr | 0) + i] += x[i] * e * Math.sin(p * 1.57); } }
  else for (let q = 0; q < 26; q++) { const f = 95 * 15 ** R(), a = .05 / (f / 95) ** .3, p = R() * 1.57, t = rnd(.12, .34), ph = R() * TAU; for (let i = 0; i < n; i++) { const s = Math.sin(TAU * f * i / sr + ph) * a * Math.exp(-i / sr / t) * Math.min(1, i / (sr * .01)); out[0][i] += s * Math.cos(p); out[1][i] += s * Math.sin(p); } }
  let e = 0; for (const o of out) for (const x of o) e += x * x; const k = 1 / Math.sqrt(e / 2); for (const o of out) for (let i = 0; i < n; i++) o[i] *= k; return out;
}
export const lib = {}, beds = {}, spaces = {}; export const BEDRATE = SRB;
/** everything there is to work out, one recording at a time, so that the page never waits for more than a few milliseconds */
export function* bake() {
  for (const k of ['knock', 'jade', ...Object.keys(SET)]) { if (k in lib) continue; const [n, s, f] = SET[k], L = []; for (let i = 0; i < n; i++) { const o = sec(s); f(o); L.push(seal(o)); yield; } lib[k] = L; }
  for (const k in BED) { if (k in beds) continue; const [s, f] = BED[k], n = s * SRB | 0, c = [level(f(n))]; yield; if (k !== 'engine') c.push(level(f(n))); beds[k] = c; yield; }
  for (const k of ['valley']) if (!(k in spaces)) { spaces[k] = space(k, 48000); yield; }
}
// loaded as a worker this file does the work off the page's own thread and hands the finished arrays over
if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage) {
  const got = new Set(); for (const _ of bake()) flush(); flush(); self.postMessage({ end: 1 });
  function flush() { for (const [kind, M] of [['lib', lib], ['beds', beds], ['spaces', spaces]]) for (const k in M) if (!got.has(kind + k)) { got.add(kind + k); self.postMessage({ kind, k, L: M[k] }, M[k].map(a => a.buffer)); } }
}
