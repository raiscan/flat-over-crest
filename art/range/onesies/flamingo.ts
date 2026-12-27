import type { Suit } from './suit.ts';
import { type V, X, Y, Z, plus, steps } from '../press.ts';
import { chest, curl, dye, puff, type Row } from './plush.ts';

export const flamingo: Suit = {
  id: 'fabian',
  cloth: { coat: 'coral', limbs: 'shrimp', belly: 'blush', mitts: 'blush', boots: 'berry', hood: 'coral', trim: 'berry' },
  dyes: {
    coral: dye([1, .042, .087]), shrimp: dye([.95, .086, .095]), blush: dye([1, .39, .27]),
    berry: dye([.51, .012, .068]), glint: dye([1, .74, .41], .12, .62),
  },
  draw(p) {
    const neck = 'suit_2';
    curl(p, neck, 'coral', [[0, -.029, 0, .064], [-.047, .008, .007, .066], [-.09, .053, .012, .057],
      [-.105, .108, .016, .051], [-.089, .154, .019, .046], [-.044, .19, .023, .043], [.058, .241, .031, .043],
      [.084, .282, .035, .044], [.081, .316, .037, .048], [.049, .36, .039, .056], [-.011, .373, .041, .066]]);
    puff(p, neck, 'coral', [-.064, .38, .041], [.123, .092, .089]);
    curl(p, neck, ['blush', 'blush', 'kid', 'kid', 'kid'], [[-.114, .366, .041, .069], [-.216, .354, .03, .062],
      [-.246, .327, .027, .057], [-.265, .292, .023, .05], [-.269, .23, .018, .019], [-.26, .215, .015, .004]]);
    for (const s of [-1, 1]) {
      puff(p, neck, 'wool', [-.127, .396, .041 + .063 * s], [.034, .034, .024]);
      puff(p, neck, 'kid', [-.136, .398, .041 + .081 * s], [.016, .018, .011]);
      // Small, tilted mirrors on the outside of the limbs.
      if (p.lod < 2) for (const leg of [true, false]) {
        const name = 'crew_pig_' + (leg ? 'thigh_' : 'arm_') + (s < 0 ? 'L' : 'R');
        const count = p.count(6, 3, 0);
        for (let j = 0; j < count; j++) for (let i = -2; i <= 2; i++) {
          const a = i * .49 + (j % 2) * .23, t = j / count;
          const r = (leg ? .099 : .082) - t * .021, y = -.023 - t * (leg ? .371 : .271);
          const c: V = [s * r * Math.cos(a), y, r * Math.sin(a)], dir: V = [s * Math.cos(a), .35 * Math.cos(i * j * 3), Math.sin(a)];
          p.lathe(name, 'glint', c, dir, [[0, .011], [.003, .0001]], 5);
        }
      }
    }
    // The boa winds round the neck, then hangs in two sections from the right shoulder.
    const collar = steps(15, -2.37, 2.1).map((a): Row => [.192 * Math.sin(a), .513 - .052 * Math.cos(a), -.139 * Math.cos(a), .061]);
    curl(p, chest, 'shrimp', collar, Y, 7);
    for (const [i, at] of collar.entries()) {
      const c: V = [at[0], at[1], at[2]];
      curl(p, chest, i % 2 ? 'coral' : 'blush', [ [...c, .052], [...plus(c, [.22, .06 * (i % 3) - .06, -.036], .29), .046],
        [...plus(c, [.111, .052 * (i % 3) - .052, -.04]), .002]], Z, 6);
    }
    for (let j = 0; j < 2; j++) {
      const name = 'suit_' + j;
      curl(p, name, 'shrimp', [[0, .019, 0, .047], [0, -.096, 0, .083], [0, -.236, 0, .072], [0, -.327, 0, j ? .002 : .049]], X, 7);
      for (let i = 0; i < p.count(18, 11, 7); i++) {
        const a = i * 2.4, y = -.301 * i / p.count(18, 11, 7), x = .098 * Math.cos(a), z = .098 * Math.sin(a);
        curl(p, name, i % 3 ? 'coral' : 'blush', [[0, y + .018, 0, .021], [.77 * x, y - .039, .77 * z, .054, .029],
          [x, y - .101, z, .035, .018], [1.09 * x, y - .151, z * .93, .001]], [x, 0, z], p.count(6, 4, 4));
      }
    }
  },
};
