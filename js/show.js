// The big pictures of a fight: what a skill does to the floor, the air and the steel around it, and when. All of it is fire, smoke, dust and sparks (burst.js, fx.js), never a drawn shape.
import { rand, V, scene, warmTarget } from './core.js';
import { dustRing, hitFire, ring, spark, light, debris } from './fx.js';
import { card, HOT, POP, DUST, WISP } from './burst.js';
export const ARC = 0, FLOOR = 1, PILLAR = 2, DASH = 3, BURST = 4;
/** machines that burn nothing: frost, sea water. The colour of what they throw up instead of fire */
export const COLD = { lion: [.75, 1, 1.35], abyss: [.5, .9, 1.15] };
const SOOT = [.34, .31, .29], d = V(), q = V();
/** sh: which of the five, p middle, w and h half sizes, way +1 or -1 along the fight, name: whose, col: its light, floor: colour of the dust here */
export function showOf(sh, p, w, h, way, name, col, floor) {
  const cold = COLD[name], big = Math.min(1.5, w / 110);
  if (sh === FLOOR) { dustRing(p, w * .8, cold || floor, .9); ring(p, w, .5, cold || col, .9); if (w > 90) debris(p, 8 * big, 44, 9, .25); light(q.copy(p).setY(p.y + 16), cold || [1, .6, .3], 2600 * big, w * 2.2); }
  else if (sh === PILLAR) { for (let i = 0; i < 3; i++) { q.set(p.x, p.y + h * (.3 + i * .42), p.z); d.set(0, 34 + h * .5, 0); card(q, cold ? DUST : i ? POP : HOT, w * (.62 - i * .1), w * (1.05 - i * .1), .6 + i * .14, { v: d, d: 2.2, c: cold || SOOT, a: cold ? .7 : 1, heat: 1.2 }); } q.set(p.x, p.y + 10, p.z); spark(q, 30 * big, 150, col, d.set(0, 1, 0)); light(q, cold || [1, .5, .18], 5000 * big, 260); }
  else if (sh === DASH) { for (let i = 0; i < 4; i++) { q.set(p.x + rand(-9, 9), 7, p.z - way * w * (.2 + i * .28)); card(q, DUST, 8, 20 + 7 * i, .7 + i * .08, { v: d.set(0, 7, -way * 34), c: cold || floor, a: .38, d: 2 }); } }
  else if (sh === BURST) { hitFire(p, d.set(rand(-.2, .2), .5, way), Math.min(1, w / 120), cold); light(p, cold || [1, .55, .22], 4000 * big, 240); }
}
/* what every skill draws, and when: [second, shape, ahead, up, half width, half height, life, roll, at: 0 oneself 1 the other one, strength]
   The shapes follow what the body does: a turn is a crescent, a stamp opens the floor, something that rises is a pillar, a rush leaves a wake */
