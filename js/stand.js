// How each machine stands when nobody is fighting it: planted, dead still, and when it moves a joint it moves like a machine.
// Every axis has one motor: a top speed, a hard brake, no spring. Hips go first, then trunk, arms, wrists, head; when the last one locks, that is heard.
/* pose: t trunk, n head, d crouch, b hips [side, forward], w feet further apart, z feet staggered, e the extras (wings, pods, arms, ring)
   r right fist [side, height, forward] from the ground between the feet, ra where its weapon points; l / la the left one, or g: how far along the shaft the left hand takes hold
   beats: [seconds held, pose, what the lock sounds like] */
const A = { t: [0, 0, 0], n: [0, 0, 0], d: -2, b: [0, 0], w: 3, z: 0, e: [0, 0, 0, 0], r: [-27, 44, 10], ra: [0, 1, 0], l: [19, 60, 8], la: [.35, 0, 1], g: 0 }, p = (o, b = A) => ({ ...b, ...o });
const S = {
  sun: () => { const a = p({ t: [-.07, .06, 0], n: [.03, -.06, 0], r: [-29, 45, 11], ra: [-.04, 1, .03], l: [20, 60, 5] }), up = p({ r: [-29, 62, 13], n: [-.05, -.06, 0] }, a); return [[4.2, a], [.12, up, 'latch'], [3.4, a, 'slam'], [1.8, p({ n: [.03, .5, 0], t: [-.07, .16, 0] }, a), 'latch']]; },
  bone: () => { const a = p({ t: [.05, .12, 0], n: [0, -.1, 0], w: 6, r: [-35, 88, 17], ra: [.12, .74, -.66], l: [30, 50, 12], la: [-.2, 0, 1] }), q = p({ t: [.12, 0, 0], n: [-.1, 0, 0], r: [-26, 66, 24], ra: [.12, -1, .1] }, a); return [[4, a], [3.6, q, 'slam'], [2, p({ n: [0, .4, 0] }, a), 'latch']]; },
  dragon: () => { const a = p({ t: [.02, -.42, 0], n: [.02, .4, 0], d: 2, z: 5, r: [-33, 42, 6], ra: [-.3, -.4, .87], l: [9, 82, 21], la: [0, 1, .15], e: [.12, 0, 0, 0] }), q = p({ t: [-.04, -.2, 0], n: [0, .2, 0], r: [-13, 74, 24], ra: [.06, 1, 0], e: [.6, .2, 0, 0] }, a); return [[4, a], [3, q, 'latch']]; },
  king: () => { const a = p({ t: [-.05, 0, 0], n: [.16, 0, 0], d: -4, w: 1, r: [0, 68, 19], ra: [0, -1, .04], g: -8 }); return [[4.6, a], [3.2, p({ n: [-.02, 0, 0], e: [.524, 0, 0, 0] }, a), 'latch'], [2.6, p({ n: [.05, .42, 0], e: [1.047, 0, 0, 0] }, a), 'latch']]; },
  flame: () => { const a = p({ t: [.14, 0, 0], n: [-.1, 0, 0], w: 7, d: 2, r: [-36, 50, 18], ra: [.25, .5, .8], l: [36, 50, 18], la: [-.25, .5, .8] }), q = p({ t: [-.04, 0, 0], r: [-9, 76, 28], ra: [.62, .78, .1], l: [9, 76, 32], la: [-.62, .78, .1] }, a); return [[3.6, a], [2.6, q, 'clash']]; },
  lion: () => { const a = p({ t: [.36, 0, 0], n: [-.34, 0, 0], w: 9, z: 4, d: 11, r: [-37, 34, 22], ra: [.18, -.1, 1], l: [36, 38, 20], la: [-.18, -.1, 1] }); return [[3, a], [1.3, p({ n: [-.3, .55, 0] }, a), 'latch'], [1.3, p({ n: [-.3, -.55, 0] }, a), 'latch'], [2.6, p({ t: [.05, 0, 0], n: [-.12, 0, 0], d: 5, r: [-30, 84, 24], ra: [.1, .95, .3], l: [30, 84, 24], la: [-.1, .95, .3] }, a), 'slam']]; },
  moth: () => { const a = p({ t: [-.06, .16, 0], n: [.08, -.14, 0], d: -3, w: -1, r: [-22, 58, 22], ra: [.42, .88, .2], l: [33, 62, 8], la: [0, -.2, 1], e: [-.28, 0, 0, 0] }); return [[3.4, a], [3.4, p({ t: [-.1, 0, 0], n: [-.04, 0, 0], l: [36, 78, 10], e: [.34, .1, 0, 0] }, a), 'latch']]; },
  mount: () => { const a = p({ t: [.03, 0, 0], n: [0, 0, 0], w: 8, r: [2, 60, 27], ra: [0, -1, .03], g: -13 }), u = p({ r: [2, 82, 28], t: [-.06, 0, 0] }, a); return [[4.4, a], [.15, u, 'latch'], [3.6, a, 'slam'], [1.8, p({ n: [0, .5, 0] }, a), 'latch']]; },
  abyss: () => { const a = p({ t: [.05, .3, 0], n: [-.03, -.28, 0], w: 5, z: 4, r: [-22, 56, 14], ra: [.42, -.2, .88], g: 18 }), q = p({ t: [-.05, 0, 0], n: [0, 0, 0], r: [-33, 38, 12], ra: [-.03, 1, 0], g: 0, l: [24, 60, 12], la: [-.2, 0, 1] }, a); return [[3.6, a], [3.8, q, 'slam']]; },
  sakura: () => { const a = p({ t: [.2, -.42, 0], n: [.04, .42, 0], w: 6, z: 8, d: 9, r: [9, 58, 24], ra: [.62, -.12, -.78], l: [21, 56, 12], la: [.6, -.1, -.78] }); return [[4.4, a], [.9, p({ t: [.2, -.3, 0], r: [-3, 60, 29] }, a), 'latch'], [2.4, p({ n: [.12, .36, 0] }, a), 'clash']]; },
  phoenix: () => { const a = p({ t: [-.1, 0, 0], n: [.1, 0, 0], w: 0, z: 4, r: [-37, 46, 6], ra: [-.42, -.45, .8], l: [37, 46, 6], la: [.42, -.45, .8], e: [-.2, 0, 0, 0] }), q = p({ t: [-.16, 0, 0], n: [-.06, 0, 0], r: [-35, 66, 12], ra: [-.5, .8, .3], l: [35, 66, 12], la: [.5, .8, .3], e: [.4, .12, 0, 0] }, a); return [[3.2, a], [3.2, q, 'latch']]; },
  asura: () => { const a = p({ t: [-.03, 0, 0], n: [.06, 0, 0], w: 4, r: [-32, 39, 10], ra: [-.03, 1, 0], l: [3, 78, 23], la: [0, .2, 1], e: [-.3, 0, 0, 0] }); return [[3.6, a], [3.4, p({ n: [-.05, 0, 0], e: [.3, 0, 0, 0] }, a), 'latch'], [1.8, p({ n: [0, -.5, 0], e: [0, 0, 0, 0] }, a), 'latch']]; },
};
/** down on one knee after the drop, everything still switched off */
const DROP = { d: 21, t: [.5, 0, 0], n: [.35, 0, 0] };
export const N = 28, flat = o => Float32Array.from([...o.t, 0, 0, 0, ...o.n, o.d, ...o.b, ...o.e, ...o.r, ...o.ra, ...o.l, ...o.la]);
/** which joint of the body each axis is, when its motor starts, how fast it runs, how hard it brakes */
export const JOINT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 24, 25, 26, 29, 30, 31, 32];
const axis = i => i < 6 ? [.06, 1.5, 9] : i < 9 ? [.34, 3.4, 34] : i < 12 ? [0, 38, 200] : i < 16 ? [.26, 1.9, 16] : i < 19 || i > 21 && i < 25 ? [.12, 84, 520] : [.16, 4.6, 34];
export const AXIS = Array.from({ length: N }, (_, i) => axis(i));
const made = {}; export function lord(name) { if (made[name]) return made[name]; const L = S[name](); return made[name] = { beats: L.map(([hold, o, snd]) => ({ hold, snd, to: flat(o), g: o.g, w: o.w, z: o.z })), drop: flat({ ...L[0][1], ...DROP, r: L[0][1].r.map((v, i) => i === 1 ? v * .74 : v), l: L[0][1].l.map((v, i) => i === 1 ? v * .5 : v) }) }; }
