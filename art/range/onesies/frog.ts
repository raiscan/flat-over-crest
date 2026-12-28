import type { Suit } from './suit.ts';
import { Y, Z, steps } from '../press.ts';
import { rail } from '../open.ts';
import { curl, dye, head, puff } from './plush.ts';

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
      const eye = s < 0 ? 'suit_0' : 'suit_1';
      puff(p, eye, 'leaf', [x, .15, .01], [.101, .118, .105]);
      puff(p, eye, 'wool', [x, .167, -.04], [.083, .089, .091]);
      puff(p, eye, 'pond', [x, .178, -.1], [.066, .068, .051]);
      puff(p, eye, 'kid', [x, .176, -.14], [.056, .031, .014]);
      puff(p, eye, 'wool', [x - .021, .186, -.152], [.013, .012, .005], 6);
      puff(p, eye, 'moss', [s * .147, .185, .102], [.04, .03, .013], 8);
      if (p.lod < 2) for (let i = 0; i < 3; i++) {
        const u = i * .069, h = i === 1 ? .031 : .021;
        puff(p, 'crew_pig_arm_' + side, 'moss', [s * (.075 - u * .071), -.047 - u, .011 * (i % 2)], [.009, h, h], 8);
        puff(p, 'crew_pig_thigh_' + side, 'moss', [s * (.087 - u * .044), -.159 - u, .018 * (i % 2)], [.012, h, h], 8);
      }
      // Cut the inner toe short where it comes round the side of the pilot's visor.
      const toe = (i: number) => .085 * i + .029 * s, end = (i: number) => -.247 + i * i * .029 - s * i * .018;
      for (const foot of [false, true]) {
        const name = foot ? 'crew_pig_shin_' + side : s < 0 ? 'suit_2' : 'suit_3';
        for (const out of [1, -1]) p.skin(name, 'web', 6, 2, (u, v) => {
          const x = 2 * u - 1, reach = v * (1 - .21 * Math.sin(2 * Math.PI * u) ** 2);
          return foot ? [toe(x) * (.51 + .49 * reach), -.455 + .006 * out, -.058 + (end(x) + .058) * reach] :
            [.103 * x * (.38 + .62 * reach), -.334 - .111 * reach, -.011 + .006 * out];
        }, foot ? [0, out, 0] : [0, 0, out]);
        for (let i = -1; i <= 1; i++) {
          const a = foot ? -.458 : -.334, x = foot ? toe(i) : i * .104, y = a - (foot ? .012 : .127) + i * i * .016, z = foot ? end(i) : -.011;
          curl(p, name, 'web', [[x * .26, a, -.011, .046], [x * .71, (a + y) * .5, z * .64, .049, .023], [x, y, z, .022]], foot ? Y : Z, 6);
          puff(p, name, 'lime', [x, y, z], [foot ? .028 : .033, .027, .03], p.count(8, 6, 4));
        }
      }
    }
  },
};
