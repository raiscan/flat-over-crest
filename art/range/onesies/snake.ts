import type { Suit } from './suit.ts';
import { Y } from '../press.ts';
import { curl, dye, head, puff } from './plush.ts';

export const snake: Suit = {
  id: 'monty',
  cloth: { coat: 'grass', limbs: 'grass', belly: 'custard', mitts: 'adder', boots: 'adder', hood: 'grass', trim: 'adder' },
  dyes: {
    grass: dye([.183, .398, .035]), adder: dye([.008, .081, .031]), custard: dye([.872, .712, .33]),
    felt: dye([.019, .018, .028]), damson: dye([.4, .019, .05]), tongue: dye([1, .045, .109]),
  },
  draw(p) {
    const n = p.count(24, 14, 10), hat = 'suit_0';
    p.lathe(hat, 'felt', [0, 0, 0], Y, [[-.031, .085], [-.009, .145], [.008, .184], [.026, .201], [.035, .198], [.02, .143],
      [.083, .144], [.138, .124], [.168, .093], [.179, .044], [.181, .001]], n);
    p.lathe(hat, 'damson', [0, 0, 0], Y, [[.029, .146], [.071, .148]], n);
    puff(p, head, 'custard', [0, -.093, -.124], [.131, .04, .108]);
    puff(p, head, 'grass', [0, -.063, -.135], [.137, .037, .12]);
    curl(p, head, 'tongue', [[0, -.091, -.198, .019, .006], [0, -.095, -.286, .018, .006], [.013, -.068, -.35, .017, .005]], Y, 6);
    for (const s of [-1, 1]) {
      puff(p, head, 'adder', [s * .051, -.052, -.242], [.013, .011, .007], 6);
      curl(p, head, 'tongue', [[.013, -.068, -.35, .014, .005], [s * .035, -.049, -.39, .011, .005], [s * .061, -.05, -.429, .002]], Y, 5);
      for (const leg of [true, false]) {
        const name = 'crew_pig_' + (leg ? 'thigh_' : 'arm_') + (s < 0 ? 'L' : 'R');
        for (let i = 0; i < 3; i++) {
          const y = -(i + .5) * (leg ? .132 : .098), r = (leg ? .099 : .081) - i * .006;
          p.skin(name, 'adder', p.count(12, 8, 6), [0, .5, 1], (u, v) => {
            const a = u * 2 * Math.PI, l = r - v * .003, d = a * 3 + i * Math.PI;
            return [l * Math.cos(a), y + .017 * Math.cos(d) + (v - .5) * (.043 + .019 * Math.sin(d)), l * Math.sin(a)];
          }, u => [Math.cos(u * Math.PI * 2), 0, Math.sin(u * Math.PI * 2)], undefined, 1, true);
        }
      }
    }
    // Five overlapping lengths. The saddle at each join covers the seam as he slithers.
    for (let i = 0; i < 5; i++) {
      const name = 'suit_' + (i + 1), r = .091 - .015 * i, d = r - .015;
      curl(p, name, ['adder', 'adder', 'adder', 'grass', 'grass', 'adder'], [
        [0, 0, -r, .003], [0, 0, -.67 * r, r * .835], [0, 0, .005, r], [0, 0, .061, r - .003],
        [0, 0, .167, d + .004], [0, 0, .203, d], [0, 0, .203 + d, .001]], Y, p.count(12, 8, 5));
      if (p.lod < 2) for (const s of [-1, 1]) puff(p, name, 'custard', [s * (r - .012), 0, .107], [.008, r * .32, .012], 6);
    }
  },
};
