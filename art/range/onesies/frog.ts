import type { Suit } from './suit.ts';
import { Y, Z, steps } from '../press.ts';
import { rail } from '../open.ts';
import { chest, curl, dye, head, puff } from './plush.ts';

export const frog: Suit = {
  id: 'declan',
  cloth: { coat: 'leaf', limbs: 'leaf', belly: 'lime', mitts: 'web', boots: 'web', hood: 'leaf', trim: 'moss' },
  dyes: {
    leaf: dye([.064, .68, .031]), moss: dye([.007, .188, .049]), lime: dye([.66, .889, .218]),
    web: dye([.326, .8, .016]), pond: dye([1, .53, .019]),
  },
  draw(p) {
    puff(p, head, 'lime', [0, -.088, -.061], [.167, .066, .141]);
    puff(p, head, 'leaf', [0, -.053, -.069], [.179, .04, .136]);
    rail(p, head, 'kid', .009, steps(p.count(20, 10, 6), -1.62, 1.62).map(a =>
      [.177 * Math.sin(a), -.07 + .025 * Math.sin(a) ** 4, -.068 - .136 * Math.cos(a)]));
    for (const s of [-1, 1]) {
      const x = s * .114, side = s < 0 ? 'L' : 'R';
      puff(p, head, 'leaf', [x, .15, .01], [.101, .118, .105]);
      puff(p, head, 'wool', [x, .167, -.04], [.083, .089, .091]);
      puff(p, head, 'pond', [x, .178, -.1], [.066, .068, .051]);
      puff(p, head, 'kid', [x, .176, -.14], [.056, .031, .014]);
      puff(p, head, 'wool', [x - .021, .186, -.152], [.013, .012, .005], 6);
      puff(p, chest, 'moss', [s * .091, .062, .114], [.04, .032, .016]);
      for (const foot of [false, true]) {
        const name = 'crew_pig_' + (foot ? 'shin_' : 'sleeve_') + side;
        for (let i = -1; i <= 1; i++) {
          const a = foot ? -.458 : -.334, x = i * .104, y = a - (foot ? .012 : .127) + i * i * .016, z = foot ? -.257 + i * i * .035 : -.011;
          curl(p, name, 'web', [[x * .26, a, -.011, .046], [x * .71, (a + y) * .5, z * .64, .049, .023], [x, y, z, .022]], foot ? Y : Z, 6);
          puff(p, name, 'lime', [x, y, z], [.033, .027, .03], p.count(8, 6, 4));
        }
      }
    }
  },
};
