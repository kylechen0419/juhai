// Movements taken from people: how hips drop, feet land and shoulders follow, recorded and carried over to the machines.
// Swords: Universal Animation Library by Quaternius (CC0). Punches and kicks: Open Motion Project, ACCAD / The Ohio State University (CC BY 3.0). See assets/CREDITS.md
// assets/takes.bin holds, thirty times a second, 39 numbers: eight joints x three angles, the hips [aside, height, ahead], then for each foot
// [aside, ahead, up, in the air as a kick, when it came down, tilt]. Lengths are in legs.
const IDX = {"la":[0,27,8,3],"lb":[27,31,6,4],"lc":[58,48,14,11],"ld":[106,41,8,2],"ra":[147,40,8,5],"rb":[187,41,7,1],"rc":[228,44,11,9],"ha":[272,44,11,8],"hb":[316,39,13,11],"hc":[355,39,16,14],"hd":[394,52,19,13],"da":[446,43,10,7],"at":[489,45,13,10],"aa":[534,26,7,3],"ab":[560,18,11,9],"mh":[578,33,8,6],"px":[611,31,8,4],"hookL":[642,52,16,12],"hookR":[694,52,19,14],"upL":[746,52,16,14],"upR":[798,52,18,14],"bhL":[850,52,17,14],"bhR":[902,52,19,14],"crL":[954,52,17,13],"crR":[1006,52,19,13],"bfL":[1058,51,17,14],"kFront":[1109,49,15,4],"kSide":[1158,50,16,4],"kRound":[1208,43,9,1],"kAxe":[1251,40,10,4],"kBack":[1291,52,18,4],"kPush":[1343,44,10,7],"kCres":[1387,52,18,4],"zHead":[1439,14,4,1],"zChest":[1453,11,5,2],"zStom":[1464,21,6,1],"zShL":[1485,17,3,1],"zShR":[1502,16,3,1],"zKnock":[1518,26,6,1],"blk":[1544,38,8,5]};
const W = 39, FPS = 30, HIP = .965; let D = null;
export const loadTakes = async () => { const r = await fetch('assets/takes.bin'); if (!r.ok) throw new Error('takes ' + r.status); D = new Int16Array(await r.arrayBuffer()); };
/** which recording each blow uses: [name, how far the trunk goes (1 = as recorded), how deep the knees go]. A blow that strikes several times has one for each.
 *  What is not here keeps its hand-made movement: charges with the shoulder, slides, dives, the drawn cut of the katana */
