import { type Press, type V } from '../press.ts';
import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

const { sin, cos, PI } = Math;
/** A seven-sided patch wrapped around a sleeve or the long neck. Along the seam the yellow cloth shows through. */
function patch(p: Press, name: string, a: number, y: number, w: number, h: number, r: number, d = r, slope = 0, z = 0) {
  const rows = p.lod ? [-1, -.3, .67, 1] : [-1, -.67, -.07, .52, 1];
  const at = (u: number, v: number, out = false): V => {
    const angle = a + w * (u * (1 - (u < 0 ? .63 : .52) * v * v) + v * .15);
    return out ? [sin(angle), -slope, cos(angle)] : [(r + h * v * slope) * sin(angle), y + h * v, z + (d + h * v * slope) * cos(angle)];
  };
  p.skin(name, 'bark', [-1, -.34, .35, 1], rows, at, (u, v) => at(u, v, true));
}

export const giraffe: Suit = {
  id: 'ravi',
  cloth: { split: true, coat: 'honey', limbs: 'honey', belly: 'wool', mitts: 'bark', boots: 'bark', hood: 'honey', trim: 'bark' },
  dyes: { honey: dye([1, .552, .037]), bark: dye([.302, .081, .019]), mane: dye([.105, .022, .008]) },
  draw(p) {
    const neck = 'suit_0', face = 'suit_1', n = p.count(16, 10, 6);
    taper(p, neck, 'honey', [[0, 0, 0, .096], [0, .2, 0, .082], [0, .438, 0, .066]], n);
    for (let i = 0; i < 4; i++) {
      const y = .058 + i * .1;
      for (let j = 0; j < 5; j++) patch(p, neck, (j + .39 * (i % 2)) * 2 * PI / 5, y + .01 * sin(j), .51, .045, .099 - y * .069, undefined, -.069);
    }
    for (let i = 0; i < 7; i++) {
      const y = .032 + i * .055;
      taper(p, neck, 'mane', [[0, y, .062, .035], [0, y + .019, .104, .029], [0, y + .055, .132, .002]], p.count(8, 5, 4));
    }
    pad(p, face, 'honey', [0, 0, -.028], .103, .105, .134, n);
    pad(p, face, 'wool', [0, -.044, -.144], .094, .064, .094, n);
    for (const s of sides) {
      taper(p, face, 'honey', [[s * .079, .039, 0, .027], [s * .136, .069, .015, .046], [s * .188, .109, .041, .002]]);
      p.tube(face, 'honey', [s * .044, .06, 0], [s * .065, .161, .018], .021);
      pad(p, face, 'bark', [s * .065, .165, .018], .034);
      pad(p, face, 'kid', [s * .082, .018, -.092], .02);
      pad(p, face, 'bark', [s * .042, -.03, -.222], .012);
      if (p.lod < 2) {
        pad(p, face, 'wool', [s * .09, .025, -.108], .005);
        pad(p, face, 'bark', [s * .138, .071, -.017], .026, .017, .008);
        for (let i = 0; i < 2; i++) patch(p, hood, s * (.58 + i * .981), .042, .42, .044, .144, .163, -.065);
        patch(p, hood, s * 1.13, -.047, .353, .038, .14, .162, .03, -.012);
        patch(p, coat, s * 1.36, .109, .272, .051, .18, .129, -.15);
      }
      // Stagger the seams at every joint so the patches do not form stripes in the seat view.
      const suffix = s < 0 ? '_L' : '_R';
      for (const [name, r, length] of [['arm', .08, .236], ['sleeve', .062, .178], ['thigh', .097, .337], ['shin', .076, .313]] as const) {
        const rows = name === 'arm' || name === 'sleeve' ? 2 : 3, limb = 'crew_pig_' + name + suffix;
        for (let i = 0; i < rows; i++) for (let j = 0; j < 4; j++) {
          if (p.lod === 2 && (j % 2 || name !== 'arm' && name !== 'thigh')) continue;
          const a = (j + .49 * (i % 2)) * PI / 2 + s * .237, k = (i + .6) / rows;
          const w = r * (1.095 - .179 * k);
          patch(p, limb, a, -length * k, .548, .405 * length / rows, w, w + .004, .054, .004);
        }
      }
    }
    taper(p, coat, 'honey', [[0, .034, .114, .027], [.083, -.076, .192, .018], [.165, -.214, .23, .017]]);
    taper(p, coat, 'mane', [[.155, -.19, .22, .017], [.196, -.238, .24, .042], [.25, -.3, .25, .003]]);
  },
};
