import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

const { sin, cos, PI } = Math, shades = ['ginger', 'bracken', 'copper', 'ginger', 'bracken'];
export const cow: Suit = {
  id: 'hamish',
  cloth: { split: true, coat: 'bracken', limbs: 'ginger', belly: 'copper', mitts: 'kid', boots: 'kid', hood: 'bracken', trim: 'chestnut' },
  dyes: {
    bracken: dye([.494, .098, .019]), ginger: dye([.707, .17, .035]), copper: dye([.922, .317, .046]),
    chestnut: dye([.205, .039, .011]), muzzle: dye([.813, .339, .153]),
  },
  draw(p) {
    pad(p, hood, 'muzzle', [0, -.079, -.189], .127, .065, .069, p.count(16, 8, 6));
    for (const s of sides) {
      taper(p, hood, 'wool', [[s * .091, .094, .014, .073], [s * .194, .116, .022, .068], [s * .316, .111, .01, .053],
        [s * .388, .128, -.021, .044], [s * .443, .16, -.045, .036], [s * .49, .218, -.068, .026], [s * .514, .31, -.086, .01]], p.count(12, 7, 5));
      taper(p, hood, 'chestnut', [[s * .496, .241, -.072, .023], [s * .514, .304, -.086, .014], [s * .509, .356, -.091, .001]]);
      taper(p, hood, 'bracken', [[s * .11, .046, 0, .049], [s * .199, .02, 0, .063], [s * .29, .045, .014, .004]]);
      if (p.lod < 2) pad(p, hood, 'muzzle', [s * .217, .022, -.037], .049, .026, .013);
      pad(p, hood, 'chestnut', [s * .066, -.07, -.245], .022, .014, .013);
    }
    // The whole forelock swings from the crown, the side and back locks are sewn down.
    const n = p.count(24, 15, 11);
    pad(p, hood, 'ginger', [0, .141, 0], .124, .081, .112, p.count(12, 8, 6));
    for (let i = 0; i < n; i++) {
      const a = i * 2 * PI / n, x = sin(a), z = -cos(a), fringe = z < -.46, rise = fringe ? -.153 : 0;
      const h = -.162 + (fringe ? .083 : 0) + .044 * sin(i * 4), end = a + .103 * cos(i);
      taper(p, fringe ? 'suit_0' : hood, shades[i % 5],
        [[x * .035, .176 + rise, z * .035, .036], [x * .117, .142 + rise, z * .126, .063], [x * .17, .058 + rise, z * .185, .061],
          [sin(end) * .185, .47 * h + rise, -cos(end) * .198, .036], [sin(end + .075) * .164, h + rise, -cos(end + .075) * .212, .003]], p.count(7, 5, 4));
    }
    // Shoulder cape and a shorter flounce round each hoof.
    for (const s of sides) {
      const side = s < 0 ? '_L' : '_R';
      for (let i = 0; i < p.count(6, 4, 2); i++) {
        const x = (.115 + .025 * i) * s;
        taper(p, coat, shades[i % 5], [[x * .86, .46, .04, .053], [x, .409, .059, .069], [x * 1.15, .25 + .039 * (i % 3), .104, .003]], 5);
      }
      if (p.lod === 2) continue;
      for (const [limb, y, r] of [['arm', -.054, .078], ['sleeve', -.147, .056], ['shin', -.253, .071]] as const) {
        const count = p.count(9, 5, 0);
        for (let i = 0; i < count; i++) {
          const a = 2 * PI * i / count, x = r * sin(a), z = r * cos(a);
          taper(p, 'crew_pig_' + limb + side, shades[(i + 1) % 5], [[x * .85, y, z * .85, .023], [x, y - .056, z, .036],
            [x * 1.18, y - .143 + .02 * sin(5 * i), z * 1.18, .002]], 5);
        }
      }
    }
    taper(p, coat, 'bracken', [[0, .044, .093, .03], [-.134, -.089, .194, .02], [-.263, -.123, .234, .02]]);
    taper(p, coat, 'chestnut', [[-.232, -.12, .233, .013], [-.288, -.15, .236, .05], [-.324, -.24, .245, .002]]);
  },
};
