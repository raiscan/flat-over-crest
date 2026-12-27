import type { Suit } from './suit.ts';
import { type V, Y, Z, steps } from '../press.ts';
import { chest, curl, dye, head, puff, type Row } from './plush.ts';

export const pigeon: Suit = {
  id: 'gravel',
  cloth: { coat: 'dove', limbs: 'dove', belly: 'pearl', mitts: 'quill', boots: 'carrot', hood: 'slate', trim: 'bottle' },
  dyes: {
    dove: dye([.21, .29, .39]), slate: dye([.08, .12, .188]), pearl: dye([.54, .61, .7]),
    quill: dye([.016, .023, .052]), bottle: dye([.011, .39, .29], .27, .55), plum: dye([.31, .058, .44], .3, .45),
    carrot: dye([1, .19, .014]), bullion: dye([1, .55, .05], .24, .75),
  },
  draw(p) {
    const n = p.count(20, 12, 8), chain = 'suit_2';
    curl(p, head, 'quill', [[0, -.057, -.119, .069, .045], [0, -.052, -.204, .062, .042], [0, -.047, -.279, .035, .028], [0, -.066, -.316, .003]], Y);
    puff(p, head, 'pearl', [0, -.021, -.216], [.048, .029, .039]);
    for (const s of [-1, 1]) {
      const axis: V = [s, 0, -.25], wing = s < 0 ? 'suit_0' : 'suit_1';
      p.lathe(head, 'carrot', [s * .138, .069, -.044], axis, [[-.02, .039], [.004, .035], [.012, .019]], n);
      p.tube(head, 'quill', [s * .14, .069, -.044], [s * .155, .069, -.048], .017, n, true);
      // Two bars across the coverts. The long feathers part a little at the wrist.
      curl(p, wing, ['dove', 'pearl', 'quill', 'pearl', 'quill', 'slate', 'dove'], [
        [0, .039, 0, .009], [s * .006, -.096, 0, .113, .059], [-s * .026, -.188, 0, .142, .061],
        [-s * .04, -.254, 0, .152, .059], [-s * .057, -.321, 0, .145, .053],
        [-s * .071, -.385, 0, .133, .05], [-s * .082, -.431, 0, .115, .041], [-s * .085, -.535, 0, .003]]);
      for (let i = 0; i < 5; i++) {
        const x = (.008 - .044 * i) * s, d = .689 - i * .026;
        curl(p, wing, i % 2 ? 'slate' : 'dove', [[x, -.389, 0, .027, .012], [x, -.452, 0, .036, .023],
          [x - s * i * .014, .035 - d, -.026, .027, .012], [x - s * i * .012, -d, -.029, .002]], Z, p.count(8, 5, 4));
      }
      for (let j = -1; j <= 1; j++) {
        const foot = s < 0 ? 'crew_pig_shin_L' : 'crew_pig_shin_R';
        curl(p, foot, 'carrot', [[.034 * j, -.46, -.087, .025], [.067 * j, -.462, -.216 + .025 * j * j, .021],
          [.068 * j, -.472, -.237 + .025 * j * j, .004]], Y, 6);
      }
    }
    p.lathe(chest, 'bottle', [0, .42, 0], Y, [[.002, .128], [.058, .168], [.124, .14], [.158, .11]], n);
    p.lathe(chest, 'plum', [0, .42, 0], Y, [[.026, .154], [.063, .172], [.081, .162]], n);

    const links = steps(n, -1, 1).map((u): Row => [.178 * Math.sin(1.92 * u), -.141 * (1 - Math.abs(u)), -.121 * Math.cos(1.69 * u), .014]);
    curl(p, chain, 'bullion', links, Y, 6);
    if (!p.lod) for (const [x, y, z] of links) puff(p, chain, 'bullion', [x, y, z], [.019, .021, .02], 6);
    const coin: V = [0, -.209, -.122];
    p.lathe(chain, 'bullion', coin, Z, [[-.015, .001], [-.015, .058], [-.021, .064], [-.02, .071], [-.012, .078], [.007, .078], [.012, .068], [.012, .001]], n);
    if (p.lod < 2) {
      // A crumb and the print of the bird who got it.
      for (const x of [-.031, 0, .031]) p.tube(chain, 'quill', [0, -.22, -.138], [x, -.182 - .47 * Math.abs(x), -.138], .005);
      p.tube(chain, 'quill', [0, -.22, -.138], [0, -.247, -.138], .005);
      puff(p, chain, 'pearl', [.034, -.236, -.138], [.009, .008, .006], 6);
    }
    for (let i = -3; i <= 3; i++) {
      const f = (d: number, w: number): Row => [i * d * .09, .052 - .209 * d + i * i * .003, .09 + .446 * d - .005 * i * i, w, .013];
      curl(p, chest, ['slate', 'slate', 'quill', 'pearl', 'pearl'], [f(0, .024), f(.48, .044), f(.73, .054), f(.94, .058), f(1, .049), f(1.025, .003)], Y);
    }
  },
};
