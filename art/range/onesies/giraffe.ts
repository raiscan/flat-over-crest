import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

export const giraffe: Suit = {
  id: 'ravi',
  cloth: { split: true, coat: 'honey', limbs: 'honey', belly: 'wool', mitts: 'bark', boots: 'bark', hood: 'honey', trim: 'bark' },
  dyes: { honey: dye([1, .513, .037]), bark: dye([.302, .081, .019]), mane: dye([.105, .022, .008]) },
  draw(p) {
    const neck = 'suit_0', face = 'suit_1', n = p.count(12, 8, 6);
    taper(p, neck, 'honey', [[0, 0, 0, .097], [0, .208, 0, .078], [0, .438, 0, .069]], n);
    for (let i = 0; i < 6; i++) taper(p, neck, 'mane', [[0, i * .063 + .056, .049, .035], [0, i * .063 + .104, .131, .003]], p.count(6, 4, 3));
    pad(p, face, 'honey', [0, 0, -.028], .103, .105, .134, n);
    pad(p, face, 'wool', [0, -.044, -.144], .094, .064, .094, n);
    for (const s of sides) {
      taper(p, face, 'honey', [[s * .079, .039, 0, .027], [s * .136, .069, .015, .046], [s * .188, .109, .041, .002]]);
      p.tube(face, 'honey', [s * .044, .06, 0], [s * .065, .161, .018], .021);
      pad(p, face, 'bark', [s * .065, .165, .018], .034);
      pad(p, face, 'kid', [s * .083, .018, -.092], .018);
      pad(p, face, 'bark', [s * .042, -.03, -.222], .012);
      for (let i = 0; i < 4; i++) {
        const y = .056 + i * .096 + .021 * s, x = i % 2 ? .071 : .041;
        pad(p, neck, 'bark', [s * x, y, (i % 2 ? -.019 : .052)], .032, .036, .033, p.count(6, 4, 4));
      }
      for (const [x, y, z] of [[.064, .048, .131], [.113, -.034, .056], [.125, .076, -.044]]) pad(p, hood, 'bark', [s * x, y, z], .036, .042, .034);
    }
    taper(p, coat, 'honey', [[0, .034, .114, .027], [.083, -.076, .192, .018], [.165, -.214, .23, .017]]);
    taper(p, coat, 'mane', [[.155, -.19, .22, .017], [.196, -.238, .24, .042], [.25, -.3, .25, .003]]);
  },
};