export const CAST = {
  sun: { sun1: ['ld', 1, 1.1], sun2: ['aa'], sun3: [['ld'], ['rc', 1, 1.1]], sun4: ['at'], sunH: [['lc'], ['hb']], sunD: ['ld', 1.15, 1.4], sunG: ['kPush'], sunL: ['hc'] },
  bone: { bone1: ['ha', 1, 1.15], bone2: ['hb', 1, 1.1], bone4: ['hd', 1.1], boneH: ['at', 1.1, 1.3], boneL: ['hc'] },
  dragon: { dragon1: ['la'], dragon2: ['ra'], dragon3: ['kRound'], dragon4: [['ld'], ['aa'], ['rc']], dragon5: [['ra'], ['lc']], dragonH: ['aa', 1.1], dragonD: ['ab'], dragonG: ['kPush'] },
  king: { king1: ['la'], king2: ['lc'], king3: ['crL', 1.1, 1.2], king4: ['at'], kingH: ['hd', 1.1], kingD: ['ld', 1.1, 1.3], kingG: ['bfL', 1.1], kingL: ['hc'] },
  flame: { flame1: ['mh'], flame2: ['upL', 1.2, 1.2], flame3: [['rc'], ['hookL', 1.2], ['lc']], flame4: ['at'], flameH: [['lc'], ['crL', 1.2], ['mh']], flameG: ['kPush'], flameL: ['hc'] },
  lion: { lion1: ['hookR', 1.3, 1.5], lion2: ['hookL', 1.3, 1.5], lion3: [['upR', 1.3, 1.4], ['upL', 1.3, 1.4]], lion4: ['kFront'], lion5: [['crR', 1.2, 1.4], ['kRound']], lionH: ['mh', 1.1, 1.2], lionD: ['crL', 1.2, 1.6], lionG: ['upR', 1.3, 1.5] },
  moth: { moth1: ['ra'], moth2: ['lc'], moth3: ['ab'], moth4: [['lc'], ['aa']], mothH: ['aa', 1.1], mothD: ['ha'], mothL: ['hc'] },
  mount: { mount1: ['hb', 1, 1.2], mount2: ['ra', 1, 1.2], mount3: ['hd', 1.1, 1.2], mountH: [['lc'], ['hb', 1.1, 1.2]], mountG: ['bfL', 1.2, 1.3], mountL: ['hc'] },
  abyss: { abyss1: ['ld'], abyss2: ['ra'], abyss3: ['at'], abyss4: [['lc'], ['hb']], abyssH: ['ld', 1.2, 1.6], abyssG: ['kBack'] },
  sakura: { sakura1: ['ra'], sakura2: ['aa'], sakura3: ['at'], sakuraD: ['ld', 1.1, 1.4], sakuraL: ['hc'] },
  phoenix: { phoenix1: ['rc'], phoenix2: ['la'], phoenix3: [['kFront'], ['kAxe']], phoenix4: [['lc'], ['kRound']], phoenixH: ['aa', 1.15], phoenixD: ['ab'], phoenixG: ['kSide'] },
  asura: { asura1: [['hookR', 1.2], ['hookL', 1.2]], asura2: [['crL', 1.1], ['crR', 1.1]], asura3: ['upL', 1.2, 1.2], asura4: [['bhR', 1.1], ['bhL', 1.1], ['mh']], asuraH: ['at'], asuraD: ['ld', 1.1, 1.2], asuraG: ['px', 1.3] },
};
const S = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** one recording at one moment, put on this body. c: which frame of it, t: the time in the move, run: how fast the recording goes by */
function pose(T, [n, trunk = 1, deep = 1], c, t, run, f) {
  const [o, len] = IDX[n], q = i => (o + i) * W; c = Math.min(len - 1.001, Math.max(0, c)); const a = q(Math.floor(c)), u = c - Math.floor(c), b0 = q(Math.min(len - 1, Math.round(c))), g = j => (D[a + j] + (D[a + W + j] - D[a + j]) * u) / 4000, sc = 51 * T.legK;
  for (let j = 0; j < 24; j++) f[j] = g(j); f[0] *= trunk; f[1] *= trunk; f[2] *= trunk; f[24] = Math.max(-2, ((HIP - g(25)) * 51 - 1.7) * deep); f[25] = g(24) * sc; f[26] = g(26) * sc;
  for (let s = 0; s < 2; s++) { const b = b0 + 27 + s * 6, l = T.legs[s], x = D[b] / 4000 * sc + (Math.abs(l.h.x) - .19 * sc) * l.x, y = D[b + 1] / 4000 * sc, up = D[b + 3] > 50; /* wider hips stand wider: the person's own hip is taken off, the machine's put on */
    const w = up ? [x - l.h.x, D[b + 2] / 4000 * sc, y, -D[b + 5] / 4000 * .8] : [x - l.home, y - l.z]; w.land = t + Math.max(0, (D[b + 4] / 100 - c) / FPS / run); f[l.s] = w; }
  return f;
}
/** one movement worked out for one machine. M: the move with its old key poses (they still say when it lands, and move wings, spare arms and whole turns), T: the machine */
export function bake(M, T, spec, P0, NJ, EASE) {
  if (!D) return null; /* the recordings did not arrive: the hand-made movement takes over */
  const L9 = Array.isArray(spec[0]) ? spec : [spec], HS = M.hits || [M.hit], n = Math.min(L9.length, HS.length), K = M.k, at = [], mine = T.F.S?.st || T.F.f, L = Math.max(4, Math.round(M.len * FPS)), out = [], g2 = new Float32Array(NJ);
  for (let i = 0; i < n; i++) { const h = HS[i]; at.push(!i && M.at ? Math.min(h[1], Math.max(h[0], M.at)) : (h[0] + h[1]) / 2); }
  const last = at[n - 1], left = M.len - last, end = IDX[L9[n - 1][0]], run = Math.min(1.5, Math.max(.6, (end[1] - 1 - end[2]) / FPS / left)); /* after the last blow the recording goes at its own pace, as long as there is time for it */
  const clip = (i, t) => { const [, , hit, apex] = IDX[L9[i][0]]; if (t >= at[i]) return hit + (t - at[i]) * FPS * (i === n - 1 ? run : 1); if (!i) { const top = Math.min(K[0][0], at[0] * .7); return t < top ? apex * t / top : apex + (hit - apex) * (t - top) / (at[0] - top); } return Math.max(0, hit - (at[i] - t) * FPS * Math.max(1, (hit - apex) / FPS / ((at[i] - at[i - 1]) * .5))); };
  for (let k = 0; k <= L; k++) {
    const t = k / FPS, f = new Float32Array(NJ); let i = 0; while (i < n - 1 && t > at[i] + (at[i + 1] - at[i]) * .42) i++; pose(T, L9[i], clip(i, t), t, i === n - 1 ? run : 1, f);
    if (i) { /* out of one blow and into the next: the end of the one melts into the draw of the other */ const m0 = at[i - 1] + (at[i] - at[i - 1]) * .42, q = 1 - S(t, m0 - .02, m0 + .09); if (q > 0) { pose(T, L9[i - 1], clip(i - 1, t), t, 1, g2); for (let j = 0; j < 27; j++) f[j] += (g2[j] - f[j]) * q; } }
    let e = 0; while (e < K.length - 1 && t > K[e][0]) e++; const B = K[e][1], A = e ? K[e - 1][1] : P0, t0 = e ? K[e - 1][0] : 0, z = EASE[K[e][2]](Math.min(1, Math.max(0, (t - t0) / (K[e][0] - t0 || 1)))); for (let j = 27; j < NJ; j++) f[j] = A[j] + (B[j] - A[j]) * z;
    const back = S(t, M.len - Math.min(.42, left * .55), M.len); if (back) { for (let j = 0; j < 27; j++) f[j] += (P0[j] + (mine ? mine[j] : 0) - f[j]) * back; if (back > .15) for (const l of T.legs) f[l.s] = [0, 0]; }
    out.push(f);
  }
  return out;
}
