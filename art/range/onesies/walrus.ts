import { steps } from '../press.ts';
import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

const { cos, sin } = Math;
export const walrus: Suit = {
  id: 'nigel',
  cloth: { coat: 'seal', limbs: 'seal', belly: 'malt', mitts: 'kelp', boots: 'kelp', hood: 'seal', trim: 'serge' },
  dyes: {
    seal: dye([.211, .165, .131]), malt: dye([.505, .351, .198]), kelp: dye([.051, .037, .028]),
    bristle: dye([.752, .58, .33]), braid: dye([.948, .567, .083], .46),
  },
  draw(p) {
    const n = p.count(24, 12, 8);
    // A slightly overstuffed service cap with a polished peak and a single brass button.
    p.lathe(hood, 'serge', [0, .086, 0], [0, 1, .138], [[-.013, .147], [.047, .154], [.096, .218], [.116, .215], [.132, .162], [.132, .001]], n);
    p.lathe(hood, 'braid', [0, .086, 0], [0, 1, .138], [[.009, .153], [.021, .155]], n);
    pad(p, hood, 'kid', [0, .088, -.102], .153, .016, .164, n);
    pad(p, hood, 'braid', [0, .191, -.197], .036, .037, .015);
    if (!p.lod) {
      pad(p, hood, 'serge', [0, .194, -.211], .022, .023, .006);
      pad(p, hood, 'braid', [0, .194, -.217], .013, .012, .004);
      taper(p, hood, 'braid', steps(16, -1.41, 1.41).map(a => [.153 * sin(a), .109 + .008 * cos(a), .004 - .168 * cos(a), .006]));
    }
    pad(p, hood, 'kid', [0, -.032, -.243], .055, .033, .039, p.count(12, 8, 6));
    pad(p, coat, 'seal', [0, .26, 0], .242, .248, .124, p.count(16, 8, 6));
    const locks = p.count(8, 5, 3);
    for (const s of sides) {
      taper(p, hood, 'wool', [[s * .104, -.065, -.215, .042], [s * .134, -.17, -.241, .036],
        [s * .158, -.253, -.264, .026], [s * .169, -.311, -.305, .017], [s * .159, -.349, -.361, .002]], p.count(12, 6, 4));
      pad(p, hood, 'malt', [s * .068, -.065, -.184], .103, .069, .074, p.count(12, 8, 6));
      for (let i = 0; i < locks; i++) {
        const a = i / (locks - 1);
        taper(p, hood, i % 3 === 1 ? 'malt' : 'bristle', [[s * .057, -.042 - .04 * a, -.227, .027], [s * .122, -.041 - .06 * a, -.219, .033],
          [s * .204, -.024 - .084 * a, -.181, .026], [s * .299, -.014 - .108 * a, -.143, .019], [s * (.407 - .061 * a), .033 - .161 * a, -.073, .003]], p.count(6, 5, 3));
        if (!p.lod) pad(p, hood, 'kelp', [s * (.044 + .026 * (i % 4)), -.071 - .021 * (i >> 2), -.256 + .011 * (i % 4 === 3 ? 1 : 0)], .005);
      }
      const arm = s < 0 ? 'crew_pig_arm_L' : 'crew_pig_arm_R';
      for (let i = 0; i < 3; i++) {
        const y = -.064 - i * .04;
        p.skin(arm, 'braid', steps(p.count(16, 8, 4), -2.08, 2.08), [0, .023], (u, h) =>
          [s * .082 * cos(u), y - h - .042 * (1 - Math.abs(u)), .006 + .089 * sin(u)], u => [s * cos(u), 0, sin(u)]);
      }
      if (p.lod === 2) continue;
      // A broad web at the end of each sleeve.
      const fin = s < 0 ? 'crew_pig_sleeve_L' : 'crew_pig_sleeve_R';
      for (let i = -1; i <= 1; i++) taper(p, fin, 'kelp', [[i * .026, -.341, 0, .028], [i * .049, -.41, 0, .024], [i * .055, -.442 + .016 * Math.abs(i), 0, .003]], 6);
    }
  },
};