export const SHOW = {
  sunQ: [[.4, ARC, 10, 74, 74, 62, .42, .5], [.46, DASH, 78, 74, 78, 20, .4, 0]],
  sunF: [[.1, BURST, 14, 74, 66, 66, .5], [.5, BURST, 14, 74, 78, 78, .5], [1.06, ARC, 16, 70, 118, 92, .5, .1], [1.12, FLOOR, 0, 2, 120, 70, .6]],
  sunR: [[.34, PILLAR, 0, 0, 34, 62, .4], [.7, ARC, 22, 78, 104, 104, .44, -.35], [.98, FLOOR, 34, 2, 118, 76, .75], [.98, PILLAR, 40, 0, 40, 88, .5]],
  sunE: [[.66, FLOOR, 0, 2, 100, 70, .7], [1.02, BURST, 26, 74, 96, 96, .5], [1.1, DASH, 150, 76, 170, 46, .75], [1.5, DASH, 150, 76, 170, 54, .7], [2.02, BURST, 0, 70, 150, 150, .6, 0, 1], [2.02, PILLAR, 0, 0, 66, 150, .8, 0, 1]],
  boneQ: [[.62, ARC, 24, 76, 96, 100, .4, -.4], [.74, FLOOR, 40, 2, 100, 60, .8], [.84, FLOOR, 104, 2, 90, 56, .8], [.8, PILLAR, 74, 0, 58, 58, .55]],
  boneF: [[.42, DASH, 14, 78, 74, 40, .3], [1.38, ARC, -6, 92, 124, 116, .5, .7], [1.46, FLOOR, 44, 2, 130, 84, .9], [1.46, PILLAR, 44, 0, 62, 96, .55]],
  boneR: [[.3, DASH, 0, 14, 90, 18, .6], [.9, ARC, 30, 84, 118, 126, .5, 2.2], [.94, PILLAR, 44, 0, 44, 116, .5]],
  boneE: [[.95, FLOOR, 0, 2, 150, 90, 1], [1.1, FLOOR, 110, 2, 150, 90, 1], [1.72, ARC, 20, 100, 150, 150, .5, -.4], [1.75, PILLAR, 0, 0, 90, 170, .8, 0, 1], [1.75, FLOOR, 0, 2, 190, 110, 1.1, 0, 1], [1.8, BURST, 0, 70, 130, 130, .5, 0, 1]],
  dragonQ: [[.2, BURST, 0, 78, 78, 78, .4], [.34, ARC, 0, 74, 80, 66, .34, .8, 1], [.5, ARC, 0, 74, 80, 66, .34, -.7, 1], [.8, ARC, 0, 74, 96, 80, .4, 2.2, 1]],
  dragonF: [[.34, ARC, 20, 40, 126, 44, .5, -.15], [.42, FLOOR, 10, 2, 120, 76, .55], [.44, DASH, 64, 26, 88, 24, .4]],
  dragonR: [[.14, DASH, 40, 60, 130, 34, .5], [.7, ARC, 18, 78, 112, 104, .46, .5], [.76, ARC, 18, 74, 100, 84, .4, 2.4]],
  dragonE: [[.32, BURST, 0, 90, 120, 120, .6], [.6, FLOOR, 0, 2, 120, 74, .9, 0, 1], [1.46, PILLAR, 0, 0, 74, 190, .9, 0, 1], [1.76, FLOOR, 0, 2, 210, 120, 1.1, 0, 1], [1.76, ARC, 0, 90, 160, 160, .5, .4, 1], [1.84, ARC, 0, 90, 160, 160, .5, 2.4, 1]],
  kingQ: [[.54, DASH, 60, 72, 58, 18, .4]],
  kingF: [[.4, FLOOR, 0, 2, 96, 60, .6]],
  kingR: [[.2, FLOOR, 0, 2, 90, 56, .5], [.66, ARC, 20, 78, 118, 106, .4, .2], [.72, ARC, 20, 72, 96, 84, .36, 2.6]],
  kingE: [[.4, FLOOR, 0, 2, 84, 40, .7], [1.8, FLOOR, 0, 2, 230, 130, 1.2, 0, 1], [1.8, ARC, 0, 80, 150, 150, .5, -.4, 1], [1.88, ARC, 0, 80, 140, 140, .5, 2.4, 1]],
  flameQ: [[.4, ARC, 14, 82, 78, 84, .4, -.2], [.48, DASH, 80, 76, 92, 30, .5]],
  flameF: [[.12, PILLAR, 0, 0, 40, 90, .5], [.54, BURST, 0, 72, 124, 124, .55], [.54, FLOOR, 0, 2, 140, 86, .8], [.58, PILLAR, 0, 0, 84, 130, .7]],
  flameR: [[.36, PILLAR, 0, 0, 40, 72, .4], [.86, ARC, 22, 86, 116, 122, .5, -.4], [.9, ARC, 22, 80, 106, 106, .5, .3], [.98, FLOOR, 38, 2, 130, 84, .8], [1, PILLAR, 40, 0, 64, 112, .6]],
  flameE: [[.6, BURST, 0, 66, 120, 120, .5], [.8, DASH, 0, 60, 120, 52, .6], [1.3, DASH, 0, 60, 120, 52, .6], [1.8, DASH, 0, 60, 120, 52, .6], [2.76, ARC, 20, 96, 160, 160, .5, -.4], [2.78, PILLAR, 44, 0, 110, 190, .9], [2.78, FLOOR, 44, 2, 220, 130, 1.1]],
  lionQ: [[.24, DASH, 20, 70, 130, 46, .45], [.32, ARC, 22, 74, 112, 92, .42, .2], [.46, ARC, 22, 74, 108, 92, .42, 2.3]],
  lionF: [[.46, DASH, 10, 70, 100, 44, .4], [.84, ARC, 0, 60, 84, 84, .36, .4, 1], [1.08, ARC, 0, 60, 84, 84, .36, 2.4, 1], [1.35, BURST, 0, 60, 104, 104, .45, 0, 1], [1.35, FLOOR, 0, 2, 120, 76, .7, 0, 1]],
  lionR: [[.22, ARC, 24, 84, 104, 130, .5, 2.2], [.26, PILLAR, 36, 0, 44, 116, .5]],
  lionE: [[.8, BURST, 20, 80, 130, 130, .6], [.86, DASH, 140, 74, 165, 66, .8], [1.3, DASH, 140, 74, 165, 70, .8], [1.74, DASH, 140, 74, 165, 74, .8], [2.16, PILLAR, 0, 0, 80, 160, .9, 0, 1], [2.16, FLOOR, 0, 2, 200, 120, 1, 0, 1]],
  mothQ: [[.36, ARC, 16, 80, 90, 78, .4, .3], [.44, DASH, 76, 76, 82, 28, .45]],
  mothF: [[.18, BURST, 0, 78, 88, 88, .4], [.54, BURST, 0, 78, 70, 70, .35], [.64, ARC, 18, 78, 112, 104, .46, .1], [.72, ARC, 18, 74, 96, 86, .4, 2.5]],
  mothR: [[.22, PILLAR, 0, 0, 50, 110, .5], [.92, DASH, 6, 88, 96, 44, .4, -.9], [1.1, FLOOR, 24, 2, 120, 76, .6], [1.1, PILLAR, 26, 0, 44, 130, .5]],
  mothE: [[.7, BURST, 0, 96, 150, 150, .7], [1.1, PILLAR, 0, 0, 40, 170, .4, 0, 1], [1.5, PILLAR, 0, 0, 40, 170, .4, 0, 1], [1.9, PILLAR, 0, 0, 40, 170, .4, 0, 1], [2.3, BURST, 0, 74, 170, 170, .7, 0, 1], [2.3, FLOOR, 0, 2, 200, 120, .9, 0, 1]],
  mountQ: [[.4, FLOOR, 26, 2, 104, 66, .7], [.42, PILLAR, 26, 0, 46, 76, .5], [1.02, DASH, 56, 92, 74, 34, .4, .3]],
  mountF: [[.5, FLOOR, 22, 2, 90, 60, .6], [.88, FLOOR, 0, 2, 120, 76, .8, 0, 1], [.88, PILLAR, 0, 0, 56, 130, .6, 0, 1]],
  mountR: [[.5, FLOOR, 0, 2, 100, 66, .6], [1.14, FLOOR, 10, 2, 180, 110, 1], [1.14, PILLAR, 14, 0, 96, 106, .6], [1.16, BURST, 14, 56, 120, 90, .45]],
  mountE: [[.78, ARC, 26, 90, 130, 130, .45, -.4], [.8, FLOOR, 44, 2, 150, 90, .8], [1.53, ARC, 26, 90, 145, 145, .45, -.4], [1.55, FLOOR, 44, 2, 190, 115, .9], [2.56, ARC, 26, 96, 175, 175, .5, -.4], [2.58, FLOOR, 44, 2, 250, 150, 1.2], [2.58, PILLAR, 54, 0, 120, 180, .9]],
  abyssQ: [[.6, FLOOR, 22, 2, 90, 60, .6], [.96, PILLAR, 0, 0, 58, 150, .8, 0, 1], [.96, FLOOR, 0, 2, 120, 76, .8, 0, 1]],
  abyssF: [[.54, DASH, 60, 40, 80, 26, .5], [.72, FLOOR, 0, 2, 100, 66, .8, 0, 1], [.8, BURST, 0, 60, 84, 84, .6, 0, 1]],
  abyssR: [[.4, FLOOR, 0, 2, 120, 76, .8], [.42, BURST, 0, 74, 112, 112, .7], [.5, PILLAR, 0, 0, 80, 112, .7]],
  abyssE: [[.5, FLOOR, 0, 2, 150, 90, 1.2], [.9, PILLAR, -30, 0, 110, 170, 1.1], [1.9, DASH, 120, 66, 170, 74, 1], [2.3, BURST, 0, 66, 160, 160, .7, 0, 1], [2.3, PILLAR, 0, 0, 90, 170, .9, 0, 1]],
  sakuraQ: [[.44, DASH, -10, 72, 160, 20, .55], [.5, ARC, 10, 74, 120, 66, .5, .1], [.56, BURST, 0, 70, 78, 78, .5, 0, 1]],
  sakuraF: [[.1, BURST, 0, 74, 92, 92, .8], [.12, FLOOR, 0, 2, 110, 70, .8]],
  sakuraR: [[.24, ARC, 24, 76, 112, 70, .5, .2], [.34, DASH, 70, 72, 90, 26, .5]],
  sakuraE: [[.3, BURST, 0, 78, 130, 130, 1], [1.5, DASH, -60, 72, 240, 26, .7], [1.6, ARC, 0, 72, 130, 110, .4, .3, 1], [1.74, ARC, 0, 72, 130, 110, .4, 2.4, 1], [1.88, ARC, 0, 72, 140, 120, .4, 1.2, 1], [2.14, BURST, 0, 72, 180, 180, .8, 0, 1], [2.14, DASH, 0, 72, 260, 30, .7, .5, 1]],
  phoenixQ: [[.4, ARC, 12, 84, 100, 88, .45, .1], [.48, DASH, 80, 78, 96, 54, .5]],
  phoenixF: [[.5, DASH, 84, 72, 110, 56, .45], [.88, DASH, 84, 72, 120, 66, .5], [.5, FLOOR, 0, 2, 90, 60, .5]],
  phoenixR: [[.3, PILLAR, 0, 0, 48, 96, .5], [.66, DASH, 10, 84, 104, 46, .4, -.8], [.92, FLOOR, 24, 2, 120, 76, .7], [.92, PILLAR, 28, 0, 56, 112, .6]],
  phoenixE: [[.5, BURST, 0, 90, 150, 150, .8], [.6, PILLAR, 0, 0, 80, 180, .8], [1.1, FLOOR, 0, 2, 200, 120, 1.2, 0, 1], [1.1, PILLAR, 0, 0, 90, 180, .8, 0, 1], [1.6, PILLAR, 0, 0, 100, 190, .8, 0, 1], [2.1, PILLAR, 0, 0, 120, 210, .9, 0, 1], [2.1, BURST, 0, 80, 170, 170, .6, 0, 1]],
  asuraQ: [[.3, BURST, 0, 80, 92, 92, .7], [.42, DASH, 56, 88, 60, 22, .3], [.7, DASH, 56, 64, 60, 22, .3], [1, DASH, 56, 82, 60, 24, .3], [1.3, DASH, 60, 72, 80, 40, .4]],
  asuraF: [[.06, BURST, 0, 78, 100, 100, .6], [.06, FLOOR, 0, 2, 120, 76, .7], [.1, PILLAR, 0, 0, 44, 110, .45]],
  asuraR: [[.3, DASH, 14, 74, 78, 44, .35], [1.16, ARC, -8, 92, 124, 116, .5, .7], [1.24, FLOOR, -40, 2, 130, 84, .8], [1.24, BURST, -40, 50, 90, 90, .45]],
  asuraE: [[.5, BURST, 0, 90, 150, 150, 1.1], [.9, FLOOR, 0, 2, 150, 92, 1.1, 0, 1], [2.08, PILLAR, 0, 0, 120, 220, .9, 0, 1], [2.1, FLOOR, 0, 2, 240, 140, 1.2, 0, 1], [2.1, BURST, 0, 70, 180, 180, .8, 0, 1]],
};

/** everything the two that fight may ever draw is drawn once behind the curtain, so that no blow has to wait for its program */
export const prime = () => { const L = scene.children.filter(m => m.isMesh && !m.visible); for (const m of L) m.visible = true; warmTarget(); for (const m of L) m.visible = false; };
