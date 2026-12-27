import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

export const reindeer: Suit = {
  id: 'veikko',
  cloth: { split: true, coat: 'caribou', limbs: 'caribou', belly: 'wool', mitts: 'kid', boots: 'kid', hood: 'caribou', trim: 'harness' },
  dyes: { caribou: dye([.284, .119, .052]), velvet: dye([.119, .036, .013]), harness: dye([.76, .01, .012], .57), brass: dye([.93, .496, .035], .3),
    fir: dye([.006, .75, .095]), ice: dye([.035, .297, 1]) },
  draw(p) {
    const n = p.count(8, 6, 4);
    pad(p, hood, 'wool', [0, -.052, -.178], .095, .071, .119, p.count(12, 8, 6));
    pad(p, hood, 'kid', [0, -.015, -.273], .062, .032, .032);
    for (const s of sides) {
      taper(p, hood, 'caribou', [[.105 * s, .046, 0, .052], [.197 * s, .067, .019, .066], [.284 * s, .117, .03, .002]]);
      taper(p, hood, 'velvet', [[.093 * s, .107, 0, .035], [.146 * s, .213, -.01, .029], [.282 * s, .266, .013, .032], [.343 * s, .347, .054, .022], [.366 * s, .474, .041, .002]], n);
      for (const [x, y, z, w, h, d] of [[.147, .206, -.005, .103, .332, -.124], [.253, .25, .026, .219, .461, .011], [.318, .319, .043, .298, .508, .061], [.33, .331, .037, .451, .407, .019]]) {
        taper(p, hood, 'velvet', [[s * x, y, z, .023], [s * w, (y + h) / 2, d, .018], [s * w, h, d, .002]], n);
      }
      const cord: [number, number, number, number][] = [];
      for (const [i, col] of ['harness', 'brass', 'fir', 'ice', 'brass'].entries()) {
        const t = i / 4;
        const x = s * (.12 + .255 * t), y = .256 + .119 * t - .086 * Math.sin(Math.PI * t);
        cord.push([x, y, .04, .006]); pad(p, hood, col, [x, y, .04], .021);
      }
      taper(p, hood, 'kid', cord, 4);
      taper(p, coat, 'harness', [[s * .096, .499, 0, .028], [s * .173, .423, -.075, .031], [s * .098, .348, -.137, .035], [0, .333, -.143, .028]]);
      pad(p, coat, 'brass', [s * .102, .327, -.164], .039);
    }
    pad(p, coat, 'wool', [0, .02, .155], .062, .081, .067);
  },
};
