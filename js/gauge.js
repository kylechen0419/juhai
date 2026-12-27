/** the gauge under each machine's health: how many marks, or a single bar, and how full */
export const GAUGE = {
  sun: [5, f => f.sunp], bone: [3, f => f.o.nail], dragon: [4, f => f.swords()], king: [0, f => f.hp / f.max], flame: [0, f => 1 - f.hp / f.max], lion: [6, f => f.hunt], moth: [3, f => f.clouds], mount: [3, f => f.rock], abyss: [0, f => .5 + .5 * f.tide], sakura: [0, f => f.will], phoenix: [1, f => f.nv ? 0 : 1], asura: [3, f => f.face + 1],
};
