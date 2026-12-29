// The paint of every machine, as the interface wears it. a: the paint, b: the second colour, d: the dark side of the paint, l: the light one, k: what is written on the paint
export const LIV = {
  sun: { a: '#ff7a14', b: '#ffe9c8', d: '#8a2a00', l: '#ffc070', k: '#1a0b00' }, bone: { a: '#e3202b', b: '#f1ede4', d: '#5e0410', l: '#ff7a70', k: '#fff' },
  dragon: { a: '#10b866', b: '#f5cf5a', d: '#033d2a', l: '#7dffbd', k: '#00190e' }, king: { a: '#d0121f', b: '#e9b44c', d: '#2a0207', l: '#ff6a58', k: '#fff' },
  flame: { a: '#d8400f', b: '#ffb02e', d: '#4a0d00', l: '#ff9452', k: '#fff' }, lion: { a: '#35b4ff', b: '#f3fbff', d: '#063a78', l: '#b8ecff', k: '#00172e' },
  moth: { a: '#3a55e8', b: '#a5ecff', d: '#0b1258', l: '#9fb4ff', k: '#fff' }, mount: { a: '#ffb800', b: '#fff3cf', d: '#6b3a00', l: '#ffe07a', k: '#1a1000' },
  abyss: { a: '#08a9a4', b: '#f0a65a', d: '#013a44', l: '#7df5e8', k: '#001a1a' }, sakura: { a: '#ff4f86', b: '#fff0f4', d: '#7a0838', l: '#ffb0c9', k: '#2a0010' },
  phoenix: { a: '#ff3b12', b: '#ffd558', d: '#6a0a00', l: '#ff9a62', k: '#fff' }, asura: { a: '#8238ee', b: '#efbd52', d: '#25065a', l: '#c79aff', k: '#fff' },
};
/** the same paint in the light of the hall, for the interface: half the colour, one brightness for all twelve. The machines themselves stay as bright as they are */
const soft = (h, S, L) => { const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, x = Math.max(r, g, b), m = Math.min(r, g, b), d = x - m || 1e-6, H = (x === r ? (g - b) / d + 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360, q = 1 - Math.abs(x + m - 1); return `hsl(${H.toFixed(0)} ${(Math.min(1, d / (q || 1)) * S).toFixed(0)}% ${L}%)`; };
export const SOFT = Object.fromEntries(Object.entries(LIV).map(([n, c]) => [n, { a: soft(c.a, 58, 34), b: '#cda86c', d: soft(c.a, 42, 13), l: soft(c.a, 52, 50), k: '#0b0b0c' }]));
/** as a string of custom properties */
export const wear = n => { const c = SOFT[n]; return `--a:${c.a};--bb:${c.b};--dd:${c.d};--ll:${c.l};--kk:${c.k};`; };
