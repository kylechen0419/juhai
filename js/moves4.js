// The four things every machine can do, whatever it carries: drive itself through a blow, take hold of the other one, miss doing so, and fall to its knees.
import { seq, mk, addMoves, POSE } from './rig.js';
const P0 = POSE.raw.fight, KN = POSE.raw.kneel;
const COIL = { t: [.1, 1.12, .12], n: [0, -.9, 0], u: [.25, 0, -.95], f: [-1.1, 0, 0], h: [.5, 0, 0], U: [.55, 0, 1.12], F: [-1.95, 0, -.2], d: 24, b: [0, -14], L: [0, -12], R: [-2, -8], g: 0 };
const RAM = { t: [.5, -1.08, -.1], n: [-.25, .9, 0], u: [.5, 0, -1.05], f: [-.8, 0, 0], U: [-1.56, 0, .04], F: [-.03, 0, 0], H: [-1.15, 0, 0], d: 25, b: [0, 29], L: [2, 42], R: [0, -16], g: 0 };
const HOIST = { t: [-.3, -.35, 0], n: [-.35, .25, 0], u: [-2.55, 0, -.2], f: [-.25, 0, 0], h: [.7, 0, 0], U: [-2.7, 0, .15], F: [-.12, 0, 0], d: 1, b: [0, 3], L: [2, 26], g: 0 };
addMoves({
  /** 鬥氣衝撞: wound up like a pile driver, then the whole body goes through the palm. Two blows on the way in do not stop it */
  di: seq(1.18, { hit: [.42, .57], go: [.26, .52, 128], dmg: 1.5, near: 1, blunt: 1, wide: 1, left: 1, di: 1, R: 98, side: 'N' }, [.17, mk(COIL), 'out'], [.38, mk({ ...COIL, t: [.04, 1.32, .16], d: 28, b: [0, -18] }), 'io'], [.52, mk(RAM), 'in'], [.78, mk({ ...RAM, t: [.55, -1.16, -.1], b: [0, 31] }), 'out'], [1.18, P0]),
  /** 投技: both hands out, up over the head, down into the floor */
  thr: seq(1.62, { hit: [.13, .25], push: 34, dmg: .1, near: 1, blunt: 1, left: 1, red: 1, grab: 1, thr: 1, R: 88 }, [.09, mk({ t: [.1, .3, 0], n: [0, -.2, 0], u: [-.7, 0, -.95], f: [-.9, 0, 0], h: [.6, 0, 0], U: [-.7, 0, .95], F: [-.9, 0, 0], d: 15, b: [0, -5], g: 0 }), 'out'], [.2, mk({ t: [.32, -.5, 0], n: [-.1, .4, 0], u: [-1.35, .25, -.15], f: [-.3, 0, 0], h: [.7, 0, 0], U: [-1.5, 0, .05], F: [-.15, 0, 0], d: 16, b: [0, 20], L: [2, 26], g: 0 }), 'in'], [.62, mk(HOIST), 'io'], [.86, mk({ ...HOIST, t: [-.4, -.35, 0], d: -1 }), 'io'], [1.04, mk({ t: [.92, -.45, 0], n: [-.4, .3, 0], u: [-1, 0, -.4], f: [-.1, 0, 0], h: [.9, 0, 0], U: [-1, 0, .1], F: [-.05, 0, 0], d: 35, b: [0, 20], L: [2, 34], g: 0 }), 'in'], [1.26, mk({ t: [.96, -.45, 0], n: [-.4, .3, 0], u: [-1, 0, -.4], f: [-.1, 0, 0], h: [.9, 0, 0], U: [-1, 0, .1], F: [-.05, 0, 0], d: 36, b: [0, 20], L: [2, 34], g: 0 }), 'out'], [1.62, P0]),
  /** hands that closed on nothing. The window behind it is there to be punished */
  whiff: seq(.62, { hit: [-1, -.9] }, [.12, mk({ t: [.55, -.6, .1], n: [-.1, .4, 0], u: [-.9, .5, -.1], f: [-1, 0, 0], h: [.6, 0, 0], U: [-1, -.5, .1], F: [-1, 0, 0], d: 19, b: [0, 20], L: [2, 26], g: 0 }), 'out'], [.62, P0]),
  /** the knees go first, then the trunk: nothing answers for more than a second */
  crumple: seq(1.75, {}, [.12, mk({ t: [-.42, .3, .2], n: [-.5, 0, 0], u: [-.7, 0, -1.1], U: [-.6, 0, 1.1], F: [-.5, 0, 0], d: 14, b: [0, -10], g: 0 }), 'out'], [.52, mk({ ...KN, d: 33, t: [.35, .1, .05], b: [0, -4], L: [3, 9], R: [-2, -13], g: 0 }), 'in'], [1.32, mk({ ...KN, d: 35, t: [.82, .15, .1], n: [.45, 0, 0], u: [-.6, 0, -.3], U: [-.9, 0, .25], b: [0, 2], L: [3, 9], R: [-2, -13], g: 0 }), 'out'], [1.75, P0]),
});
