// What the place itself sounds like. Nothing here is triggered by the player: it listens to the same wind, water, weather and machines that the picture shows.
import { camera, clamp, noise1, gust, rand, U, V } from './core.js';
import { world, near, landH } from './world.js';
import { Loop, play, setSpace, tickSound, ready, crowdStep } from './audio.js';
// air: the bare room tone. wind: how much of the gusts is heard, and how bright. lake, hush (falling snow), wet: size of the echo, dull: how much the air swallows
const PLACE = {
  /* 地下鐵籠 */ dusk: { air: .24, wind: .1, top: 520, lake: .1, hush: 0, wet: 1.15, dull: .8, chime: 5 },
  /* 冠軍巨蛋 */ snow: { air: .2, wind: .06, top: 480, lake: .05, hush: .03, wet: 1.5, dull: 1.1, chime: 9 },
  /* 暴雨鐵場 */ storm: { air: .2, wind: .4, top: 1250, lake: .3, hush: .26, wet: 1.05, dull: .9, chime: 3.4 },
};
const bed = { air: new Loop('air'), wind: new Loop('wind'), wind2: new Loop('wind'), lake: new Loop('lake'), hush: new Loop('hush') };
const engines = [new Loop('engine', true), new Loop('engine', true)];
const p = V(), zero = V(), leg = new WeakMap(); let acc = 0, t = 0, where = '', chimeT = 2, farT = 25, act = [0, 0];
const wetAt = (x, z) => landH(x, z) < .16 ? 1 : 0;
/** a giant is never silent: a slow engine that works harder when the body does, and joints that complain when a leg leaves the ground */
function giant(E, T, i, dt) {
  if (!T) { E.set(0); return; } const dead = T.stance === 'dead', sp = Math.hypot(T.v.x, T.v.z) / T.scale, load = dead ? 0 : clamp(sp / 34 + (T.move ? .45 : 0) + T.effort * .35), k = act[i] += (load - act[i]) * (1 - Math.exp(-(load > act[i] ? 5 : 1.6) * dt)); p.set(T.p.x, T.p.y + (T.y || 0) + 62 * T.scale, T.p.z);
  E.at(p, dead ? 0 : (.2 + .5 * k) * (T.scale < .5 ? .45 : 1), T.scale < .5 ? 9 : 46, 420 + 1500 * k, (.82 + .5 * k + .03 * noise1(t * .8 + i * 9)) / Math.sqrt(T.mass) * (T.scale < .5 ? 1.7 : 1), .14);
  if (T.scale < .5) return; let L = leg.get(T); if (!L) leg.set(T, L = [1, 1]); for (let n = 0; n < 2; n++) { const l = T.legs[n]; if (l.t < 1 && L[n] >= 1) { p.set(l.p.x, l.p.y + 48, l.p.z); play('groan', p, 1.12 / Math.sqrt(T.mass) * (.85 + .3 * clamp(sp / 30)), .18 + .4 * clamp(sp / 30), T.name === 'sakura' ? 'wood' : null); } L[n] = l.t; }
}
export function listen(g, dt) {
  if (!ready()) return; tickSound(); if ((acc += dt) < .045) return; dt = Math.min(acc, .2); acc = 0; if (g.paused) return; t += dt; const P = camera.position, W = PLACE[world.kind] || PLACE.dusk, e = camera.matrixWorld.elements;
  if (where !== world.kind) { where = world.kind; setSpace(W.wet, W.dull); }
  // ---------- the bed
  const now = U.uT.value, up = clamp((P.y - 4) / 110), gl = gust(now, P.x - 60), gr = gust(now, P.x + 60);
  bed.air.set(W.air * (.8 + .2 * noise1(t * .07)), 600 + 500 * up, 1, 0, .8); bed.hush.set(W.hush, 1700, .92, 0, .8);
  // two ears, two gusts: the same wind that bends the cloth on screen, passing from one side to the other
  bed.wind.set(W.wind * (.16 + .95 * gl * gl) * (1 + .9 * up), 300 + W.top * gl * (1 + .5 * up), .86 + .12 * gl, -.7, .35); bed.wind2.set(W.wind * (.16 + .95 * gr * gr) * (1 + .9 * up), 300 + W.top * gr * (1 + .5 * up), .95 + .12 * gr, .7, .35);
  { const x = e[0] * 16, z = e[2] * 16, r = wetAt(P.x + x, P.z + z), l = wetAt(P.x - x, P.z - z), n = (r + l + wetAt(P.x - z, P.z + x) + wetAt(P.x + z, P.z - x)) / 4; bed.lake.set(W.lake * (.22 + .78 * n) / (1 + Math.max(0, P.y - 5) / 26), 900 + 700 * n, 1, (r - l) * .5, .6); }
  // ---------- machines
  const D = g.duel; giant(engines[0], D ? D.me.T : g.titan, 0, dt); giant(engines[1], D ? D.foe.T : g.rival || null, 1, dt);
  // ---------- the house: full as long as two are fighting, louder the nearer the end; silent for the lesson
  { const lesson = g.tutor || g.m?.mode === 'pro', low = D ? Math.min(D.me.hp / D.me.max, D.foe.hp / D.foe.max) : 1; crowdStep(dt, D && !lesson ? .55 + .45 * clamp((.55 - low) / .3) + (g.final ? .15 : 0) : g.menuT && !lesson ? .3 : 0); }
  // ---------- small things that happen by themselves, somewhere in particular. No wind chimes in a stadium
  if (!D && !g.menuT && (g.st === 'menu' || g.st === 'play')) {
    if ((chimeT -= dt * (.4 + 1.4 * gust(now, P.x))) < 0) { chimeT = W.chime * rand(.5, 1.6); const L = near(P.x, P.z, D || g.menuT ? 130 : 62); if (L.length) { const h = L[Math.random() * L.length | 0], n = 1 + (Math.random() * 3 | 0), q = .25 + .6 * gust(now, h.x); if (Math.random() < .3) play('timber', p.set(h.x, h.p.y + h.h * .4, h.z), rand(.8, 1.1), q); else for (let i = 0; i < n; i++) { const x = h.x + rand(-6, 6), z = h.z + rand(-6, 6), y = h.p.y + h.h * rand(.4, .8), f = [1, .891, .749, 1.122][Math.random() * 4 | 0]; g.later ? g.later(i * rand(.12, .4), () => play('windbell', V(x, y, z), f, q)) : play('windbell', V(x, y, z), f, q); } } }
    if ((farT -= dt) < 0) { farT = rand(38, 80); if (!D) { const u = rand(6.28); play('bell', p.set(P.x + Math.sin(u) * 620, 60, P.z + Math.cos(u) * 620), [55, 62, 73.4][Math.random() * 3 | 0], .9); } }
  }
}
