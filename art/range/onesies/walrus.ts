import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

export const walrus: Suit = {
  id: 'nigel',
  cloth: { coat: 'seal', limbs: 'seal', belly: 'malt', mitts: 'kelp', boots: 'kelp', hood: 'seal', trim: 'serge' },
  dyes: { seal: dye([.185, .15, .131]), malt: dye([.441, .315, .189]), kelp: dye([.051, .037, .028]), braid: dye([.948, .567, .083], .46) },
  draw(p) {
    const n = p.count(16, 10, 6);
    pad(p, hood, 'serge', [0, .161, -.009], .205, .079, .206, n);
    pad(p, hood, 'kid', [0, .099, -.075], .143, .012, .183, n);
    p.tube(hood, 'serge', [0, .079, 0], [0, .16, 0], .153, n);
    p.tube(hood, 'braid', [0, .11, 0], [0, .122, 0], .16, n);
    pad(p, hood, 'braid', [0, .169, -.21], .036, .037, .009);
    pad(p, hood, 'kid', [0, -.032, -.238], .058, .033, .039);
    pad(p, coat, 'seal', [0, .27, 0], .237, .238, .124, n);
    for (const s of sides) {
      taper(p, hood, 'wool', [[s * .104, -.065, -.216, .041], [s * .135, -.174, -.235, .036], [s * .157, -.272, -.25, .025], [s * .166, -.359, -.305, .002]], p.count(10, 6, 4));
      pad(p, hood, 'malt', [s * .068, -.065, -.184], .103, .069, .071);
      for (let i = 0; i < p.count(7, 4, 2); i++) {
        const a = i / (p.count(7, 4, 2) - 1);
        taper(p, hood, 'malt', [[s * .044, -.056 - .024 * a, -.219, .036], [s * .194, -.04 - .067 * a, -.188, .035], [s * (.395 - .063 * a), .029 - .155 * a, -.076, .003]], 5);
      }
      const arm = s < 0 ? 'crew_pig_arm_L' : 'crew_pig_arm_R';
      for (let i = 0; i < 3; i++) {
        const y = -.089 - i * .041;
        p.tube(arm, 'braid', [0, y, 0], [0, y - .024, 0], .086, n);
      }
    }
  },
};
