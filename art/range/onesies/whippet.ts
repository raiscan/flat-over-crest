import { Y, steps } from '../press.ts';
import { hood, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

export const whippet: Suit = {
  id: 'arthur',
  cloth: { coat: 'hound', limbs: 'hound', belly: 'wool', mitts: 'fawn', boots: 'fawn', hood: 'hound', trim: 'fawn' },
  dyes: { hound: dye([.23, .247, .267]), fawn: dye([.595, .333, .15]), check: dye([.18, .118, .056]), china: dye([.96, .945, .83], .22), cornflower: dye([.025, .177, .483], .27) },
  draw(p) {
    const n = p.count(16, 10, 6);
    taper(p, hood, 'wool', [[0, -.059, -.128, .076], [0, -.052, -.207, .061], [0, -.015, -.352, .035]], n, Y);
    pad(p, hood, 'kid', [0, -.004, -.355], .042, .032, .034);
    // A low flat cap with the peak sewn down at the front.
    pad(p, hood, 'check', [0, .145, -.016], .174, .08, .219, n);
    pad(p, hood, 'kid', [0, .106, -.079], .154, .016, .18, n);
    for (const s of sides) {
      taper(p, hood, 'fawn', [[.108 * s, .047, .022, .051], [.188 * s, .114, .06, .054], [.223 * s, .068, .105, .042], [.235 * s, -.046, .154, .003]]);
    }
    taper(p, 'suit_0', 'hound', [[0, 0, 0, .035], [.094, .005, .16, .03], [.231, -.047, .295, .023], [.37, -.03, .35, .019], [.447, .072, .355, .013], [.42, .2, .367, .002]]);
    const cup = 'suit_1', m = p.count(24, 10, 6);
    p.lathe(cup, 'china', [0, 0, 0], Y, [[0, .001], [0, .057], [.021, .131], [.029, .131], [.012, .048], [.012, .001]], m);
    p.lathe(cup, 'china', [0, 0, 0], Y, [[.011, .043], [.042, .064], [.107, .078], [.108, .069], [.085, .064]], m);
    p.lathe(cup, 'check', [0, 0, 0], Y, [[.091, .074], [.091, .001]], m);
    p.lathe(cup, 'cornflower', [0, 0, 0], Y, [[.078, .073], [.089, .076]], m);
    taper(p, cup, 'china', steps(p.count(10, 6, 3), -1.8, 1.8).map(a => [-.06 - .045 * Math.cos(a), .067 + .026 * Math.sin(a), 0, .008]));
  },
};
