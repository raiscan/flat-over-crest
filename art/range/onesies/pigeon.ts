import type { Suit } from './suit.ts';
import { type V, X, Y, Z, steps } from '../press.ts';
import { chest, curl, dye, head, puff } from './plush.ts';

export const pigeon: Suit = {
  id: 'gravel',
  cloth: { coat: 'dove', limbs: 'dove', belly: 'pearl', mitts: 'quill', boots: 'carrot', hood: 'slate', trim: 'bottle' },
  dyes: {
    dove: dye([.21, .29, .39]), slate: dye([.08, .12, .188]), pearl: dye([.54, .61, .7]),
    quill: dye([.016, .023, .052]), bottle: dye([.011, .39, .29], .27, .55), plum: dye([.31, .058, .44], .3, .45),
    carrot: dye([1, .19, .014]), bullion: dye([1, .55, .05], .24, .75),
  },
  draw(p) {
    const n = p.count(16, 10, 6);
    curl(p, head, 'quill', [[0, -.057, -.119, .069, .045], [0, -.057, -.204, .056, .037], [0, -.068, -.27, .031, .021], [0, -.084, -.296, .004]], Y);
    puff(p, head, 'pearl', [0, -.029, -.204], [.044, .024, .035]);
    for (const s of [-1, 1]) {
      const axis: V = [s, 0, -.25];
      p.lathe(head, 'carrot', [s * .138, .069, -.044], axis, [[-.02, .037], [.004, .035], [.012, .019]], n);
      p.tube(head, 'quill', [s * .14, .069, -.044], [s * .155, .069, -.048], .017, n, true);
      const wing = (y: number, w: number, z: number): [number, number, number, number, number] => [s * .231, y, z, w, w * .47];
      curl(p, chest, 'pearl', [wing(.46, .03, .015), wing(.36, .11, .08), wing(.23, .13, .121), wing(.06, .084, .23), wing(-.04, .008, .33)], X);
      for (const y of [.26, .148]) {
        const z = .13 + (.26 - y) * .61, w = .137 - (.26 - y) * .21;
        curl(p, chest, 'quill', [wing(y, w, z), wing(y - .047, w - .005, z + .033)], X);
      }
    }
    p.lathe(chest, 'bottle', [0, .42, 0], Y, [[.002, .128], [.058, .168], [.124, .14], [.158, .11]], n);
    p.lathe(chest, 'plum', [0, .42, 0], Y, [[.026, .154], [.063, .172], [.081, .162]], n);
    const chain = steps(n, -Math.PI, Math.PI).map(a => [.185 * Math.sin(a), .454 - .144 * Math.cos(a), -.006 - .168 * Math.cos(a), .018] as [number, number, number, number]);
    curl(p, chest, 'bullion', chain, Y, 6);
    p.lathe(chest, 'bullion', [0, .245, -.17], Z, [[-.016, .001], [-.016, .069], [.01, .069], [.01, .001]], n);
    for (let i = -3; i <= 3; i++) {
      const f = (d: number, w: number): [number, number, number, number, number] => [i * d * .09, .052 - .209 * d, .09 + .446 * d - .005 * i * i, w, .013];
      curl(p, chest, 'slate', [f(0, .024), f(.48, .044), f(.73, .054)], Y);
      curl(p, chest, 'quill', [f(.73, .054), f(.94, .058)], Y);
      curl(p, chest, 'pearl', [f(.94, .058), f(1, .049), f(1.025, .003)], Y);
    }
  },
};
