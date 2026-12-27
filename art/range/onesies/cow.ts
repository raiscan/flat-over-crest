import { hood, coat, sides, pad, taper, dye } from './felt.ts';
import type { Suit } from './suit.ts';

export const cow: Suit = {
  id: 'hamish',
  cloth: { split: true, coat: 'bracken', limbs: 'ginger', belly: 'copper', mitts: 'kid', boots: 'kid', hood: 'bracken', trim: 'chestnut' },
  dyes: { bracken: dye([.5, .091, .014]), ginger: dye([.692, .168, .037]), copper: dye([.94, .393, .065]), chestnut: dye([.21, .026, .004]), muzzle: dye([.78, .323, .163]) },
  draw(p) {
    pad(p, hood, 'muzzle', [0, -.079, -.189], .127, .065, .069, p.count(14, 8, 6));
    for (const s of sides) {
      taper(p, hood, 'wool', [[s * .091, .094, .014, .073], [s * .194, .116, .022, .068], [s * .316, .111, .01, .053], [s * .427, .157, -.035, .036], [s * .498, .244, -.081, .018], [s * .514, .338, -.098, .001]], p.count(12, 7, 5));
      taper(p, hood, 'bracken', [[s * .11, .046, 0, .049], [s * .199, .02, 0, .063], [s * .29, .045, .014, .004]]);
      pad(p, hood, 'chestnut', [s * .066, -.07, -.245], .022, .014, .013);
    }
    const n = p.count(21, 13, 9);
    for (let i = 0; i < n; i++) {
      const a = i * 2 * Math.PI / n, x = Math.sin(a), z = -Math.cos(a), bangs = z < -.45, h = -.143 + (bangs ? .066 : 0) + .041 * Math.sin(i * 4);
      taper(p, bangs ? 'suit_0' : hood, ['ginger', 'bracken', 'copper', 'ginger'][i % 4],
        [[x * .035, .153, z * .035, .043], [x * .117, .132, z * .126, .071], [x * .162, .048, z * .18, .063], [x * .172, h, z * .206, .002]], p.count(7, 5, 4));
    }
    for (const s of sides) for (let i = 0; i < p.count(6, 4, 2); i++) {
      const x = (.115 + .024 * i) * s;
      taper(p, coat, i % 2 ? 'bracken' : 'ginger', [[x * .88, .447, .04, .057], [x, .409, .063, .068], [x * 1.15, .239 + .04 * (i % 3), .114, .003]], 5);
    }
    taper(p, coat, 'bracken', [[0, .044, .093, .03], [-.134, -.089, .194, .02], [-.263, -.123, .234, .02]]);
    taper(p, coat, 'chestnut', [[-.232, -.12, .233, .013], [-.288, -.15, .236, .05], [-.324, -.24, .245, .002]]);
  },
};
