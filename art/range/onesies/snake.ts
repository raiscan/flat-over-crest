import type { Suit } from './suit.ts';
import { Y } from '../press.ts';
import { chest, curl, dye, head, puff } from './plush.ts';

export const snake: Suit = {
  id: 'monty',
  cloth: { coat: 'grass', limbs: 'grass', belly: 'custard', mitts: 'adder', boots: 'adder', hood: 'grass', trim: 'adder' },
  dyes: {
    grass: dye([.183, .398, .035]), adder: dye([.008, .081, .031]), custard: dye([.872, .712, .33]),
    felt: dye([.019, .018, .028]), damson: dye([.4, .019, .05]), tongue: dye([1, .045, .109]),
  },
  draw(p) {
    const n = p.count(24, 14, 10);
    p.lathe(head, 'felt', [0, .113, 0], Y, [[0, .082], [.006, .183], [.021, .196], [.036, .193], [.022, .143],
      [.084, .144], [.138, .124], [.168, .093], [.179, .044], [.181, .001]], n);
    p.lathe(head, 'damson', [0, .113, 0], Y, [[.029, .146], [.071, .148]], n);
    puff(p, head, 'custard', [0, -.093, -.124], [.131, .04, .108]);
    puff(p, head, 'grass', [0, -.063, -.135], [.137, .037, .12]);
    curl(p, head, 'tongue', [[0, -.091, -.198, .019, .006], [0, -.095, -.286, .018, .006], [.013, -.068, -.35, .017, .005]], Y, 6);
    for (const s of [-1, 1]) {
      puff(p, head, 'adder', [s * .051, -.052, -.242], [.013, .011, .007], 6);
      curl(p, head, 'tongue', [[.013, -.068, -.35, .014, .005], [s * .035, -.049, -.39, .011, .005], [s * .061, -.05, -.429, .002]], Y, 5);
    }
    const rows: [number, number, number, number][] = [[0, .053, .07, .092], [-.025, .05, .223, .094], [-.135, .018, .326, .082],
      [-.28, -.041, .36, .074], [-.381, -.073, .434, .067], [-.406, -.064, .553, .058], [-.362, .014, .639, .051],
      [-.236, .069, .697, .041], [-.172, .089, .77, .028], [-.181, .071, .857, .019], [-.264, .042, .914, .001]];
    for (let i = 1; i < rows.length; i++) curl(p, chest, i % 2 ? 'grass' : 'adder', rows.slice(i - 1, i + 1), Y);
  },
};
