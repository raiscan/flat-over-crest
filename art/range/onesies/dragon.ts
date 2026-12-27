import { type V, Z, mul } from '../press.ts';
import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

export const dragon: Suit = {
  id: 'dai',
  cloth: { coat: 'chilli', limbs: 'chilli', belly: 'flame', mitts: 'cinder', boots: 'cinder', hood: 'chilli', trim: 'flame' },
  dyes: { chilli: dye([.801, .015, .021]), cinder: dye([.241, .003, .028]), flame: dye([1, .435, .033]), ember: dye([1, .089, .006]) },
  draw(p) {
    pad(p, coat, 'flame', [0, .208, -.061], .192, .225, .151, p.count(14, 8, 6));
    pad(p, hood, 'chilli', [0, .075, -.181], .126, .047, .093, p.count(12, 8, 6));
    for (const s of sides) {
      pad(p, hood, 'cinder', [s * .062, .102, -.232], .023, .016, .028);
      taper(p, hood, 'flame', [[s * .089, .104, .034, .056], [s * .16, .19, .077, .043], [s * .188, .224, .211, .003]]);
      for (let i = 0; i < 3; i++) {
        const x = s * (.022 + .043 * i), z = -.224 + .008 * i;
        taper(p, hood, 'wool', [[x, .056, z, .024], [x * 1.025, -.004 - .014 * (i % 2), z - .009, .003]]);
        taper(p, hood, 'wool', [[x, -.069, z + .047, .023], [x * 1.09, -.029, z + .029, .002]]);
      }
      const wing = s < 0 ? 'suit_0' : 'suit_1';
      const edge: V[] = [[s * .078, .169, .019], [s * .192, .242, 0], [s * .299, .234, -.024], [s * .249, .174, -.01], [s * .277, .114, 0], [s * .182, .098, 0], [s * .174, .033, .014], [s * .068, .038, 0], [s * .041, -.036, 0]];
      for (const d of sides) p.skin(wing, 'ember', edge.map((_, i) => i), [0, 1], (i, t) => mul(edge[i], t), mul(Z, d));
      for (const i of [0, 2, 4, 6, 8]) p.tube(wing, 'cinder', [0, 0, 0], edge[i], i ? .009 : .016);
      for (const i of [0, 1]) p.tube(wing, 'chilli', edge[i], edge[i + 1], .018);
    }
    for (const [y, z] of [[.128, .071], [.079, .121], [-.011, .144], [-.101, .116]]) taper(p, hood, 'flame', [[0, y, z, .057], [0, y + .086, z + .131, .001]]);
    taper(p, coat, 'chilli', [[0, .024, .071, .092], [-.073, -.02, .208, .077], [-.203, -.081, .327, .059], [-.359, -.048, .403, .038], [-.448, .097, .45, .005]]);
    for (const [x, y, z] of [[0, .084, .166], [-.107, .029, .254], [-.216, -.039, .33], [-.316, -.023, .394]]) taper(p, coat, 'flame', [[x, y, z, .041], [x - .052, y + .077, z + .069, .002]]);
  },
};
