import { type V, Y, steps } from '../press.ts';
import { shell } from '../motorcycle.ts';
import { hood, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

const { sin, cos, PI } = Math;
export const whippet: Suit = {
  id: 'arthur',
  cloth: { coat: 'hound', limbs: 'hound', belly: 'wool', mitts: 'fawn', boots: 'fawn', hood: 'hound', trim: 'fawn' },
  dyes: {
    hound: dye([.198, .223, .253]), fawn: dye([.608, .348, .167]), check: dye([.172, .111, .052]), peat: dye([.057, .036, .015]),
    china: dye([.96, .945, .83], .22), cornflower: dye([.025, .177, .483], .27), tea: dye([.275, .089, .027], .15),
  },
  draw(p) {
    const n = p.count(16, 10, 6);
    // A long narrow chin bar with the nose stitched on the end.
    shell(p, hood, 'wool', [[-.368, .016, -.031, -.006], [-.331, .038, -.059, .009], [-.238, .05, -.097, .001], [-.162, .084, -.119, .009], [-.127, .087, -.106, -.004]], undefined, .95);
    pad(p, hood, 'kid', [0, -.003, -.356], .039, .031, .035, p.count(12, 8, 6));
    // Low eight-panel tweed cap. The two checks go over the crown and around it.
    pad(p, hood, 'peat', [0, .088, -.101], .151, .015, .175, n);
    const crown = (a: number, b: number, seam = 0): V => {
      const k = cos(b) * (1 + .013 * cos(a * 8)) + seam, z = k * cos(a);
      return [.181 * k * sin(a), .114 + .104 * sin(b) - .024 * z + seam * sin(b) * .15, -.004 - .246 * z + .073 * sin(b)];
    };
    const norm = (a: number, b: number): V => [sin(a) * cos(b), 1.48 * sin(b), -cos(a) * cos(b)];
    const along = steps(p.count(32, 16, 8), 0, 2 * PI), across = steps(p.count(8, 5, 3), -.33, 1.568);
    p.skin(hood, 'check', along, across, (a, b) => crown(a, b), norm, undefined, 1, true);
    p.skin(hood, 'peat', along, [0, 1], (a, v) => {
      const [x, y, z] = crown(a, across[0]), k = 1 - .42 * v;
      return [x * k, y - .009 * v, z * k];
    }, [0, -1, 0]);
    if (!p.lod) {
      for (let i = 0; i < 24; i++) {
        const a = i * PI / 12;
        p.skin(hood, i % 3 ? 'fawn' : 'peat', [a - .012, a + .012], across, (u, b) => crown(u, b, .008), norm);
      }
      for (const b of [.04, .31, .58, .85, 1.12]) p.skin(hood, 'peat', along, [b, b + .041], (a, v) => crown(a, v, .012), norm);
      pad(p, hood, 'peat', [0, .218, .069], .02, .009, .02);
    }
    for (const s of sides) {
      // Rose ears fold sharply back on themselves.
      taper(p, hood, 'fawn', [[.108 * s, .027, .022, .05], [.18 * s, .081, .053, .055], [.213 * s, .071, .082, .045],
        [.23 * s, .012, .133, .041], [.244 * s, -.057, .148, .004]]);
      if (p.lod === 2) continue;
      taper(p, hood, 'peat', [[.151 * s, .009, .031, .005], [.193 * s, .041, .037, .021], [.212 * s, -.019, .089, .003]], 6);
      taper(p, hood, 'peat', [[.078 * s, -.068, -.163, .005], [.049 * s, -.075, -.238, .004], [.032 * s, -.047, -.337, .002]], 5, Y);
      if (!p.lod) for (let i = 0; i < 3; i++) {
        pad(p, hood, 'peat', [s * (.04 + .003 * i), -.024 - .007 * (i % 2), -.308 + .016 * i], .004);
        const shin = s < 0 ? 'crew_pig_shin_L' : 'crew_pig_shin_R';
        pad(p, shin, 'wool', [(i - 1) * .043, -.455, -.161], .023, .031, .026);
      }
    }
    taper(p, 'suit_0', 'hound', [[0, 0, 0, .036], [.095, -.002, .146, .028], [.195, -.047, .264, .023], [.302, -.061, .319, .019],
      [.389, -.028, .358, .016], [.442, .041, .368, .014], [.446, .109, .371, .011]]);
    taper(p, 'suit_0', 'wool', [[.443, .099, .371, .012], [.411, .17, .365, .011], [.348, .198, .346, .001]], 6);
    // A proper foot ring and a distinct meniscus, even though the cup will never tip up.
    const cup = 'suit_1', m = p.count(24, 12, 8);
    p.lathe(cup, 'china', [0, 0, 0], Y, [[0, .001], [0, .057], [.021, .131], [.029, .131], [.012, .048], [.012, .001]], m);
    p.lathe(cup, 'china', [0, 0, 0], Y, [[.011, .043], [.021, .042], [.042, .064], [.107, .078], [.108, .069], [.085, .064]], m);
    p.lathe(cup, 'tea', [0, 0, 0], Y, [[.094, .067], [.09, .062], [.09, .001]], m);
    p.lathe(cup, 'cornflower', [0, 0, 0], Y, [[.078, .073], [.089, .076]], m);
    if (p.lod < 2) {
      p.lathe(cup, 'cornflower', [0, 0, 0], Y, [[.02, .132], [.027, .132]], m);
      p.lathe(cup, 'cornflower', [0, 0, 0], Y, [[.093, .076], [.097, .077]], m);
    }
    taper(p, cup, 'china', steps(p.count(12, 6, 3), -1.76, 1.76).map(a => [-.06 - .045 * cos(a), .067 + .026 * sin(a), 0, .008]));
  },
};
