// The paint of every machine, as the interface wears it. a: the paint, b: the second colour, d: the dark side of the paint, l: the light one, k: what is written on the paint
export const LIV = {
  sun: { a: '#ff7a14', b: '#ffe9c8', d: '#8a2a00', l: '#ffc070', k: '#1a0b00' }, bone: { a: '#e3202b', b: '#f1ede4', d: '#5e0410', l: '#ff7a70', k: '#fff' },
  dragon: { a: '#10b866', b: '#f5cf5a', d: '#033d2a', l: '#7dffbd', k: '#00190e' }, king: { a: '#d0121f', b: '#e9b44c', d: '#2a0207', l: '#ff6a58', k: '#fff' },
  flame: { a: '#d8400f', b: '#ffb02e', d: '#4a0d00', l: '#ff9452', k: '#fff' }, lion: { a: '#35b4ff', b: '#f3fbff', d: '#063a78', l: '#b8ecff', k: '#00172e' },
  moth: { a: '#3a55e8', b: '#a5ecff', d: '#0b1258', l: '#9fb4ff', k: '#fff' }, mount: { a: '#ffb800', b: '#fff3cf', d: '#6b3a00', l: '#ffe07a', k: '#1a1000' },
  abyss: { a: '#08a9a4', b: '#f0a65a', d: '#013a44', l: '#7df5e8', k: '#001a1a' }, sakura: { a: '#ff4f86', b: '#fff0f4', d: '#7a0838', l: '#ffb0c9', k: '#2a0010' },
  phoenix: { a: '#ff3b12', b: '#ffd558', d: '#6a0a00', l: '#ff9a62', k: '#fff' }, asura: { a: '#8238ee', b: '#efbd52', d: '#25065a', l: '#c79aff', k: '#fff' },
};
/** the same as a string of custom properties */
export const wear = n => { const c = LIV[n]; return `--a:${c.a};--bb:${c.b};--dd:${c.d};--ll:${c.l};--kk:${c.k};`; };
